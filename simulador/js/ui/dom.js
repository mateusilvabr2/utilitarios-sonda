// Utilitários de interface: seletores, modal, toasts, ícones e sons.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (n, d = 0) => Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  missao: P('<path d="M4 4h12l-2 4 2 4H4z"/><path d="M4 4v17"/>'),
  painel: P('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 15l3-4 3 2 4-6"/>'),
  ferramenta: P('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.1-.4-.4-2.1z"/>'),
  mapa: P('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  alerta: P('<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>'),
  menu: P('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  fechar: P('<path d="M6 6l12 12M18 6 6 18"/>'),
  poco: P('<path d="M12 3v18M8 21h8M9 7h6M10 11h4"/>'),
  equipe: P('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15 20a5 5 0 0 1 6-4.6"/>'),
  escudo: P('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  relogio: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  cadeado: P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  estrela: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 2 3 6.9 7.5.6-5.7 4.9 1.8 7.3L12 17.8 5.4 21.7l1.8-7.3L1.5 9.5 9 8.9z"/></svg>',
  ok: P('<path d="m5 12 5 5 9-11"/>'),
  x: P('<path d="M6 6l12 12M18 6 6 18"/>'),
  info: P('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>'),
  caminhao: P('<path d="M2 16V6h11v10M13 9h5l3 4v3h-8"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>'),
  play: P('<path d="M7 4v16l13-8z"/>'),
  pause: P('<path d="M7 4v16M17 4v16"/>'),
  ff: P('<path d="M3 5v14l9-7zM12 5v14l9-7z"/>'),
};

// ---------------------------------------------------------------------------
// Modal único com pilha simples
let onCloseAtual = null;
export function abrirModal({ titulo = '', sub = '', html = '', classe = '', fechavel = true, onClose = null } = {}) {
  const m = $('#modal');
  m.className = `modal ${classe}`;
  m.hidden = false;
  m.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
    <header class="modal-head"><div><h2>${esc(titulo)}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
    ${fechavel ? `<button class="icon-btn" data-fechar aria-label="Fechar">${ICON.fechar}</button>` : ''}</header>
    <div class="modal-body">${html}</div></div>`;
  onCloseAtual = onClose;
  if (fechavel) {
    $('[data-fechar]', m).onclick = () => fecharModal();
    m.onclick = (e) => { if (e.target === m) fecharModal(); };
  } else m.onclick = null;
  document.dispatchEvent(new CustomEvent('modal', { detail: true }));
  return $('.modal-body', m);
}
export function fecharModal() {
  const m = $('#modal');
  if (m.hidden) return;
  m.hidden = true; m.innerHTML = '';
  const cb = onCloseAtual; onCloseAtual = null;
  document.dispatchEvent(new CustomEvent('modal', { detail: false }));
  cb?.();
}
export const modalAberto = () => !$('#modal').hidden;

export function toast(txt, tipo = 'info', ms = 4200) {
  const box = $('#toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = `toast t-${tipo}`;
  el.innerHTML = `<span class="dot"></span><span>${esc(txt)}</span>`;
  box.prepend(el);
  while (box.children.length > 5) box.lastChild.remove();
  setTimeout(() => { el.classList.add('sai'); setTimeout(() => el.remove(), 400); }, ms);
}

// ---------------------------------------------------------------------------
// Sons curtos (WebAudio) — sem arquivos externos
let ctx = null;
export const audio = { ligado: true };
export function bip(tipo = 'ok') {
  if (!audio.ligado) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const notas = { ok: [660, 880], erro: [220, 160], alarme: [880, 660, 880], clique: [520], acidente: [180, 140, 110] }[tipo] || [600];
    notas.forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = tipo === 'acidente' || tipo === 'erro' ? 'sawtooth' : 'square';
      o.frequency.value = f;
      const t0 = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + 0.12);
    });
  } catch { /* sem áudio */ }
}

/** Embaralhamento determinístico (mesma ordem para a mesma semente). */
export function embaralhar(n, semente) {
  const idx = Array.from({ length: n }, (_, i) => i);
  let s = 0;
  for (const ch of String(semente)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

export const estrelas = (n, total = 3) => `<span class="stars">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'on' : ''}">${ICON.estrela}</i>`).join('')}</span>`;
