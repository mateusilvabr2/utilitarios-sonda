// Painéis da interface: indicadores, poço/despacho, inventário, missões, mapa, central e menus.
import { MISSIONS, TIERS } from '../data/missions.js';
import { TOOLS, CATEGORIAS } from '../data/tools.js';
import { FIELDS } from '../data/fields.js';
import { METODOS } from '../data/equipment.js';
import { TEAMS, failureById, sintomasDe, CONTROLES_DESPACHO } from '../data/failures.js';
import { kpis, leituras, isProdutor, tempoMobilizacao, fmtHora, producaoPoco, nomeTipo } from '../core/sim.js';
import { RANKS, DIFICULDADES, rankFor, unlocked, rankProgress } from '../core/progression.js';
import { resolveText, missionContext } from '../core/engine.js';
import { esquemaPoco, tendencia } from './charts.js';
import { fichaFerramenta } from './missionView.js';
import { $, $$, esc, fmt, brl, abrirModal, fecharModal, ICON, estrelas, toast, bip } from './dom.js';

const STATUS_TXT = { OP: 'Operando', ALARME: 'Alarme', PARADO: 'Parado', INTERVENCAO: 'Intervenção', COMPLETACAO: 'Completação' };
const stBadge = (st) => `<span class="st st-${st}">${STATUS_TXT[st] || st}</span>`;

// ---------------------------------------------------------------------------
// Painel de indicadores
export function painel(app) {
  const s = app.s; const k = kpis(s); const f = app.field;
  const tiles = [
    ['Produção de óleo', `${fmt(k.oleo, 1)}`, 'bbl/d', `potencial ${fmt(k.potencial)} bbl/d`],
    ['Produção de gás', fmt(k.gas), 'm³/d', `injeção de água ${fmt(k.injecao)} m³/d`],
    ['Poços operando', `${k.operando}/${k.produtores}`, '', `${k.alarmes} em alarme`],
    ['Poços parados', k.parados, '', 'inclui intervenção', k.parados ? 'bad' : ''],
    ['Eficiência operacional', fmt(k.eficiencia * 100, 1), '%', 'produção / potencial', k.eficiencia < 0.85 ? 'warn' : 'ok'],
    ['Tempo médio de intervenção', fmt(k.tempoInterv, 1), 'h', `${k.despachosOk} atendimentos`],
    ['Tempo médio de mobilização', fmt(k.tempoMob, 1), 'h', 'base → poço'],
    ['Disponibilidade de equipes', fmt(k.disponibilidade * 100), '%', 'livres agora'],
    ['Custo operacional', brl(k.custo), '', `${k.custoBbl ? brl(k.custoBbl) + '/bbl' : '—'}`],
    ['Horas improdutivas', fmt(k.horasImprod, 1), 'h', `${k.despachosErr} despachos incorretos`, k.horasImprod > 4 ? 'warn' : ''],
    ['Dias sem acidente', k.diasSemAcidente, '', `${k.acidentes} acidentes simulados`, k.acidentes ? 'bad' : 'ok'],
    ['Paralisações / desvios', `${k.paralisacoes} / ${k.desvios}`, '', 'SMS', k.paralisacoes ? 'warn' : ''],
  ];
  const hist = s.historico.slice(-24);
  const linhas = f.wells.map((w) => {
    const ws = s.wells[w.id]; const p = producaoPoco(s, w);
    const falha = failureById(ws.falha);
    const team = ws.equipe ? TEAMS.find((t) => t.id === ws.equipe)?.nome : '';
    return `<tr data-poco="${w.id}"><td><b>${w.id}</b></td><td>${w.tipo}</td><td>${stBadge(ws.status)}</td><td class="num">${isProdutor(w) ? fmt(p.oleo, 1) : w.tipo === 'INJ' ? `${fmt(w.injecao)} m³/d` : '—'}</td>
      <td>${ws.missao ? `<span class="tag">Missão ${MISSIONS.find((m) => m.id === ws.missao)?.num}</span>` : falha ? esc(ws.revelada ? falha.nome : 'Ocorrência aberta') : ''}</td><td>${esc(team || '')}</td></tr>`;
  }).join('');
  const equipes = TEAMS.map((t) => {
    const ts = s.teams[t.id];
    const fase = { MOB: 'Mobilizando', CHEGOU: 'No local', SERVICO: 'Em serviço', DIAG: 'Diagnóstico', SMS: 'Paralisada (SMS)' }[ts.fase] || 'Disponível';
    const ate = ts.status !== 'LIVRE' ? ` · até ${fmtHora(ts.ate).hora}` : '';
    return `<li class="${ts.status === 'LIVRE' ? 'livre' : 'ocupada'}"><b>${esc(t.nome)}</b><span>${fase}${ts.poco ? ` — ${ts.poco}` : ''}${ate}</span></li>`;
  }).join('');
  const body = abrirModal({ titulo: 'Painel de Produção e Indicadores', sub: `${esc(f.nome)} · ${esc(f.area)}`, classe: 'modal-wide', html: `
    <div class="kpis">${tiles.map(([n, v, u, sub, cls = '']) => `<div class="kpi-tile ${cls}"><span>${n}</span><b>${v}<small>${u}</small></b><em>${sub}</em></div>`).join('')}</div>
    <div class="grid2">
      <section>${tendencia({ titulo: 'Produção de óleo do campo (bbl/d) — últimas 24 h', series: [{ nome: 'Óleo', cor: '#f97316', pontos: hist.length > 1 ? hist.map((h) => h.oleo) : [k.oleo, k.oleo] }] })}
        <h4>Equipes</h4><ul class="teams">${equipes}</ul></section>
      <section><h4>Poços — toque para abrir o painel SCADA</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Poço</th><th>Método</th><th>Status</th><th>Óleo bbl/d</th><th>Ocorrência</th><th>Equipe</th></tr></thead><tbody>${linhas}</tbody></table></div></section>
    </div>
    <h4>Registro de eventos</h4><ul class="log">${s.log.slice(0, 25).map((l) => `<li class="lg-${l.tipo}"><time>D${fmtHora(l.t).dia} ${fmtHora(l.t).hora}</time>${esc(l.txt)}</li>`).join('') || '<li>Sem eventos.</li>'}</ul>` });
  $$('[data-poco]', body).forEach((tr) => { tr.onclick = () => painelPoco(app, tr.dataset.poco, () => painel(app)); });
}

// ---------------------------------------------------------------------------
// Painel do poço (SCADA) + despacho de equipe
export function painelPoco(app, id, voltar = null) {
  const s = app.s; const w = app.field.wells.find((x) => x.id === id); const ws = s.wells[id];
  if (!w) return;
  const met = METODOS[w.tipo];
  const falha = failureById(ws.falha);
  const L = leituras(s, w);
  let ocorr = '';
  if (ws.missao) {
    const m = MISSIONS.find((x) => x.id === ws.missao);
    ocorr = `<div class="alert info">${ICON.missao}<div><b>Vinculado à Missão ${m.num} — ${esc(m.titulo)}</b><p>Conduza o atendimento pela missão ativa.</p></div></div>`;
  } else if (falha && ws.status !== 'INTERVENCAO') {
    const livres = TEAMS.filter((t) => s.teams[t.id].status === 'LIVRE');
    ocorr = `<div class="alert ${ws.status === 'PARADO' ? 'bad' : 'warn'}">${ICON.alerta}<div><b>Ocorrência ${ws.revelada ? `— ${esc(falha.nome)}` : 'em aberto'}</b><p>${esc(sintomasDe(falha, w.tipo))}</p>
      ${ws.revelada ? `<p class="muted">Diagnóstico: requer equipe de <b>${esc(nomeTipo(falha.equipe))}</b>.</p>` : ''}</div></div>
      ${ws.equipe ? `<p class="muted">${esc(TEAMS.find((t) => t.id === ws.equipe).nome)} já está a caminho/atuando.</p>` : `
      <form class="despacho" data-desp><h4>${ICON.caminhao} Despachar equipe</h4>
        <label>Equipe<select name="team">${livres.map((t) => `<option value="${t.id}">${esc(t.nome)} — ${esc(nomeTipo(t.tipo))}</option>`).join('')}</select></label>
        <p class="team-desc muted"></p>
        <fieldset><legend>Liberação da atividade (SMS)</legend>${CONTROLES_DESPACHO.map((c) => `<label class="chk-row"><input type="checkbox" name="c" value="${c.id}"> ${esc(c.texto)}</label>`).join('')}</fieldset>
        <div class="m-actions"><span class="mob muted"></span><button class="btn primary" ${livres.length ? '' : 'disabled'}>Despachar</button></div></form>`}`;
  } else if (ws.status === 'INTERVENCAO') {
    ocorr = `<div class="alert info">${ICON.equipe}<div><b>Em intervenção${falha ? ` — ${esc(falha.nome)}` : ''}</b><p>${ws.equipe ? esc(TEAMS.find((t) => t.id === ws.equipe).nome) : 'Equipe programada'} · retorno previsto: ${ws.ate ? `D${fmtHora(ws.ate).dia} ${fmtHora(ws.ate).hora}` : s.teams[ws.equipe] ? `D${fmtHora(s.teams[ws.equipe].ate).dia} ${fmtHora(s.teams[ws.equipe].ate).hora}` : '—'}</p></div></div>`;
  }
  const body = abrirModal({ titulo: `Poço ${w.id}`, sub: `${esc(met?.nome || 'Poço em completação')} · ${stBadge(ws.status)}`, classe: 'modal-wide', html: `
    <div class="poco-grid">
      <div>${w.tipo === 'COMP' ? esquemaPoco('INJ') : esquemaPoco(w.tipo)}</div>
      <div><table class="scada">${L.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}
        <tr><th>Profundidade (bomba/coluna)</th><td>${w.prof ? `${fmt(w.prof)} m` : '—'}</td></tr></table>
        ${ocorr}
        ${met ? `<details class="comp"><summary>Componentes e princípio — ${esc(met.sigla)}</summary><p>${esc(met.principio)}</p>
          <dl>${met.componentes.map(([n, d]) => `<dt>${esc(n)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>
          <p><b>Desafios típicos:</b> ${met.desafios.map(esc).join(' · ')}</p></details>` : ''}
        ${voltar ? '<div class="m-actions"><button class="btn ghost" data-voltar>← Voltar</button></div>' : ''}
      </div></div>` });
  if (voltar) $('[data-voltar]', body).onclick = voltar;
  const form = $('[data-desp]', body);
  if (form) {
    const atualiza = () => {
      const t = TEAMS.find((x) => x.id === form.team.value);
      if (!t) return;
      $('.team-desc', form).textContent = t.desc;
      $('.mob', form).textContent = `Mobilização estimada: ${(tempoMobilizacao(s, t.id, w.id) / 60).toFixed(1)} h · ${brl(t.custoH)}/h`;
    };
    form.team.onchange = atualiza; atualiza();
    form.onsubmit = (e) => {
      e.preventDefault();
      const ctrl = new Set($$('input[name=c]:checked', form).map((i) => i.value));
      const r = app.despachar(w.id, form.team.value, ctrl);
      if (!r.ok) { toast(r.msg, 'warn'); return; }
      if (r.faltando.length) toast(`Atenção: despacho sem ${r.faltando.map((c) => c.id.toUpperCase()).join(', ')} — a atividade será paralisada no local.`, 'sms', 6000);
      else toast(`${TEAMS.find((t) => t.id === form.team.value).nome} despachada para ${w.id}.`, 'ok');
      bip('ok');
      painelPoco(app, id, voltar);
    };
  }
}

// ---------------------------------------------------------------------------
export function inventario(app) {
  let filtro = 'todas'; let sel = null;
  const body = abrirModal({ titulo: 'Inventário de ferramentas e equipamentos', sub: 'Aplicação, limitações e riscos operacionais. Itens bloqueados liberam com a progressão.', classe: 'modal-wide', html: '<div data-inv></div>' });
  const desenhar = () => {
    const lista = TOOLS.filter((t) => filtro === 'todas' || t.cat === filtro);
    $('[data-inv]', body).innerHTML = `<div class="chips"><button class="chip ${filtro === 'todas' ? 'on' : ''}" data-f="todas">Todas</button>${Object.entries(CATEGORIAS).map(([k, v]) => `<button class="chip ${filtro === k ? 'on' : ''}" data-f="${k}">${esc(v)}</button>`).join('')}</div>
      <div class="inv-grid"><div class="tools big">${lista.map((t) => { const ok = unlocked(t.nivel, app.s.xp); return `<button class="tool ${ok ? '' : 'lock'} ${sel === t.id ? 'sel' : ''}" data-t="${t.id}">
        <span class="ti">${ok ? ICON.ferramenta : ICON.cadeado}</span><span class="tn">${esc(t.nome)}</span>${ok ? '' : `<small>${esc(RANKS[t.nivel - 1].titulo)}</small>`}</button>`; }).join('')}</div>
      <div class="inv-det">${sel ? fichaFerramenta(TOOLS.find((t) => t.id === sel)) : '<p class="muted">Selecione um item para ver a ficha técnica.</p>'}</div></div>`;
    $$('[data-f]', body).forEach((b) => { b.onclick = () => { filtro = b.dataset.f; desenhar(); }; });
    $$('[data-t]', body).forEach((b) => { b.onclick = () => { sel = b.dataset.t; desenhar(); }; });
  };
  desenhar();
}

// ---------------------------------------------------------------------------
export function missoes(app) {
  const s = app.s;
  const ativa = s.missaoAtiva;
  const cards = MISSIONS.slice().sort((a, b) => a.num - b.num).map((m) => {
    const ok = unlocked(m.nivel, s.xp);
    const reg = s.missoes[m.id];
    const ctx = missionContext(m, app.field);
    const T = (x) => resolveText(x, ctx);
    const eAtiva = ativa?.id === m.id;
    return `<article class="mcard ${ok ? '' : 'lock'} ${eAtiva ? 'ativa' : ''}">
      <header><span class="mnum">${String(m.num).padStart(2, '0')}</span><div><h3>${esc(m.titulo)}</h3>
        <span class="badge t${TIERS.indexOf(m.tier)}">${esc(m.tier)}</span><span class="badge ghost">${esc(m.metodo)}</span>${reg?.concluida ? estrelas(reg.estrelas) : ''}</div></header>
      <p>${esc(T(m.resumo))}</p>
      <footer>${!ok ? `<span class="muted">${ICON.cadeado} Requer ${esc(RANKS[m.nivel - 1].titulo)} (${RANKS[m.nivel - 1].xp} XP)</span>`
        : eAtiva ? `<button class="btn primary" data-retomar>Retomar</button><button class="btn ghost" data-abandonar>Abandonar</button>`
          : `<span class="muted">${m.xp} XP base${reg ? ` · melhor ${Math.round((reg.melhor || 0) * 100)}%` : ''}</span><button class="btn ${reg?.concluida ? 'ghost' : 'primary'}" data-iniciar="${m.id}" ${ativa ? 'disabled' : ''}>${reg?.concluida ? 'Jogar novamente' : 'Iniciar'}</button>`}</footer>
    </article>`;
  }).join('');
  const body = abrirModal({ titulo: 'Ordens de serviço — Missões', sub: `${esc(app.field.nome)} · ${Object.values(s.missoes).filter((x) => x.concluida).length}/${MISSIONS.length} concluídas`, classe: 'modal-wide', html: `<div class="mgrid">${cards}</div>` });
  $$('[data-iniciar]', body).forEach((b) => { b.onclick = () => { fecharModal(); app.iniciarMissao(b.dataset.iniciar); }; });
  $('[data-retomar]', body)?.addEventListener('click', () => { fecharModal(); app.retomarMissao(); });
  $('[data-abandonar]', body)?.addEventListener('click', () => { app.abandonarMissao(); missoes(app); });
}

// ---------------------------------------------------------------------------
export function ocorrencias(app) {
  const s = app.s; const f = app.field;
  const abertas = f.wells.filter((w) => s.wells[w.id].falha && s.wells[w.id].status !== 'INTERVENCAO');
  const body = abrirModal({ titulo: 'Ocorrências do campo', sub: 'Analise os sintomas e despache a equipe adequada.', classe: '', html: abertas.length ? `<ul class="ocorr">${abertas.map((w) => {
    const ws = s.wells[w.id]; const falha = failureById(ws.falha);
    return `<li data-poco="${w.id}"><div><b>${w.id}</b> <small>${w.tipo}</small> ${stBadge(ws.status)}${ws.missao ? ' <span class="tag">Missão</span>' : ''}</div><p>${esc(sintomasDe(falha, w.tipo))}</p></li>`;
  }).join('')}</ul>` : '<p class="muted">Nenhuma ocorrência aberta. Bom trabalho!</p>' });
  $$('[data-poco]', body).forEach((li) => { li.onclick = () => painelPoco(app, li.dataset.poco, () => ocorrencias(app)); });
}

// ---------------------------------------------------------------------------
// Mapa do campo com deslocamento por viatura
export function mapa(app) {
  const body = abrirModal({ titulo: 'Mapa do campo', sub: 'Toque em um local para ver detalhes ou deslocar-se de viatura.', classe: 'modal-wide', html: `
    <div class="mapa-wrap"><canvas class="mapa-cv" width="900" height="900"></canvas><div class="mapa-side"><div data-sel><p class="muted">Selecione um poço ou instalação no mapa.</p></div>
    <div class="legenda"><span><i style="background:#34d399"></i>Operando</span><span><i style="background:#fbbf24"></i>Alarme</span><span><i style="background:#ef4444"></i>Parado</span><span><i style="background:#38bdf8"></i>Intervenção</span>
    <span><i style="background:#111"></i>Linha de óleo</span><span><i style="background:#facc15"></i>Gás de injeção</span><span><i style="background:#2f9e57"></i>Água de injeção</span></div></div></div>` });
  const cv = $('.mapa-cv', body);
  const locais = desenharMapa(cv, app, { grande: true });
  cv.onclick = (e) => {
    const r = cv.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * cv.width; const y = ((e.clientY - r.top) / r.height) * cv.height;
    let best = null; let bd = 40;
    for (const l of locais) { const d = Math.hypot(l.px - x, l.py - y); if (d < bd) { bd = d; best = l; } }
    if (!best) return;
    const p = app.player.posicaoAtual;
    const dist = Math.hypot(best.x - p.x, best.z - p.z);
    const min = Math.round(dist / 500 * 1.0 + 3); // ~30 km/h
    $('[data-sel]', body).innerHTML = `<h3>${esc(best.nome)}</h3><p class="muted">Distância: ${fmt(dist)} m · deslocamento de viatura ≈ ${min} min (jogo)</p>
      <div class="m-actions col">${best.poco ? '<button class="btn ghost" data-ver>Abrir painel SCADA</button>' : ''}<button class="btn primary" data-ir>Deslocar de viatura</button></div>`;
    $('[data-ir]', body).onclick = () => { fecharModal(); app.viajar(best.x, best.z, min); };
    $('[data-ver]', body)?.addEventListener('click', () => painelPoco(app, best.poco, () => mapa(app)));
  };
}

/** Desenha o mapa (minimapa ou mapa grande). Retorna locais clicáveis. */
export function desenharMapa(cv, app, { grande = false, alvo = null } = {}) {
  const c = cv.getContext('2d'); const f = app.field; const s = app.s;
  const W = cv.width; const H = cv.height;
  const ext = 320; const esc2 = (W / 2) / ext;
  const P = (x, z) => [W / 2 + x * esc2, H / 2 + z * esc2];
  c.fillStyle = '#1d2418'; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = 1;
  for (let g = -300; g <= 300; g += 50) { const [a] = P(g, 0); const [, b] = P(0, g); c.beginPath(); c.moveTo(a, 0); c.lineTo(a, H); c.stroke(); c.beginPath(); c.moveTo(0, b); c.lineTo(W, b); c.stroke(); }
  // estradas
  c.strokeStyle = '#a3845c'; c.lineWidth = Math.max(2, 6 * esc2); c.lineCap = 'round';
  const est = f.estacao; const base = f.base;
  const seg = (a, b) => { const [x1, y1] = P(a.x, a.z); const [x2, y2] = P(b.x, b.z); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  seg(base, est); f.wells.forEach((w) => seg(est, w));
  if (grande) {
    c.lineWidth = 1.5;
    f.wells.forEach((w) => { if (w.tipo === 'COMP') return; c.strokeStyle = w.tipo === 'INJ' ? '#2f9e57' : '#111'; const [x1, y1] = P(w.x, w.z); const [x2, y2] = P(est.x - 16, est.z - 11); c.beginPath(); c.moveTo(x1 + 4, y1 + 4); c.lineTo(x2, y2); c.stroke();
      if (w.tipo === 'GL') { c.strokeStyle = '#facc15'; c.beginPath(); c.moveTo(x1 - 3, y1 - 3); c.lineTo(x2 - 3, y2 - 3); c.stroke(); } });
  }
  // instalações
  const rect = (o, w, h, cor, txt) => { const [x, y] = P(o.x, o.z); c.fillStyle = cor; c.fillRect(x - (w * esc2) / 2, y - (h * esc2) / 2, w * esc2, h * esc2); if (grande && txt) { c.fillStyle = '#f1f5f9'; c.font = '600 20px Inter, system-ui'; c.textAlign = 'center'; c.fillText(txt, x, y - (h * esc2) / 2 - 8); } };
  rect(est, 56, 40, '#475569', 'Estação coletora');
  rect(base, 70, 46, '#6b5f4f', 'Base operacional');
  const locais = [{ nome: 'Estação coletora', x: est.x, z: est.z + 24, ...xy(P(est.x, est.z)) }, { nome: 'Base operacional', x: base.x - 22, z: base.z + 2, ...xy(P(base.x, base.z)) }];
  const cores = { OP: '#34d399', ALARME: '#fbbf24', PARADO: '#ef4444', INTERVENCAO: '#38bdf8', COMPLETACAO: '#38bdf8' };
  for (const w of f.wells) {
    const ws = s.wells[w.id]; const [x, y] = P(w.x, w.z);
    const r = grande ? 11 : 4.2;
    c.fillStyle = cores[ws.status] || '#fff';
    c.beginPath(); if (w.tipo === 'INJ') { c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); } else c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    if (ws.missao) { c.strokeStyle = '#f97316'; c.lineWidth = grande ? 4 : 2; c.beginPath(); c.arc(x, y, r + (grande ? 6 : 3), 0, Math.PI * 2); c.stroke(); }
    if (grande) { c.fillStyle = '#f1f5f9'; c.font = '600 18px Inter, system-ui'; c.textAlign = 'center'; c.fillText(`${w.id} · ${w.tipo}`, x, y - 18); }
    locais.push({ nome: `Poço ${w.id} (${w.tipo})`, poco: w.id, x: w.x + 7, z: w.z + 7, px: x, py: y });
  }
  if (alvo) { const [x, y] = P(alvo.x, alvo.z); c.strokeStyle = '#f97316'; c.lineWidth = grande ? 4 : 2.5; c.beginPath(); c.arc(x, y, grande ? 22 : 9, 0, Math.PI * 2); c.stroke(); }
  // jogador
  const p = app.player.posicaoAtual; const [px, py] = P(p.x, p.z);
  const yaw = app.player.naViatura ? app.player.carroH + Math.PI / 2 : app.player.heading;
  c.save(); c.translate(px, py); c.rotate(-yaw + Math.PI);
  c.fillStyle = '#f97316'; c.strokeStyle = '#fff'; c.lineWidth = grande ? 3 : 1.5;
  const k = grande ? 2.4 : 1;
  c.beginPath(); c.moveTo(0, -9 * k); c.lineTo(6 * k, 7 * k); c.lineTo(0, 3 * k); c.lineTo(-6 * k, 7 * k); c.closePath(); c.fill(); c.stroke();
  c.restore();
  return locais;
}
const xy = ([px, py]) => ({ px, py });

// ---------------------------------------------------------------------------
// Central de operações (base)
export function central(app) {
  const s = app.s; const r = rankProgress(s.xp);
  const campos = FIELDS.map((f) => {
    const ok = unlocked(f.nivel, s.xp);
    return `<li class="${f.id === s.campo ? 'atual' : ''} ${ok ? '' : 'lock'}"><div><b>${esc(f.nome)}</b><small>${esc(f.area)}</small><p>${esc(f.descricao)}</p>
      <small>${f.wells.filter(isProdutor).length} produtores · ${f.wells.filter((w) => w.tipo === 'INJ').length} injetores</small></div>
      ${f.id === s.campo ? '<span class="tag">Atual</span>' : ok ? `<button class="btn ghost" data-campo="${f.id}">Assumir</button>` : `<span class="muted">${ICON.cadeado} ${esc(RANKS[f.nivel - 1].titulo)}</span>`}</li>`;
  }).join('');
  const body = abrirModal({ titulo: 'Central de Operações', sub: `${esc(s.nome)} · ${esc(r.atual.titulo)}`, classe: 'modal-wide', html: `
    <div class="central">
      <div class="hub">
        <button class="hub-btn" data-a="missoes">${ICON.missao}<b>Missões</b><span>Ordens de serviço</span></button>
        <button class="hub-btn" data-a="ocorr">${ICON.alerta}<b>Ocorrências</b><span>Poços parados / alarmes</span></button>
        <button class="hub-btn" data-a="painel">${ICON.painel}<b>Indicadores</b><span>Produção, custos e SMS</span></button>
        <button class="hub-btn" data-a="inv">${ICON.ferramenta}<b>Inventário</b><span>Ferramentas e equipamentos</span></button>
        <button class="hub-btn" data-a="turno">${ICON.relogio}<b>Relatório do turno</b><span>Desempenho consolidado</span></button>
        <button class="hub-btn" data-a="carreira">${ICON.escudo}<b>Carreira</b><span>Progressão e desbloqueios</span></button>
      </div>
      <h4>Áreas operacionais</h4><ul class="campos">${campos}</ul>
    </div>` });
  const acoes = { missoes: () => missoes(app), ocorr: () => ocorrencias(app), painel: () => painel(app), inv: () => inventario(app), turno: () => relatorioTurno(app), carreira: () => carreira(app) };
  $$('[data-a]', body).forEach((b) => { b.onclick = acoes[b.dataset.a]; });
  $$('[data-campo]', body).forEach((b) => { b.onclick = () => { if (s.missaoAtiva) { toast('Conclua ou abandone a missão ativa antes de trocar de área.', 'warn'); return; } fecharModal(); app.trocarCampo(b.dataset.campo); }; });
}

export function carreira(app) {
  const s = app.s; const r = rankProgress(s.xp);
  abrirModal({ titulo: 'Carreira e progressão', sub: `${fmt(s.xp)} XP · pontuação ${fmt(s.score)}`, html: `
    <div class="xpbar big"><i style="width:${Math.round(r.frac * 100)}%"></i></div>
    <p class="muted">${r.prox ? `Faltam ${fmt(r.prox.xp - s.xp)} XP para ${esc(r.prox.titulo)}.` : 'Nível máximo atingido.'}</p>
    <ol class="ranks">${RANKS.map((k) => `<li class="${s.xp >= k.xp ? 'on' : ''}"><b>${esc(k.titulo)}</b><small>${k.xp} XP</small>
      <p>${[...MISSIONS.filter((m) => m.nivel === k.nivel).map((m) => `Missão ${m.num}`), ...FIELDS.filter((f) => f.nivel === k.nivel).map((f) => f.nome), ...TOOLS.filter((t) => t.nivel === k.nivel && k.nivel > 1).map((t) => t.nome)].join(' · ') || '—'}</p></li>`).join('')}</ol>` });
}

export function relatorioTurno(app) {
  const s = app.s; const k = kpis(s); const { dia, hora } = fmtHora(s.t);
  const concl = Object.entries(s.missoes).filter(([, v]) => v.concluida);
  abrirModal({ titulo: 'Relatório de desempenho do turno', sub: `${esc(app.field.nome)} · Dia ${dia}, ${hora}`, html: `
    <div class="rel-grid">
      <div><span>Óleo acumulado</span><b>${fmt(k.oleoAcum, 1)} bbl</b></div><div><span>Gás acumulado</span><b>${fmt(k.gasAcum)} m³</b></div>
      <div><span>Eficiência atual</span><b>${fmt(k.eficiencia * 100, 1)}%</b></div><div><span>Custo acumulado</span><b>${brl(k.custo)}</b></div>
      <div><span>Custo por barril</span><b>${k.custoBbl ? brl(k.custoBbl) : '—'}</b></div><div><span>Horas improdutivas</span><b>${fmt(k.horasImprod, 1)} h</b></div>
      <div><span>Atendimentos corretos</span><b>${k.despachosOk}</b></div><div><span>Despachos incorretos</span><b class="${k.despachosErr ? 'bad' : ''}">${k.despachosErr}</b></div>
      <div><span>Dias sem acidente</span><b>${k.diasSemAcidente}</b></div><div><span>Paralisações / desvios</span><b>${k.paralisacoes} / ${k.desvios}</b></div>
      <div><span>Missões concluídas</span><b>${concl.length}/${MISSIONS.length}</b></div><div><span>Pontuação</span><b>${fmt(s.score)}</b></div>
    </div>
    <h4>Missões</h4><ul class="rel-erros">${MISSIONS.map((m) => { const r = s.missoes[m.id]; return `<li>${String(m.num).padStart(2, '0')} · ${esc(m.titulo)} — ${r?.concluida ? `${estrelas(r.estrelas)} ${Math.round(r.melhor * 100)}%` : r ? 'tentada' : 'pendente'}</li>`; }).join('')}</ul>` });
}

// ---------------------------------------------------------------------------
export function checklistVeicular(app, ok) {
  const itens = ['Pneus (sulco acima do TWI) e estepe', 'Freios e freio de estacionamento', 'Faróis, lanternas, setas e giroflex', 'Cinto de segurança de todos os ocupantes', 'Extintor e triângulo dentro da validade', 'Documentação (CRLV) e habilitação para o veículo'];
  const body = abrirModal({ titulo: 'Checklist pré-uso — Viatura PK-01', sub: 'Inspeção diária obrigatória antes de dirigir.', html: `
    <ul class="chk-list">${itens.map((t, i) => `<li><label class="chk-row"><input type="checkbox" data-i="${i}"> ${esc(t)}</label></li>`).join('')}</ul>
    <p class="muted">Velocidade máxima nas estradas do campo: <b>40 km/h</b>. Sempre engatar a ré com o caminho livre.</p>
    <div class="m-actions"><button class="btn primary" data-ok disabled>Checklist aprovado — entrar</button></div>` });
  const btn = $('[data-ok]', body);
  $$('input', body).forEach((i) => { i.onchange = () => { btn.disabled = $$('input', body).some((x) => !x.checked); }; });
  btn.onclick = () => { fecharModal(); ok(); };
}

export function ajuda(voltar) {
  const body = abrirModal({ titulo: 'Como jogar', classe: 'modal-wide', html: `
    <div class="grid2"><section>
      <h4>Objetivo</h4><p>Você é o Supervisor de Operações de Produção de um campo terrestre maduro. Mantenha os poços produzindo, conduza as missões (ordens de serviço) com decisões tecnicamente corretas e <b>nunca</b> abra mão da segurança.</p>
      <h4>Controles</h4><ul class="keys">
        <li><kbd>W A S D</kbd>/<kbd>setas</kbd> mover · <kbd>Shift</kbd> correr</li>
        <li><kbd>E</kbd>/<kbd>Enter</kbd> interagir · <kbd>F</kbd> entrar/sair da viatura</li>
        <li>Arrastar o mouse: girar câmera · roda: zoom · <kbd>Q</kbd>/<kbd>R</kbd> girar</li>
        <li><kbd>J</kbd> missões · <kbd>P</kbd> painel · <kbd>I</kbd> inventário · <kbd>M</kbd> mapa · <kbd>O</kbd> ocorrências · <kbd>Esc</kbd> menu</li>
        <li>Celular: joystick à esquerda, arraste a tela para girar, pinça para zoom, botão laranja para interagir.</li></ul>
    </section><section>
      <h4>Como funciona</h4><ul>
        <li><b>Missões</b>: aceite na Central (base) ou pelo botão Missões. Desloque-se até o local indicado pelo marcador laranja e tome as decisões.</li>
        <li><b>Ocorrências aleatórias</b>: poços param ou entram em alarme. Leia os sintomas no painel SCADA e despache a equipe certa (GOE, Elétrica, Elevação, Hot oil, Dutos, Slickline ou Sonda).</li>
        <li><b>SMS</b>: todo despacho exige PT, APR, bloqueio (LOTO) e checklist veicular. Sem eles, a atividade é paralisada. Decisões inseguras nas missões geram paralisação ou acidente simulado.</li>
        <li><b>Indicadores</b>: produção, eficiência, custos, horas improdutivas e segurança refletem suas decisões.</li>
        <li><b>Progressão</b>: ganhe XP para ser promovido e desbloquear missões, ferramentas e novas áreas (Sapucaia, Candeal).</li>
      </ul>
      <p class="aviso">Simulador educacional. Campos e poços são fictícios. As referências a normas são indicativas e não substituem padrões, procedimentos e documentos oficiais da empresa e dos fabricantes.</p>
    </section></div>${voltar ? '<div class="m-actions"><button class="btn primary" data-v>Voltar</button></div>' : ''}` });
  if (voltar) $('[data-v]', body).onclick = voltar;
}

export function menuPausa(app) {
  const body = abrirModal({ titulo: 'Menu', html: `<div class="m-actions col">
    <button class="btn primary" data-a="cont">Continuar</button>
    <button class="btn ghost" data-a="central">Central de operações</button>
    <button class="btn ghost" data-a="ajuda">Como jogar</button>
    <button class="btn ghost" data-a="som">Som: ${app.somLigado() ? 'ligado' : 'desligado'}</button>
    <button class="btn ghost" data-a="salvar">Salvar agora</button>
    <button class="btn ghost danger" data-a="sair">Sair para o menu inicial</button></div>` });
  const a = {
    cont: () => fecharModal(), central: () => central(app), ajuda: () => ajuda(() => menuPausa(app)),
    som: () => { app.alternarSom(); menuPausa(app); }, salvar: () => { app.salvar(); toast('Jogo salvo.', 'ok'); },
    sair: () => { app.salvar(); fecharModal(); app.voltarMenu(); },
  };
  $$('[data-a]', body).forEach((b) => { b.onclick = a[b.dataset.a]; });
}

export { DIFICULDADES };
