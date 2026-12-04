// Gráficos em SVG: tendência, carta dinamométrica, carta amperimétrica e esquemas de poço.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function tendencia({ titulo = '', series = [] }, w = 520, h = 210) {
  const pad = { l: 38, r: 12, t: 26, b: 26 };
  const todos = series.flatMap((s) => s.pontos);
  const max = Math.max(1, ...todos) * 1.1; const min = Math.min(0, ...todos);
  const n = Math.max(...series.map((s) => s.pontos.length));
  const X = (i) => pad.l + (i / Math.max(1, n - 1)) * (w - pad.l - pad.r);
  const Y = (v) => pad.t + (1 - (v - min) / (max - min)) * (h - pad.t - pad.b);
  let g = '';
  for (let k = 0; k <= 4; k++) {
    const v = min + ((max - min) * k) / 4;
    g += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${pad.l - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">${Math.round(v)}</text>`;
  }
  const linhas = series.map((s) => {
    const d = s.pontos.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    return `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="2.4" stroke-linejoin="round"/>` +
      s.pontos.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="2.6" fill="${s.cor}"/>`).join('');
  }).join('');
  const leg = series.map((s, i) => `<rect x="${pad.l + i * 120}" y="8" width="10" height="10" fill="${s.cor}"/><text x="${pad.l + 14 + i * 120}" y="17" class="lg">${esc(s.nome)}</text>`).join('');
  return `<figure class="chart"><figcaption>${esc(titulo)}</figcaption><svg viewBox="0 0 ${w} ${h}" role="img">${g}${linhas}${leg}</svg></figure>`;
}

// Cartas de fundo idealizadas (posição 0..1, carga 0..1)
function curva(a, b, c, n = 14) { // quadrática de a a c com controle b
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1]]); }
  return out;
}
const CARTAS = {
  cheia: () => [[0, 0.12], [0.04, 0.84], [0.97, 0.86], [1, 0.8], [0.96, 0.13], [0, 0.12]],
  pancada: () => [[0, 0.12], [0.04, 0.84], [0.97, 0.86], [1, 0.8], [0.5, 0.79], [0.47, 0.15], [0.44, 0.12], [0, 0.12]],
  gas: () => [[0, 0.12], [0.04, 0.84], [0.97, 0.86], [1, 0.8], ...curva([1, 0.8], [0.45, 0.78], [0.3, 0.13]), [0, 0.12]],
  passeio: () => [...curva([0, 0.12], [0.08, 0.8], [0.4, 0.78]), ...curva([0.4, 0.78], [0.85, 0.77], [1, 0.48]), [0.97, 0.13], [0, 0.12]],
  pe: () => [[0, 0.12], [0.04, 0.84], [0.97, 0.86], [1, 0.8], ...curva([1, 0.8], [0.9, 0.12], [0.5, 0.2]), ...curva([0.5, 0.2], [0.15, 0.3], [0, 0.12])],
  haste: () => [[0, 0.1], [0.05, 0.22], [0.97, 0.24], [1, 0.2], [0.95, 0.1], [0, 0.1]],
};

export function cartaDinamometrica({ padrao = 'cheia', titulo = 'Carta de fundo' }, w = 520, h = 250) {
  const pad = { l: 44, r: 14, t: 26, b: 34 };
  const X = (x) => pad.l + x * (w - pad.l - pad.r);
  const Y = (y) => pad.t + (1 - y) * (h - pad.t - pad.b);
  const pts = (CARTAS[padrao] || CARTAS.cheia)();
  const ref = CARTAS.cheia();
  const d = (p) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join('') + 'Z';
  let g = '';
  for (let k = 0; k <= 4; k++) g += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(k / 4)}" y2="${Y(k / 4)}" class="grid"/>`;
  for (let k = 0; k <= 4; k++) g += `<line y1="${pad.t}" y2="${h - pad.b}" x1="${X(k / 4)}" x2="${X(k / 4)}" class="grid"/>`;
  return `<figure class="chart"><figcaption>${esc(titulo)}</figcaption><svg viewBox="0 0 ${w} ${h}" role="img">${g}
    <path d="${d(ref)}" fill="none" stroke="#64748b" stroke-dasharray="5 5" stroke-width="1.4"/>
    <path d="${d(pts)}" fill="rgba(249,115,22,.14)" stroke="#f97316" stroke-width="2.8" stroke-linejoin="round"/>
    <text x="${w / 2}" y="${h - 8}" class="ax" text-anchor="middle">Posição do pistão (curso) →</text>
    <text x="14" y="${h / 2}" class="ax" text-anchor="middle" transform="rotate(-90 14 ${h / 2})">Carga →</text>
    <text x="${w - pad.r}" y="18" class="lg" text-anchor="end">— — referência: bomba cheia</text>
  </svg></figure>`;
}

/** Carta amperimétrica circular (disco de 72 h) com subida de corrente e desarmes. */
export function cartaAmperimetrica({ titulo = 'Carta amperimétrica' }, s = 300) {
  const c = s / 2; const r0 = 30; const r1 = c - 18;
  const amp = (A) => r0 + (A / 70) * (r1 - r0);
  const pts = [];
  for (let i = 0; i <= 360; i++) {
    const h = (i / 360) * 72;
    let A;
    if (h < 40) A = 43 + Math.sin(i * 0.7) * 0.8;
    else if (h < 58) A = 43 + ((h - 40) / 18) * 9 + Math.sin(i) * 0.8;
    else if (h < 59) A = 0;
    else if (h < 59.6) A = 66; // partida
    else if (h < 64) A = 53 + (h - 59.6) * 0.8;
    else if (h < 64.3) A = 0;
    else A = 0;
    const ang = (i / 360) * Math.PI * 2 - Math.PI / 2;
    pts.push([c + Math.cos(ang) * amp(A), c + Math.sin(ang) * amp(A)]);
  }
  let grid = '';
  for (const A of [10, 20, 30, 40, 50, 60]) grid += `<circle cx="${c}" cy="${c}" r="${amp(A)}" class="grid" fill="none"/><text x="${c + 3}" y="${c - amp(A) + 10}" class="ax">${A}</text>`;
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 - Math.PI / 2; grid += `<line x1="${c + Math.cos(a) * r0}" y1="${c + Math.sin(a) * r0}" x2="${c + Math.cos(a) * r1}" y2="${c + Math.sin(a) * r1}" class="grid"/>`; }
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  return `<figure class="chart"><figcaption>${esc(titulo)}</figcaption><svg viewBox="0 0 ${s} ${s}" style="max-width:${s}px">
    <circle cx="${c}" cy="${c}" r="${r1 + 6}" fill="#0b1220" stroke="#334155"/>${grid}
    <circle cx="${c}" cy="${c}" r="${amp(42)}" fill="none" stroke="#34d399" stroke-dasharray="4 4"/>
    <path d="${d}" fill="none" stroke="#f97316" stroke-width="2.2"/>
    <text x="${c}" y="${c + 4}" class="lg" text-anchor="middle">72 h</text>
  </svg><small>Tracejado verde: corrente nominal (42 A). Sentido horário a partir do topo.</small></figure>`;
}

// ---------------------------------------------------------------------------
// Esquemas de poço (corte) com componentes rotulados
export function esquemaPoco(tipo, destaque = null) {
  const W = 470; const H = 420;
  const cx = 110; const solo = 120;
  const hl = (k) => (k && k === destaque ? 'hl' : '');
  const parts = [];
  const rot = (y, txt, k) => parts.push(`<g class="rot ${hl(k)}"><line x1="${cx + 30}" y1="${y}" x2="${cx + 78}" y2="${y}"/><circle cx="${cx + 30}" cy="${y}" r="2.5"/><text x="${cx + 82}" y="${y + 4}">${esc(txt)}</text></g>`);
  let sup = ''; let fundo = '';
  // revestimento e coluna
  const corte = `<rect x="${cx - 26}" y="${solo}" width="52" height="${H - solo - 10}" class="rev"/>
    <rect x="${cx - 12}" y="${solo - 10}" width="24" height="${H - solo - 50}" class="tub"/>`;
  if (tipo === 'BM') {
    sup = `<g class="${hl('superficie')}"><rect x="${cx - 95}" y="${solo - 8}" width="120" height="8" class="eq"/>
      <line x1="${cx - 60}" y1="${solo - 8}" x2="${cx - 40}" y2="${solo - 70}" class="eqs"/><line x1="${cx - 20}" y1="${solo - 8}" x2="${cx - 40}" y2="${solo - 70}" class="eqs"/>
      <rect x="${cx - 95}" y="${solo - 78}" width="100" height="9" class="eq"/><path d="M${cx + 2},${solo - 90} q14,16 0,34" class="eqs" fill="none" stroke-width="7"/>
      <circle cx="${cx - 85}" cy="${solo - 25}" r="12" class="eq2"/></g>
      <line x1="${cx}" y1="${solo - 56}" x2="${cx}" y2="${solo - 12}" class="haste"/>`;
    fundo = `<line x1="${cx}" y1="${solo - 12}" x2="${cx}" y2="${H - 80}" class="haste ${hl('hastes')}"/>
      <rect x="${cx - 9}" y="${H - 80}" width="18" height="34" class="bomba ${hl('bomba')}"/>`;
    rot(solo - 74, 'Balancim / cabeça do cavalo', 'superficie'); rot(solo - 25, 'Motor, redutor e contrapesos', 'superficie');
    rot(solo - 30 + 10, 'Haste polida', 'haste'); rot(solo + 60, 'Revestimento', null); rot(solo + 120, 'Coluna de produção', null);
    rot(solo + 180, 'Coluna de hastes (API 11B)', 'hastes'); rot(H - 72, 'Bomba: pistão + válvula de passeio', 'bomba'); rot(H - 50, 'Válvula de pé', 'bomba');
  } else if (tipo === 'BCP') {
    sup = `<g class="${hl('cabecote')}"><rect x="${cx - 18}" y="${solo - 48}" width="36" height="30" class="eq"/>
      <rect x="${cx + 22}" y="${solo - 58}" width="18" height="40" class="eq2"/><rect x="${cx - 20}" y="${solo - 66}" width="64" height="10" class="eq"/></g>
      <line x1="${cx}" y1="${solo - 85}" x2="${cx}" y2="${solo - 12}" class="haste"/>`;
    const hel = Array.from({ length: 8 }, (_, i) => `${i ? 'L' : 'M'}${cx + (i % 2 ? 6 : -6)},${H - 92 + i * 6}`).join('');
    fundo = `<line x1="${cx}" y1="${solo - 12}" x2="${cx}" y2="${H - 92}" class="haste ${hl('hastes')}"/>
      <rect x="${cx - 10}" y="${H - 96}" width="20" height="52" class="estator ${hl('bomba')}"/><path d="${hel}" class="rotor" fill="none"/>`;
    rot(solo - 60, 'Cabeçote + freio anti-reversão', 'cabecote'); rot(solo - 40, 'Motor e transmissão (polias/correias)', 'cabecote');
    rot(solo - 78, 'Haste polida (gira)', 'haste'); rot(solo + 60, 'Revestimento', null); rot(solo + 120, 'Coluna de produção', null);
    rot(solo + 180, 'Coluna de hastes (torque)', 'hastes'); rot(H - 80, 'Estator (elastômero)', 'bomba'); rot(H - 58, 'Rotor (hélice)', 'bomba');
  } else if (tipo === 'BCS') {
    sup = `<g class="${hl('superficie')}"><rect x="${cx - 100}" y="${solo - 50}" width="30" height="42" class="eq2"/><rect x="${cx - 62}" y="${solo - 30}" width="18" height="22" class="eq"/></g>
      <rect x="${cx - 10}" y="${solo - 40}" width="20" height="30" class="eq"/>
      <path d="M${cx - 70},${solo - 20} L${cx - 14},${solo - 20} L${cx - 16},${H - 120}" class="cabo" fill="none"/>`;
    fundo = `<rect x="${cx - 10}" y="${H - 124}" width="20" height="26" class="bomba ${hl('bomba')}"/>
      <rect x="${cx - 10}" y="${H - 98}" width="20" height="10" class="eq2"/>
      <rect x="${cx - 10}" y="${H - 88}" width="20" height="14" class="eq ${hl('protetor')}"/>
      <rect x="${cx - 11}" y="${H - 74}" width="22" height="30" class="motor ${hl('motor')}"/>`;
    rot(solo - 44, 'Quadro de comando / VSD', 'superficie'); rot(solo - 22, 'Caixa de junção', 'superficie'); rot(solo + 60, 'Cabo elétrico trifásico', null);
    rot(solo + 140, 'Coluna de produção', null); rot(H - 112, 'Bomba centrífuga (estágios)', 'bomba'); rot(H - 92, 'Admissão / separador de gás', 'bomba');
    rot(H - 80, 'Protetor (selo)', 'protetor'); rot(H - 58, 'Motor elétrico + sensor', 'motor');
  } else if (tipo === 'GL') {
    sup = `<rect x="${cx - 10}" y="${solo - 40}" width="20" height="30" class="eq"/>
      <path d="M${cx - 90},${solo - 18} L${cx - 26},${solo - 18} L${cx - 26},${solo + 4}" class="gas" fill="none"/>
      <rect x="${cx - 80}" y="${solo - 30}" width="24" height="22" class="eq2 ${hl('superficie')}"/>`;
    const mandris = [0.25, 0.45, 0.65, 0.84].map((f, i) => {
      const y = solo + f * (H - solo - 60);
      return `<rect x="${cx + 10}" y="${y}" width="10" height="20" class="${i === 1 && destaque === 'valvulas' ? 'mandril hl' : 'mandril'}"/>`;
    }).join('');
    fundo = mandris + `<rect x="${cx - 14}" y="${H - 56}" width="28" height="10" class="eq"/>`;
    rot(solo - 24, 'Linha de injeção + choke', 'superficie'); rot(solo + 20, 'Anular (gás de injeção)', null);
    for (const [f, t] of [[0.25, '1ª válvula de descarga'], [0.45, '2ª válvula de descarga'], [0.65, '3ª válvula de descarga'], [0.84, 'Válvula operadora']]) rot(solo + f * (H - solo - 60) + 10, `Mandril — ${t}`, 'valvulas');
    rot(H - 50, 'Packer', null);
  } else {
    sup = `<rect x="${cx - 10}" y="${solo - 40}" width="20" height="30" class="eq"/>`;
    rot(solo - 26, 'Árvore de natal', null); rot(solo + 80, 'Revestimento', null);
  }
  return `<figure class="schem"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Esquema do poço ${tipo}">
    <rect x="0" y="${solo}" width="${W}" height="${H - solo}" class="terra"/>
    <line x1="0" y1="${solo}" x2="${W}" y2="${solo}" class="solo"/>
    ${corte}${sup}${fundo}${parts.join('')}
  </svg></figure>`;
}

export function grafico(cfg, ctx = (s) => s) {
  if (!cfg) return '';
  const c = { ...cfg, titulo: ctx(cfg.titulo || '') };
  if (cfg.tipo === 'tendencia') return tendencia(c);
  if (cfg.tipo === 'carta') return cartaDinamometrica(c);
  if (cfg.tipo === 'amperimetrica') return cartaAmperimetrica(c);
  return '';
}
