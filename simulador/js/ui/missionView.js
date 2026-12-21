// Execução das missões na interface: etapas, decisões, feedback técnico e consequências.
import { missionById } from '../data/missions.js';
import { TOOLS, toolById, CATEGORIAS } from '../data/tools.js';
import { avaliar, registrar, finalizar, resolveText, pontosEtapa } from '../core/engine.js';
import { unlocked } from '../core/progression.js';
import { grafico, esquemaPoco } from './charts.js';
import { $, $$, esc, abrirModal, fecharModal, embaralhar, bip, ICON, estrelas, fmt } from './dom.js';

const LETRAS = 'ABCDEFGH';
const ROTULO_NIVEL = {
  certo: ['Correto', 'ok'], parcial: ['Parcialmente correto', 'warn'], errado: ['Incorreto', 'bad'],
  paralisacao: ['ATIVIDADE PARALISADA', 'bad'], acidente: ['ACIDENTE SIMULADO', 'bad'],
};
let timer = null;
const pararTimer = () => { if (timer) clearInterval(timer); timer = null; };

export function abrirEtapaAtual(app) {
  pararTimer();
  const ativa = app.s.missaoAtiva;
  if (!ativa) return;
  const m = missionById(ativa.id);
  const ex = ativa.exec;
  if (ex.etapa >= m.etapas.length) return concluir(app, m);
  const e = m.etapas[ex.etapa];
  if (e.tipo === 'ir') { fecharModal(); app.atualizarObjetivo(); return; }
  const T = (s) => resolveText(s, ex.ctx);
  const decisoes = m.etapas.filter((x) => pontosEtapa(x) > 0);
  const nDec = m.etapas.slice(0, ex.etapa + 1).filter((x) => pontosEtapa(x) > 0).length;
  const cab = `<div class="m-step-head"><span class="badge">${esc(m.tier)}</span>
    <span class="m-prog">${e.tipo === 'info' ? 'Briefing' : `Decisão ${nDec} de ${decisoes.length}`}</span>
    <span class="m-pts">${fmt(ex.pontos)} / ${fmt(ex.max)} pts</span>
    ${pontosEtapa(e) && app.dif.timer ? '<span class="m-timer" id="m-timer"></span>' : ''}</div>`;
  const body = abrirModal({ titulo: `Missão ${m.num} — ${m.titulo}`, sub: esc(T(m.resumo)), classe: 'modal-missao', html: cab + '<div id="m-conteudo"></div>' });
  const alvo = $('#m-conteudo', body);
  const render = { info: rInfo, escolha: rEscolha, multipla: rMultipla, ferramentas: rFerramentas, sequencia: rSequencia, alocacao: rAlocacao }[e.tipo];
  render(app, m, e, alvo, T);
}

// ---------------------------------------------------------------------------
function rInfo(app, m, e, el, T) {
  const dados = (e.dados || []).map(([k, v, d]) => `<tr class="${d ? 'destaque' : ''}"><th>${esc(T(k))}</th><td>${esc(T(v))}</td></tr>`).join('');
  el.innerHTML = `<div class="m-info ${e.esquema ? 'com-esquema' : ''}">
      <div><h3>${esc(T(e.titulo || 'Briefing'))}</h3><p>${esc(T(e.texto || ''))}</p>
      ${dados ? `<table class="scada">${dados}</table>` : ''}${grafico(e.grafico, T)}</div>
      ${e.esquema ? `<div>${esquemaPoco(e.esquema, e.destaque)}</div>` : ''}
    </div>
    <div class="m-actions"><button class="btn primary" data-ok>Continuar</button></div>`;
  $('[data-ok]', el).onclick = () => { app.s.missaoAtiva.exec.etapa++; app.salvar(); abrirEtapaAtual(app); };
}

function rodapeDecisao(app, e, el, enviar) {
  const ex = app.s.missaoAtiva.exec;
  const dica = e.dica && app.dif.dicas;
  const custo = Math.round(pontosEtapa(e) * app.dif.dicaCusto);
  const html = `<div class="m-dica" hidden></div><div class="m-actions">
    ${dica ? `<button class="btn ghost" data-dica>${ICON.info} Dica${custo ? ` (−${custo} pts)` : ''}</button>` : ''}
    <button class="btn primary" data-enviar>Confirmar decisão</button></div>`;
  el.insertAdjacentHTML('beforeend', html);
  if (dica) {
    $('[data-dica]', el).onclick = (ev) => {
      ex.dicas++; ex.descontoDicas += custo;
      const d = $('.m-dica', el); d.hidden = false; d.innerHTML = `${ICON.info}<span>${esc(e.dica)}</span>`;
      ev.currentTarget.remove();
    };
  }
  $('[data-enviar]', el).onclick = enviar;
  if (app.dif.timer && pontosEtapa(e)) {
    let resta = app.dif.timer;
    const tEl = $('#m-timer');
    const tick = () => { if (tEl) { tEl.textContent = `${resta}s`; tEl.classList.toggle('urg', resta <= 15); } };
    tick();
    timer = setInterval(() => { resta--; tick(); if (resta <= 0) { pararTimer(); enviar(true); } }, 1000);
  }
}

function rEscolha(app, m, e, el, T) {
  const ordem = embaralhar(e.opcoes.length, m.id + e.pergunta);
  let sel = null;
  el.innerHTML = `<h3 class="m-perg">${esc(T(e.pergunta))}</h3>${grafico(e.grafico, T)}
    <div class="opcoes">${ordem.map((i, k) => `<button class="opcao" data-i="${i}"><b>${LETRAS[k]}</b><span>${esc(T(e.opcoes[i].t))}</span></button>`).join('')}</div>`;
  $$('.opcao', el).forEach((b) => { b.onclick = () => { $$('.opcao', el).forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); sel = Number(b.dataset.i); bip('clique'); }; });
  rodapeDecisao(app, e, el, (auto) => {
    if (sel == null && !auto) { pulsar(el); return; }
    submeter(app, m, e, sel, T, ordem);
  });
}

function rMultipla(app, m, e, el, T) {
  const ordem = embaralhar(e.opcoes.length, m.id + e.pergunta);
  const sel = new Set();
  el.innerHTML = `<h3 class="m-perg">${esc(T(e.pergunta))}</h3><p class="m-hint">Marque todas as alternativas aplicáveis.</p>
    <div class="opcoes multi">${ordem.map((i) => `<button class="opcao" data-i="${i}"><b class="chk">${ICON.ok}</b><span>${esc(T(e.opcoes[i].t))}</span></button>`).join('')}</div>`;
  $$('.opcao', el).forEach((b) => { b.onclick = () => { const i = Number(b.dataset.i); if (sel.has(i)) sel.delete(i); else sel.add(i); b.classList.toggle('sel'); bip('clique'); }; });
  rodapeDecisao(app, e, el, () => submeter(app, m, e, [...sel], T, ordem));
}

function rFerramentas(app, m, e, el, T) {
  const sel = new Set();
  const disp = TOOLS.filter((t) => unlocked(t.nivel, app.s.xp));
  const cats = Object.keys(CATEGORIAS).filter((c) => disp.some((t) => t.cat === c));
  el.innerHTML = `<h3 class="m-perg">${esc(T(e.pergunta))}</h3><p class="m-hint">Toque para selecionar. Use <b>ⓘ</b> para ver aplicação, limitações e riscos. Itens desnecessários penalizam.</p>
    <div class="m-sel-count">Selecionadas: <b>0</b></div>
    ${cats.map((c) => `<h4 class="cat">${esc(CATEGORIAS[c])}</h4><div class="tools">${disp.filter((t) => t.cat === c).map((t) => `
      <div class="tool" data-id="${t.id}" role="button" tabindex="0"><span class="ti">${ICON.ferramenta}</span><span class="tn">${esc(t.nome)}</span><button class="tinfo" data-info="${t.id}" aria-label="Detalhes">ⓘ</button></div>`).join('')}</div>`).join('')}
    <div class="tool-det" hidden></div>`;
  const det = $('.tool-det', el);
  $$('.tool', el).forEach((b) => {
    b.onclick = (ev) => {
      if (ev.target.closest('[data-info]')) return;
      const id = b.dataset.id; if (sel.has(id)) sel.delete(id); else sel.add(id);
      b.classList.toggle('sel'); $('.m-sel-count b', el).textContent = sel.size; bip('clique');
    };
  });
  $$('[data-info]', el).forEach((b) => { b.onclick = () => { const t = toolById(b.dataset.info); det.hidden = false; det.innerHTML = fichaFerramenta(t); det.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }; });
  rodapeDecisao(app, e, el, () => submeter(app, m, e, [...sel], T));
}

export function fichaFerramenta(t) {
  return `<div class="ficha"><h4>${esc(t.nome)} <small>${esc(CATEGORIAS[t.cat])}</small></h4>
    <dl><dt>Aplicação</dt><dd>${esc(t.aplicacao)}</dd><dt>Limitações</dt><dd>${esc(t.limitacoes)}</dd><dt class="r">Riscos operacionais</dt><dd>${esc(t.riscos)}</dd></dl></div>`;
}

function rSequencia(app, m, e, el, T) {
  const ordem = embaralhar(e.itens.length, m.id + e.pergunta);
  const seq = [];
  el.innerHTML = `<h3 class="m-perg">${esc(T(e.pergunta))}</h3><p class="m-hint">Toque nas etapas na ordem em que devem ser executadas.</p>
    <div class="seq-wrap"><div><h4>Etapas disponíveis</h4><div class="seq-pool"></div></div>
    <div><h4>Sua sequência <button class="btn tiny ghost" data-limpar>Limpar</button></h4><ol class="seq-list"></ol></div></div>`;
  const pool = $('.seq-pool', el); const lista = $('.seq-list', el);
  const desenhar = () => {
    pool.innerHTML = ordem.filter((i) => !seq.includes(i)).map((i) => `<button class="seq-item" data-i="${i}">${esc(T(e.itens[i]))}</button>`).join('') || '<p class="muted">Todas as etapas posicionadas.</p>';
    lista.innerHTML = seq.map((i, p) => `<li><span class="n">${p + 1}</span><span>${esc(T(e.itens[i]))}</span><button class="icon-btn sm" data-rm="${p}" aria-label="Remover">${ICON.x}</button></li>`).join('');
    $$('[data-i]', pool).forEach((b) => { b.onclick = () => { seq.push(Number(b.dataset.i)); bip('clique'); desenhar(); }; });
    $$('[data-rm]', lista).forEach((b) => { b.onclick = () => { seq.splice(Number(b.dataset.rm), 1); desenhar(); }; });
  };
  desenhar();
  $('[data-limpar]', el).onclick = () => { seq.length = 0; desenhar(); };
  rodapeDecisao(app, e, el, (auto) => {
    if (seq.length < e.itens.length && !auto) { pulsar(el); return; }
    submeter(app, m, e, [...seq], T);
  });
}

function rAlocacao(app, m, e, el, T) {
  el.innerHTML = `<h3 class="m-perg">${esc(T(e.pergunta))}</h3>
    <div class="aloc">${e.linhas.map((l) => `<div class="aloc-row"><div><b>${esc(T(l.t))}</b><small>${esc(T(l.desc || ''))}</small></div>
      <select data-l="${l.id}"><option value="">— selecionar —</option>${e.recursos.map((r) => `<option value="${r.id}">${esc(r.t)}</option>`).join('')}</select></div>`).join('')}</div>`;
  rodapeDecisao(app, e, el, (auto) => {
    const resp = {};
    $$('select[data-l]', el).forEach((s) => { if (s.value) resp[s.dataset.l] = s.value; });
    if (Object.keys(resp).length < e.linhas.length && !auto) { pulsar(el); return; }
    submeter(app, m, e, resp, T);
  });
}

function pulsar(el) {
  const b = $('[data-enviar]', el);
  b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
  b.textContent = 'Complete a resposta';
  setTimeout(() => { b.textContent = 'Confirmar decisão'; }, 1400);
}

// ---------------------------------------------------------------------------
function submeter(app, m, e, resposta, T, ordem) {
  pararTimer();
  const ex = app.s.missaoAtiva.exec;
  const r = avaliar(e, resposta);
  const acao = registrar(ex, ex.etapa, { pontos: r.pontos, max: r.max, nivel: r.nivel, risco: r.risco });
  if (r.risco === 'paralisacao') app.registrarSeguranca('paralisacao', `Missão ${m.num}: atividade paralisada — ${r.motivos[0] || 'decisão insegura'}`);
  if (r.risco === 'acidente') app.registrarSeguranca('acidente', `Missão ${m.num}: acidente simulado — ${r.motivos[0] || ''}`);
  bip(r.risco === 'acidente' ? 'acidente' : r.nivel === 'certo' ? 'ok' : r.risco ? 'alarme' : r.nivel === 'parcial' ? 'clique' : 'erro');
  app.salvar();

  const [rot, cls] = ROTULO_NIVEL[r.nivel];
  const body = $('#m-conteudo');
  let det = '';
  if (e.tipo === 'escolha' || e.tipo === 'multipla') {
    const seq = ordem || e.opcoes.map((_, i) => i);
    det = `<ul class="fb-list">${seq.map((i, k) => {
      const d = r.detalhes[i];
      const ic = d.status === 'ok' ? ICON.ok : d.status === 'erro' ? ICON.x : d.status === 'faltou' ? ICON.alerta : '';
      return `<li class="fb-${d.status} ${d.escolhida ? 'esc' : ''}"><span class="fb-ic">${ic}</span><div><b>${e.tipo === 'escolha' ? `${LETRAS[k]}) ` : ''}${esc(T(d.t))}</b>
        ${d.escolhida ? '<em>sua escolha</em>' : ''}${d.status === 'faltou' ? '<em>faltou marcar</em>' : ''}<p>${esc(T(d.exp || ''))}</p></div></li>`;
    }).join('')}</ul>`;
  } else if (e.tipo === 'ferramentas') {
    det = `<ul class="fb-list">${r.detalhes.map((d) => `<li class="fb-${d.status}"><span class="fb-ic">${d.status === 'ok' ? ICON.ok : d.status === 'neutro' ? ICON.info : d.status === 'faltou' ? ICON.alerta : ICON.x}</span><div><b>${esc(toolById(d.id)?.nome || d.id)}</b><p>${esc(d.exp)}</p></div></li>`).join('')}</ul>`;
  } else if (e.tipo === 'sequencia') {
    det = `<div class="seq-fb"><div><h4>Sua sequência</h4><ol>${r.detalhes.map((d) => `<li class="fb-${d.status}">${esc(T(d.t))} <small>(posição correta: ${d.posCorreta})</small></li>`).join('')}</ol></div>
      <div><h4>Sequência correta</h4><ol>${e.itens.map((t) => `<li>${esc(T(t))}</li>`).join('')}</ol></div></div><p class="m-exp">${esc(T(e.exp || ''))}</p>`;
  } else if (e.tipo === 'alocacao') {
    det = `<ul class="fb-list">${r.detalhes.map((d) => `<li class="fb-${d.status}"><span class="fb-ic">${d.status === 'ok' ? ICON.ok : ICON.x}</span><div><b>${esc(T(d.t))}</b> <em>→ ${esc(d.escolhido)}</em><p>${esc(T(d.exp))}</p></div></li>`).join('')}</ul>`;
  }
  const motivos = r.motivos.length && r.risco ? `<div class="sms-box ${r.risco}"><h4>${ICON.alerta} ${r.risco === 'acidente' ? 'Consequência: acidente simulado' : 'Consequência: paralisação da atividade (Direito de Recusa / Parar por Segurança)'}</h4>
    <ul>${r.motivos.map((x) => `<li>${esc(T(x))}</li>`).join('')}</ul>
    <p>${r.risco === 'acidente' ? 'A missão foi interrompida. O caso será tratado como acidente: dias sem acidente zerados, investigação obrigatória e replanejamento completo.' : `Penalidade de ${50} pontos, desvio registrado no indicador de SMS. Replaneje a decisão.`}</p></div>` : '';
  const proximo = acao === 'avancar' ? 'Continuar' : acao === 'repetir' ? 'Replanejar decisão' : 'Ver relatório';
  body.innerHTML = `<div class="fb fb-${cls} ${r.risco || ''}"><div class="fb-head"><span class="fb-tag">${rot}</span><span>+${r.risco ? 0 : r.pontos} / ${r.max} pts</span></div>
    ${motivos}${det}</div><div class="m-actions"><button class="btn primary" data-prox>${proximo}</button></div>`;
  if (r.risco === 'acidente') $('#modal').classList.add('flash-acidente');
  body.scrollTop = 0; $('.modal-body').scrollTop = 0;
  $('[data-prox]', body).onclick = () => {
    if (acao === 'avancar') { ex.etapa++; app.salvar(); abrirEtapaAtual(app); }
    else if (acao === 'repetir') abrirEtapaAtual(app);
    else concluir(app, m);
  };
}

function concluir(app, m) {
  pararTimer();
  const ex = app.s.missaoAtiva.exec;
  const res = finalizar(ex, m, app.dif);
  app.concluirMissao(m, res);
  const T = (s) => resolveText(s, ex.ctx);
  const pct = Math.round(res.pct * 100);
  const erros = ex.resultados.filter((r) => r.nivel !== 'certo');
  const body = abrirModal({ titulo: 'Relatório de desempenho', sub: `Missão ${m.num} — ${esc(m.titulo)}`, classe: 'modal-relatorio', html: `
    <div class="rel-top ${res.aprovado ? 'ok' : 'bad'}">
      <div class="ring" style="--p:${pct}"><span>${pct}%</span></div>
      <div><h3>${res.acidente ? 'Missão interrompida — acidente simulado' : res.aprovado ? 'Missão concluída' : 'Replanejamento necessário'}</h3>
      ${estrelas(res.estrelas)}<p>${esc(T(res.aprovado ? m.conclusao.texto : 'Revise as explicações técnicas e tente novamente. Segurança não admite atalhos.'))}</p></div></div>
    <div class="rel-grid">
      <div><span>XP</span><b>+${res.xp}</b></div><div><span>Pontuação</span><b>+${fmt(res.score)}</b></div>
      <div><span>Paralisações</span><b class="${res.paralisacoes ? 'bad' : ''}">${res.paralisacoes}</b></div>
      <div><span>Dicas usadas</span><b>${ex.dicas}</b></div>
      <div><span>Dificuldade</span><b>${esc(app.dif.nome)} ×${app.dif.mult}</b></div>
      <div><span>Decisões sem erro</span><b>${ex.resultados.filter((r) => r.nivel === 'certo').length}/${ex.resultados.length}</b></div>
    </div>
    ${erros.length ? `<h4>Pontos de atenção</h4><ul class="rel-erros">${erros.map((r) => { const e = m.etapas[r.etapa]; return `<li><b>${esc(ROTULO_NIVEL[r.nivel][0])}</b> — ${esc(T(e.pergunta || e.titulo || ''))}</li>`; }).join('')}</ul>` : ''}
    <h4>Referências normativas (indicativas)</h4><ul class="normas">${m.normas.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    <p class="aviso">As referências não substituem os padrões, procedimentos e documentos oficiais da empresa e do fabricante.</p>
    <div class="m-actions"><button class="btn ghost" data-retry>Jogar novamente</button><button class="btn primary" data-campo>Voltar ao campo</button></div>` });
  $('[data-campo]', body).onclick = () => fecharModal();
  $('[data-retry]', body).onclick = () => { fecharModal(); app.iniciarMissao(m.id); };
}
