// Monta a imagem final da assinatura: rubrica + (opcional) carimbo com nome, função, matrícula e data.
export function comporCarimbo(rub, { nome, funcao, matricula, dataHora, hash, cor = '#111827' }) {
  const W = Math.max(rub.width + 40, 640);
  const fonte = (px, peso = 400, mono = false) => `${peso} ${px}px ${mono ? 'ui-monospace, "JetBrains Mono", Menlo, monospace' : 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'}`;
  const medir = document.createElement('canvas').getContext('2d');
  const ajustar = (txt, px, peso, mono) => {
    let p = px;
    medir.font = fonte(p, peso, mono);
    while (p > 12 && medir.measureText(txt).width > W - 40) { p -= 1; medir.font = fonte(p, peso, mono); }
    return p;
  };
  const linhas = [
    { t: nome, px: ajustar(nome, 36, 700), peso: 700, a: 1 },
    { t: `${funcao} · Mat. ${matricula}`, px: ajustar(`${funcao} · Mat. ${matricula}`, 28, 500), peso: 500, a: 0.9 },
    { t: `Assinado em ${dataHora}`, px: ajustar(`Assinado em ${dataHora}`, 24, 400), peso: 400, a: 0.8 },
    { t: 'Assinatura eletrônica simples', px: ajustar('Assinatura eletrônica simples', 20, 400), peso: 400, a: 0.7 },
  ];
  if (hash) {
    const t = `SHA-256 do original: ${hash.slice(0, 16)}`;
    linhas.push({ t, px: ajustar(t, 20, 400, true), peso: 400, a: 0.65, mono: true });
  }
  const gap = 8;
  const alturaTexto = linhas.reduce((s, l) => s + l.px * 1.25, 0);
  const H = 10 + rub.height + 14 + alturaTexto + gap + 8;
  const c = document.createElement('canvas');
  c.width = W; c.height = Math.ceil(H);
  const ctx = c.getContext('2d');
  ctx.drawImage(rub, (W - rub.width) / 2, 10);
  let y = 10 + rub.height + 6;
  ctx.strokeStyle = cor; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(W - 20, y); ctx.stroke();
  y += 8;
  ctx.fillStyle = cor; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (const l of linhas) {
    ctx.globalAlpha = l.a; ctx.font = fonte(l.px, l.peso, l.mono);
    ctx.fillText(l.t, W / 2, y);
    y += l.px * 1.25;
  }
  return c;
}
