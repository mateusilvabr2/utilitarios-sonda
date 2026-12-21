// Mundo 3D: terreno, estradas, linhas, instalações, poços, sinalização e rótulos.
import * as THREE from '../vendor/three.module.min.js';
import * as MD from './models.js';

// ruído determinístico simples (value noise)
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, z) {
  const xi = Math.floor(x); const zi = Math.floor(z); const xf = x - xi; const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf); const v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi); const b = hash(xi + 1, zi); const c = hash(xi, zi + 1); const d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, z) => noise(x, z) * 0.55 + noise(x * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, z * 4.3) * 0.17;
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

const COR_STATUS = { OP: 0x34d399, ALARME: 0xfbbf24, PARADO: 0xef4444, INTERVENCAO: 0x38bdf8, COMPLETACAO: 0x38bdf8 };

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const mobile = matchMedia('(pointer: coarse)').matches;
    this.mobile = mobile;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc9d6df);
    this.scene.fog = new THREE.Fog(0xc9d6df, 220, 720);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1600);

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x5b4a3a, 0.9);
    this.scene.add(hemi);
    this.sol = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sol.castShadow = true;
    const sm = mobile ? 1024 : 2048;
    this.sol.shadow.mapSize.set(sm, sm);
    const c = this.sol.shadow.camera; c.left = -60; c.right = 60; c.top = 60; c.bottom = -60; c.near = 1; c.far = 300;
    this.sol.shadow.bias = -0.0006;
    this.sol.shadow.normalBias = 0.04;
    this.scene.add(this.sol, this.sol.target);
    this.solDir = new THREE.Vector3(-0.55, 1, 0.35).normalize();

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.labelsEl = document.getElementById('labels');
    this.relogio = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = innerWidth; const h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  limpar() {
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.scene.remove(this.root);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    if (this.labelsEl) this.labelsEl.innerHTML = '';
  }

  /** Monta o campo a partir da definição. */
  construir(field) {
    this.limpar();
    this.field = field;
    this.colisores = { circ: [], box: [] };
    this.interativos = [];
    this.pocos = new Map();
    this.labels = [];
    this.vazamentos = new Map();

    this.terreno();
    const st = field.estacao; const bs = field.base;

    // estradas: base → estação e estação → cada poço
    const estradas = [[bs, st]];
    for (const w of field.wells) estradas.push([st, w]);
    for (const [a, b] of estradas) this.estrada(a, b);

    // estação coletora
    const est = MD.estacaoColetora();
    est.position.set(st.x, 0, st.z);
    this.root.add(est);
    this.estacao = est;
    for (const [x0, x1, z0, z1] of est.userData.colisoresBox) this.colisores.box.push([st.x + x0, st.x + x1, st.z + z0, st.z + z1]);
    this.interativos.push({ tipo: 'estacao', id: 'estacao', x: st.x - 16, z: st.z - 3, r: 9, nome: 'Estação coletora' });
    this.label({ x: st.x, y: 12, z: st.z }, 'ESTAÇÃO COLETORA', 'fac');

    // base operacional
    const base = MD.baseOperacional();
    base.position.set(bs.x, 0, bs.z);
    this.root.add(base);
    for (const [x0, x1, z0, z1] of base.userData.colisoresBox) this.colisores.box.push([bs.x + x0, bs.x + x1, bs.z + z0, bs.z + z1]);
    this.interativos.push({ tipo: 'base', id: 'base', x: bs.x - 22, z: bs.z - 3, r: 8, nome: 'Central de operações' });
    this.interativos.push({ tipo: 'almox', id: 'almox', x: bs.x + 26, z: bs.z - 9.5, r: 6, nome: 'Almoxarifado de ferramentas' });
    this.label({ x: bs.x - 22, y: 6, z: bs.z - 11 }, 'BASE OPERACIONAL', 'fac');
    this.label({ x: bs.x + 26, y: 5, z: bs.z - 14 }, 'ALMOXARIFADO', 'fac');
    this.label({ x: bs.x + 8, y: 9, z: bs.z - 14 }, 'OFICINA', 'fac');
    // frota estacionada
    const frota = [[MD.pickup(), -5, 9], [MD.pickup(), 0, 9], [MD.caminhaoTanque(MD.MAT.branco, MD.MAT.preto), 6, 8], [MD.caminhaoTanque(MD.MAT.branco, MD.MAT.cinza), 14, 8], [MD.caminhaoMunck(false), 22, 8]];
    for (const [obj, x, z] of frota) {
      obj.position.set(bs.x + x, 0, bs.z + z); obj.rotation.y = Math.PI / 2;
      this.root.add(obj);
      this.colisores.circ.push([bs.x + x, bs.z + z - 1.5, 1.6], [bs.x + x, bs.z + z + 1.5, 1.6]);
    }
    this.label({ x: bs.x + 6, y: 4.5, z: bs.z + 8 }, 'Hot oil HO-01', 'veh');
    this.label({ x: bs.x + 14, y: 4.5, z: bs.z + 8 }, 'Caminhão vácuo', 'veh');
    this.label({ x: bs.x + 22, y: 4.5, z: bs.z + 8 }, 'Munck MK-02', 'veh');

    // poços
    for (const w of field.wells) this.poco(w);

    // linhas de produção / injeção (dutos sobre dormentes)
    field.wells.forEach((w, i) => this.duto(w, i));

    // sonda e munck
    const ws = field.wells.find((w) => w.id === field.sonda);
    if (ws) {
      const s = MD.sonda();
      s.position.set(ws.x, 0, ws.z);
      s.rotation.y = this.pocos.get(ws.id).grupo.rotation.y;
      this.root.add(s);
      this.sonda = s;
      this.colisoresDe(s, s.userData.colisores);
      this.interativos.push({ tipo: 'sonda', id: ws.id, x: ws.x + 5, z: ws.z + 5, r: 9, nome: 'Sonda SPT-01' });
      this.label({ x: ws.x, y: 24, z: ws.z }, 'SONDA SPT-01', 'fac');
    }
    const wm = field.wells.find((w) => w.id === field.munck);
    if (wm) {
      const m = MD.caminhaoMunck(true);
      const rot = this.pocos.get(wm.id).grupo.rotation.y;
      const off = new THREE.Vector3(-4, 0, 6).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      m.position.set(wm.x + off.x, 0, wm.z + off.z);
      m.rotation.y = rot;
      this.root.add(m);
      this.munck = m;
      this.colisores.circ.push([m.position.x, m.position.z, 3.2]);
      this.interativos.push({ tipo: 'munck', id: wm.id, x: m.position.x, z: m.position.z, r: 7, nome: 'Munck MK-01' });
      this.label({ x: m.position.x, y: 6, z: m.position.z }, 'MUNCK MK-01', 'veh');
    }

    this.vegetacao();

    // marcador de objetivo
    this.marcador = new THREE.Group();
    const losango = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    losango.scale.y = 1.6;
    const anel = new THREE.Mesh(new THREE.RingGeometry(3.5, 4.2, 40), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    anel.rotation.x = -Math.PI / 2; anel.position.y = 0.3;
    this.marcador.add(losango, anel);
    this.marcador.userData = { losango, anel };
    this.marcador.visible = false;
    this.root.add(this.marcador);

    // seta-guia junto ao jogador
    const seta = new THREE.Shape();
    seta.moveTo(0, 1.2); seta.lineTo(0.7, 0); seta.lineTo(0.25, 0); seta.lineTo(0.25, -0.8); seta.lineTo(-0.25, -0.8); seta.lineTo(-0.25, 0); seta.lineTo(-0.7, 0); seta.closePath();
    this.seta = new THREE.Mesh(new THREE.ShapeGeometry(seta), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    this.seta.rotation.x = -Math.PI / 2;
    this.seta.visible = false;
    this.root.add(this.seta);
  }

  terreno() {
    const S = 1600; const N = 160;
    const geo = new THREE.PlaneGeometry(S, S, N, N);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cores = new Float32Array(pos.count * 3);
    const cMassape = new THREE.Color(0x5e4b3b); const cPasto = new THREE.Color(0x6f8a3a); const cSeco = new THREE.Color(0xa49a5c); const cMata = new THREE.Color(0x3f6324);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const h = (fbm(x / 140, z / 140) - 0.35) * 70 * smooth(360, 700, r);
      pos.setY(i, Math.max(-0.5, h));
      const n = fbm(x / 60 + 10, z / 60 - 4);
      const m = fbm(x / 25, z / 25);
      tmp.copy(cPasto).lerp(cSeco, smooth(0.35, 0.75, n)).lerp(cMassape, smooth(0.55, 0.85, m) * 0.6);
      if (h > 8) tmp.lerp(cMata, smooth(8, 30, h));
      cores[i * 3] = tmp.r; cores[i * 3 + 1] = tmp.g; cores[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    geo.computeVertexNormals();
    const chao = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    chao.receiveShadow = true;
    this.root.add(chao);
  }

  estrada(a, b) {
    const dx = b.x - a.x; const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const mat = new THREE.MeshStandardMaterial({ color: 0xb08d63, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, len), mat);
    m.rotation.set(-Math.PI / 2, 0, Math.atan2(dx, dz));
    m.position.set((a.x + b.x) / 2, 0.04, (a.z + b.z) / 2);
    m.receiveShadow = true;
    this.root.add(m);
    for (const p of [a, b]) {
      const c = new THREE.Mesh(new THREE.CircleGeometry(3, 16), mat);
      c.rotation.x = -Math.PI / 2; c.position.set(p.x, 0.04, p.z);
      this.root.add(c);
    }
  }

  poco(w) {
    const fab = MD.UNIDADES[w.tipo];
    const g = fab();
    const st = this.field.estacao;
    const rot = -Math.atan2(st.z - w.z, st.x - w.x);
    g.position.set(w.x, 0, w.z);
    g.rotation.y = rot;
    this.root.add(g);
    this.colisoresDe(g, g.userData.colisores);
    // sinalizador de status
    const bea = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color: COR_STATUS.OP }));
    const altura = { BM: 7.6, BCP: 5.2, BCS: 3.4, GL: 3.4, INJ: 3, COMP: 3 }[w.tipo] || 4;
    bea.position.set(w.x, altura, w.z);
    this.root.add(bea);
    // placa de identificação
    const placa = new THREE.Group();
    placa.add(MD.box(0.08, 1.4, 0.08, MD.MAT.acoEsc, 0, 0.7, 0));
    placa.add(MD.box(1.1, 0.5, 0.05, MD.MAT.amarelo, 0, 1.4, 0));
    const pp = new THREE.Vector3(2.2, 0, 2.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    placa.position.set(w.x + pp.x, 0, w.z + pp.z);
    placa.rotation.y = rot;
    this.root.add(placa);
    const lbl = this.label({ x: w.x, y: altura + 1.6, z: w.z }, w.id, 'poco');
    this.pocos.set(w.id, { def: w, grupo: g, beacon: bea, label: lbl });
    this.interativos.push({ tipo: 'poco', id: w.id, x: w.x, z: w.z, r: w.tipo === 'BM' ? 8 : 6, nome: `Poço ${w.id} (${w.tipo})` });
  }

  colisoresDe(g, lista = []) {
    const eixo = new THREE.Vector3(0, 1, 0);
    for (const [lx, lz, r] of lista) {
      const p = new THREE.Vector3(lx, 0, lz).applyAxisAngle(eixo, g.rotation.y);
      this.colisores.circ.push([g.position.x + p.x, g.position.z + p.z, r]);
    }
  }

  duto(w, i) {
    if (w.tipo === 'COMP') return;
    const st = this.field.estacao;
    const g = this.pocos.get(w.id).grupo;
    const saida = new THREE.Vector3(2.6, 0.35, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position);
    const cor = w.tipo === 'INJ' ? MD.MAT.verde : MD.MAT.linha;
    // desloca a linha lateralmente em relação à estrada
    const dir = new THREE.Vector3(st.x - w.x, 0, st.z - w.z).normalize();
    const lat = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(4.5);
    const p1 = saida.clone().add(lat.clone().multiplyScalar(0.2));
    const p2 = new THREE.Vector3(st.x - 20 + (i % 9) * 1.0, 0.35, st.z - 11 - (i > 8 ? 2 : 0));
    const meio1 = p1.clone().add(lat); meio1.y = 0.35;
    const meio2 = p2.clone().add(new THREE.Vector3(0, 0, -6)).add(lat.clone().multiplyScalar(0.3));
    const pts = [saida, meio1, meio2, p2];
    for (let k = 0; k < pts.length - 1; k++) this.root.add(MD.barra([pts[k].x, 0.35, pts[k].z], [pts[k + 1].x, 0.35, pts[k + 1].z], 0.08, cor, 6));
    // dormentes
    const a = meio1; const b = meio2; const len = a.distanceTo(b);
    for (let d = 5; d < len; d += 12) {
      const p = a.clone().lerp(b, d / len);
      this.root.add(MD.box(0.25, 0.28, 0.8, MD.MAT.concreto, p.x, 0.14, p.z));
    }
    if (w.tipo === 'GL') {
      const off = lat.clone().multiplyScalar(-0.35);
      this.root.add(MD.barra([a.x + off.x, 0.3, a.z + off.z], [b.x + off.x, 0.3, b.z + off.z], 0.06, MD.MAT.amarelo, 6));
    }
    // ponto potencial de vazamento (meio da linha)
    const pv = a.clone().lerp(b, 0.5);
    this.vazamentos.set(w.id, { x: pv.x, z: pv.z, obj: null });
  }

  vegetacao() {
    const pts = [];
    const longe = (x, z) => {
      const f = this.field;
      if (Math.hypot(x - f.estacao.x, z - f.estacao.z) < 40) return false;
      if (Math.hypot(x - f.base.x, z - f.base.z) < 48) return false;
      for (const w of f.wells) if (Math.hypot(x - w.x, z - w.z) < 22) return false;
      // evita estradas (distância ponto-segmento)
      const segs = [[f.base, f.estacao], ...f.wells.map((w) => [f.estacao, w])];
      for (const [a, b] of segs) {
        const dx = b.x - a.x; const dz = b.z - a.z; const l2 = dx * dx + dz * dz;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
        if (Math.hypot(x - (a.x + t * dx), z - (a.z + t * dz)) < 10) return false;
      }
      return true;
    };
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let tent = 0;
    const alvo = this.mobile ? 520 : 900;
    while (pts.length < alvo && tent < 12000) {
      tent++;
      const r = 40 + rnd() * 620; const a = rnd() * Math.PI * 2;
      const x = Math.cos(a) * r; const z = Math.sin(a) * r;
      const dens = fbm(x / 90, z / 90);
      if (dens < 0.42 && r < 380) continue;
      if (!longe(x, z)) continue;
      const k = rnd();
      pts.push([x, z, k]);
      if (r < 380) this.colisores.circ.push([x, z, 0.6]);
    }
    // ajusta altura ao terreno nas bordas
    this.root.add(MD.vegetacao(pts.map(([x, z, k]) => [x, z, k])));
  }

  label(pos, txt, cls) {
    if (!this.labelsEl) return null;
    const el = document.createElement('div');
    el.className = `lbl lbl-${cls}`;
    el.innerHTML = cls === 'poco' ? `<i></i><span>${txt}</span>` : `<span>${txt}</span>`;
    this.labelsEl.appendChild(el);
    const l = { pos: new THREE.Vector3(pos.x, pos.y, pos.z), el, cls };
    this.labels.push(l);
    return l;
  }

  /** Atualiza animações e sinalização a partir do estado da simulação. */
  atualizar(dt, sim, foco, alvo, missaoPocos) {
    this.relogio += dt;
    const t = this.relogio;
    for (const [id, p] of this.pocos) {
      const ws = sim.wells[id];
      if (!ws) continue;
      const ativo = (ws.status === 'OP' || ws.status === 'ALARME') && !['CORREIA', 'CORREIA_BCP', 'ENERGIA'].includes(ws.falha);
      const rev = p.def.tipo === 'BCP' && ws.falha === 'ENERGIA' && t % 60 < 40;
      p.grupo.userData.animar?.(dt, ativo, ws.falha === 'PANCADA' ? 9 : 7, rev);
      const cor = COR_STATUS[ws.status] || COR_STATUS.OP;
      p.beacon.material.color.setHex(cor);
      p.beacon.rotation.y += dt * 1.5;
      p.beacon.position.y += Math.sin(t * 2 + p.def.x) * 0.004;
      if (p.label) {
        p.label.el.dataset.st = ws.status;
        p.label.el.classList.toggle('missao', !!(missaoPocos && missaoPocos.has(id)));
      }
      // vazamento visual
      const vz = this.vazamentos.get(id);
      if (vz) {
        if (ws.vazamento && !vz.obj) vz.obj = this.criarVazamento(vz);
        if (!ws.vazamento && vz.obj) { this.root.remove(vz.obj); vz.obj = null; }
        if (vz.obj) vz.obj.userData.animar(dt, t);
      }
    }
    this.sonda?.userData.animar(dt);
    this.munck?.userData.animar(dt, t);
    this.estacao?.userData.animar(dt, t);

    // marcador e seta
    if (alvo) {
      this.marcador.visible = true;
      this.marcador.position.set(alvo.x, 0, alvo.z);
      const { losango, anel } = this.marcador.userData;
      losango.position.y = 11 + Math.sin(t * 3) * 0.6;
      losango.rotation.y += dt * 2;
      const s = 1 + (t % 1.5) / 1.5 * 0.6;
      anel.scale.set(s, s, s);
      anel.material.opacity = 0.8 - (t % 1.5) / 1.5 * 0.7;
      const dx = alvo.x - foco.x; const dz = alvo.z - foco.z;
      const d = Math.hypot(dx, dz);
      this.seta.visible = d > 14;
      if (this.seta.visible) {
        this.seta.position.set(foco.x + (dx / d) * 3.2, 0.25, foco.z + (dz / d) * 3.2);
        this.seta.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz));
      }
    } else {
      this.marcador.visible = false; this.seta.visible = false;
    }

    // sol acompanha o foco (sombras nítidas perto do jogador)
    this.sol.position.copy(foco).addScaledVector(this.solDir, 120);
    this.sol.target.position.copy(foco);
  }

  criarVazamento(vz) {
    const g = new THREE.Group();
    const poca = new THREE.Mesh(new THREE.CircleGeometry(2.4, 20), MD.MAT.oleo);
    poca.rotation.x = -Math.PI / 2; poca.position.y = 0.06; poca.scale.set(1.3, 0.8, 1);
    g.add(poca);
    const n = 40;
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x1a1a1a, size: 0.18 }));
    g.add(pts);
    const fases = Array.from({ length: n }, (_, i) => i / n);
    const placa = MD.box(1.2, 0.8, 0.05, MD.MAT.vermelho, 3, 1.4, 0);
    g.add(placa, MD.box(0.06, 1.4, 0.06, MD.MAT.acoEsc, 3, 0.7, 0));
    g.position.set(vz.x, 0, vz.z);
    g.userData.animar = (dt) => {
      for (let i = 0; i < n; i++) {
        fases[i] = (fases[i] + dt * 0.9) % 1;
        const f = fases[i];
        arr[i * 3] = Math.sin(i * 2.3) * f * 1.6;
        arr[i * 3 + 1] = 0.4 + f * 2.6 - f * f * 3.2;
        arr[i * 3 + 2] = Math.cos(i * 1.7) * f * 0.8;
      }
      geo.attributes.position.needsUpdate = true;
    };
    this.root.add(g);
    return g;
  }

  /** Projeta rótulos HTML. */
  projetarRotulos(foco) {
    const w = innerWidth; const h = innerHeight;
    const v = new THREE.Vector3();
    for (const l of this.labels) {
      const d = l.pos.distanceTo(foco);
      const max = l.cls === 'fac' ? 400 : l.cls === 'veh' ? 60 : 220;
      v.copy(l.pos).project(this.camera);
      const vis = d < max && v.z < 1 && v.x > -1.2 && v.x < 1.2 && v.y > -1.2 && v.y < 1.2;
      if (!vis) { if (l.vis !== false) { l.el.style.display = 'none'; l.vis = false; } continue; }
      if (l.vis !== true) { l.el.style.display = ''; l.vis = true; }
      l.el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * w}px,${((1 - v.y) / 2) * h}px)`;
      l.el.style.opacity = String(Math.max(0.25, 1 - d / max));
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
