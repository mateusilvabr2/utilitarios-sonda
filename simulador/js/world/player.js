// Operador controlável (a pé ou na viatura), entrada (teclado, mouse, toque) e câmera em 3ª pessoa.
import * as THREE from '../vendor/three.module.min.js';
import * as MD from './models.js';

export class Input {
  constructor(canvas, joyEl) {
    this.keys = new Set();
    this.joy = { x: 0, y: 0 };
    this.rot = { dx: 0, dy: 0 };
    this.zoom = 0;
    this.bloqueado = false;
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.keys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    // câmera: arrastar (mouse ou 1 dedo) e pinça/roda para zoom
    const ptrs = new Map();
    let pinch = 0;
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
    canvas.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      if (ptrs.size === 1) { this.rot.dx += e.clientX - p.x; this.rot.dy += e.clientY - p.y; }
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoom += (pinch - d) * 0.08;
        pinch = d;
      }
    });
    const fim = (e) => { ptrs.delete(e.pointerId); pinch = 0; };
    canvas.addEventListener('pointerup', fim);
    canvas.addEventListener('pointercancel', fim);
    canvas.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY) * 3; e.preventDefault(); }, { passive: false });

    // joystick virtual
    if (joyEl) {
      const knob = joyEl.querySelector('.knob');
      let id = null; let cx = 0; let cy = 0;
      const R = 48;
      const mover = (e) => {
        let dx = e.clientX - cx; let dy = e.clientY - cy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.joy.x = dx / R; this.joy.y = dy / R;
      };
      joyEl.addEventListener('pointerdown', (e) => {
        id = e.pointerId; joyEl.setPointerCapture(id);
        const r = joyEl.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
        mover(e);
      });
      joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === id) mover(e); });
      const solta = (e) => { if (e.pointerId !== id) return; id = null; this.joy.x = 0; this.joy.y = 0; knob.style.transform = ''; };
      joyEl.addEventListener('pointerup', solta);
      joyEl.addEventListener('pointercancel', solta);
    }
  }

  eixo() {
    if (this.bloqueado) return { x: 0, y: 0, correr: false };
    const k = this.keys;
    let x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let y = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    if (Math.abs(this.joy.x) + Math.abs(this.joy.y) > 0.05) { x = this.joy.x; y = this.joy.y; }
    return { x, y, correr: k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(this.joy.x, this.joy.y) > 0.92 };
  }

  consumir() {
    const r = { ...this.rot, zoom: this.zoom };
    this.rot.dx = 0; this.rot.dy = 0; this.zoom = 0;
    if (!this.bloqueado) {
      if (this.keys.has('KeyQ')) r.dx -= 6;
      if (this.keys.has('KeyR')) r.dx += 6;
    }
    return r;
  }
}

const LIMITE_VEL = 40 / 3.6; // 40 km/h — limite de velocidade nas estradas do campo

export class Player {
  constructor(world, input) {
    this.world = world;
    this.input = input;
    this.boneco = MD.operador();
    this.carro = MD.pickup();
    this.pos = new THREE.Vector3();
    this.heading = 0;
    this.naViatura = false;
    this.vel = 0;
    this.velBoneco = 0;
    this.carroH = 0;
    this.cam = { yaw: 0.6, pitch: 0.62, dist: 16, alvoDist: 16 };
    this.foco = new THREE.Vector3();
  }

  anexar() {
    this.world.root.add(this.boneco, this.carro);
  }

  spawn(x, z, carroX, carroZ) {
    this.pos.set(x, 0, z);
    this.naViatura = false;
    this.boneco.visible = true;
    this.carro.position.set(carroX, 0, carroZ);
    this.carro.rotation.y = this.carroH = Math.PI / 2;
    this.foco.copy(this.pos);
    this.anexar();
  }

  get posicaoAtual() { return this.naViatura ? this.carro.position : this.pos; }

  pertoDaViatura() { return !this.naViatura && this.pos.distanceTo(this.carro.position) < 4.5; }

  entrar() { this.naViatura = true; this.boneco.visible = false; this.vel = 0; this.cam.alvoDist = Math.max(this.cam.alvoDist, 24); }

  sair() {
    if (Math.abs(this.vel) > 1) return false;
    this.naViatura = false; this.vel = 0;
    const lado = new THREE.Vector3(0, 0, 2.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.carroH);
    this.pos.copy(this.carro.position).add(lado);
    this.resolver(this.pos, 0.4);
    this.boneco.visible = true;
    this.cam.alvoDist = Math.min(this.cam.alvoDist, 16);
    return true;
  }

  teleportar(x, z) {
    const p = new THREE.Vector3(x, 0, z);
    this.resolver(p, 0.4);
    if (this.naViatura) { this.carro.position.copy(p); this.vel = 0; } else this.pos.copy(p);
    this.foco.copy(p);
  }

  resolver(p, r) {
    const { circ, box } = this.world.colisores;
    let colidiu = false;
    for (const [cx, cz, cr] of circ) {
      const dx = p.x - cx; const dz = p.z - cz; const d = Math.hypot(dx, dz); const min = cr + r;
      if (d < min && d > 1e-4) { p.x = cx + (dx / d) * min; p.z = cz + (dz / d) * min; colidiu = true; }
    }
    for (const [x0, x1, z0, z1] of box) {
      const qx = Math.max(x0, Math.min(p.x, x1)); const qz = Math.max(z0, Math.min(p.z, z1));
      const dx = p.x - qx; const dz = p.z - qz; const d = Math.hypot(dx, dz);
      if (d < r) {
        colidiu = true;
        if (d > 1e-4) { p.x = qx + (dx / d) * r; p.z = qz + (dz / d) * r; }
        else { // dentro da caixa: empurra pela menor face
          const opts = [[p.x - x0, -1, 0], [x1 - p.x, 1, 0], [p.z - z0, 0, -1], [z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0]);
          const [dist, sx, sz] = opts[0];
          p.x += sx * (dist + r); p.z += sz * (dist + r);
        }
      }
    }
    const R = 560; const dc = Math.hypot(p.x, p.z);
    if (dc > R) { p.x *= R / dc; p.z *= R / dc; colidiu = true; }
    return colidiu;
  }

  atualizar(dt) {
    const ax = this.input.eixo();
    const c = this.input.consumir();
    this.cam.yaw -= c.dx * 0.006;
    this.cam.pitch = Math.max(0.22, Math.min(1.35, this.cam.pitch + c.dy * 0.004));
    this.cam.alvoDist = Math.max(6, Math.min(80, this.cam.alvoDist + c.zoom));
    this.cam.dist += (this.cam.alvoDist - this.cam.dist) * Math.min(1, dt * 6);

    const yaw = this.cam.yaw;
    if (this.naViatura) {
      const acel = -ax.y;
      if (acel > 0) this.vel += acel * 5 * dt;
      else if (acel < 0) this.vel += acel * (this.vel > 0 ? 9 : 3) * dt;
      else this.vel *= Math.max(0, 1 - dt * 1.2);
      this.vel = Math.max(-4, Math.min(LIMITE_VEL, this.vel));
      const giro = -ax.x * 1.25 * Math.min(1, Math.abs(this.vel) / 4) * Math.sign(this.vel || 1);
      this.carroH += giro * dt;
      const p = this.carro.position;
      p.x += Math.cos(this.carroH) * this.vel * dt;
      p.z += -Math.sin(this.carroH) * this.vel * dt;
      if (this.resolver(p, 2.0)) this.vel *= 0.3;
      this.carro.rotation.y = this.carroH;
      // câmera tende a ficar atrás do carro
      const atras = this.carroH - Math.PI / 2;
      if (Math.abs(this.vel) > 2 && Math.abs(c.dx) < 1) {
        let d = atras - this.cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        this.cam.yaw += d * Math.min(1, dt * 1.5);
      }
    } else {
      const mag = Math.min(1, Math.hypot(ax.x, ax.y));
      const vmax = ax.correr ? 8.5 : 4.6;
      if (mag > 0.05) {
        const fx = -Math.sin(yaw); const fz = -Math.cos(yaw);
        const rx = Math.cos(yaw); const rz = -Math.sin(yaw);
        const mx = rx * ax.x - fx * ax.y; const mz = rz * ax.x - fz * ax.y;
        const n = Math.hypot(mx, mz) || 1;
        this.pos.x += (mx / n) * vmax * mag * dt;
        this.pos.z += (mz / n) * vmax * mag * dt;
        const alvoH = Math.atan2(mx, mz);
        let d = alvoH - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
        this.heading += d * Math.min(1, dt * 12);
      }
      this.velBoneco = mag * vmax;
      this.resolver(this.pos, 0.45);
      this.boneco.position.copy(this.pos);
      this.boneco.rotation.y = this.heading;
      this.boneco.userData.animar(dt, this.velBoneco);
    }

    const alvo = this.posicaoAtual;
    this.foco.lerp(new THREE.Vector3(alvo.x, 0, alvo.z), Math.min(1, dt * 8));
    const cp = this.cam.pitch; const d = this.cam.dist;
    const cam = this.world.camera;
    cam.position.set(this.foco.x + Math.sin(yaw) * Math.cos(cp) * d, 1.4 + Math.sin(cp) * d, this.foco.z + Math.cos(yaw) * Math.cos(cp) * d);
    cam.lookAt(this.foco.x, 1.4, this.foco.z);
  }

  get velocidadeKmh() { return Math.abs(this.vel) * 3.6; }
}
