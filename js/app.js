// Interface: home com os cálculos, tela de cada módulo, formulários com resultado ao vivo.
import { MODULOS } from './modulos.js';
import { fmt } from './format.js';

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
      <p class="rodape"><a href="petrosign/" style="color:var(--accent);font-weight:700">✍ PetroSign</a> — assine documentos PDF ou foto no celular.</p>
      <p class="rodape">Para instalar: no celular, use “Adicionar à tela inicial”; no computador, use o ícone de instalar no navegador.</p>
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
    res.innerHTML = `<h3>Resultado</h3>${renderBlocos(blocos)}`;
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
  if (partes[0] === 'm' && partes[1]) return renderModulo(partes[1], Number(partes[2] || 0));
  renderHome();
}

window.addEventListener('hashchange', () => { rota(); window.scrollTo(0, 0); });
rota();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => {}); });
}
