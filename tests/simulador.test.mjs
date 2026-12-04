// Testes da lógica do Onshore Operation Simulator (motor de missões e simulação de campo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../simulador/js/data/missions.js';
import { FIELDS } from '../simulador/js/data/fields.js';
import { FAILURES } from '../simulador/js/data/failures.js';
import * as E from '../simulador/js/core/engine.js';
import * as S from '../simulador/js/core/sim.js';
import { DIFICULDADES, rankFor } from '../simulador/js/core/progression.js';

// Resposta "gabarito" de cada tipo de etapa.
function respostaCorreta(e) {
  if (e.tipo === 'escolha') return e.opcoes.findIndex((o) => o.ok === true);
  if (e.tipo === 'multipla') return e.opcoes.map((o, i) => (o.ok ? i : -1)).filter((i) => i >= 0);
  if (e.tipo === 'ferramentas') return [...e.requeridas];
  if (e.tipo === 'sequencia') return e.itens.map((_, i) => i);
  if (e.tipo === 'alocacao') return Object.fromEntries(e.linhas.map((l) => [l.id, e.gabarito[l.id][0]]));
  return null;
}

test('dados das missões são consistentes (ids, alvos, ferramentas, falhas)', () => {
  const ids = new Set();
  for (const m of MISSIONS) {
    assert.ok(!ids.has(m.id), `id duplicado ${m.id}`); ids.add(m.id);
    for (const f of FIELDS) {
      const ctx = E.missionContext(m, f);
      assert.ok(ctx.poco, `${m.id}: alvo ${m.alvo} sem poço no ${f.id}`);
      for (const k of Object.keys(m.setup || {})) assert.ok(f.alvos[k], `${m.id}: setup ${k} inexistente em ${f.id}`);
    }
    for (const cfg of Object.values(m.setup || {})) assert.ok(FAILURES.find((x) => x.id === cfg.falha), `${m.id}: falha ${cfg.falha}`);
    for (const e of m.etapas) {
      if (e.tipo === 'escolha') assert.equal(e.opcoes.filter((o) => o.ok === true).length, 1, `${m.id}: escolha deve ter 1 correta`);
      if (e.tipo === 'ferramentas') {
        for (const id of [...e.requeridas, ...(e.uteis || []), ...Object.keys(e.inadequadas || {})]) assert.ok(E.TOOL_IDS.has(id), `${m.id}: ferramenta ${id}`);
      }
      if (e.tipo === 'alocacao') for (const l of e.linhas) assert.ok(e.gabarito[l.id]?.length, `${m.id}: gabarito ${l.id}`);
    }
  }
});

test('gabarito completo = 100% e 3 estrelas em todas as missões', () => {
  const field = FIELDS[0];
  for (const m of MISSIONS) {
    const ex = E.novaExecucao(m, field);
    m.etapas.forEach((e, i) => {
      if (E.pontosEtapa(e) === 0) return;
      const r = E.avaliar(e, respostaCorreta(e));
      assert.equal(r.risco, null, `${m.id} etapa ${i}: ${r.motivos}`);
      assert.equal(r.frac, 1, `${m.id} etapa ${i}`);
      assert.equal(E.registrar(ex, i, r), 'avancar');
    });
    const fin = E.finalizar(ex, m, DIFICULDADES.iniciante);
    assert.equal(fin.estrelas, 3, m.id);
    assert.ok(fin.aprovado);
  }
});

test('escolha insegura com risco de acidente reprova a missão', () => {
  const m = MISSIONS.find((x) => x.id === 'M2');
  const e = m.etapas.find((x) => x.tipo === 'escolha' && x.opcoes.some((o) => o.risco === 'acidente'));
  const idx = e.opcoes.findIndex((o) => o.risco === 'acidente');
  const ex = E.novaExecucao(m, FIELDS[0]);
  const r = E.avaliar(e, idx);
  assert.equal(r.nivel, 'acidente');
  assert.equal(E.registrar(ex, 0, r), 'falhar');
  assert.equal(E.finalizar(ex, m, DIFICULDADES.iniciante).aprovado, false);
});

test('omitir controle crítico na múltipla gera paralisação e penalidade', () => {
  const m = MISSIONS.find((x) => x.id === 'M1');
  const e = m.etapas.find((x) => x.tipo === 'multipla');
  const sem = respostaCorreta(e).filter((i) => !e.opcoes[i].critica);
  const r = E.avaliar(e, sem);
  assert.equal(r.risco, 'paralisacao');
  const ex = E.novaExecucao(m, FIELDS[0]);
  ex.pontos = 120;
  assert.equal(E.registrar(ex, 0, r), 'repetir');
  assert.equal(ex.pontos, 120 - E.PENALIDADE_PARALISACAO);
});

test('sequência: violar restrição (retorno antes da pressão) paralisa; troca leve pontua parcialmente', () => {
  const e = MISSIONS.find((x) => x.id === 'M3').etapas.find((x) => x.tipo === 'sequencia');
  const r1 = E.avaliar(e, [0, 2, 1, 3, 4, 5]);
  assert.equal(r1.risco, 'paralisacao');
  const r2 = E.avaliar(e, [0, 1, 2, 4, 3, 5]);
  assert.equal(r2.risco, null);
  assert.ok(r2.frac > 0.8 && r2.frac < 1);
});

test('ferramentas: marcar tudo não compensa', () => {
  const e = MISSIONS.find((x) => x.id === 'M1').etapas.find((x) => x.tipo === 'ferramentas');
  const todas = [...E.TOOL_IDS];
  assert.equal(E.avaliar(e, todas).frac, 0);
});

test('simulação: despacho correto restabelece o poço e conta produção', () => {
  const s = S.novoEstado({ dificuldade: 'iniciante' });
  const k0 = S.kpis(s);
  assert.equal(k0.parados, 0);
  S.aplicarFalha(s, 'MSP-01', 'CORREIA');
  assert.equal(S.kpis(s).parados, 1);
  const ctrl = new Set(['pt', 'apr', 'loto', 'veic']);
  const d = S.despachar(s, 'MSP-01', 'GOE-1', ctrl);
  assert.ok(d.ok);
  const nunca = () => 1; // sem falhas aleatórias
  for (let i = 0; i < 24 * 60; i++) S.tick(s, 1, nunca);
  assert.equal(s.wells['MSP-01'].status, 'OP');
  assert.equal(S.kpis(s).despachosOk, 1);
  assert.ok(s.kpi.oleo > 300);
});

test('simulação: equipe errada gera horas improdutivas e revela a falha', () => {
  const s = S.novoEstado();
  S.aplicarFalha(s, 'MSP-07', 'SOBRECARGA');
  S.despachar(s, 'MSP-07', 'GOE-1', new Set(['pt', 'apr', 'loto', 'veic']));
  for (let i = 0; i < 600; i++) S.tick(s, 1, () => 1);
  assert.equal(s.wells['MSP-07'].revelada, true);
  assert.equal(s.wells['MSP-07'].status, 'PARADO');
  assert.ok(s.kpi.horasImprod > 0);
  assert.equal(s.teams['GOE-1'].status, 'LIVRE');
});

test('simulação: despacho sem PT/APR/LOTO é paralisado pelo SMS', () => {
  const s = S.novoEstado();
  S.aplicarFalha(s, 'MSP-01', 'CORREIA');
  S.despachar(s, 'MSP-01', 'GOE-1', new Set());
  for (let i = 0; i < 300; i++) S.tick(s, 1, () => 1);
  assert.ok(s.kpi.paralisacoes >= 1);
});

test('missão: setup vincula poço e efeito leva à intervenção e retorno', () => {
  const s = S.novoEstado();
  const m = MISSIONS.find((x) => x.id === 'M1');
  S.aplicarSetupMissao(s, m);
  assert.equal(s.wells['MSP-03'].missao, 'M1');
  assert.equal(S.despachar(s, 'MSP-03', 'SPT-01', new Set(['pt', 'apr', 'loto', 'veic'])).ok, false);
  S.aplicarEfeitoMissao(s, m, true);
  assert.equal(s.wells['MSP-03'].status, 'INTERVENCAO');
  for (let i = 0; i < 19 * 60; i++) S.tick(s, 1, () => 1);
  assert.equal(s.wells['MSP-03'].status, 'OP');
});

test('progressão por XP', () => {
  assert.equal(rankFor(0).nivel, 1);
  assert.equal(rankFor(800).nivel, 3);
  assert.equal(rankFor(99999).nivel, 5);
});
