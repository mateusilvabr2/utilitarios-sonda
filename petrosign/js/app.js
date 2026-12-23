// PetroSign: assinatura rápida de documentos, 100% no aparelho (nada é enviado para servidor).
// Fluxo: 1 Dados → 2 Rubrica (lousa + melhoria do traço) → 3 Documento (posicionar) → 4 Pronto (baixar/compartilhar).
import { PERFIS, desenharRubrica, rubricaParaCanvas, compactar, descompactar } from './signature.js';
import { comporCarimbo } from './carimbo.js';
import { retanguloNaPagina, conter } from './geom.js';
import { esc, sha256Hex, nomeArquivoAssinado, validarPerfil } from './util.js';

const app = document.getElementById('app');
const $ = (sel, raiz = app) => raiz.querySelector(sel);
const LOUSA_L = 800, LOUSA_A = 360;                 // espaço lógico da lousa
const CORES = [
  { id: '#111827', nome: 'Preto' },
  { id: '#1d4ed8', nome: 'Azul caneta' },
  { id: '#1e3a8a', nome: 'Azul escuro' },
];
const PADRAO_WF = { completa: 0.36, rubrica: 0.16 };
const CHAVE_PERFIL = 'petrosign.perfil.v1';
const CHAVE_RUBRICA = 'petrosign.rubrica.v1';

// ---------- Estado ----------
const lerLS = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
const gravarLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (_) { return false; } };

const estado = {
  passo: 'dados',
  perfil: lerLS(CHAVE_PERFIL),
  rubrica: (() => {
    const r = lerLS(CHAVE_RUBRICA);
    return r && Array.isArray(r.tracos) && r.tracos.length ? { ...r, tracos: descompactar(r.tracos) } : null;
  })(),
  doc: null,            // { nome, bytes, hash, pdf, paginas }
  pagina: 0,
  colocacoes: [],       // { id, pagina, tipo, xf, yf, wf }
  sel: null,
  imgs: null,           // { completa:{url,aspecto}, rubrica:{url,aspecto} }
  rubCanvas: null,
  resultado: null,      // { blob, url, nome, hash, qtd }
  erro: '',
};
let seq = 1;

// ---------- Bibliotecas de PDF (carregadas só quando precisa; ficam em cache para uso offline) ----------
let _pdfjs, _pdflib;
async function pdfjs() {
  if (!_pdfjs) {
    _pdfjs = await import('../vendor/pdf.min.mjs');
    _pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
  }
  return _pdfjs;
}
async function pdflib() { return (_pdflib ??= await import('../vendor/pdf-lib.esm.min.js')); }

const dataHoraAgora = () => new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const paraBlob = (canvas, tipo = 'image/png', q) => new Promise((res) => canvas.toBlob(res, tipo, q));

// ---------- Esqueleto comum ----------
const PASSOS = [['dados', 'Dados'], ['rubrica', 'Rubrica'], ['doc', 'Documento'], ['pronto', 'Pronto']];
function liberado(p) {
  if (p === 'dados') return true;
  if (p === 'rubrica') return !!estado.perfil;
  if (p === 'doc') return !!estado.perfil && !!estado.rubrica;
  return !!estado.resultado;
}
function casca(conteudo, barra = '') {
  const idx = PASSOS.findIndex(([id]) => id === estado.passo);
  const nav = PASSOS.map(([id, nome], i) => `
    <button class="passo ${id === estado.passo ? 'ativo' : i < idx ? 'feito' : ''}" data-ir="${id}" ${liberado(id) ? '' : 'disabled'} ${id === estado.passo ? 'aria-current="step"' : ''}>
      <b>${i < idx ? '✓' : i + 1}</b><span>${nome}</span>
    </button>`).join('');
  app.innerHTML = `
    <header class="topo">
      <div class="marca">
        <img src="icons/icon-192.png" alt="" width="44" height="44">
        <div><h1>PetroSign</h1><p class="sub">Assine em segundos. Tudo fica no seu aparelho.</p></div>
      </div>
      <nav class="passos" aria-label="Etapas">${nav}</nav>
    </header>
    <main>${conteudo}</main>
    ${barra ? `<div class="barra"><div>${barra}</div></div>` : ''}`;
  app.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => ir(b.dataset.ir)));
}
function ir(passo) {
  if (!liberado(passo)) return;
  estado.passo = passo; estado.erro = '';
  ({ dados: telaDados, rubrica: telaRubrica, doc: telaDoc, pronto: telaPronto })[passo]();
  window.scrollTo(0, 0);
}

// ---------- 1. Dados ----------
function telaDados() {
  const p = estado.perfil || { nome: '', funcao: '', matricula: '' };
  const campo = (n, rot, extra = '') => `
    <label class="campo" data-c="${n}">${rot}
      <input name="${n}" value="${esc(p[n])}" required maxlength="80" ${extra}>
      <span class="msg" role="alert"></span>
    </label>`;
  casca(`
    <h2 style="margin-top:14px">Seus dados</h2>
    <p class="sub">Entram no carimbo da assinatura. Ficam salvos só neste aparelho.</p>
    <form class="form" id="f" novalidate>
      ${campo('nome', 'Nome completo', 'autocomplete="name" autocapitalize="words"')}
      ${campo('funcao', 'Função', 'autocomplete="organization-title" autocapitalize="sentences"')}
      ${campo('matricula', 'Matrícula', 'autocomplete="off" autocapitalize="characters" maxlength="20"')}
    </form>
    <p class="rodape">PetroSign cria <b>assinatura eletrônica simples</b>: vale quando as partes aceitam esse formato.
      Ela <b>não substitui</b> certificado digital (ICP-Brasil / gov.br) onde a lei, o contrato ou o órgão exigirem.</p>`,
    '<button class="btn principal" form="f" type="submit">Continuar →</button>');
  $('#f').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const v = validarPerfil(Object.fromEntries(fd));
    app.querySelectorAll('.campo').forEach((c) => {
      const msg = v.erros[c.dataset.c] || '';
      c.classList.toggle('invalido', !!msg); $('.msg', c).textContent = msg;
    });
    if (!v.ok) { $('.campo.invalido input')?.focus(); return; }
    estado.perfil = v.perfil; gravarLS(CHAVE_PERFIL, v.perfil);
    estado.imgs = null;
    ir(estado.rubrica ? 'doc' : 'rubrica');
  });
  if (!p.nome) $('input[name=nome]').focus({ preventScroll: true });
}

// ---------- 2. Rubrica ----------
function telaRubrica() {
  const base = estado.rubrica || { tracos: [], modo: 'suave', cor: CORES[1].id, espessura: 6 };
  let { modo, cor, espessura } = base;
  const tracos = base.tracos.map((t) => t.map((p) => ({ ...p })));

  casca(`
    <h2 style="margin-top:14px">Sua rubrica</h2>
    <p class="sub">Assine na lousa com o dedo ou a caneta. Depois escolha como melhorar o traço.</p>
    <div class="lousa-wrap"><canvas id="lousa" class="lousa" aria-label="Lousa para assinar"></canvas></div>
    <p class="dica">Dica: gire o celular para assinar em tela larga.</p>
    <div class="linha-btn">
      <button class="btn pequeno" id="desfazer" type="button">↶ Desfazer</button>
      <button class="btn pequeno" id="limpar" type="button">Limpar tudo</button>
    </div>

    <div class="card dest">
      <h3 style="margin-top:0">Melhorar a rubrica</h3>
      <div class="modos" id="modos">
        ${Object.entries(PERFIS).map(([id, m]) => `<button class="modo" type="button" data-modo="${id}" aria-pressed="${id === modo}"><strong>${m.rotulo}</strong><span>${m.desc}</span></button>`).join('')}
      </div>
      <h3>Cor da tinta</h3>
      <div class="cores" id="cores">
        ${CORES.map((c) => `<button class="cor" type="button" data-cor="${c.id}" style="background:${c.id}" aria-label="${c.nome}" aria-pressed="${c.id === cor}"></button>`).join('')}
      </div>
      <div class="range"><span>Traço</span><input id="esp" type="range" min="3" max="12" step="0.5" value="${espessura}" aria-label="Espessura do traço"><span id="espv" class="mono">${espessura}</span></div>
      <h3>Como vai ficar no documento</h3>
      <div class="previa" id="previa"><span class="sub" style="color:#64748b">Assine acima para ver a prévia.</span></div>
    </div>
    <div id="aviso"></div>`,
    '<button class="btn" id="voltar" type="button">← Dados</button><button class="btn principal" id="salvar" type="button" disabled>Continuar →</button>');

  const cv = $('#lousa');
  const ctx = cv.getContext('2d');
  let atual = null, pendente = false;

  const redesenhar = () => {
    pendente = false;
    const s = cv.width / LOUSA_L;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(40, LOUSA_A * 0.74); ctx.lineTo(LOUSA_L - 40, LOUSA_A * 0.74); ctx.stroke(); ctx.setLineDash([]);
    if (!tracos.length) {
      ctx.fillStyle = '#94a3b8'; ctx.font = '600 26px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Assine aqui', LOUSA_L / 2, LOUSA_A * 0.5); ctx.textAlign = 'start';
    }
    desenharRubrica(ctx, tracos, { modo: 'original', cor, espessura });
  };
  const agendar = () => { if (!pendente) { pendente = true; requestAnimationFrame(redesenhar); } };
  const ajustar = () => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.max(10, Math.round(r.width * dpr)); cv.height = Math.round(cv.width * LOUSA_A / LOUSA_L);
    redesenhar();
  };

  let tPrevia = 0;
  const previa = () => {
    cancelAnimationFrame(tPrevia);
    tPrevia = requestAnimationFrame(() => {
      const box = $('#previa'); if (!box) return;
      const c = tracos.length ? rubricaParaCanvas(tracos, { modo, cor, espessura }, { altura: 180 }) : null;
      box.replaceChildren();
      if (c) box.append(c); else box.innerHTML = '<span class="sub" style="color:#64748b">Assine acima para ver a prévia.</span>';
      $('#salvar').disabled = !c;
    });
  };

  const ponto = (e) => {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * LOUSA_L / r.width, y: (e.clientY - r.top) * LOUSA_L / r.width, t: e.timeStamp };
  };
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    atual = [ponto(e)]; tracos.push(atual); agendar();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!atual) return;
    e.preventDefault();
    for (const ev of (e.getCoalescedEvents?.() || [e])) {
      const p = ponto(ev), u = atual[atual.length - 1];
      if (Math.hypot(p.x - u.x, p.y - u.y) >= 0.8) atual.push(p);
    }
    agendar();
  });
  const fim = () => { if (!atual) return; atual = null; agendar(); previa(); };
  cv.addEventListener('pointerup', fim);
  cv.addEventListener('pointercancel', fim);

  $('#desfazer').addEventListener('click', () => { tracos.pop(); agendar(); previa(); });
  $('#limpar').addEventListener('click', () => { tracos.length = 0; agendar(); previa(); });
  $('#modos').addEventListener('click', (e) => {
    const b = e.target.closest('[data-modo]'); if (!b) return;
    modo = b.dataset.modo;
    app.querySelectorAll('[data-modo]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    previa();
  });
  $('#cores').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cor]'); if (!b) return;
    cor = b.dataset.cor;
    app.querySelectorAll('[data-cor]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    agendar(); previa();
  });
  $('#esp').addEventListener('input', (e) => { espessura = Number(e.target.value); $('#espv').textContent = espessura; agendar(); previa(); });
  $('#voltar').addEventListener('click', () => ir('dados'));
  $('#salvar').addEventListener('click', () => {
    if (!tracos.length) return;
    estado.rubrica = { tracos, modo, cor, espessura };
    const ok = gravarLS(CHAVE_RUBRICA, { tracos: compactar(tracos), modo, cor, espessura });
    estado.imgs = null;
    if (!ok) $('#aviso').innerHTML = '<p class="nota">Não consegui guardar a rubrica neste navegador (armazenamento cheio ou bloqueado). Ela vale para esta sessão, mas você terá que assinar de novo depois.</p>';
    ir('doc');
  });

  new ResizeObserver(() => ajustar()).observe(cv);
  ajustar(); previa();
}

// ---------- 3. Documento ----------
async function prepararImagens() {
  const r = estado.rubrica;
  const rub = rubricaParaCanvas(r.tracos, { modo: r.modo, cor: r.cor, espessura: r.espessura });
  estado.rubCanvas = rub;
  const completa = comporCarimbo(rub, { ...estado.perfil, dataHora: dataHoraAgora(), hash: estado.doc?.hash, cor: r.cor });
  if (estado.imgs) Object.values(estado.imgs).forEach((i) => URL.revokeObjectURL(i.url));
  estado.imgs = {};
  for (const [tipo, c] of Object.entries({ completa, rubrica: rub })) {
    estado.imgs[tipo] = { url: URL.createObjectURL(await paraBlob(c)), aspecto: c.width / c.height };
  }
}

async function imagemParaPdf(file) {
  const { PDFDocument } = await pdflib();
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (_) { bmp = await createImageBitmap(file); }
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const jpg = new Uint8Array(await (await paraBlob(c, 'image/jpeg', 0.9)).arrayBuffer());
  const pdf = await PDFDocument.create();
  const larg = 595.28, alt = larg * c.height / c.width;
  const pg = pdf.addPage([larg, alt]);
  pg.drawImage(await pdf.embedJpg(jpg), { x: 0, y: 0, width: larg, height: alt });
  return new Uint8Array(await pdf.save());
}

async function carregarArquivo(file) {
  estado.erro = '';
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    const hash = await sha256Hex(buf);
    const ehPdf = buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46; // "%PDF"
    if (!ehPdf && !/^image\//.test(file.type)) throw new Error('Formato não suportado. Use PDF ou foto (JPG/PNG).');
    const bytes = ehPdf ? buf : await imagemParaPdf(file);
    const lib = await pdfjs();
    const pdf = await lib.getDocument({ data: bytes.slice() }).promise;
    if (estado.doc?.pdf) estado.doc.pdf.destroy();
    estado.doc = { nome: file.name || 'documento.pdf', bytes, hash, pdf, paginas: pdf.numPages };
    estado.colocacoes = []; estado.sel = null; estado.pagina = pdf.numPages - 1; estado.resultado = null;
    await prepararImagens();
    adicionarColocacao('completa');
  } catch (e) {
    estado.doc = null;
    estado.erro = e?.name === 'PasswordException'
      ? 'Este PDF tem senha. Remova a senha e tente de novo.'
      : (e?.message && /Formato/.test(e.message) ? e.message : 'Não consegui abrir este arquivo. Confira se é um PDF ou foto válidos.');
  }
}

// Mantém a assinatura inteira dentro da página (usa a proporção da página exibida).
function conterNaPagina(c) {
  const n = conter(c, estado.imgs[c.tipo].aspecto, estado.aspectoPag || 1.414);
  c.xf = n.xf; c.yf = n.yf;
}

function adicionarColocacao(tipo, extra = {}) {
  const wf = extra.wf ?? PADRAO_WF[tipo];
  const pagina = extra.pagina ?? estado.pagina;
  const n = estado.colocacoes.filter((c) => c.pagina === pagina).length;
  const c = { id: seq++, pagina, tipo, wf, xf: 1 - wf - 0.06 - n * 0.03, yf: 0.84 - n * 0.05, ...extra };
  conterNaPagina(c);
  estado.colocacoes.push(c); estado.sel = c.id;
  return c;
}

let tokenRender = 0, tarefaRender = null;
async function renderPagina() {
  const palco = $('#palco'); if (!palco || !estado.doc) return;
  const tk = ++tokenRender;
  tarefaRender?.cancel();
  const page = await estado.doc.pdf.getPage(estado.pagina + 1);
  if (tk !== tokenRender) return;
  const base = page.getViewport({ scale: 1 });
  estado.aspectoPag = base.height / base.width;
  palco.style.aspectRatio = `${base.width} / ${base.height}`;
  estado.colocacoes.filter((c) => c.pagina === estado.pagina).forEach(conterNaPagina);
  const largura = palco.clientWidth || 600;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vp = page.getViewport({ scale: (largura / base.width) * dpr });
  const cv = $('canvas', palco);
  cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
  pintarColocacoes();
  try {
    tarefaRender = page.render({ canvasContext: cv.getContext('2d'), viewport: vp });
    await tarefaRender.promise;
  } catch (e) { if (e?.name !== 'RenderingCancelledException') console.error(e); }
}

// Leva a assinatura selecionada para o meio da tela (no celular ela nasce no rodapé da página, sob a barra de ação).
function mostrarSelecionada() {
  const el = $(`.pl[data-id="${estado.sel}"]`);
  if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' });
}

function pintarColocacoes() {
  const ov = $('#overlay'); if (!ov) return;
  ov.replaceChildren();
  for (const c of estado.colocacoes.filter((x) => x.pagina === estado.pagina)) {
    const img = estado.imgs[c.tipo];
    const el = document.createElement('div');
    el.className = 'pl' + (c.id === estado.sel ? ' sel' : '');
    el.style.cssText = `left:${c.xf * 100}%;top:${c.yf * 100}%;width:${c.wf * 100}%`;
    el.tabIndex = 0; el.dataset.id = c.id;
    el.setAttribute('role', 'button'); el.setAttribute('aria-label', c.tipo === 'completa' ? 'Assinatura com carimbo' : 'Rubrica');
    el.innerHTML = `<img src="${img.url}" alt="" draggable="false"><span class="alca" data-alca></span>`;
    ligarArrasto(el, c);
    ov.append(el);
  }
  atualizarFerramentas();
}

function ligarArrasto(el, c) {
  const ov = $('#overlay');
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    estado.sel = c.id;
    ov.querySelectorAll('.pl').forEach((x) => x.classList.toggle('sel', x === el));
    atualizarFerramentas();
    el.setPointerCapture(e.pointerId);
    const r = ov.getBoundingClientRect();
    const ini = { px: e.clientX, py: e.clientY, xf: c.xf, yf: c.yf, wf: c.wf };
    const redim = !!e.target.closest('[data-alca]');
    const asp = estado.imgs[c.tipo].aspecto;
    const mover = (ev) => {
      const dx = (ev.clientX - ini.px) / r.width, dy = (ev.clientY - ini.py) / r.height;
      if (redim) {
        const maxWf = Math.min(0.9, 1 - c.xf, (1 - c.yf) * asp * estado.aspectoPag);
        c.wf = Math.max(0.08, Math.min(ini.wf + dx, maxWf));
      } else {
        const n = conter({ xf: ini.xf + dx, yf: ini.yf + dy, wf: c.wf }, asp, estado.aspectoPag);
        c.xf = n.xf; c.yf = n.yf;
      }
      el.style.left = `${c.xf * 100}%`; el.style.top = `${c.yf * 100}%`; el.style.width = `${c.wf * 100}%`;
    };
    const soltar = () => { el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', soltar); el.removeEventListener('pointercancel', soltar); };
    el.addEventListener('pointermove', mover); el.addEventListener('pointerup', soltar); el.addEventListener('pointercancel', soltar);
  });
  el.addEventListener('keydown', (e) => {
    const passo = e.shiftKey ? 0.05 : 0.01;
    const d = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }[e.key];
    if (d) {
      e.preventDefault();
      c.xf += d[0]; c.yf += d[1]; conterNaPagina(c); pintarColocacoes(); $(`.pl[data-id="${c.id}"]`)?.focus();
    } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removerSel(); }
  });
}

const selecionada = () => estado.colocacoes.find((c) => c.id === estado.sel);
function removerSel() {
  estado.colocacoes = estado.colocacoes.filter((c) => c.id !== estado.sel);
  estado.sel = null; pintarColocacoes();
}
function atualizarFerramentas() {
  const s = selecionada();
  const set = (id, fn) => { const el = $(id); if (el) fn(el); };
  set('#t-completa', (b) => b.setAttribute('aria-pressed', String(s?.tipo === 'completa')));
  set('#t-rubrica', (b) => b.setAttribute('aria-pressed', String(s?.tipo === 'rubrica')));
  for (const id of ['#t-completa', '#t-rubrica', '#menor', '#maior', '#remover']) set(id, (b) => { b.disabled = !s; });
  set('#gerar', (b) => { b.disabled = estado.colocacoes.length === 0; });
  set('#contagem', (el) => { el.textContent = `${estado.colocacoes.length} assinatura(s) no documento`; });
  set('#pag', (el) => { el.textContent = `Pág. ${estado.pagina + 1} / ${estado.doc.paginas}`; });
  set('#ant', (b) => { b.disabled = estado.pagina === 0; });
  set('#prox', (b) => { b.disabled = estado.pagina >= estado.doc.paginas - 1; });
}

function mudarTamanho(fator) {
  const c = selecionada(); if (!c) return;
  c.wf = Math.min(0.9, Math.max(0.08, c.wf * fator));
  conterNaPagina(c); pintarColocacoes();
}

let arquivoPendente = null; // documento recebido pelo "Compartilhar" antes de o usuário ter rubrica

async function telaDoc() {
  if (!estado.imgs) await prepararImagens();
  if (!estado.doc && arquivoPendente) {
    const f = arquivoPendente; arquivoPendente = null;
    await carregarArquivo(f);
  }
  if (!estado.doc) {
    casca(`
      <h2 style="margin-top:14px">Olá, ${esc(estado.perfil.nome.split(' ')[0])}!</h2>
      <p class="sub">Escolha o documento que precisa assinar.</p>
      ${estado.erro ? `<div class="erro" role="alert">${esc(estado.erro)}</div>` : ''}
      <label class="zona" id="zona">
        <span style="font-size:2.2rem" aria-hidden="true">📄</span>
        <strong>Escolher PDF ou tirar foto</strong>
        <span>Toque aqui ou arraste o arquivo para cá</span>
        <input type="file" id="arq" accept="application/pdf,image/*">
      </label>
      <div class="card">
        <div class="resumo"><span><b>${esc(estado.perfil.nome)}</b></span><span>${esc(estado.perfil.funcao)} · Mat. ${esc(estado.perfil.matricula)}</span></div>
        <div class="linha-btn"><button class="btn pequeno" data-ir="dados" type="button">Editar dados</button><button class="btn pequeno" data-ir="rubrica" type="button">Refazer rubrica</button></div>
      </div>
      <p class="nota">Dica: no celular instalado, use <b>Compartilhar → PetroSign</b> direto no WhatsApp ou e-mail para abrir o documento aqui.</p>`);
    const zona = $('#zona');
    const abrir = async (f) => {
      if (!f) return;
      zona.querySelector('strong').textContent = 'Abrindo…';
      await carregarArquivo(f); telaDoc();
    };
    $('#arq').addEventListener('change', (e) => abrir(e.target.files[0]));
    ['dragenter', 'dragover'].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.add('sobre'); }));
    ['dragleave', 'drop'].forEach((ev) => zona.addEventListener(ev, (e) => { e.preventDefault(); zona.classList.remove('sobre'); }));
    zona.addEventListener('drop', (e) => abrir(e.dataTransfer.files[0]));
    return;
  }

  const d = estado.doc;
  casca(`
    <div class="docinfo">
      <div style="min-width:0"><div class="nome">${esc(d.nome)}</div><small>${d.paginas} página(s)</small></div>
      <button class="btn pequeno" id="trocar" type="button">Trocar</button>
    </div>
    ${estado.erro ? `<div class="erro" role="alert">${esc(estado.erro)}</div>` : ''}
    <div class="nav-pag">
      <button class="btn pequeno" id="ant" type="button" aria-label="Página anterior">‹</button>
      <span id="pag"></span>
      <button class="btn pequeno" id="prox" type="button" aria-label="Próxima página">›</button>
    </div>
    <div class="palco" id="palco"><canvas></canvas><div class="overlay" id="overlay"></div></div>
    <p class="dica">Arraste a assinatura para o lugar certo. A bolinha laranja no canto muda o tamanho.</p>

    <h3>Assinatura selecionada</h3>
    <div class="seg" role="group" aria-label="Tipo">
      <button type="button" id="t-completa" aria-pressed="false">Com carimbo</button>
      <button type="button" id="t-rubrica" aria-pressed="false">Só rubrica</button>
    </div>
    <div class="ferram">
      <button class="btn pequeno" id="menor" type="button">− Menor</button>
      <button class="btn pequeno" id="maior" type="button">+ Maior</button>
      <button class="btn pequeno" id="remover" type="button">Remover</button>
    </div>
    <div class="ferram">
      <button class="btn pequeno" id="mais" type="button">＋ Outra nesta página</button>
      <button class="btn pequeno" id="todas" type="button">Rubricar todas as páginas</button>
    </div>
    <p class="dica" id="contagem"></p>
    <p class="nota">O carimbo traz nome, função, matrícula, data/hora do aparelho e o código SHA-256 do arquivo original, para conferência. É uma <b>assinatura eletrônica simples</b>.</p>`,
    '<button class="btn principal" id="gerar" type="button">Gerar PDF assinado</button>');

  $('#trocar').addEventListener('click', () => { estado.doc = null; estado.colocacoes = []; estado.sel = null; estado.erro = ''; telaDoc(); });
  $('#ant').addEventListener('click', () => { estado.pagina--; estado.sel = null; renderPagina(); });
  $('#prox').addEventListener('click', () => { estado.pagina++; estado.sel = null; renderPagina(); });
  $('#overlay').addEventListener('pointerdown', (e) => { if (e.target.id === 'overlay') { estado.sel = null; pintarColocacoes(); } });
  const trocarTipo = (tipo) => {
    const c = selecionada(); if (!c || c.tipo === tipo) return;
    c.tipo = tipo; c.wf = PADRAO_WF[tipo];
    conterNaPagina(c); pintarColocacoes();
  };
  $('#t-completa').addEventListener('click', () => trocarTipo('completa'));
  $('#t-rubrica').addEventListener('click', () => trocarTipo('rubrica'));
  $('#menor').addEventListener('click', () => mudarTamanho(0.88));
  $('#maior').addEventListener('click', () => mudarTamanho(1.14));
  $('#remover').addEventListener('click', removerSel);
  $('#mais').addEventListener('click', () => { adicionarColocacao(selecionada()?.tipo || 'completa'); pintarColocacoes(); });
  $('#todas').addEventListener('click', () => {
    const modelo = selecionada();
    const pos = modelo?.tipo === 'rubrica' ? { xf: modelo.xf, yf: modelo.yf, wf: modelo.wf } : { wf: PADRAO_WF.rubrica, xf: 0.78, yf: 0.93 };
    const atualPag = estado.pagina;
    for (let p = 0; p < d.paginas; p++) {
      const jaTem = estado.colocacoes.filter((c) => c.pagina === p && c.tipo === 'rubrica');
      if (jaTem.length) { jaTem.forEach((c) => Object.assign(c, pos)); continue; } // reposiciona as que já existem
      estado.pagina = p;
      adicionarColocacao('rubrica', { ...pos, pagina: p });
    }
    estado.pagina = atualPag; estado.sel = modelo?.tipo === 'rubrica' ? modelo.id : null;
    estado.colocacoes.forEach((c) => { if (c.pagina === atualPag) conterNaPagina(c); });
    pintarColocacoes();
  });
  $('#gerar').addEventListener('click', gerar);
  window.removeEventListener('resize', aoRedimensionar); window.addEventListener('resize', aoRedimensionar);
  requestAnimationFrame(async () => { await renderPagina(); mostrarSelecionada(); });
}
let tResize;
function aoRedimensionar() { clearTimeout(tResize); tResize = setTimeout(() => { if (estado.passo === 'doc' && estado.doc) renderPagina(); }, 200); }

// ---------- Gerar PDF ----------
async function gerar() {
  const btn = $('#gerar'); btn.disabled = true; btn.innerHTML = '<span class="girando">⟳</span> Gerando…';
  try {
    const { PDFDocument, degrees } = await pdflib();
    const pdf = await PDFDocument.load(estado.doc.bytes, { ignoreEncryption: true });
    await prepararImagens(); // refaz o carimbo com a data/hora de agora
    const agora = dataHoraAgora();
    const r = estado.rubrica;
    const fontes = { rubrica: estado.rubCanvas, completa: comporCarimbo(estado.rubCanvas, { ...estado.perfil, dataHora: agora, hash: estado.doc.hash, cor: r.cor }) };
    const emb = {};
    for (const tipo of new Set(estado.colocacoes.map((c) => c.tipo))) {
      const c = fontes[tipo];
      emb[tipo] = { img: await pdf.embedPng(new Uint8Array(await (await paraBlob(c)).arrayBuffer())), aspecto: c.width / c.height };
    }
    for (const c of estado.colocacoes) {
      const pagina = pdf.getPage(c.pagina);
      const ret = retanguloNaPagina({ box: pagina.getCropBox(), rot: pagina.getRotation().angle, xf: c.xf, yf: c.yf, wf: c.wf, aspecto: emb[c.tipo].aspecto });
      pagina.drawImage(emb[c.tipo].img, { x: ret.x, y: ret.y, width: ret.width, height: ret.height, rotate: degrees(ret.rotate) });
    }
    pdf.setProducer('PetroSign');
    pdf.setModificationDate(new Date());
    const out = await pdf.save();
    const blob = new Blob([out], { type: 'application/pdf' });
    if (estado.resultado) URL.revokeObjectURL(estado.resultado.url);
    estado.resultado = {
      blob, url: URL.createObjectURL(blob), nome: nomeArquivoAssinado(estado.doc.nome),
      hash: await sha256Hex(out), qtd: estado.colocacoes.length,
    };
    ir('pronto');
  } catch (e) {
    console.error(e);
    estado.erro = 'Não consegui gerar o PDF assinado. Tente de novo ou escolha outro arquivo.';
    telaDoc();
  }
}

// ---------- 4. Pronto ----------
function telaPronto() {
  const r = estado.resultado;
  const podeCompartilhar = !!(navigator.canShare && navigator.canShare({ files: [new File([r.blob], r.nome, { type: 'application/pdf' })] }));
  const assunto = `Documento assinado — ${estado.doc?.nome ?? r.nome}`;
  const corpo = `Segue o documento assinado por ${estado.perfil.nome} (${estado.perfil.funcao}, mat. ${estado.perfil.matricula}).`;
  casca(`
    <div class="ok" role="status">✓ Documento assinado!</div>
    <div class="card">
      <div class="resumo">
        <span><b>${esc(r.nome)}</b></span>
        <span>${r.qtd} assinatura(s) · ${(r.blob.size / 1024).toFixed(0)} KB</span>
        <span class="mono" style="font-size:.74rem;overflow-wrap:anywhere">SHA-256: ${esc(r.hash)}</span>
      </div>
      <div class="linha-btn">
        <button class="btn principal" id="compartilhar" type="button">📤 ${podeCompartilhar ? 'Enviar (WhatsApp, e-mail…)' : 'Baixar PDF'}</button>
      </div>
      <div class="linha-btn">
        <a class="btn pequeno" id="baixar" href="${r.url}" download="${esc(r.nome)}" ${podeCompartilhar ? '' : 'hidden'}>⬇ Baixar PDF</a>
        <a class="btn pequeno" href="${r.url}" target="_blank" rel="noopener">👁 Abrir</a>
        <a class="btn pequeno" href="mailto:?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}">✉ E-mail</a>
        <a class="btn pequeno" href="https://wa.me/?text=${encodeURIComponent(corpo)}" target="_blank" rel="noopener">WhatsApp</a>
      </div>
      <p class="nota">${podeCompartilhar
        ? 'O botão “Enviar” anexa o PDF direto no app que você escolher.'
        : 'Este navegador não anexa arquivo sozinho: baixe o PDF e anexe no e-mail ou WhatsApp.'}
        Os atalhos de <b>E-mail</b> e <b>WhatsApp</b> só abrem a conversa — anexe o PDF baixado.</p>
      <div id="aviso"></div>
    </div>
    <div class="card">
      <h3 style="margin-top:0">Precisa de mais validade?</h3>
      <p class="sub">O PetroSign gera <b>assinatura eletrônica simples</b>. Para um nível maior (avançada), assine também com o <b>gov.br</b>: é gratuito e exige conta nível Prata ou Ouro.</p>
      <ol class="sub" style="margin:8px 0 0 18px;padding:0">
        <li>Baixe o PDF assinado aqui.</li>
        <li>Abra o Assinador gov.br e envie esse PDF.</li>
        <li>Posicione a assinatura gov.br e baixe o arquivo final.</li>
      </ol>
      <div class="linha-btn">
        <a class="btn pequeno" href="https://assinador.iti.br" target="_blank" rel="noopener">Assinar no gov.br ↗</a>
        <a class="btn pequeno" href="https://validar.iti.gov.br" target="_blank" rel="noopener">Validar assinatura ↗</a>
      </div>
    </div>
    <div class="linha-btn">
      <button class="btn" id="voltar-doc" type="button">← Ajustar posição</button>
      <button class="btn" id="outro" type="button">Assinar outro documento</button>
    </div>`);
  $('#compartilhar').addEventListener('click', async () => {
    if (!podeCompartilhar) { $('#baixar').click(); return; }
    try {
      await navigator.share({ files: [new File([r.blob], r.nome, { type: 'application/pdf' })], title: r.nome, text: corpo });
    } catch (e) {
      if (e?.name !== 'AbortError') $('#aviso').innerHTML = '<div class="erro">Não consegui abrir o compartilhamento. Use “Baixar PDF”.</div>';
    }
  });
  $('#voltar-doc').addEventListener('click', () => ir('doc'));
  $('#outro').addEventListener('click', () => {
    if (estado.resultado) URL.revokeObjectURL(estado.resultado.url);
    estado.resultado = null; estado.doc = null; estado.colocacoes = []; estado.sel = null; ir('doc');
  });
}

// ---------- Início ----------
async function receberCompartilhado() {
  try {
    const c = await caches.open('petrosign-recebido');
    const chave = new URL('__recebido', location.href).href;
    const resp = await c.match(chave);
    if (!resp) return null;
    await c.delete(chave);
    const blob = await resp.blob();
    return new File([blob], decodeURIComponent(resp.headers.get('X-Nome') || 'documento'), { type: blob.type });
  } catch (_) { return null; }
}

async function iniciar() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  const veioCompartilhado = new URLSearchParams(location.search).has('recebido');
  if (veioCompartilhado) history.replaceState(null, '', location.pathname);
  const pronto = estado.perfil && estado.rubrica;
  arquivoPendente = veioCompartilhado ? await receberCompartilhado() : null;
  ir(pronto ? 'doc' : estado.perfil ? 'rubrica' : 'dados');
}
iniciar();
