// Modelos 3D low-poly dos equipamentos do campo (construídos proceduralmente).
import * as THREE from '../vendor/three.module.min.js';

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.15, flatShading: true, ...extra });

export const MAT = {
  aco: M(0x8b939c, { metalness: 0.45, roughness: 0.5 }),
  acoEsc: M(0x3b4148, { metalness: 0.4, roughness: 0.6 }),
  laranja: M(0xf97316, { roughness: 0.6 }),
  laranjaEsc: M(0xc2410c),
  preto: M(0x16181c),
  branco: M(0xeef1f4),
  cinza: M(0xb7bcc2),
  concreto: M(0xa6a39c, { roughness: 0.95 }),
  amarelo: M(0xfacc15),
  verde: M(0x2f9e57),
  vermelho: M(0xdc2626),
  azul: M(0x2563eb),
  vidro: M(0x1e293b, { metalness: 0.6, roughness: 0.2 }),
  borracha: M(0x1f2125, { roughness: 0.95 }),
  pele: M(0xa16a43),
  refletivo: M(0xe5e7eb, { emissive: 0x444444 }),
  tela: M(0x0ea5e9, { emissive: 0x0ea5e9, emissiveIntensity: 0.7 }),
  oleo: new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.92 }),
  madeira: M(0x7c5a3a),
  linha: M(0x22252a, { metalness: 0.5, roughness: 0.4 }),
  telha: M(0xb45309),
  galpao: M(0x9ca3af, { metalness: 0.35 }),
  zinco: M(0xd1d5db, { metalness: 0.5, roughness: 0.4 }),
};

export function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
}
export function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
/** Cilindro entre dois pontos. */
export function barra(p1, p2, r, mat, seg = 8) {
  const a = new THREE.Vector3(...p1);
  const b = new THREE.Vector3(...p2);
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, seg), mat);
  m.scale.y = len;
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}
export function alinharBarra(m, a, b) {
  const len = a.distanceTo(b);
  m.scale.y = Math.max(0.001, len);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}
const volante = (r, mat) => new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.18, 5, 10), mat);

export function sombras(obj, cast = true, receive = true) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return obj;
}

// ---------------------------------------------------------------------------
// Cabeça de poço / árvore de natal simplificada
export function cabecaPoco({ altura = 1.6, corLinha = MAT.linha, lado = 1 } = {}) {
  const g = new THREE.Group();
  g.add(cyl(0.6, 0.6, 0.2, MAT.concreto, 0, 0.1, 0, 16)); // antepoço
  g.add(cyl(0.22, 0.26, 0.5, MAT.acoEsc, 0, 0.45, 0));    // cabeça de revestimento
  g.add(cyl(0.28, 0.28, 0.08, MAT.aco, 0, 0.72, 0));       // flange
  g.add(cyl(0.16, 0.16, altura - 0.8, MAT.verde, 0, 0.75 + (altura - 0.8) / 2, 0)); // corpo/válvulas mestras
  const v1 = volante(0.16, MAT.vermelho); v1.position.set(0.28, 1.0, 0); v1.rotation.y = Math.PI / 2; g.add(v1);
  g.add(box(0.2, 0.12, 0.12, MAT.acoEsc, 0.18, 1.0, 0));
  // tê de fluxo + linha lateral
  g.add(cyl(0.12, 0.12, 0.6, MAT.verde, lado * 0.3, altura - 0.15, 0).rotateZ(Math.PI / 2));
  const v2 = volante(0.13, MAT.vermelho); v2.position.set(lado * 0.42, altura + 0.05, 0); v2.rotation.x = Math.PI / 2; g.add(v2);
  g.add(barra([lado * 0.6, altura - 0.15, 0], [lado * 1.4, 0.35, 0], 0.07, corLinha));
  g.add(barra([lado * 1.4, 0.35, 0], [lado * 2.6, 0.35, 0], 0.07, corLinha));
  // válvula lateral do revestimento
  g.add(cyl(0.07, 0.07, 0.5, MAT.acoEsc, 0, 0.5, 0.35).rotateX(Math.PI / 2));
  return g;
}

function base(w, d) {
  return box(w, 0.25, d, MAT.concreto, 0, 0.12, 0);
}

// ---------------------------------------------------------------------------
// BM — unidade de bombeio mecânico (cavalo mecânico). Cabeça do poço na origem; unidade estende-se em -x.
export function unidadeBM() {
  const g = new THREE.Group();
  const pad = base(10, 4); pad.position.x = -3.4; g.add(pad);
  g.add(cabecaPoco({ altura: 1.3, lado: 1 }));
  // skid
  g.add(box(8.4, 0.35, 0.5, MAT.acoEsc, -3.8, 0.42, 0.55));
  g.add(box(8.4, 0.35, 0.5, MAT.acoEsc, -3.8, 0.42, -0.55));
  const pivo = new THREE.Vector3(-3.4, 5.6, 0);
  // poste (A-frame)
  for (const z of [-0.6, 0.6]) {
    g.add(barra([-5.0, 0.6, z], [pivo.x, pivo.y - 0.2, z * 0.4], 0.14, MAT.laranja));
    g.add(barra([-1.9, 0.6, z], [pivo.x, pivo.y - 0.2, z * 0.4], 0.14, MAT.laranja));
  }
  g.add(barra([-4.2, 3, -0.4], [-2.6, 3, -0.4], 0.06, MAT.laranja));
  g.add(barra([-4.2, 3, 0.4], [-2.6, 3, 0.4], 0.06, MAT.laranja));
  g.add(box(0.5, 0.35, 0.7, MAT.acoEsc, pivo.x, pivo.y - 0.12, 0)); // mancal central

  // balancim (gira no pivô)
  const balancim = new THREE.Group();
  balancim.position.copy(pivo);
  balancim.add(box(6.2, 0.5, 0.42, MAT.laranja, -0.4, 0.15, 0));
  // cabeça do cavalo: setor anelar extrudado
  const R = 3.4;
  const sh = new THREE.Shape();
  const a0 = -0.42; const a1 = 0.34;
  sh.absarc(0, 0, R, a0, a1, false);
  sh.absarc(0, 0, R - 1.0, a1, a0, true);
  const cab = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: false }), MAT.laranja);
  cab.position.z = -0.25;
  balancim.add(cab);
  balancim.add(box(0.5, 0.4, 0.6, MAT.acoEsc, -2.9, 0.1, 0)); // equalizador
  g.add(balancim);

  // caixa redutora + manivela
  const gb = new THREE.Vector3(-6.2, 1.7, 0);
  g.add(box(1.6, 1.6, 1.1, MAT.acoEsc, gb.x, 1.15, 0));
  g.add(cyl(0.45, 0.45, 1.3, MAT.aco, gb.x, gb.y, 0).rotateX(Math.PI / 2));
  const manivela = new THREE.Group();
  manivela.position.copy(gb);
  for (const z of [-0.72, 0.72]) {
    manivela.add(box(2.4, 0.35, 0.18, MAT.acoEsc, -0.3, 0, z));
    manivela.add(box(0.9, 1.1, 0.3, MAT.preto, -1.25, 0, z * 1.05)); // contrapeso
    manivela.add(box(0.12, 0.12, 0.3, MAT.amarelo, -1.25, 0.6, z * 1.05)); // faixa
  }
  g.add(manivela);
  // bielas
  const bielas = [new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 6), MAT.laranja), new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 6), MAT.laranja)];
  bielas.forEach((b) => g.add(b));
  // motor + proteção das correias
  g.add(box(1.0, 0.9, 0.9, MAT.azul, -8.0, 1.05, 0.2));
  g.add(cyl(0.38, 0.38, 1.1, MAT.azul, -8.0, 1.05, 0.2).rotateX(Math.PI / 2));
  g.add(box(2.2, 1.2, 0.25, MAT.laranja, -7.2, 1.55, 0.78));
  // freio (alavanca)
  g.add(barra([-5.2, 0.6, -0.9], [-5.0, 2.0, -0.9], 0.04, MAT.vermelho));
  // haste polida, barra carreadora e cabresto
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 6), MAT.cinza);
  const carreadora = box(0.6, 0.12, 0.25, MAT.acoEsc);
  const cabresto = [new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 4), MAT.preto), new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 4), MAT.preto)];
  g.add(haste, carreadora, ...cabresto);

  sombras(g);
  const tmp = { a: new THREE.Vector3(), b: new THREE.Vector3() };
  let theta = Math.random() * 6;
  g.userData.animar = (dt, ativo, cpm = 7) => {
    if (ativo) theta += dt * (cpm / 60) * Math.PI * 2;
    const ang = 0.27 * Math.sin(theta);
    balancim.rotation.z = ang;
    manivela.rotation.z = -theta;
    // extremidade traseira do balancim (equalizador)
    const rx = -2.9; const ry = 0.1;
    const traseira = new THREE.Vector3(rx * Math.cos(ang) - ry * Math.sin(ang), rx * Math.sin(ang) + ry * Math.cos(ang), 0).add(pivo);
    for (let i = 0; i < 2; i++) {
      const z = i ? 0.72 : -0.72;
      const pino = new THREE.Vector3(gb.x + 0.75 * Math.cos(-theta), gb.y + 0.75 * Math.sin(-theta), z);
      tmp.a.copy(pino); tmp.b.set(traseira.x, traseira.y, z * 0.5);
      alinharBarra(bielas[i], tmp.a, tmp.b);
    }
    // ponto de suspensão do cabresto na cabeça do cavalo
    const topoY = pivo.y + R * Math.sin(ang + 0.3) - 0.1;
    const carY = 2.0 + R * ang;
    carreadora.position.set(0, carY, 0);
    for (let i = 0; i < 2; i++) {
      tmp.a.set(0, topoY, i ? 0.12 : -0.12); tmp.b.set(0, carY, i ? 0.12 : -0.12);
      alinharBarra(cabresto[i], tmp.a, tmp.b);
    }
    tmp.a.set(0, 1.3, 0); tmp.b.set(0, carY + 1.4, 0);
    alinharBarra(haste, tmp.a, tmp.b);
  };
  g.userData.animar(0, false);
  g.userData.colisores = [[-1.0, 0, 1.6], [-3.6, 0, 2.0], [-6.4, 0, 1.6], [-8.0, 0, 1.0]];
  return g;
}

// ---------------------------------------------------------------------------
// BCP — cabeçote de acionamento por correias
export function unidadeBCP() {
  const g = new THREE.Group();
  g.add(base(4, 4));
  g.add(cabecaPoco({ altura: 1.4, lado: 1 }));
  g.add(box(0.55, 0.35, 0.55, MAT.acoEsc, 0, 1.75, 0)); // BOP de hastes
  g.add(cyl(0.2, 0.2, 0.25, MAT.aco, 0, 2.05, 0));      // caixa de vedação
  // cabeçote
  g.add(box(0.8, 0.9, 0.8, MAT.laranja, 0, 2.65, 0));
  g.add(box(0.95, 0.12, 0.95, MAT.acoEsc, 0, 3.15, 0));
  g.add(box(0.5, 0.3, 0.4, MAT.acoEsc, -0.55, 2.4, 0)); // freio hidráulico
  // motor vertical + proteção das polias
  g.add(cyl(0.32, 0.32, 1.0, MAT.azul, 1.15, 2.55, 0));
  g.add(box(0.5, 0.25, 0.5, MAT.acoEsc, 1.15, 2.0, 0));
  g.add(box(2.0, 0.35, 0.9, MAT.laranja, 0.58, 3.4, 0));
  g.add(box(0.9, 0.06, 0.4, MAT.preto, 0.58, 3.6, 0)); // faixa de advertência
  // haste polida + grampo (gira)
  const rot = new THREE.Group();
  rot.position.set(0, 3.6, 0);
  rot.add(cyl(0.05, 0.05, 1.2, MAT.cinza, 0, 0.5, 0, 8));
  rot.add(box(0.36, 0.14, 0.14, MAT.acoEsc, 0, 0.15, 0));
  rot.add(box(0.07, 0.18, 0.07, MAT.amarelo, 0.16, 0.18, 0));
  g.add(rot);
  // quadro de comando
  const quadro = box(0.8, 1.4, 0.4, MAT.cinza, -1.4, 0.95, 1.3);
  g.add(quadro, box(0.1, 1.9, 0.1, MAT.acoEsc, -1.4, 0.95, 1.55));
  sombras(g);
  let ang = 0; let reverso = 0;
  g.userData.animar = (dt, ativo, rpm = 280, rev = false) => {
    if (rev) reverso = Math.min(1, reverso + dt);
    else reverso = Math.max(0, reverso - dt * 0.5);
    const w = ativo ? rpm : rev ? -180 : 0;
    ang += (w / 60) * Math.PI * 2 * dt * 0.25; // visual desacelerado
    rot.rotation.y = ang;
  };
  g.userData.colisores = [[0, 0, 1.4], [-1.4, 1.3, 0.6]];
  return g;
}

// ---------------------------------------------------------------------------
// BCS — árvore + caixa de junção + quadro/VSD + transformador
export function unidadeBCS() {
  const g = new THREE.Group();
  g.add(base(4, 4));
  g.add(cabecaPoco({ altura: 2.0, lado: 1 }));
  g.add(cyl(0.12, 0.12, 0.4, MAT.acoEsc, 0, 2.2, 0));
  g.add(box(0.45, 0.25, 0.25, MAT.preto, -0.3, 1.0, -0.3)); // penetrador do cabo
  // caixa de ventilação/junção
  g.add(box(0.6, 0.9, 0.4, MAT.cinza, -4, 0.9, -2));
  g.add(box(0.08, 1.3, 0.08, MAT.acoEsc, -4, 0.65, -1.75));
  // cabo
  g.add(barra([-0.3, 1.0, -0.3], [-4, 0.5, -2], 0.04, MAT.preto, 5));
  g.add(barra([-4, 0.5, -2], [-8, 0.5, -2.5], 0.04, MAT.preto, 5));
  // pad elétrico
  g.add(box(5, 0.25, 3.5, MAT.concreto, -9.5, 0.12, -3));
  const vsd = new THREE.Group();
  vsd.add(box(1.6, 2.1, 0.8, MAT.cinza, 0, 1.3, 0));
  vsd.add(box(1.62, 0.12, 0.82, MAT.laranja, 0, 2.2, 0));
  vsd.add(box(0.5, 0.3, 0.02, MAT.tela, -0.3, 1.6, 0.41));
  vsd.add(box(0.12, 0.12, 0.02, MAT.verde, 0.4, 1.6, 0.41));
  vsd.position.set(-8.5, 0, -3);
  g.add(vsd);
  const luz = vsd.children[3];
  // transformador
  g.add(box(1.4, 1.5, 1.2, MAT.acoEsc, -10.8, 1.0, -3));
  for (let i = 0; i < 5; i++) g.add(box(0.05, 1.1, 1.3, MAT.aco, -11.5 + i * 0.35, 1.0, -3));
  g.add(cyl(0.08, 0.08, 0.5, MAT.branco, -10.6, 2.0, -3.3));
  g.add(cyl(0.08, 0.08, 0.5, MAT.branco, -10.9, 2.0, -3.3));
  sombras(g);
  g.userData.animar = (dt, ativo) => {
    luz.material = ativo ? MAT.verde : MAT.vermelho;
  };
  g.userData.colisores = [[0, 0, 1.3], [-4, -2, 0.6], [-9.5, -3, 2.6]];
  return g;
}

// ---------------------------------------------------------------------------
// GL — árvore com linha de injeção de gás (amarela, NBR 6493: gases)
export function unidadeGL() {
  const g = new THREE.Group();
  g.add(base(4, 4));
  g.add(cabecaPoco({ altura: 2.0, lado: 1 }));
  g.add(cyl(0.12, 0.12, 0.4, MAT.acoEsc, 0, 2.2, 0));
  g.add(barra([0, 0.5, -0.35], [0, 0.5, -1.4], 0.07, MAT.amarelo));
  g.add(barra([0, 0.5, -1.4], [-3.5, 0.5, -1.4], 0.07, MAT.amarelo));
  // skid de medição e choke
  g.add(box(1.8, 0.9, 0.9, MAT.cinza, -3.4, 0.7, -1.4));
  g.add(cyl(0.15, 0.15, 0.3, MAT.amarelo, -3.4, 1.3, -1.4));
  const v = volante(0.18, MAT.vermelho); v.position.set(-3.4, 1.55, -1.4); v.rotation.x = Math.PI / 2; g.add(v);
  g.add(barra([-4.3, 0.5, -1.4], [-6, 0.4, -1.4], 0.07, MAT.amarelo));
  sombras(g);
  g.userData.animar = () => {};
  g.userData.colisores = [[0, 0, 1.3], [-3.4, -1.4, 1.1]];
  return g;
}

// INJ — poço injetor de água (linha verde)
export function unidadeINJ() {
  const g = new THREE.Group();
  g.add(base(3.5, 3.5));
  g.add(cabecaPoco({ altura: 1.8, lado: 1, corLinha: MAT.verde }));
  g.add(box(0.6, 0.4, 0.4, MAT.azul, 1.4, 0.55, 0));
  sombras(g);
  g.userData.animar = () => {};
  g.userData.colisores = [[0, 0, 1.2]];
  return g;
}

// COMP — poço em completação: apenas cabeça de poço com BOP (a sonda é posicionada sobre ele)
export function unidadeCOMP() {
  const g = new THREE.Group();
  g.add(base(4, 4));
  g.add(cabecaPoco({ altura: 1.2, lado: 1 }));
  g.add(box(0.9, 0.7, 0.9, MAT.vermelho, 0, 1.75, 0)); // BOP
  sombras(g);
  g.userData.animar = () => {};
  g.userData.colisores = [];
  return g;
}

export const UNIDADES = { BM: unidadeBM, BCP: unidadeBCP, BCS: unidadeBCS, GL: unidadeGL, INJ: unidadeINJ, COMP: unidadeCOMP };

// ---------------------------------------------------------------------------
function tanque(r, h, cor = MAT.branco) {
  const g = new THREE.Group();
  g.add(cyl(r, r, h, cor, 0, h / 2, 0, 20));
  const teto = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, 0.9, 20), MAT.cinza); teto.position.y = h + 0.45; g.add(teto);
  g.add(cyl(r * 1.005, r * 1.005, 0.4, MAT.laranja, 0, h * 0.72, 0, 20));
  // escada
  for (let i = 0; i < h; i += 0.5) g.add(box(0.5, 0.05, 0.05, MAT.acoEsc, 0, i + 0.3, r + 0.15));
  g.add(box(0.05, h + 0.6, 0.05, MAT.acoEsc, -0.25, h / 2 + 0.3, r + 0.15));
  g.add(box(0.05, h + 0.6, 0.05, MAT.acoEsc, 0.25, h / 2 + 0.3, r + 0.15));
  return g;
}

function vasoHorizontal(r, l, mat = MAT.cinza) {
  const g = new THREE.Group();
  const c = cyl(r, r, l, mat, 0, 0, 0, 16); c.rotation.z = Math.PI / 2; g.add(c);
  const e1 = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  e1.rotation.z = -Math.PI / 2; e1.position.x = l / 2; g.add(e1);
  const e2 = e1.clone(); e2.rotation.z = Math.PI / 2; e2.position.x = -l / 2; g.add(e2);
  for (const x of [-l / 3, l / 3]) g.add(box(0.4, r, r * 1.6, MAT.concreto, x, -r * 0.75, 0));
  return g;
}

/** Estação coletora: manifold, separadores, tanques em bacia de contenção, bombas, tocha e casa de controle. */
export function estacaoColetora() {
  const g = new THREE.Group();
  g.add(box(56, 0.2, 40, MAT.concreto, 0, 0.1, 0));
  // cerca
  for (const [x, z, w, d] of [[0, -20, 56, 0.1], [0, 20, 56, 0.1], [-28, 0, 0.1, 40], [28, 0, 0.1, 40]]) {
    const cerca = box(w, 2, d, new THREE.MeshStandardMaterial({ color: 0x9ca3af, transparent: true, opacity: 0.35, metalness: 0.5 }), x, 1, z);
    cerca.castShadow = false;
    g.add(cerca);
  }
  // manifold
  for (let i = 0; i < 8; i++) {
    g.add(cyl(0.12, 0.12, 6, MAT.linha, -20 + i * 1.0, 0.9, -8).rotateX(Math.PI / 2));
    const v = volante(0.18, MAT.vermelho); v.position.set(-20 + i * 1.0, 1.3, -9.5); g.add(v);
  }
  g.add(cyl(0.25, 0.25, 9, MAT.linha, -16.5, 0.9, -5).rotateZ(Math.PI / 2));
  g.add(box(9, 0.1, 7, MAT.acoEsc, -16.5, 0.25, -8));
  // separadores
  const sep1 = vasoHorizontal(1.2, 6); sep1.position.set(-8, 1.9, -8); g.add(sep1);
  const sep2 = vasoHorizontal(1.0, 5, MAT.branco); sep2.position.set(-8, 1.7, -3); g.add(sep2);
  g.add(barra([-12, 0.9, -5], [-11, 1.9, -8], 0.15, MAT.linha));
  // bacia de contenção + tanques
  const bacia = new THREE.Group();
  for (const [x, z, w, d] of [[8, -12, 26, 0.4], [8, 6, 26, 0.4], [-5, -3, 0.4, 18], [21, -3, 0.4, 18]]) bacia.add(box(w, 1.1, d, MAT.concreto, x, 0.55, z));
  g.add(bacia);
  const tanques = [[2, -7], [10, -7], [18, -7], [6, 1.5], [15, 1.5]];
  tanques.forEach(([x, z], i) => { const t = tanque(i < 3 ? 3.2 : 2.6, i < 3 ? 7.5 : 6); t.position.set(x, 0.2, z); g.add(t); });
  g.add(barra([-5, 1.2, -6], [21, 1.2, -6], 0.12, MAT.linha));
  // bombas de transferência
  for (let i = 0; i < 3; i++) { g.add(box(1.2, 0.8, 0.7, MAT.azul, 4 + i * 2.2, 0.6, 12)); g.add(cyl(0.3, 0.3, 0.8, MAT.laranja, 4 + i * 2.2, 0.6, 12.6).rotateX(Math.PI / 2)); }
  // tocha / vent
  g.add(cyl(0.25, 0.35, 14, MAT.cinza, 24, 7, 15));
  for (let i = 0; i < 3; i++) g.add(barra([24, 0.2, 15], [24 + (i - 1) * 4, 0.2, 18 - Math.abs(i - 1) * 2], 0.02, MAT.preto, 3));
  const chama = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 8), new THREE.MeshBasicMaterial({ color: 0xffa94d, transparent: true, opacity: 0.85 }));
  chama.position.set(24, 14.8, 15); g.add(chama);
  // casa de controle
  const casa = box(7, 3, 4, MAT.branco, -18, 1.6, 12); g.add(casa);
  g.add(box(7.2, 0.25, 4.4, MAT.laranja, -18, 3.2, 12));
  g.add(box(2, 1, 0.05, MAT.vidro, -18, 2, 9.98));
  sombras(g);
  chama.castShadow = false;
  g.userData.animar = (dt, t) => { chama.scale.set(1 + Math.sin(t * 9) * 0.12, 1 + Math.sin(t * 13) * 0.2, 1); };
  g.userData.colisoresBox = [[-5.5, 21.5, -12.5, 6.5], [-12, -4, -10, -1.5], [-22, -14, 9.5, 14.5], [-21, -11, -10, -6]];
  return g;
}

// ---------------------------------------------------------------------------
function roda(r = 0.45, w = 0.3) {
  const m = cyl(r, r, w, MAT.borracha, 0, 0, 0, 10);
  m.rotation.x = Math.PI / 2;
  return m;
}

export function pickup(cor = MAT.branco) {
  const g = new THREE.Group();
  g.add(box(4.6, 0.7, 1.9, cor, 0, 0.95, 0));
  g.add(box(2.2, 0.75, 1.8, cor, 0.5, 1.65, 0));
  g.add(box(2.0, 0.55, 1.82, MAT.vidro, 0.55, 1.7, 0));
  g.add(box(0.1, 0.25, 1.4, MAT.laranja, 1.5, 2.1, 0)); // giroflex
  g.add(box(0.06, 0.12, 1.92, MAT.laranja, -1.2, 1.2, 0));
  for (const [x, z] of [[1.5, 0.95], [1.5, -0.95], [-1.5, 0.95], [-1.5, -0.95]]) { const r = roda(); r.position.set(x, 0.45, z); g.add(r); }
  return sombras(g);
}

function caminhaoBase(cor = MAT.branco, comp = 7) {
  const g = new THREE.Group();
  g.add(box(comp, 0.4, 1.2, MAT.acoEsc, -comp / 2 + 1.5, 0.9, 0));
  g.add(box(2.0, 2.2, 2.3, cor, 1.6, 1.9, 0));
  g.add(box(0.05, 0.9, 2.0, MAT.vidro, 2.62, 2.3, 0));
  g.add(box(0.3, 0.2, 2.0, MAT.laranja, 1.6, 3.1, 0));
  const eixos = [1.6, -comp + 3.2, -comp + 4.4];
  for (const x of eixos) for (const z of [1.05, -1.05]) { const r = roda(0.55, 0.4); r.position.set(x, 0.55, z); g.add(r); }
  return g;
}

/** Caminhão Munck (guindauto) com lança articulada. Se `operando`, lança estendida com carga. */
export function caminhaoMunck(operando = false) {
  const g = caminhaoBase(MAT.branco, 7.5);
  g.add(box(4.8, 0.2, 2.3, MAT.madeira, -2.3, 1.2, 0));
  g.add(box(0.9, 0.7, 0.6, MAT.acoEsc, 0.2, 1.5, 0.9)); // reservatório hidráulico
  // coluna
  const col = new THREE.Group(); col.position.set(0.25, 1.2, 0); g.add(col);
  col.add(cyl(0.35, 0.4, 1.6, MAT.laranja, 0, 0.8, 0));
  const lanca1 = new THREE.Group(); lanca1.position.y = 1.6; col.add(lanca1);
  const l1 = box(0.4, 0.45, 3.8, MAT.laranja, 0, 0, 0); lanca1.add(l1);
  const lanca2 = new THREE.Group(); lanca2.position.z = 1.9; lanca1.add(lanca2);
  const l2 = box(0.3, 0.35, 4.2, MAT.laranja, 0, 0, 2.1); lanca2.add(l2);
  const cabo = cyl(0.02, 0.02, 1, MAT.preto, 0, 0, 0, 4); g.add(cabo);
  const carga = new THREE.Group();
  carga.add(box(0.8, 0.7, 0.7, MAT.azul, 0, 0, 0));
  carga.add(cyl(0.3, 0.3, 0.9, MAT.azul, 0, 0, 0).rotateZ(Math.PI / 2));
  g.add(carga);
  // patolas
  for (const z of [-1, 1]) { g.add(box(0.25, 0.25, 1.6, MAT.amarelo, 0.3, 0.75, z * 1.4)); g.add(box(0.5, 0.15, 0.5, MAT.acoEsc, 0.3, 0.1, z * 2.1)); }
  if (operando) {
    col.rotation.y = -Math.PI / 2 - 0.4; lanca1.rotation.x = -0.75; lanca2.rotation.x = 0.95;
    carga.visible = true;
  } else {
    lanca1.rotation.x = 0.1; lanca1.position.z = -1.6; lanca2.rotation.x = Math.PI - 0.1; col.rotation.y = Math.PI;
    carga.visible = false; cabo.visible = false;
  }
  sombras(g);
  const tmp = new THREE.Vector3();
  g.userData.animar = (dt, t) => {
    if (!operando) return;
    g.updateMatrixWorld(true);
    l2.getWorldPosition(tmp);
    const ponta = new THREE.Vector3(0, 0, 4.2); l2.localToWorld(ponta);
    const inv = g.worldToLocal(ponta.clone());
    const y = 2.0 + Math.sin(t * 0.8) * 0.05;
    carga.position.set(inv.x, y, inv.z);
    alinharBarra(cabo, new THREE.Vector3(inv.x, inv.y, inv.z), new THREE.Vector3(inv.x, y + 0.35, inv.z));
  };
  return g;
}

export function caminhaoTanque(cor = MAT.branco, corTanque = MAT.cinza) {
  const g = caminhaoBase(cor, 7.5);
  const t = cyl(1.1, 1.1, 5, corTanque, -2.6, 2.2, 0, 14); t.rotation.z = Math.PI / 2; g.add(t);
  g.add(cyl(1.12, 1.12, 0.3, MAT.laranja, -2.6, 2.2, 0, 14).rotateZ(Math.PI / 2));
  return sombras(g);
}

/** Sonda de produção terrestre (SPT) montada em caminhão com mastro telescópico. */
export function sonda() {
  const g = new THREE.Group();
  // caminhão-transportador (de ré para o poço)
  const cam = caminhaoBase(MAT.laranja, 10);
  cam.position.set(-6.5, 0, 0);
  cam.rotation.y = Math.PI;
  g.add(cam);
  // plataforma sobre o poço
  g.add(box(4, 0.25, 4, MAT.acoEsc, 0, 2.6, 0));
  for (const [x, z] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) g.add(box(0.2, 2.6, 0.2, MAT.acoEsc, x, 1.3, z));
  for (const [x, z, w, d] of [[0, 2, 4, 0.05], [0, -2, 4, 0.05], [2, 0, 0.05, 4]]) g.add(box(w, 0.9, d, MAT.amarelo, x, 3.15, z));
  // mastro treliçado
  const H = 20;
  const mastro = new THREE.Group();
  mastro.position.set(-1.5, 2.7, 0);
  mastro.rotation.z = -0.06;
  const pernas = [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]];
  for (const [x, z] of pernas) mastro.add(barra([x * 1.5, 0, z * 1.5], [x * 0.6, H, z * 0.6], 0.09, MAT.laranja, 6));
  for (let y = 1.5; y < H; y += 2.2) {
    const k = 1.5 - (0.9 * y) / H;
    const s = 0.6 * k;
    mastro.add(barra([-s, y, -s], [s, y + 1.1, -s], 0.04, MAT.laranja, 4));
    mastro.add(barra([-s, y, s], [s, y + 1.1, s], 0.04, MAT.laranja, 4));
    mastro.add(barra([-s, y, -s], [-s, y + 1.1, s], 0.04, MAT.laranja, 4));
  }
  mastro.add(box(1.2, 0.6, 1.2, MAT.acoEsc, 0, H + 0.2, 0)); // bloco de coroamento
  g.add(mastro);
  // catarina e cabos
  const catarina = box(0.6, 1.0, 0.5, MAT.amarelo, -0.2, 9, 0);
  g.add(catarina);
  g.add(barra([-0.3, H + 2.4, 0], [-0.2, 9.5, 0], 0.025, MAT.preto, 4));
  // estais
  for (const [x, z] of [[-12, 8], [-12, -8], [10, 9], [10, -9]]) g.add(barra([-1.5, H - 1, 0], [x, 0.2, z], 0.02, MAT.preto, 3));
  // casa de ferramentas e estaleiro de tubos
  g.add(box(6, 2.6, 2.4, MAT.branco, 4, 1.3, 6.5));
  g.add(box(6.1, 0.2, 2.5, MAT.laranja, 4, 2.65, 6.5));
  for (let i = 0; i < 2; i++) g.add(box(0.2, 0.8, 8, MAT.acoEsc, 6 + i * 3, 0.4, -6));
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) g.add(cyl(0.037, 0.037, 9.5, MAT.verde, 5.7 + i * 0.4 + (r % 2) * 0.2, 0.9 + r * 0.075, -6, 6).rotateX(Math.PI / 2));
  // unidade hidráulica
  g.add(box(1.6, 1.2, 1.0, MAT.laranjaEsc, 4, 0.6, -2.5));
  sombras(g);
  let t0 = 0;
  g.userData.animar = (dt) => { t0 += dt; catarina.position.y = 7 + Math.sin(t0 * 0.25) * 4; };
  g.userData.colisores = [[0, 0, 2.6], [-6, 0, 2], [-10, 0, 2], [-14, 0, 2], [4, 6.5, 3.2], [7.5, -6, 3], [4, -2.5, 1.1]];
  return g;
}

/** Base operacional: escritórios em contêiner, oficina, almoxarifado, estacionamento. */
export function baseOperacional() {
  const g = new THREE.Group();
  g.add(box(70, 0.15, 46, M(0x8f8676, { roughness: 1 }), 0, 0.07, 0));
  // escritórios
  for (let i = 0; i < 3; i++) {
    g.add(box(12, 2.8, 3, MAT.branco, -22, 1.5, -15 + i * 4));
    g.add(box(12.2, 0.15, 3.2, MAT.laranja, -22, 2.95, -15 + i * 4));
    for (let j = 0; j < 3; j++) g.add(box(1.4, 0.9, 0.05, MAT.vidro, -26 + j * 4, 1.8, -13.47 + i * 4));
  }
  // oficina (galpão)
  g.add(box(22, 6, 14, MAT.galpao, 8, 3, -14));
  const telhado = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 22.4, 3, 1, false, 0, Math.PI * 2), MAT.zinco);
  telhado.rotation.z = Math.PI / 2; telhado.rotation.x = Math.PI / 6; telhado.scale.set(1, 1, 0.4); telhado.position.set(8, 6.5, -14);
  g.add(telhado);
  g.add(box(7, 4.8, 0.1, MAT.acoEsc, 4, 2.4, -6.95));
  g.add(box(22.1, 0.4, 14.1, MAT.laranja, 8, 5.2, -14));
  // almoxarifado
  g.add(box(8, 3, 5, MAT.cinza, 26, 1.5, -14));
  g.add(box(8.2, 0.2, 5.2, MAT.laranja, 26, 3.1, -14));
  // placa
  g.add(box(0.15, 3.2, 0.15, MAT.acoEsc, -6, 1.6, 21), box(0.15, 3.2, 0.15, MAT.acoEsc, 2, 1.6, 21));
  g.add(box(8.5, 1.6, 0.15, MAT.laranja, -2, 3.2, 21));
  g.add(box(8.0, 1.2, 0.05, MAT.preto, -2, 3.2, 21.1));
  // mastro e bandeira
  g.add(cyl(0.06, 0.08, 9, MAT.cinza, -32, 4.5, 20));
  // faixas de estacionamento
  for (let i = 0; i < 7; i++) g.add(box(0.15, 0.02, 5, MAT.amarelo, -12 + i * 5, 0.17, 8));
  sombras(g);
  g.userData.colisoresBox = [[-28.2, -15.8, -16.6, -3.4], [-3, 19, -21, -7], [22, 30, -16.5, -11.5]];
  return g;
}

// ---------------------------------------------------------------------------
/** Operador (supervisor) — macacão laranja com faixas refletivas e capacete branco. */
export function operador(corCapacete = MAT.branco) {
  const g = new THREE.Group();
  const corpo = new THREE.Group(); g.add(corpo);
  const pernaE = new THREE.Group(); pernaE.position.set(0.14, 0.92, 0);
  const pernaD = new THREE.Group(); pernaD.position.set(-0.14, 0.92, 0);
  for (const p of [pernaE, pernaD]) {
    p.add(box(0.2, 0.85, 0.24, MAT.laranja, 0, -0.42, 0));
    p.add(box(0.21, 0.06, 0.25, MAT.refletivo, 0, -0.55, 0));
    p.add(box(0.22, 0.14, 0.34, MAT.preto, 0, -0.85, 0.04));
    corpo.add(p);
  }
  corpo.add(box(0.5, 0.65, 0.3, MAT.laranja, 0, 1.25, 0));
  corpo.add(box(0.51, 0.06, 0.31, MAT.refletivo, 0, 1.15, 0));
  corpo.add(box(0.51, 0.06, 0.31, MAT.refletivo, 0, 1.4, 0));
  const bracoE = new THREE.Group(); bracoE.position.set(0.32, 1.52, 0);
  const bracoD = new THREE.Group(); bracoD.position.set(-0.32, 1.52, 0);
  for (const b of [bracoE, bracoD]) {
    b.add(box(0.15, 0.6, 0.17, MAT.laranja, 0, -0.3, 0));
    b.add(box(0.14, 0.14, 0.15, MAT.amarelo, 0, -0.66, 0)); // luvas
    corpo.add(b);
  }
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), MAT.pele); cabeca.position.y = 1.75; corpo.add(cabeca);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), corCapacete);
  cap.position.y = 1.8; corpo.add(cap);
  const aba = cyl(0.23, 0.23, 0.03, corCapacete, 0, 1.8, 0.04, 14); corpo.add(aba);
  corpo.add(box(0.2, 0.06, 0.05, MAT.vidro, 0, 1.76, 0.15)); // óculos
  corpo.add(box(0.14, 0.2, 0.08, MAT.preto, 0.2, 1.35, -0.18)); // rádio
  sombras(g, true, false);
  let fase = 0;
  g.userData.animar = (dt, vel) => {
    fase += dt * vel * 2.2;
    const a = vel > 0.1 ? Math.sin(fase) * 0.6 : 0;
    pernaE.rotation.x = a; pernaD.rotation.x = -a;
    bracoE.rotation.x = -a * 0.8; bracoD.rotation.x = a * 0.8;
    corpo.position.y = vel > 0.1 ? Math.abs(Math.cos(fase)) * 0.05 : 0;
  };
  return g;
}

/** Árvores e arbustos instanciados (vegetação de mata atlântica degradada / pasto). */
export function vegetacao(pontos) {
  const g = new THREE.Group();
  const troncoG = new THREE.CylinderGeometry(0.15, 0.25, 2.4, 5);
  const copaG = new THREE.IcosahedronGeometry(1.8, 0);
  const tronco = new THREE.InstancedMesh(troncoG, MAT.madeira, pontos.length);
  const copa = new THREE.InstancedMesh(copaG, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }), pontos.length);
  const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const s = new THREE.Vector3(); const p = new THREE.Vector3();
  const cores = [0x4d7c2f, 0x5f8a36, 0x3f6b2a, 0x7a8f3c, 0x56702e];
  pontos.forEach(([x, z, k], i) => {
    const esc = 0.7 + k * 0.9;
    m.compose(p.set(x, 1.2 * esc, z), q.identity(), s.set(esc, esc, esc)); tronco.setMatrixAt(i, m);
    q.setFromEuler(new THREE.Euler(k * 3, k * 7, 0));
    m.compose(p.set(x, 2.9 * esc, z), q, s.set(esc * (1 + k * 0.4), esc * 0.85, esc * (1 + k * 0.3))); copa.setMatrixAt(i, m);
    copa.setColorAt(i, new THREE.Color(cores[Math.floor(k * 997) % cores.length]));
  });
  tronco.castShadow = copa.castShadow = true;
  g.add(tronco, copa);
  return g;
}
