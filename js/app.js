// Interface: home com os cálculos, tela de cada módulo, formulários com resultado ao vivo.
import { MODULOS } from './modulos.js';
import { fmt } from './format.js';
import { TERMOS_HTML, TERMOS_VERSAO, RESUMO, lerAceite, salvarAceite, apagarAceite } from './termos.js';

const app = document.getElementById('app');
const GRUPOS = ['Volumes e capacidades', 'Produção', 'Bombas e circulação', 'Fluidos e poço'];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function parseNum(s) {
  if (s == null) return null;
  const t = String(s).trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

// ---------- Home ----------
function renderHome() {
  const grupos = GRUPOS.map((g) => {
    const cards = MODULOS.filter((m) => m.grupo === g).map((m) => `
      <a class="card" href="#/m/${esc(m.id)}">
        <h3>${esc(m.titulo)}</h3>
        <p>${esc(m.resumo)}</p>
        <span class="tag">${esc(m.origem)}</span>
      </a>`).join('');
    return `<section class="grupo"><h2>${esc(g)}</h2><div class="grid">${cards}</div></section>`;
  }).join('');
  app.innerHTML = `
    <header class="topo">
      <h1>Utilitários de Sonda</h1>
      <p class="sub">Cálculos de campo — funciona offline.</p>
    </header>
    <main>${grupos}
      <p class="rodape">Para instalar: no celular, use “Adicionar à tela inicial”; no computador, use o ícone de instalar no navegador.</p>
      ${rodapeUsuario()}
    </main>`;
  const trocar = document.getElementById('trocar-usuario');
  if (trocar) trocar.addEventListener('click', () => { apagarAceite(); aceite = null; rota(); window.scrollTo(0, 0); });
}

// ---------- Termos de uso ----------
let aceite = lerAceite();

const dataBR = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR');
};

function rodapeUsuario() {
  if (!aceite) return '';
  return `<p class="rodape usuario">Usuário: <strong>${esc(aceite.nome)}</strong> · termos v${esc(aceite.versao)} aceitos em ${esc(dataBR(aceite.data))}
    · <a href="#/termos">Ver termos</a> · <button type="button" class="link" id="trocar-usuario">Trocar usuário</button></p>`;
}

function renderAceite() {
  const itens = RESUMO.map((t) => `<li>${esc(t)}</li>`).join('');
  app.innerHTML = `
    <header class="topo">
      <h1>Utilitários de Sonda</h1>
      <p class="sub">Antes de começar, um minuto de leitura.</p>
    </header>
    <main>
      <section class="card-form aceite">
        <h3>Ferramenta de apoio, não de decisão</h3>
        <ul class="resumo">${itens}</ul>
        <details class="termos">
          <summary>Ler os termos de uso completos</summary>
          <div class="termos-texto">${TERMOS_HTML}</div>
        </details>
        <form class="form" id="form-aceite" novalidate>
          <label class="campo"><span>Seu nome completo</span>
            <input id="aceite-nome" type="text" autocomplete="name" maxlength="80" placeholder="Nome e sobrenome" required></label>
          <label class="check">
            <input id="aceite-ok" type="checkbox">
            <span>Li e concordo com os Termos de Uso (v${esc(TERMOS_VERSAO)}). Entendo que os cálculos são de referência e que o uso é por minha conta e risco.</span>
          </label>
          <p class="erro" id="aceite-erro" hidden></p>
          <button type="submit" class="botao" id="aceite-btn" disabled>Aceitar e começar</button>
        </form>
      </section>
    </main>`;

  const nome = document.getElementById('aceite-nome');
  const ok = document.getElementById('aceite-ok');
  const btn = document.getElementById('aceite-btn');
  const erro = document.getElementById('aceite-erro');
  const nomeValido = () => nome.value.trim().split(/\s+/).filter((p) => p.length >= 2).length >= 2;
  const atualiza = () => { btn.disabled = !ok.checked || nome.value.trim() === ''; erro.hidden = true; };
  nome.addEventListener('input', atualiza);
  ok.addEventListener('change', atualiza);
  document.getElementById('form-aceite').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!nomeValido()) { erro.textContent = 'Informe nome e sobrenome.'; erro.hidden = false; nome.focus(); return; }
    if (!ok.checked) { erro.textContent = 'É preciso aceitar os termos para continuar.'; erro.hidden = false; return; }
    aceite = salvarAceite(nome.value);
    rota();
    window.scrollTo(0, 0);
  });
}

function renderTermos() {
  app.innerHTML = `
    <main>
      <header class="topo topo-mod">
        <a class="voltar" href="#/" aria-label="Voltar">← Voltar</a>
        <h1>Termos de uso</h1>
        ${aceite ? `<p class="sub">Aceitos por ${esc(aceite.nome)} em ${esc(dataBR(aceite.data))}</p>` : ''}
      </header>
      <section class="card-form termos-texto">${TERMOS_HTML}</section>
    </main>`;
}

// ---------- Blocos de resultado ----------
function renderBlocos(blocos) {
  if (!blocos || blocos.length === 0) return '<p class="aviso">Preencha os campos para ver o resultado.</p>';
  return blocos.map((b) => {
    if (b.tipo === 'erro') return `<div class="erro">${esc(b.msg)}</div>`;
    if (b.tipo === 'nota') return `<p class="nota">${esc(b.msg)}</p>`;
    if (b.tipo === 'ok') return `<div class="ok">${esc(b.msg)}</div>`;
    if (b.tipo === 'itens') {
      const linhas = b.itens.map((i) => `
        <div class="linha"><span>${esc(i.label)}</span><strong>${fmt(i.valor)} <small>${esc(i.unidade)}</small></strong></div>`).join('');
      return `<div class="bloco">${b.titulo ? `<h4>${esc(b.titulo)}</h4>` : ''}${linhas}</div>`;
    }
    if (b.tipo === 'tabela') {
      const head = b.cab.map((c) => `<th>${esc(c)}</th>`).join('');
      const body = b.linhas.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('');
      return `<div class="bloco"><div class="tabela"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>${b.nota ? `<p class="nota">${esc(b.nota)}</p>` : ''}</div>`;
    }
    return '';
  }).join('');
}

// ---------- Módulo ----------
function renderModulo(id, modoIdx = 0) {
  const m = MODULOS.find((x) => x.id === id);
  if (!m) return renderNaoEncontrado();

  const cabecalho = `
    <header class="topo topo-mod">
      <a class="voltar" href="#/" aria-label="Voltar">← Voltar</a>
      <h1>${esc(m.titulo)}</h1>
      <p class="sub">Origem: aba “${esc(m.origem)}”</p>
    </header>`;

  // Módulos só de tabela
  if (!m.modos) {
    app.innerHTML = `<main>${cabecalho}<section class="card-form">${renderBlocos(m.render())}</section></main>`;
    return;
  }

  const modo = m.modos[modoIdx] || m.modos[0];
  const abas = m.modos.length > 1 ? `
    <div class="abas" role="tablist">${m.modos.map((x, i) => `
      <a role="tab" class="aba ${i === modoIdx ? 'ativa' : ''}" href="#/m/${esc(m.id)}/${i}" aria-selected="${i === modoIdx}">${esc(x.label)}</a>`).join('')}
    </div>` : '';

  const campos = modo.campos.map((c) => {
    if (c.tipo === 'select') {
      const grupos = {};
      c.opcoes.forEach((o) => { (grupos[o.grupo || ''] = grupos[o.grupo || ''] || []).push(o); });
      const inner = Object.entries(grupos).map(([g, lista]) => {
        const opts = lista.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
        return g ? `<optgroup label="${esc(g)}">${opts}</optgroup>` : opts;
      }).join('');
      return `<label class="campo"><span>${esc(c.label)}</span>
        <select data-id="${esc(c.id)}"><option value="">Selecione</option>${inner}</select></label>`;
    }
    return `<label class="campo"><span>${esc(c.label)} <em>${esc(c.unidade)}</em></span>
      <input data-id="${esc(c.id)}" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></label>`;
  }).join('');

  app.innerHTML = `
    <main>${cabecalho}
      ${abas}
      <section class="card-form">
        <form class="form" onsubmit="return false">${campos}</form>
      </section>
      <section class="card-res" aria-live="polite" id="resultado"></section>
    </main>`;

  const form = app.querySelector('form');
  const res = document.getElementById('resultado');
  const atualiza = () => {
    const valores = {};
    form.querySelectorAll('[data-id]').forEach((el) => {
      valores[el.dataset.id] = el.tagName === 'SELECT' ? (el.value || null) : parseNum(el.value);
    });
    const faltando = modo.campos.some((c) => !c.opcional && valores[c.id] == null);
    const blocos = faltando ? null : modo.executa(valores);
    res.innerHTML = `<h3>Resultado</h3>${renderBlocos(blocos)}
      <p class="lembrete">Valor de referência — confira com o procedimento e a engenharia antes de usar em campo.</p>`;
  };
  form.addEventListener('input', atualiza);
  form.addEventListener('change', atualiza);
  atualiza();
}

function renderNaoEncontrado() {
  app.innerHTML = `<main><header class="topo"><a class="voltar" href="#/">← Voltar</a><h1>Cálculo não encontrado</h1></header></main>`;
}

// ---------- Roteamento ----------
function rota() {
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (partes[0] === 'termos') return renderTermos();
  if (!aceite) return renderAceite();
  if (partes[0] === 'm' && partes[1]) return renderModulo(partes[1], Number(partes[2] || 0));
  renderHome();
}

window.addEventListener('hashchange', () => { rota(); window.scrollTo(0, 0); });
rota();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
