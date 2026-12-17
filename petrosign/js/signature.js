// Motor da rubrica: limpeza, reamostragem, suavização, largura por velocidade e enquadramento.
// Núcleo sem DOM (testável no Node); só rubricaParaCanvas() cria um <canvas>.
// Coordenadas dos traços: espaço lógico da lousa (ver LOUSA_L × LOUSA_A em app.js).

export const PERFIS = {
  original: {
    rotulo: 'Original', desc: 'Do jeito que você fez, só com as quinas arredondadas.',
    passes: 0, velocidade: 0, afinar: 0,
  },
  suave: {
    rotulo: 'Suave', desc: 'Tira o tremido e deixa o traço firme.',
    passes: 3, velocidade: 0.55, afinar: 0.35,
  },
  caprichada: {
    rotulo: 'Caprichada', desc: 'Traço contínuo, pontas finas, estilo caneta-tinteiro.',
    passes: 8, velocidade: 1, afinar: 0.85,
  },
};

const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/** Remove pontos praticamente repetidos (mantém sempre o último). */
export function limpar(pts, minimo = 0.6) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    if (dist(out[out.length - 1], pts[i]) >= minimo) out.push(pts[i]);
  }
  const ult = pts[pts.length - 1];
  if (dist(out[out.length - 1], ult) > 0 || out.length === 1) out.push(ult);
  return out;
}

/** Reamostra em pontos igualmente espaçados (passo em unidades lógicas); interpola o tempo. */
export function reamostrar(pts, passo = 3) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  let falta = passo;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = dist(a, b);
    if (d === 0) continue;
    let ax = a.x, ay = a.y, at = a.t ?? 0;
    const bt = b.t ?? at;
    let restante = d;
    while (restante >= falta) {
      const f = falta / restante;
      ax += (b.x - ax) * f; ay += (b.y - ay) * f; at += (bt - at) * f;
      out.push({ x: ax, y: ay, t: at });
      restante -= falta;
      falta = passo;
    }
    falta -= restante;
  }
  const ult = pts[pts.length - 1];
  if (dist(out[out.length - 1], ult) > passo * 0.25) out.push(ult);
  else out[out.length - 1] = ult;
  return out;
}

/** Média móvel [1 2 1]/4, preservando as pontas. */
export function suavizar(pts, passes = 1) {
  let cur = pts;
  for (let k = 0; k < passes; k++) {
    if (cur.length < 3) break;
    const out = [cur[0]];
    for (let i = 1; i < cur.length - 1; i++) {
      out.push({
        x: (cur[i - 1].x + 2 * cur[i].x + cur[i + 1].x) / 4,
        y: (cur[i - 1].y + 2 * cur[i].y + cur[i + 1].y) / 4,
        t: cur[i].t,
      });
    }
    out.push(cur[cur.length - 1]);
    cur = out;
  }
  return cur;
}

/** Largura de cada ponto: mais fino quando a caneta anda rápido + pontas afinadas. */
export function larguras(pts, base, perfil) {
  const n = pts.length;
  const w = new Array(n).fill(base);
  if (n < 2) return w;
  if (perfil.velocidade > 0) {
    let prev = 1;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      const dt = Math.max(1, (b.t ?? 0) - (a.t ?? 0)) || 16;
      const v = dist(a, b) / dt; // unidades lógicas por ms
      let f = 1.35 - 0.3 * v;
      f = Math.min(1.4, Math.max(0.45, f));
      f = 1 + (f - 1) * perfil.velocidade;
      prev = prev * 0.8 + f * 0.2;
      w[i] = base * prev;
    }
  }
  if (perfil.afinar > 0) {
    const N = Math.min(10, Math.floor(n / 3));
    for (let k = 0; k < N; k++) {
      const r = (k + 1) / (N + 1);
      const fator = 1 - perfil.afinar * (1 - r);
      w[k] *= fator;
      w[n - 1 - k] *= fator;
    }
  }
  return w;
}

export function prepararTraco(traco, perfil) {
  let p = limpar(traco);
  if (perfil.passes > 0) p = suavizar(reamostrar(p, 3), perfil.passes);
  return p;
}

export function desenharTraco(ctx, pts, w) {
  const n = pts.length;
  if (n === 0) return;
  if (n === 1) {
    ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, w[0] / 2, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (n === 2) {
    ctx.lineWidth = (w[0] + w[1]) / 2;
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke();
    return;
  }
  for (let i = 1; i < n - 1; i++) {
    const ini = i === 1 ? pts[0] : { x: (pts[i - 1].x + pts[i].x) / 2, y: (pts[i - 1].y + pts[i].y) / 2 };
    const fim = i === n - 2 ? pts[n - 1] : { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 };
    ctx.lineWidth = w[i];
    ctx.beginPath(); ctx.moveTo(ini.x, ini.y); ctx.quadraticCurveTo(pts[i].x, pts[i].y, fim.x, fim.y); ctx.stroke();
  }
}

/** Desenha todos os traços no espaço lógico (o chamador define a transformação do ctx). */
export function desenharRubrica(ctx, tracos, { modo = 'suave', cor = '#111827', espessura = 6 } = {}) {
  const perfil = PERFIS[modo] || PERFIS.suave;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = cor; ctx.fillStyle = cor;
  for (const t of tracos) {
    const pts = prepararTraco(t, perfil);
    desenharTraco(ctx, pts, larguras(pts, espessura, perfil));
  }
}

/** Caixa que envolve a rubrica já processada (com margem), ou null se vazia. */
export function limites(tracos, { modo = 'suave', espessura = 6 } = {}) {
  const perfil = PERFIS[modo] || PERFIS.suave;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const t of tracos) {
    for (const p of prepararTraco(t, perfil)) {
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    }
  }
  if (!Number.isFinite(minX)) return null;
  const m = espessura * 1.6;
  return { x: minX - m, y: minY - m, w: maxX - minX + 2 * m, h: maxY - minY + 2 * m };
}

/** Rubrica recortada, centralizada e com fundo transparente (pronta para virar PNG). */
export function rubricaParaCanvas(tracos, opcoes = {}, { altura = 260, maxLargura = 900 } = {}) {
  const box = limites(tracos, opcoes);
  if (!box) return null;
  let s = altura / box.h;
  if (box.w * s > maxLargura) s = maxLargura / box.w;
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.ceil(box.w * s));
  c.height = Math.max(2, Math.ceil(box.h * s));
  const ctx = c.getContext('2d');
  ctx.setTransform(s, 0, 0, s, -box.x * s, -box.y * s);
  desenharRubrica(ctx, tracos, opcoes);
  return c;
}

/** Salvar/ler no localStorage de forma compacta: [[x,y,t],...] por traço. */
export const compactar = (tracos) => tracos.map((t) => t.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.t ?? 0)]));
export const descompactar = (arr) => (Array.isArray(arr) ? arr : []).map((t) => t.map(([x, y, tt]) => ({ x, y, t: tt })));
