// Motor de avaliação das missões (lógica pura, sem DOM — testável em Node).
import { TOOLS } from '../data/tools.js';

const SEVERIDADE = { paralisacao: 1, acidente: 2 };
const pior = (a, b) => ((SEVERIDADE[b] || 0) > (SEVERIDADE[a] || 0) ? b : a);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export const PENALIDADE_PARALISACAO = 50;

/** Substitui {chave} pelos valores do contexto. */
export function resolveText(str, ctx) {
  if (typeof str !== 'string') return str;
  return str.replace(/\{(\w+)\}/g, (m, k) => (ctx[k] !== undefined ? ctx[k] : m));
}

/** Contexto de textos da missão para um campo: {poco}, {BM}, {BCS}... */
export function missionContext(mission, field) {
  const ctx = { ...field.alvos, campo: field.nome, sonda: field.sonda, munck: field.munck };
  if (mission.alvo === 'sonda') ctx.poco = field.sonda;
  else if (mission.alvo === 'munck') ctx.poco = field.munck;
  else if (mission.alvo === 'base') ctx.poco = 'Base';
  else ctx.poco = field.alvos[mission.alvo];
  return ctx;
}

/** Destino físico (id de entidade do mundo 3D) de uma etapa "ir". */
export function destinoEtapa(etapa, mission, field) {
  const ctx = missionContext(mission, field);
  switch (etapa.alvo) {
    case 'poco': return { tipo: 'poco', id: ctx.poco };
    case 'sonda': return { tipo: 'sonda', id: field.sonda };
    case 'munck': return { tipo: 'munck', id: field.munck };
    case 'estacao': return { tipo: 'estacao', id: 'estacao' };
    case 'base': return { tipo: 'base', id: 'base' };
    case 'vazamento': return { tipo: 'vazamento', id: ctx.poco };
    default: return { tipo: 'poco', id: ctx.poco };
  }
}

/** Pontuação máxima de uma etapa (etapas sem decisão valem 0). */
export const pontosEtapa = (e) => (['ir', 'info'].includes(e.tipo) ? 0 : e.pontos || 100);

/**
 * Avalia a resposta de uma etapa.
 * @returns {{pontos:number,max:number,frac:number,nivel:string,risco:string|null,motivos:string[],detalhes:Array}}
 */
export function avaliar(etapa, resposta) {
  const max = pontosEtapa(etapa);
  const r = { pontos: 0, max, frac: 0, nivel: 'errado', risco: null, motivos: [], detalhes: [] };

  if (etapa.tipo === 'escolha') {
    const op = etapa.opcoes[resposta];
    etapa.opcoes.forEach((o, i) => r.detalhes.push({ t: o.t, exp: o.exp, status: o.ok === true ? 'ok' : (i === resposta ? 'erro' : 'neutro'), escolhida: i === resposta }));
    if (!op) { r.motivos.push('Nenhuma alternativa selecionada.'); return r; }
    r.frac = op.ok === true ? 1 : op.ok === 'parcial' ? 0.5 : 0;
    if (op.risco) { r.risco = op.risco; r.motivos.push(op.exp); }
  } else if (etapa.tipo === 'multipla') {
    const sel = new Set(resposta || []);
    const corretas = etapa.opcoes.filter((o) => o.ok).length || 1;
    let acertos = 0; let erros = 0;
    etapa.opcoes.forEach((o, i) => {
      const marcado = sel.has(i);
      let status = 'neutro';
      if (o.ok && marcado) { acertos++; status = 'ok'; }
      else if (o.ok && !marcado) {
        status = 'faltou';
        if (o.critica) { r.risco = pior(r.risco, 'paralisacao'); r.motivos.push(`Controle crítico omitido: ${o.t}`); }
      } else if (!o.ok && marcado) {
        erros++; status = 'erro';
        if (o.risco) { r.risco = pior(r.risco, o.risco); r.motivos.push(o.exp); }
      }
      r.detalhes.push({ t: o.t, exp: o.exp, status, escolhida: marcado });
    });
    r.frac = clamp01((acertos - erros) / corretas);
  } else if (etapa.tipo === 'ferramentas') {
    const sel = new Set(resposta || []);
    const req = etapa.requeridas;
    const uteis = new Set(etapa.uteis || []);
    const inad = etapa.inadequadas || {};
    let acertos = 0; let pen = 0;
    for (const id of req) {
      const ok = sel.has(id);
      if (ok) acertos++;
      r.detalhes.push({ id, status: ok ? 'ok' : 'faltou', exp: ok ? 'Necessária.' : 'Faltou: item necessário para a operação.' });
    }
    for (const id of sel) {
      if (req.includes(id)) continue;
      if (inad[id]) { pen += 1; r.detalhes.push({ id, status: 'erro', exp: inad[id] }); }
      else if (uteis.has(id)) r.detalhes.push({ id, status: 'neutro', exp: 'Útil/complementar — não penaliza.' });
      else { pen += 0.5; r.detalhes.push({ id, status: 'erro', exp: 'Não é necessária nesta operação (mobilização desnecessária).' }); }
    }
    r.frac = clamp01((acertos - pen) / req.length);
  } else if (etapa.tipo === 'sequencia') {
    const ordem = resposta || [];
    const n = etapa.itens.length;
    const pos = new Map(ordem.map((idx, p) => [idx, p]));
    let certos = 0; let total = 0;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      total++;
      if (pos.has(a) && pos.has(b) && pos.get(a) < pos.get(b)) certos++;
    }
    const frac = total ? certos / total : 0;
    r.frac = ordem.length === n ? clamp01(frac * 2 - 1) : 0;
    for (const [a, b, motivo] of etapa.restricoes || []) {
      if (!(pos.get(a) < pos.get(b))) { r.risco = pior(r.risco, 'paralisacao'); r.motivos.push(motivo); }
    }
    ordem.forEach((idx, p) => r.detalhes.push({ t: etapa.itens[idx], status: idx === p ? 'ok' : 'erro', posCorreta: idx + 1 }));
  } else if (etapa.tipo === 'alocacao') {
    const resp = resposta || {};
    let certos = 0;
    for (const l of etapa.linhas) {
      const rec = resp[l.id];
      const ok = (etapa.gabarito[l.id] || []).includes(rec);
      if (ok) certos++;
      const recurso = etapa.recursos.find((x) => x.id === rec);
      if (recurso?.invalido) { r.risco = pior(r.risco, 'paralisacao'); r.motivos.push(recurso.invalido); }
      r.detalhes.push({ id: l.id, t: l.t, status: ok ? 'ok' : 'erro', escolhido: recurso?.t || '—', exp: etapa.exp?.[l.id] || '' });
    }
    r.frac = certos / etapa.linhas.length;
  }

  r.pontos = Math.round(max * r.frac);
  r.nivel = r.frac >= 0.999 ? 'certo' : r.frac > 0 ? 'parcial' : 'errado';
  if (r.risco) r.nivel = r.risco;
  return r;
}

/** Cria a execução (estado transitório) de uma missão. */
export function novaExecucao(mission, field) {
  return {
    missionId: mission.id,
    ctx: missionContext(mission, field),
    etapa: 0,
    pontos: 0,
    max: mission.etapas.reduce((s, e) => s + pontosEtapa(e), 0),
    paralisacoes: 0,
    acidente: false,
    dicas: 0,
    descontoDicas: 0,
    resultados: [],
  };
}

/** Registra o resultado de uma etapa; retorna a ação seguinte: 'avancar' | 'repetir' | 'falhar'. */
export function registrar(exec, etapaIdx, res) {
  exec.resultados.push({ etapa: etapaIdx, ...res });
  if (res.risco === 'acidente') { exec.acidente = true; return 'falhar'; }
  if (res.risco === 'paralisacao') {
    exec.paralisacoes++;
    exec.pontos = Math.max(0, exec.pontos - PENALIDADE_PARALISACAO);
    return 'repetir';
  }
  exec.pontos += res.pontos;
  return 'avancar';
}

/** Consolida o resultado final. */
export function finalizar(exec, mission, dificuldade) {
  const bruto = Math.max(0, exec.pontos - exec.descontoDicas);
  const pct = exec.max ? clamp01(bruto / exec.max) : 1;
  const aprovado = !exec.acidente && pct >= 0.5;
  const estrelas = !aprovado ? 0 : pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : 1;
  const mult = dificuldade?.mult || 1;
  const xp = aprovado ? Math.round(mission.xp * (0.5 + pct / 2) * mult) : Math.round(mission.xp * 0.1);
  const score = aprovado ? Math.round(bruto * 10 * mult) : 0;
  return { pct, aprovado, estrelas, xp, score, paralisacoes: exec.paralisacoes, acidente: exec.acidente };
}

/** Lista de ids de ferramentas válidas (para validação de dados). */
export const TOOL_IDS = new Set(TOOLS.map((t) => t.id));
