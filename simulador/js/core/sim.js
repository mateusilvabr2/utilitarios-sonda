// Simulação do campo: produção, falhas aleatórias, despacho de equipes e indicadores.
// Lógica pura (sem DOM). Tempo em minutos de jogo.
import { fieldById } from '../data/fields.js';
import { FAILURES, TEAMS, failureById, CONTROLES_DESPACHO } from '../data/failures.js';
import { DIFICULDADES } from './progression.js';

export const DIA = 1440;
export const BBL_M3 = 0.158987;
const PRODUTORES = ['BM', 'BCP', 'BCS', 'GL'];
export const isProdutor = (w) => PRODUTORES.includes(w.tipo);

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function novoEstado({ nome = 'Supervisor', dificuldade = 'iniciante', campo = 'massape' } = {}) {
  const s = {
    v: 1,
    nome,
    dificuldade,
    xp: 0,
    score: 0,
    campo,
    t: 7 * 60, // dia 1, 07:00
    wells: {},
    teams: {},
    kpi: null,
    historico: [],
    log: [],
    missoes: {},
    missaoAtiva: null,
    checklistDia: 0,
  };
  iniciarCampo(s, campo);
  return s;
}

export function iniciarCampo(s, campoId) {
  const f = fieldById(campoId);
  s.campo = f.id;
  s.wells = {};
  for (const w of f.wells) {
    s.wells[w.id] = { status: w.tipo === 'COMP' ? 'COMPLETACAO' : 'OP', falha: null, desde: s.t, ate: null, missao: null, revelada: false, equipe: null, vazamento: false };
  }
  s.teams = {};
  for (const t of TEAMS) s.teams[t.id] = { status: 'LIVRE', poco: null, fase: null, ate: 0, inicio: 0, mobMin: 0, smsBloqueio: false };
  s.kpi = {
    oleo: 0, gas: 0, custo: 0, horasImprod: 0, interv: [], mob: [],
    acidentes: 0, paralisacoes: 0, desvios: 0, pts: 0, diasBase: 365, ultimoAcidente: s.t,
    despachosOk: 0, despachosErr: 0,
  };
  s.historico = [];
  s.missaoAtiva = null;
  snapshot(s);
}

export const field = (s) => fieldById(s.campo);
/** Ocorrência aguardando decisão do supervisor (sem equipe, sem missão e fora de intervenção). */
export const ocorrenciaAberta = (ws) => !!ws.falha && !ws.missao && !ws.equipe && ws.status !== 'INTERVENCAO';
export const wellDef = (s, id) => field(s).wells.find((w) => w.id === id);

export function log(s, tipo, txt) {
  s.log.unshift({ t: s.t, tipo, txt });
  if (s.log.length > 80) s.log.length = 80;
}

/** Fator de produção atual de um poço (0..1). */
export function fatorPoco(ws) {
  if (ws.status === 'INTERVENCAO' || ws.status === 'PARADO') return 0;
  if (ws.falha) return failureById(ws.falha)?.fator ?? 1;
  return 1;
}

export function producaoPoco(s, def) {
  const ws = s.wells[def.id];
  if (!isProdutor(def)) return { oleo: 0, gas: 0 };
  const oleo = def.potencial * fatorPoco(ws);
  return { oleo, gas: oleo * BBL_M3 * (def.rgo || 30) };
}

function snapshot(s) {
  const k = kpis(s);
  s.historico.push({ t: s.t, oleo: Math.round(k.oleo), gas: Math.round(k.gas) });
  if (s.historico.length > 72) s.historico.shift();
}

/** Aplica uma falha a um poço. */
export function aplicarFalha(s, wellId, falhaId, extra = {}) {
  const f = failureById(falhaId);
  const ws = s.wells[wellId];
  if (!f || !ws) return;
  ws.falha = f.id;
  ws.status = f.status;
  ws.desde = s.t;
  ws.revelada = false;
  ws.vazamento = !!extra.vazamento || f.id === 'VAZAMENTO';
  Object.assign(ws, extra.missao ? { missao: extra.missao } : {});
}

function restaurar(s, wellId) {
  const ws = s.wells[wellId];
  ws.status = 'OP'; ws.falha = null; ws.ate = null; ws.missao = null; ws.revelada = false; ws.equipe = null; ws.vazamento = false;
  ws.desde = s.t;
}

/** Avança a simulação em dt minutos. Retorna eventos para a interface. */
export function tick(s, dt, rng = Math.random) {
  const eventos = [];
  const f = field(s);
  const dif = DIFICULDADES[s.dificuldade] || DIFICULDADES.iniciante;
  const horaAntes = Math.floor(s.t / 60);
  const diaAntes = Math.floor(s.t / DIA);
  s.t += dt;

  // produção acumulada
  for (const def of f.wells) {
    const p = producaoPoco(s, def);
    s.kpi.oleo += (p.oleo * dt) / DIA;
    s.kpi.gas += (p.gas * dt) / DIA;
  }
  // custo fixo de operação do campo (R$/dia)
  s.kpi.custo += (18000 * dt) / DIA;

  // intervenções concluídas por tempo (missões)
  for (const def of f.wells) {
    const ws = s.wells[def.id];
    if (ws.status === 'INTERVENCAO' && ws.ate != null && s.t >= ws.ate && !ws.equipe) {
      restaurar(s, def.id);
      log(s, 'ok', `${def.id} retornou à produção após intervenção.`);
      eventos.push({ tipo: 'ok', txt: `${def.id} de volta à produção` });
    }
  }

  // equipes
  for (const team of TEAMS) {
    const ts = s.teams[team.id];
    if (ts.status === 'LIVRE') continue;
    s.kpi.custo += (team.custoH * dt) / 60;
    if (s.t < ts.ate) continue;
    const def = wellDef(s, ts.poco);
    const ws = s.wells[ts.poco];
    const falha = ws && failureById(ws.falha);
    if (ts.fase === 'MOB') {
      s.kpi.mob.push(ts.mobMin / 60);
      if (ts.smsBloqueio) {
        ts.smsBloqueio = false;
        ts.fase = 'SMS'; ts.ate = s.t + 90;
        s.kpi.paralisacoes++; s.kpi.desvios++; s.kpi.horasImprod += 1.5;
        s.score = Math.max(0, s.score - 150);
        log(s, 'sms', `${team.nome} no ${ts.poco}: atividade PARALISADA pela fiscalização de SMS — PT/APR/bloqueio não atendidos. +1,5 h improdutiva.`);
        eventos.push({ tipo: 'sms', txt: `Atividade paralisada no ${ts.poco}: controles de SMS ausentes` });
        continue;
      }
      ts.fase = 'CHEGOU';
    }
    if (ts.fase === 'SMS') ts.fase = 'CHEGOU';
    if (ts.fase === 'CHEGOU') {
      if (!falha) { // poço já recuperado por outro meio
        liberarEquipe(s, team.id);
        continue;
      }
      if (falha.equipe === team.tipo) {
        ts.fase = 'SERVICO'; ts.inicio = s.t; ts.ate = s.t + falha.reparoH * 60;
        ws.status = 'INTERVENCAO'; ws.equipe = team.id; ws.revelada = true;
        log(s, 'info', `${team.nome} iniciou intervenção no ${def.id}: ${falha.nome}.`);
      } else {
        ts.fase = 'DIAG'; ts.ate = s.t + 60;
        log(s, 'warn', `${team.nome} chegou ao ${def.id}, mas a falha está fora do seu escopo. Fazendo diagnóstico…`);
      }
      continue;
    }
    if (ts.fase === 'DIAG') {
      ws.revelada = true;
      s.kpi.horasImprod += (ts.mobMin + 60) / 60;
      s.kpi.despachosErr++;
      s.score = Math.max(0, s.score - 40);
      log(s, 'warn', `Diagnóstico no ${def.id}: ${falha.nome}. Requer equipe de ${nomeTipo(falha.equipe)}. Despacho incorreto gerou ${((ts.mobMin + 60) / 60).toFixed(1)} h improdutivas.`);
      eventos.push({ tipo: 'warn', txt: `${def.id}: requer ${nomeTipo(falha.equipe)}` });
      liberarEquipe(s, team.id);
      continue;
    }
    if (ts.fase === 'SERVICO') {
      s.kpi.custo += falha.custo;
      s.kpi.interv.push(falha.reparoH);
      s.kpi.despachosOk++;
      s.score += 100; s.xp += 25;
      log(s, 'ok', `${def.id} restabelecido por ${team.nome} (${falha.nome}). +25 XP`);
      eventos.push({ tipo: 'ok', txt: `${def.id} restabelecido (+25 XP)` });
      restaurar(s, def.id);
      liberarEquipe(s, team.id);
    }
  }

  // falhas aleatórias
  const produtores = f.wells.filter(isProdutor);
  const parados = produtores.filter((w) => s.wells[w.id].falha).length;
  const limite = Math.ceil(produtores.length * 0.35);
  const ativa = s.missaoAtiva != null;
  for (const def of produtores) {
    if (parados >= limite) break;
    const ws = s.wells[def.id];
    if (ws.falha || ws.status !== 'OP' || ws.missao) continue;
    if (rng() < (dif.taxaFalha * dt) / DIA * (ativa ? 0.5 : 1)) {
      const cands = FAILURES.filter((x) => x.tipos.includes(def.tipo) && x.id !== 'VAZAMENTO');
      const fx = cands[Math.floor(rng() * cands.length)];
      aplicarFalha(s, def.id, fx.id);
      log(s, 'alarme', `ALARME ${def.id} (${def.tipo}): ${fx.status === 'PARADO' ? 'poço parado' : 'anomalia de operação'}.`);
      eventos.push({ tipo: 'alarme', txt: `${def.id}: ${fx.status === 'PARADO' ? 'POÇO PARADO' : 'ALARME'}`, poco: def.id });
      break;
    }
  }

  if (Math.floor(s.t / 60) !== horaAntes) snapshot(s);
  if (Math.floor(s.t / DIA) !== diaAntes) eventos.push({ tipo: 'dia', txt: `Início do dia ${Math.floor(s.t / DIA) + 1}` });
  return eventos;
}

function liberarEquipe(s, teamId) {
  const ts = s.teams[teamId];
  const ws = s.wells[ts.poco];
  if (ws && ws.equipe === teamId) ws.equipe = null;
  Object.assign(ts, { status: 'LIVRE', poco: null, fase: null, ate: 0, mobMin: 0, smsBloqueio: false });
}

export const nomeTipo = (t) => ({ GOE: 'GOE', ELE: 'Manutenção Elétrica', ELV: 'Elevação', HO: 'Desparafinação', DUT: 'Dutos', SLK: 'Slickline', SONDA: 'Sonda' }[t] || t);

export function tempoMobilizacao(s, teamId, wellId) {
  const f = field(s);
  const team = TEAMS.find((t) => t.id === teamId);
  const def = wellDef(s, wellId);
  return Math.round(20 + dist(f.base, def) / 250 * 6 + (team.mobExtra || 0));
}

/**
 * Despacha uma equipe para um poço.
 * @param controles Set de ids de CONTROLES_DESPACHO confirmados pelo jogador.
 */
export function despachar(s, wellId, teamId, controles = new Set()) {
  const ws = s.wells[wellId];
  const ts = s.teams[teamId];
  const team = TEAMS.find((t) => t.id === teamId);
  if (!ws || !ts || !team) return { ok: false, msg: 'Poço ou equipe inválidos.' };
  if (ts.status !== 'LIVRE') return { ok: false, msg: `${team.nome} já está em atendimento.` };
  if (!ws.falha) return { ok: false, msg: 'O poço não tem ocorrência aberta.' };
  if (ws.missao) return { ok: false, msg: 'Este poço está vinculado a uma missão ativa. Conduza pela missão.' };
  if (ws.equipe || ws.status === 'INTERVENCAO') return { ok: false, msg: 'Já há equipe atuando neste poço.' };
  const faltando = CONTROLES_DESPACHO.filter((c) => c.critica && !controles.has(c.id));
  const mobMin = tempoMobilizacao(s, teamId, wellId);
  Object.assign(ts, { status: 'OCUPADA', poco: wellId, fase: 'MOB', ate: s.t + mobMin, inicio: s.t, mobMin, smsBloqueio: faltando.length > 0 });
  ws.equipe = teamId;
  if (faltando.length) s.kpi.desvios++;
  log(s, 'info', `${team.nome} despachada para ${wellId}. Mobilização estimada: ${(mobMin / 60).toFixed(1)} h.`);
  return { ok: true, mobMin, faltando };
}

export function registrarSeguranca(s, tipo, txt) {
  if (tipo === 'acidente') { s.kpi.acidentes++; s.kpi.ultimoAcidente = s.t; s.kpi.diasBase = 0; s.score = Math.max(0, s.score - 500); }
  if (tipo === 'paralisacao') { s.kpi.paralisacoes++; s.kpi.desvios++; s.score = Math.max(0, s.score - 100); }
  log(s, tipo === 'acidente' ? 'acidente' : 'sms', txt);
}

/** Indicadores consolidados do campo. */
export function kpis(s) {
  const f = field(s);
  let oleo = 0; let gas = 0; let potencial = 0; let operando = 0; let parados = 0; let alarmes = 0; let injecao = 0;
  for (const def of f.wells) {
    const ws = s.wells[def.id];
    if (!isProdutor(def)) { injecao += ws.status === 'OP' ? def.injecao || 0 : 0; continue; }
    const p = producaoPoco(s, def);
    oleo += p.oleo; gas += p.gas; potencial += def.potencial;
    if (ws.status === 'OP') operando++;
    else if (ws.status === 'ALARME') { operando++; alarmes++; } else parados++;
  }
  const livres = TEAMS.filter((t) => s.teams[t.id]?.status === 'LIVRE').length;
  const media = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const k = s.kpi;
  return {
    oleo, gas, potencial, injecao, operando, parados, alarmes,
    produtores: f.wells.filter(isProdutor).length,
    eficiencia: potencial ? oleo / potencial : 0,
    tempoInterv: media(k.interv),
    tempoMob: media(k.mob),
    disponibilidade: livres / TEAMS.length,
    custo: k.custo,
    custoBbl: k.oleo > 1 ? k.custo / k.oleo : 0,
    horasImprod: k.horasImprod,
    oleoAcum: k.oleo, gasAcum: k.gas,
    diasSemAcidente: k.diasBase + Math.floor((s.t - k.ultimoAcidente) / DIA),
    acidentes: k.acidentes, paralisacoes: k.paralisacoes, desvios: k.desvios,
    despachosOk: k.despachosOk, despachosErr: k.despachosErr,
  };
}

// ---------------------------------------------------------------------------
// Leituras SCADA simuladas por método de elevação.
const wobble = (t, seed, amp) => amp * Math.sin(t / 17 + seed) * Math.cos(t / 41 + seed * 1.7);

export function leituras(s, def) {
  const ws = s.wells[def.id];
  const falha = ws.falha;
  const fat = fatorPoco(ws);
  const parado = ws.status === 'PARADO' || ws.status === 'INTERVENCAO';
  const seed = def.x * 0.01 + def.z * 0.013;
  const w = (amp) => wobble(s.t, seed, amp);
  const r = (x, d = 0) => Number(x.toFixed(d));
  const liquido = def.potencial / Math.max(0.05, 1 - (def.bsw || 0.7));
  const L = [];
  L.push(['Status', ws.status === 'COMPLETACAO' ? 'Em completação — sonda SPT-01' : ws.status === 'OP' ? 'Operando' : ws.status === 'ALARME' ? 'Em alarme' : ws.status === 'INTERVENCAO' ? 'Em intervenção' : 'Parado']);
  if (isProdutor(def)) {
    L.push(['Óleo', `${r(def.potencial * fat, 1)} bbl/d`]);
    L.push(['Líquido / BSW', `${r(liquido * fat, 0)} bbl/d / ${Math.round((def.bsw || 0) * 100)}%`]);
    L.push(['Gás', `${Math.round(def.potencial * fat * BBL_M3 * (def.rgo || 30))} m³/d`]);
  }
  const pcab = parado ? 1.5 : falha === 'PARAFINA' ? 14 + w(1) : falha === 'VAZAMENTO' ? 1 : 6 + w(0.6);
  if (def.tipo === 'BM') {
    const parada = parado || falha === 'CORREIA' || falha === 'ENERGIA';
    L.push(['CPM / Curso', parada ? '0 / 86"' : `${falha === 'PANCADA' ? 9 : 7} cpm / 86"`]);
    const cmax = falha === 'HASTE' ? 3.1 : falha === 'PARAFINA' ? 15.8 : 11.2;
    L.push(['Carga máx. / mín. (haste polida)', parada && falha !== 'HASTE' ? '—' : `${r(cmax + w(0.3), 1)} / ${r(falha === 'HASTE' ? 2.6 : 4.1 + w(0.2), 1)} klbf`]);
    L.push(['Corrente pico (sobe/desce)', falha === 'ENERGIA' ? '0 / 0 A' : falha === 'CORREIA' ? '9 / 9 A (vazio)' : falha === 'DESBAL' ? `${r(42 + w(1))} / ${r(25 + w(1))} A` : `${r(31 + w(1))} / ${r(29 + w(1))} A`]);
  } else if (def.tipo === 'BCP') {
    const rpm = falha === 'ENERGIA' ? 0 : falha === 'CORREIA_BCP' ? 0 : 280;
    const tq = falha === 'HASTE' ? 110 : falha === 'PARAFINA' ? 930 : falha === 'ESTATOR' ? 430 : rpm ? 620 : 0;
    L.push(['Rotação', `${rpm} rpm`]);
    L.push(['Torque (haste polida)', `${r(tq + (tq ? w(15) : 0))} N·m (vazio: 100)`]);
    L.push(['Corrente do motor', `${falha === 'ENERGIA' ? 0 : falha === 'CORREIA_BCP' ? 7 : falha === 'HASTE' ? 17 : r(38 + w(1.5))} A`]);
  } else if (def.tipo === 'BCS') {
    const corr = parado ? 0 : falha === 'TEMP_BCS' ? 33 + w(5) : 43 + w(1.2);
    L.push(['Frequência (VSD)', parado ? '0 Hz' : '55 Hz']);
    L.push(['Corrente', `${r(corr)} A (nominal 42)`]);
    L.push(['Temperatura do motor', parado ? '—' : `${r(falha === 'TEMP_BCS' ? 152 + w(3) : 118 + w(2))} °C`]);
    L.push(['Pressão de intake (PIP)', parado ? '—' : `${r(falha === 'TEMP_BCS' ? 9 + w(1) : 38 + w(1.5))} kgf/cm²`]);
    if (falha === 'SOBRECARGA') L.push(['Último evento', 'Desarme por sobrecorrente']);
    if (falha === 'ISOLAMENTO') L.push(['Último evento', 'Desarme por fuga à terra']);
  } else if (def.tipo === 'GL') {
    const sem = falha === 'GAS_INJ';
    L.push(['Pressão de revestimento', sem ? '22 kgf/cm²' : falha === 'HEADING' ? `${r(80 + w(12))} kgf/cm² (oscilando)` : `${r(78 + w(1))} kgf/cm²`]);
    L.push(['Gás de injeção', sem ? '0 m³/d' : `${Math.round(12000 + w(300))} m³/d`]);
  } else if (def.tipo === 'INJ') {
    L.push(['Vazão de injeção', ws.status === 'OP' ? `${Math.round(def.injecao + w(5))} m³/d` : '0 m³/d']);
    L.push(['Pressão de injeção', `${r(95 + w(2))} kgf/cm²`]);
  }
  if (def.tipo === 'COMP') { L.push(['Profundidade', `${def.prof} m`], ['Barreiras', 'BOP testado + fluido de amortecimento']); return L; }
  if (def.tipo !== 'INJ') L.push(['Pressão na cabeça', `${r(pcab, 1)} kgf/cm²`]);
  return L;
}

// ---------------------------------------------------------------------------
// Integração com missões
export function aplicarSetupMissao(s, mission) {
  const f = field(s);
  for (const [chave, cfg] of Object.entries(mission.setup || {})) {
    const id = f.alvos[chave];
    if (!id || !s.wells[id]) continue;
    const ws = s.wells[id];
    if (ws.equipe) liberarEquipe(s, ws.equipe);
    aplicarFalha(s, id, cfg.falha, { vazamento: cfg.vazamento, missao: mission.id });
    ws.missao = mission.id;
  }
}

export function aplicarEfeitoMissao(s, mission, sucesso) {
  const f = field(s);
  for (const [chave] of Object.entries(mission.setup || {})) {
    const id = f.alvos[chave];
    if (id && s.wells[id]) s.wells[id].missao = null;
  }
  if (!sucesso) return;
  for (const [chave, cfg] of Object.entries(mission.conclusao?.efeito || {})) {
    const id = f.alvos[chave];
    const ws = id && s.wells[id];
    if (!ws) continue;
    if (!ws.falha) continue;
    s.kpi.interv.push(cfg.horas);
    const falha = failureById(ws.falha);
    if (falha) s.kpi.custo += falha.custo;
    ws.status = 'INTERVENCAO';
    ws.vazamento = false;
    ws.ate = s.t + cfg.horas * 60;
    ws.revelada = true;
  }
}

/** Cancela uma missão ativa: remove o vínculo mas mantém a falha no poço. */
export function liberarMissao(s, mission) {
  const f = field(s);
  for (const chave of Object.keys(mission.setup || {})) {
    const id = f.alvos[chave];
    if (id && s.wells[id]) s.wells[id].missao = null;
  }
  s.missaoAtiva = null;
}

export function fmtHora(t) {
  const d = Math.floor(t / DIA) + 1;
  const m = Math.floor(t % DIA);
  return { dia: d, hora: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` };
}
