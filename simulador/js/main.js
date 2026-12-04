// ONSHORE OPERATION SIMULATOR — ponto de entrada: loop do jogo e integração simulação ↔ mundo 3D ↔ interface.
import { World } from './world/world.js';
import { Input, Player } from './world/player.js';
import { fieldById } from './data/fields.js';
import { missionById, MISSIONS } from './data/missions.js';
import { TEAMS } from './data/failures.js';
import * as S from './core/sim.js';
import { novaExecucao, destinoEtapa, resolveText } from './core/engine.js';
import { DIFICULDADES, rankFor, rankProgress, RANKS, unlocked } from './core/progression.js';
import * as V from './ui/views.js';
import { abrirEtapaAtual } from './ui/missionView.js';
import { $, $$, esc, fmt, toast, bip, abrirModal, fecharModal, modalAberto, ICON, audio } from './ui/dom.js';

const SAVE_KEY = 'onshore-ops-save-v1';
const VELOCIDADES = [0, 1, 10, 60]; // minutos de jogo por segundo real

// Instalação como app (PWA): depois de instalado, o jogo abre e roda sem internet.
let promptInstalar = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptInstalar = e; window.app?.atualizarInstalacao(); });
addEventListener('appinstalled', () => { promptInstalar = null; window.app?.atualizarInstalacao(); toast('App instalado. Já dá para jogar sem internet.', 'ok'); });
const modoApp = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const ehIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

class App {
  constructor() {
    this.canvas = $('#cena');
    this.world = new World(this.canvas);
    this.input = new Input(this.canvas, $('#joy'));
    this.player = new Player(this.world, this.input);
    this.s = null;
    this.jogando = false;
    this.velIdx = 1;
    this.acumMin = 0;
    this.hudT = 0;
    this.saveT = 0;
    this.chegadaCooldown = 0;
    this.interacao = null;
    try { audio.ligado = localStorage.getItem('onshore-ops-som') !== '0'; } catch { audio.ligado = true; }

    document.addEventListener('modal', (e) => { this.input.bloqueado = e.detail; });
    addEventListener('keydown', (e) => this.tecla(e));
    this.montarHud();
    this.mostrarMenu();
    this.world.construir(fieldById('massape'));
    this.player.spawn(-10, 170, 0, 170);
    this.player.boneco.visible = false;
    let last = performance.now();
    const loop = (t) => { const dt = Math.min(0.05, (t - last) / 1000); last = t; this.frame(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    try {
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        navigator.serviceWorker.register('sw.js').catch(() => {});
        navigator.serviceWorker.ready.then(() => { this.offlinePronto = true; this.atualizarInstalacao(); });
      }
    } catch { /* ambiente sem service worker */ }
  }

  get field() { return fieldById(this.s.campo); }
  get dif() { return DIFICULDADES[this.s?.dificuldade] || DIFICULDADES.iniciante; }

  // -------------------------------------------------------------------------
  // Menu inicial
  mostrarMenu() {
    this.jogando = false;
    $('#hud').hidden = true;
    $('#labels').hidden = true;
    const menu = $('#menu');
    menu.hidden = false;
    const save = this.lerSave();
    menu.innerHTML = `<div class="menu-box">
      <div class="logo"><span class="logo-mark"></span><div><h1>ONSHORE <b>OPERATION</b> SIMULATOR</h1><p>Supervisão de operações de produção — campos terrestres do Recôncavo</p></div></div>
      ${save ? `<button class="btn primary big" data-cont>Continuar — ${esc(save.nome)} · ${esc(rankFor(save.xp).titulo)} · ${esc(fieldById(save.campo).nome)}</button>` : ''}
      <form class="novo" data-novo>
        <h3>${save ? 'Ou comece um novo jogo' : 'Novo jogo'}</h3>
        <label>Nome do supervisor<input name="nome" maxlength="28" placeholder="Supervisor" autocomplete="off"></label>
        <div class="difs">${Object.values(DIFICULDADES).map((d, i) => `<label class="dif"><input type="radio" name="dif" value="${d.id}" ${i === 0 ? 'checked' : ''}><span><b>${d.nome}</b><small>${d.desc}</small></span></label>`).join('')}</div>
        <button class="btn ${save ? 'ghost' : 'primary'} big">Assumir o Campo Massapê</button>
      </form>
      <div class="instalar" data-instalar hidden></div>
      <div class="menu-foot"><button class="btn ghost" data-ajuda>Como jogar</button><span>Simulador educacional · campos e poços fictícios · não substitui procedimentos oficiais</span></div>
    </div>`;
    $('[data-cont]', menu)?.addEventListener('click', () => this.carregar(save));
    $('[data-ajuda]', menu).onclick = () => V.ajuda();
    this.atualizarInstalacao();
    $('[data-novo]', menu).onsubmit = (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      const btn = $('button', f);
      if (save && !btn.dataset.confirmar) {
        btn.dataset.confirmar = '1';
        btn.textContent = 'Confirmar: apagar o progresso salvo e começar do zero';
        btn.classList.add('danger');
        return;
      }
      const s = S.novoEstado({ nome: f.nome.value.trim() || 'Supervisor', dificuldade: f.dif.value });
      this.carregar(s, true);
    };
  }

  voltarMenu() { this.mostrarMenu(); }

  atualizarInstalacao() {
    const el = $('#menu [data-instalar]');
    if (!el) return;
    let html = '';
    if (modoApp()) html = `<span class="ok">✓ Rodando como app instalado — funciona sem internet.</span>`;
    else if (location.protocol === 'file:') html = `<span class="ok">✓ Versão arquivo único — roda sem internet neste aparelho.</span>`;
    else if (promptInstalar) html = `<button class="btn primary" data-inst>Instalar no aparelho</button><span>Vira um app na tela inicial e funciona sem internet no campo.</span>`;
    else if (ehIOS()) html = `<span>No iPhone/iPad: toque em <b>Compartilhar</b> → <b>Adicionar à Tela de Início</b> para jogar sem internet.</span>`;
    else if (this.offlinePronto) html = `<span class="ok">✓ Jogo salvo neste navegador — abre mesmo sem internet.</span>`;
    el.innerHTML = html;
    el.hidden = !html;
    $('[data-inst]', el)?.addEventListener('click', async () => {
      if (!promptInstalar) return;
      promptInstalar.prompt();
      await promptInstalar.userChoice.catch(() => null);
      promptInstalar = null;
      this.atualizarInstalacao();
    });
  }

  carregar(s, novo = false) {
    this.s = s;
    $('#menu').hidden = true;
    $('#hud').hidden = false;
    $('#labels').hidden = false;
    this.world.construir(this.field);
    const b = this.field.base;
    this.player.spawn(b.x - 14, b.z + 16, b.x - 12, b.z + 9);
    this.player.cam.yaw = 0.5;
    this.jogando = true;
    this.velIdx = 1;
    this.atualizarHud(true);
    this.atualizarObjetivo();
    this.salvar();
    if (novo) this.boasVindas();
    else toast(`Bem-vindo de volta, ${s.nome}.`, 'ok');
  }

  boasVindas() {
    const body = abrirModal({ titulo: `Bem-vindo ao ${esc(this.field.nome)}`, sub: `${esc(this.s.nome)} · ${esc(rankFor(0).titulo)} · Dificuldade ${esc(this.dif.nome)}`, html: `
      <p>Você assumiu a supervisão de uma área operacional com poços de <b>bombeio mecânico (BM)</b>, <b>cavidades progressivas (BCP)</b>, <b>centrífugo submerso (BCS)</b>, <b>gas lift</b> e um <b>injetor</b>. A sonda SPT-01 está em completação de um poço novo.</p>
      <ul><li>Siga até a <b>Central de Operações</b> (prédio da base) ou abra <b>Missões</b> para aceitar sua primeira ordem de serviço.</li>
      <li>Fique atento aos <b>alarmes</b>: leia os sintomas no painel do poço e despache a equipe correta com PT, APR e bloqueio.</li>
      <li>Segurança em primeiro lugar: decisões inseguras paralisam a atividade ou causam acidentes simulados.</li></ul>
      <div class="m-actions"><button class="btn ghost" data-ajuda>Controles</button><button class="btn primary" data-m>Ver missões</button></div>` });
    $('[data-m]', body).onclick = () => V.missoes(this);
    $('[data-ajuda]', body).onclick = () => V.ajuda(() => this.boasVindas());
  }

  lerSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      return s && s.v === 1 && s.wells ? s : null;
    } catch { return null; }
  }
  salvar() { if (this.s) try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch { /* cota cheia */ } }
  somLigado() { return audio.ligado; }
  alternarSom() { audio.ligado = !audio.ligado; try { localStorage.setItem('onshore-ops-som', audio.ligado ? '1' : '0'); } catch { /* sem storage */ } }

  // -------------------------------------------------------------------------
  // HUD
  montarHud() {
    $('#dock').innerHTML = [
      ['missoes', ICON.missao, 'Missões', 'J'], ['painel', ICON.painel, 'Painel', 'P'], ['inv', ICON.ferramenta, 'Ferramentas', 'I'],
      ['mapa', ICON.mapa, 'Mapa', 'M'], ['ocorr', ICON.alerta, 'Ocorrências', 'O'], ['menu', ICON.menu, 'Menu', 'Esc'],
    ].map(([id, ic, t, k]) => `<button data-d="${id}" title="${t} (${k})">${ic}<span>${t}</span>${id === 'ocorr' ? '<em id="n-ocorr" hidden></em>' : ''}</button>`).join('');
    $$('#dock [data-d]').forEach((b) => { b.onclick = () => this.abrir(b.dataset.d); });
    $('#speed').innerHTML = [[0, ICON.pause, 'Pausar'], [1, ICON.play, '1×'], [2, ICON.ff, '10×'], [3, ICON.ff + ICON.ff, '60×']]
      .map(([i, ic, t]) => `<button data-v="${i}" title="${t}">${i === 3 ? '<b>60×</b>' : i === 2 ? '<b>10×</b>' : ic}</button>`).join('');
    $$('#speed [data-v]').forEach((b) => { b.onclick = () => { this.velIdx = Number(b.dataset.v); this.atualizarHud(true); }; });
    $('#btn-acao').onclick = () => this.interagir();
    $('#btn-veic').onclick = () => this.alternarViatura();
    $('#minimapa').onclick = () => this.abrir('mapa');
  }

  abrir(id) {
    if (!this.jogando) return;
    ({ missoes: () => V.missoes(this), painel: () => V.painel(this), inv: () => V.inventario(this), mapa: () => V.mapa(this), ocorr: () => V.ocorrencias(this), menu: () => V.menuPausa(this), central: () => V.central(this) })[id]?.();
  }

  tecla(e) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (!this.jogando) return;
    if (e.code === 'Escape') { if (modalAberto()) fecharModal(); else this.abrir('menu'); return; }
    if (modalAberto()) return;
    const mapa = { KeyJ: 'missoes', KeyP: 'painel', KeyI: 'inv', KeyM: 'mapa', KeyO: 'ocorr', KeyC: 'central' };
    if (mapa[e.code]) { this.abrir(mapa[e.code]); return; }
    if (e.code === 'KeyE' || e.code === 'Enter') this.interagir();
    if (e.code === 'KeyF') this.alternarViatura();
    if (e.code === 'Space') { this.velIdx = this.velIdx === 0 ? 1 : 0; this.atualizarHud(true); }
  }

  atualizarHud(forcar = false) {
    const s = this.s; if (!s) return;
    const k = S.kpis(s);
    const { dia, hora } = S.fmtHora(s.t);
    const r = rankProgress(s.xp);
    $('#k-oleo').innerHTML = `<span>Óleo</span><b>${fmt(k.oleo, 1)}</b><small>bbl/d</small>`;
    $('#k-gas').innerHTML = `<span>Gás</span><b>${fmt(k.gas)}</b><small>m³/d</small>`;
    $('#k-pocos').innerHTML = `<span>Poços</span><b>${k.operando}<small>/${k.produtores}</small></b><small class="${k.parados ? 'bad' : ''}">${k.parados} parados</small>`;
    $('#k-efic').innerHTML = `<span>Eficiência</span><b class="${k.eficiencia < 0.85 ? 'warn' : 'ok'}">${fmt(k.eficiencia * 100, 0)}%</b>`;
    $('#k-sms').innerHTML = `<span>Sem acidente</span><b class="${k.acidentes ? 'bad' : 'ok'}">${k.diasSemAcidente}</b><small>dias</small>`;
    $('#relogio').innerHTML = `<b>Dia ${dia}</b> ${hora}`;
    $('#perfil').innerHTML = `<div><b>${esc(s.nome)}</b><small>${esc(r.atual.titulo)}</small></div><div class="xpbar" title="${fmt(s.xp)} XP"><i style="width:${Math.round(r.frac * 100)}%"></i></div><div class="score">${fmt(s.score)} <small>pts</small></div>`;
    if (forcar) $$('#speed [data-v]').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === this.velIdx));
    const abertas = this.field.wells.filter((w) => S.ocorrenciaAberta(s.wells[w.id])).length;
    const n = $('#n-ocorr'); n.hidden = !abertas; n.textContent = abertas;
    const v = $('#velocimetro');
    v.hidden = !this.player.naViatura;
    if (this.player.naViatura) { const kmh = Math.round(this.player.velocidadeKmh); v.innerHTML = `<b>${kmh}</b><small>km/h</small><span class="lim">40</span>`; }
    $('#btn-veic').hidden = !(this.player.naViatura || this.player.pertoDaViatura());
    $('#btn-veic').textContent = this.player.naViatura ? 'Sair' : 'Entrar';
  }

  // -------------------------------------------------------------------------
  // Missões
  iniciarMissao(id) {
    const m = missionById(id);
    if (!m || !unlocked(m.nivel, this.s.xp)) return;
    if (this.s.missaoAtiva) { toast('Já existe uma missão ativa.', 'warn'); return; }
    S.aplicarSetupMissao(this.s, m);
    this.s.missaoAtiva = { id, exec: novaExecucao(m, this.field) };
    this.chegadaCooldown = 1.5;
    this.salvar();
    toast(`Missão ${m.num} iniciada: ${m.titulo}`, 'mission');
    bip('ok');
    const e = m.etapas[0];
    if (e.tipo === 'ir') this.atualizarObjetivo(); else abrirEtapaAtual(this);
  }

  retomarMissao() {
    const a = this.s.missaoAtiva; if (!a) return;
    const m = missionById(a.id);
    const e = m.etapas[a.exec.etapa];
    if (e?.tipo === 'ir') { this.atualizarObjetivo(); toast(resolveText(e.texto, a.exec.ctx), 'mission'); } else abrirEtapaAtual(this);
  }

  abandonarMissao() {
    const a = this.s.missaoAtiva; if (!a) return;
    S.liberarMissao(this.s, missionById(a.id));
    this.salvar();
    this.atualizarObjetivo();
    toast('Missão abandonada. As ocorrências permanecem abertas no campo.', 'warn');
  }

  concluirMissao(m, res) {
    const s = this.s;
    const antes = rankFor(s.xp);
    S.aplicarEfeitoMissao(s, m, res.aprovado);
    s.missaoAtiva = null;
    const reg = s.missoes[m.id] || { tentativas: 0, estrelas: 0, melhor: 0, concluida: false };
    reg.tentativas++;
    if (res.aprovado) { reg.concluida = true; reg.estrelas = Math.max(reg.estrelas, res.estrelas); reg.melhor = Math.max(reg.melhor, res.pct); }
    s.missoes[m.id] = reg;
    s.xp += res.xp; s.score += res.score;
    S.log(s, res.aprovado ? 'ok' : 'warn', `Missão ${m.num} (${m.titulo}): ${res.aprovado ? `concluída — ${Math.round(res.pct * 100)}%` : 'não aprovada'}.`);
    this.verificarPromocao(antes);
    this.salvar();
    this.atualizarObjetivo();
    this.atualizarHud();
  }

  verificarPromocao(antes) {
    const agora = rankFor(this.s.xp);
    if (agora.nivel > antes.nivel) {
      bip('ok');
      const libs = [...MISSIONS.filter((m) => m.nivel === agora.nivel).map((m) => `Missão ${m.num}`)];
      toast(`Promoção: ${agora.titulo}! ${libs.length ? `Desbloqueado: ${libs.join(', ')}` : ''}`, 'mission', 7000);
    }
  }

  registrarSeguranca(tipo, txt) { S.registrarSeguranca(this.s, tipo, txt); this.atualizarHud(); }

  /** Coordenadas do destino da etapa "ir" atual. */
  destinoAtual() {
    const a = this.s?.missaoAtiva; if (!a) return null;
    const m = missionById(a.id); const e = m.etapas[a.exec.etapa];
    if (!e) return null;
    const d = destinoEtapa(e.tipo === 'ir' ? e : { alvo: m.alvo === 'sonda' || m.alvo === 'munck' || m.alvo === 'base' ? m.alvo : 'poco' }, m, this.field);
    let p = null;
    if (d.tipo === 'poco') { const w = this.field.wells.find((x) => x.id === d.id); p = w && { x: w.x, z: w.z, r: 10 }; }
    else if (d.tipo === 'vazamento') { const v = this.world.vazamentos.get(d.id); p = v && { x: v.x, z: v.z, r: 8 }; }
    else { const it = this.world.interativos.find((i) => i.tipo === d.tipo); p = it && { x: it.x, z: it.z, r: it.r + 2 }; }
    return p ? { ...p, ir: e.tipo === 'ir', texto: resolveText(e.texto || '', a.exec.ctx) } : null;
  }

  atualizarObjetivo() {
    const el = $('#objetivo');
    const a = this.s?.missaoAtiva;
    if (!a) {
      const n = this.field.wells.filter((w) => S.ocorrenciaAberta(this.s.wells[w.id])).length;
      el.innerHTML = `<h4>${ICON.missao} Sem missão ativa</h4><p>Abra <b>Missões</b> (J) para aceitar uma ordem de serviço.${n ? ` <b class="warn">${n} ocorrência(s)</b> aguardando atendimento.` : ''}</p><button class="btn tiny primary" data-obj="missoes">Missões</button>`;
    } else {
      const m = missionById(a.id); const e = m.etapas[a.exec.etapa];
      const d = this.destinoAtual();
      el.innerHTML = `<h4>${ICON.missao} Missão ${m.num} · ${esc(m.titulo)}</h4>
        <p>${e?.tipo === 'ir' ? esc(d?.texto || '') : 'Decisão técnica pendente no local.'}</p>
        <div class="obj-foot"><span id="obj-dist"></span>${e?.tipo !== 'ir' ? '<button class="btn tiny primary" data-obj="retomar">Retomar</button>' : ''}</div>`;
    }
    $('[data-obj="missoes"]', el)?.addEventListener('click', () => this.abrir('missoes'));
    $('[data-obj="retomar"]', el)?.addEventListener('click', () => this.retomarMissao());
  }

  // -------------------------------------------------------------------------
  despachar(wellId, teamId, ctrl) {
    const r = S.despachar(this.s, wellId, teamId, ctrl);
    if (r.ok) { this.salvar(); this.atualizarHud(); }
    return r;
  }

  avancarTempo(min) {
    const antes = rankFor(this.s.xp);
    let resto = min;
    while (resto > 0) {
      const d = Math.min(1, resto); resto -= d;
      const ev = S.tick(this.s, d);
      for (const e of ev) this.evento(e);
    }
    this.verificarPromocao(antes);
  }

  evento(e) {
    if (e.tipo === 'alarme') { toast(e.txt, 'alarme', 6000); bip('alarme'); }
    else if (e.tipo === 'sms') { toast(e.txt, 'sms', 6000); bip('erro'); }
    else if (e.tipo === 'ok') toast(e.txt, 'ok');
    else if (e.tipo === 'warn') toast(e.txt, 'warn');
    else if (e.tipo === 'dia') { toast(e.txt, 'info'); this.s.checklistDia = 0; }
  }

  viajar(x, z, min) {
    if (this.player.naViatura) this.player.sair();
    this.avancarTempo(min);
    this.player.carro.position.set(x - 5, 0, z + 4);
    this.player.resolver(this.player.carro.position, 2.2);
    this.player.teleportar(x, z);
    toast(`Deslocamento de viatura: ${min} min.`, 'info');
    this.salvar();
  }

  trocarCampo(id) {
    S.iniciarCampo(this.s, id);
    this.world.construir(this.field);
    const b = this.field.base;
    this.player.spawn(b.x - 14, b.z + 16, b.x - 12, b.z + 9);
    this.salvar();
    this.atualizarObjetivo();
    toast(`Você assumiu o ${this.field.nome}.`, 'mission');
  }

  alternarViatura() {
    if (!this.jogando || modalAberto()) return;
    if (this.player.naViatura) {
      if (!this.player.sair()) toast('Pare a viatura antes de descer.', 'warn');
      return;
    }
    if (!this.player.pertoDaViatura()) return;
    const dia = Math.floor(this.s.t / S.DIA) + 1;
    if (this.s.checklistDia !== dia) {
      V.checklistVeicular(this, () => { this.s.checklistDia = dia; this.player.entrar(); });
    } else this.player.entrar();
  }

  interagir() {
    if (!this.jogando || modalAberto()) return;
    const it = this.interacao;
    if (!it) { if (this.player.pertoDaViatura()) this.alternarViatura(); return; }
    if (this.player.naViatura) { toast('Desça da viatura para interagir (F).', 'warn'); return; }
    // missão com decisão pendente no local
    const a = this.s.missaoAtiva;
    if (a && it.missao) { this.retomarMissao(); return; }
    if (it.tipo === 'poco') V.painelPoco(this, it.id);
    else if (it.tipo === 'base') V.central(this);
    else if (it.tipo === 'almox') V.inventario(this);
    else if (it.tipo === 'estacao') this.painelEstacao();
    else if (it.tipo === 'sonda') this.painelSonda();
    else if (it.tipo === 'munck') this.painelMunck();
    else if (it.tipo === 'vazamento') V.painelPoco(this, it.id);
  }

  painelEstacao() {
    const k = S.kpis(this.s);
    abrirModal({ titulo: 'Estação coletora', sub: 'Separação, tratamento e armazenamento', html: `
      <table class="scada">
        <tr><th>Óleo recebido</th><td>${fmt(k.oleo, 1)} bbl/d</td></tr>
        <tr><th>Gás separado</th><td>${fmt(k.gas)} m³/d</td></tr>
        <tr><th>Separador de produção (bifásico)</th><td>4,5 kgf/cm² · nível 48%</td></tr>
        <tr><th>Separador de teste</th><td>disponível para teste de produção</td></tr>
        <tr><th>Tanque de lavagem (TQ-01)</th><td>nível 62% · interface óleo/água estável</td></tr>
        <tr><th>Tanques de armazenamento (TQ-02/03)</th><td>${Math.min(95, 35 + Math.round((this.s.kpi.oleo % 400) / 8))}% / 41%</td></tr>
        <tr><th>Bombas de transferência</th><td>B-01 operando · B-02 reserva · B-03 manutenção</td></tr>
        <tr><th>Tocha / vent</th><td>queima de gás excedente</td></tr></table>
      <p class="muted">Bacia de contenção dimensionada para o maior tanque. Manifold com uma válvula de bloqueio por poço — usado para isolar linhas em ocorrências.</p>` });
  }

  painelSonda() {
    const ws = this.s.wells[this.field.sonda];
    abrirModal({ titulo: 'Sonda SPT-01', sub: `Locação ${this.field.sonda}`, html: `
      <table class="scada"><tr><th>Operação</th><td>Completação — descida de coluna de produção</td></tr>
      <tr><th>Status do poço</th><td>${esc(ws?.status === 'COMPLETACAO' ? 'Em completação' : ws?.status)}</td></tr>
      <tr><th>Barreiras</th><td>BOP testado + fluido de amortecimento</td></tr>
      <tr><th>Equipe</th><td>Sondador, plataformistas, torrista, operador de guincho</td></tr>
      <tr><th>Fila de intervenções</th><td>${TEAMS.find((t) => t.id === 'SPT-01') && this.s.teams['SPT-01'].status !== 'LIVRE' ? `ocupada — ${this.s.teams['SPT-01'].poco}` : 'disponível para programação'}</td></tr></table>
      <p class="muted">Riscos principais: movimentação de cargas, queda de objetos (DROPS), trabalho em altura na plataforma do torrista, linha de fogo de chaves e cabos.</p>` });
  }

  painelMunck() {
    abrirModal({ titulo: 'Caminhão Munck MK-01', sub: `Apoio à troca de motor no ${this.field.munck}`, html: `
      <table class="scada"><tr><th>Inspeção do equipamento de guindar</th><td>válida</td></tr><tr><th>Operador</th><td>habilitado (NR-11)</td></tr>
      <tr><th>Patolamento</th><td>completo, sobre pranchas</td></tr><tr><th>Óleo hidráulico</th><td>${this.s.missaoAtiva?.id === 'M4' ? '<b class="bad">82 °C</b>' : '55 °C'}</td></tr></table>
      <p class="muted">Isolamento do raio de giro da lança e da carga. Ninguém sob carga suspensa.</p>` });
  }

  // -------------------------------------------------------------------------
  frame(dt) {
    const s = this.s;
    if (!this.jogando || !s) {
      // câmera cinematográfica no menu
      this.world.relogio += dt;
      const t = this.world.relogio * 0.04;
      const cam = this.world.camera;
      cam.position.set(Math.cos(t) * 190, 70, Math.sin(t) * 190);
      cam.lookAt(0, 0, 0);
      if (this.world.field) this.world.atualizar(dt, { wells: Object.fromEntries(this.world.field.wells.map((w) => [w.id, { status: w.tipo === 'COMP' ? 'COMPLETACAO' : 'OP' }])) }, cam.position.clone().setY(0), null, null);
      this.world.render();
      return;
    }
    const aberto = modalAberto();
    if (!aberto) this.player.atualizar(dt);

    // simulação
    if (!aberto && this.velIdx > 0) {
      this.acumMin += dt * VELOCIDADES[this.velIdx];
      if (this.acumMin >= 1) {
        const min = Math.floor(this.acumMin); this.acumMin -= min;
        this.avancarTempo(min);
      }
    }

    // interação
    const p = this.player.posicaoAtual;
    let best = null; let bd = Infinity;
    for (const it of this.world.interativos) {
      const d = Math.hypot(it.x - p.x, it.z - p.z);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    for (const [id, v] of this.world.vazamentos) {
      if (!s.wells[id]?.vazamento) continue;
      const d = Math.hypot(v.x - p.x, v.z - p.z);
      if (d < 8 && d < bd) { bd = d; best = { tipo: 'vazamento', id, nome: `Vazamento na linha do ${id}` }; }
    }
    const dest = this.destinoAtual();
    if (best && dest && !dest.ir && Math.hypot(dest.x - p.x, dest.z - p.z) < dest.r + 4) best = { ...best, missao: true };
    this.interacao = best;
    const prompt = $('#prompt');
    const perto = this.player.pertoDaViatura();
    let txt = '';
    if (this.player.naViatura) txt = best ? `<kbd>F</kbd> Desça da viatura para acessar: ${esc(best.nome)}` : '';
    else if (best) txt = `<kbd>E</kbd> ${best.missao ? 'Retomar missão' : best.tipo === 'poco' ? 'Inspecionar' : 'Acessar'} — ${esc(best.nome)}`;
    else if (perto) txt = '<kbd>F</kbd> Entrar na viatura PK-01';
    prompt.innerHTML = txt; prompt.hidden = !txt || aberto;
    $('#btn-acao').classList.toggle('ativo', !!best && !this.player.naViatura);

    // chegada ao destino da missão
    this.chegadaCooldown = Math.max(0, this.chegadaCooldown - dt);
    if (dest) {
      const d = Math.hypot(dest.x - p.x, dest.z - p.z);
      const de = $('#obj-dist'); if (de) de.textContent = dest.ir ? `${fmt(d)} m` : '';
      if (dest.ir && d < dest.r && !aberto && !this.player.naViatura && this.chegadaCooldown <= 0) {
        s.missaoAtiva.exec.etapa++;
        this.chegadaCooldown = 2;
        bip('ok');
        this.salvar();
        abrirEtapaAtual(this);
        this.atualizarObjetivo();
      } else if (dest.ir && d < dest.r && this.player.naViatura) {
        $('#prompt').innerHTML = '<kbd>F</kbd> Você chegou. Desça da viatura para iniciar.'; $('#prompt').hidden = false;
      }
    }

    const missaoPocos = new Set();
    if (s.missaoAtiva) for (const [id, w] of Object.entries(s.wells)) if (w.missao) missaoPocos.add(id);
    this.world.atualizar(dt, s, this.player.foco, dest, missaoPocos);
    this.world.render();
    this.world.projetarRotulos(this.world.camera.position);

    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.25;
      this.atualizarHud();
      V.desenharMapa($('#minimapa'), this, { alvo: dest });
    }
    this.saveT += dt;
    if (this.saveT > 20) { this.saveT = 0; this.salvar(); }
  }
}

window.app = new App();
