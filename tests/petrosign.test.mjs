// Testes do núcleo do PetroSign: motor da rubrica, geometria no PDF e utilitários.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limpar, reamostrar, suavizar, larguras, limites, PERFIS, compactar, descompactar, desenharRubrica } from '../petrosign/js/signature.js';
import { retanguloNaPagina, conter } from '../petrosign/js/geom.js';
import { sha256Hex, nomeArquivoAssinado, validarPerfil } from '../petrosign/js/util.js';

const pt = (x, y, t = 0) => ({ x, y, t });
const variancia = (v) => { const m = v.reduce((a, b) => a + b, 0) / v.length; return v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length; };

test('limpar remove pontos repetidos e mantém o último', () => {
  const r = limpar([pt(0, 0), pt(0.1, 0), pt(5, 0), pt(5.2, 0), pt(9, 0)]);
  assert.deepEqual(r.map((p) => p.x), [0, 5, 9]);
});

test('reamostrar gera pontos igualmente espaçados e interpola o tempo', () => {
  const r = reamostrar([pt(0, 0, 0), pt(30, 0, 300)], 3);
  assert.equal(r.length, 11);
  assert.ok(Math.abs(r[1].x - 3) < 1e-9);
  assert.ok(Math.abs(r[1].t - 30) < 1e-9);
  assert.equal(r[r.length - 1].x, 30);
});

test('suavizar reduz o tremido e preserva as pontas', () => {
  const zigue = Array.from({ length: 40 }, (_, i) => pt(i * 3, i % 2 ? 4 : -4));
  const s = suavizar(zigue, 3);
  assert.equal(s[0], zigue[0]);
  assert.equal(s[s.length - 1], zigue[zigue.length - 1]);
  assert.ok(variancia(s.slice(5, -5).map((p) => p.y)) < variancia(zigue.map((p) => p.y)) / 10);
});

test('larguras: traço rápido fica mais fino que o lento; pontas afinam na caprichada', () => {
  const lento = Array.from({ length: 30 }, (_, i) => pt(i * 3, 0, i * 30));  // 0,1 un/ms
  const rapido = Array.from({ length: 30 }, (_, i) => pt(i * 3, 0, i * 1));  // 3 un/ms
  const wl = larguras(lento, 6, PERFIS.suave);
  const wr = larguras(rapido, 6, PERFIS.suave);
  assert.ok(wr[15] < wl[15], `${wr[15]} !< ${wl[15]}`);
  const wc = larguras(lento, 6, PERFIS.caprichada);
  assert.ok(wc[0] < wc[15] * 0.5 && wc[29] < wc[15] * 0.5);
  const wo = larguras(lento, 6, PERFIS.original);
  assert.ok(wo.every((v) => v === 6));
});

test('larguras sem tempo (t ausente) não gera NaN', () => {
  const w = larguras([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 6, y: 0 }, { x: 9, y: 0 }], 6, PERFIS.caprichada);
  assert.ok(w.every(Number.isFinite));
});

test('limites envolve a rubrica com margem; vazio dá null', () => {
  assert.equal(limites([]), null);
  const b = limites([[pt(10, 20), pt(110, 70)]], { modo: 'original', espessura: 5 });
  assert.ok(b.x < 10 && b.y < 20 && b.x + b.w > 110 && b.y + b.h > 70);
});

test('compactar/descompactar preserva os traços', () => {
  const t = [[pt(1.23, 4.56, 7), pt(8, 9, 10)]];
  const volta = descompactar(JSON.parse(JSON.stringify(compactar(t))));
  assert.equal(volta[0].length, 2);
  assert.equal(volta[0][0].x, 1.2);
  assert.equal(volta[0][1].t, 10);
  assert.deepEqual(descompactar(null), []);
});

test('desenharRubrica chama o contexto sem lançar erro (traço de 1, 2 e N pontos)', () => {
  const chamadas = [];
  const ctx = new Proxy({}, { get: (_, k) => (...a) => { chamadas.push(k); }, set: () => true });
  const longo = Array.from({ length: 20 }, (_, i) => pt(i * 4, Math.sin(i) * 10, i * 16));
  desenharRubrica(ctx, [[pt(1, 1)], [pt(1, 1), pt(9, 9)], longo], { modo: 'original' });
  desenharRubrica(ctx, [longo], { modo: 'caprichada' });
  assert.ok(chamadas.includes('arc') && chamadas.includes('quadraticCurveTo') && chamadas.includes('lineTo'));
});

// ---- geometria no PDF ----
const A4 = { x: 0, y: 0, width: 595, height: 842 };
test('geom rot 0: canto superior esquerdo vira y = altura - H', () => {
  const r = retanguloNaPagina({ box: A4, rot: 0, xf: 0, yf: 0, wf: 100 / 595, aspecto: 2 });
  assert.ok(Math.abs(r.width - 100) < 1e-9 && Math.abs(r.height - 50) < 1e-9);
  assert.ok(Math.abs(r.x) < 1e-9 && Math.abs(r.y - 792) < 1e-9 && r.rotate === 0);
});
test('geom rot 90: retângulo no topo-esquerdo exibido', () => {
  const r = retanguloNaPagina({ box: A4, rot: 90, xf: 0, yf: 0, wf: 100 / 842, aspecto: 2 });
  assert.ok(Math.abs(r.x - 50) < 1e-9 && Math.abs(r.y) < 1e-9 && r.rotate === 90);
});
test('geom rot 180 e 270', () => {
  const a = retanguloNaPagina({ box: A4, rot: 180, xf: 0, yf: 0, wf: 100 / 595, aspecto: 2 });
  assert.ok(Math.abs(a.x - 595) < 1e-9 && Math.abs(a.y - 792) < 1e-9 && a.rotate === 180);
  const b = retanguloNaPagina({ box: A4, rot: 270, xf: 0, yf: 0, wf: 100 / 842, aspecto: 2 });
  assert.ok(Math.abs(b.x - (595 - 50)) < 1e-9 && Math.abs(b.y - 842) < 1e-9 && b.rotate === 270);
});
test('geom respeita origem do CropBox e rotação negativa', () => {
  const r = retanguloNaPagina({ box: { x: 10, y: 20, width: 595, height: 842 }, rot: -90, xf: 0, yf: 0, wf: 0.1, aspecto: 1 });
  assert.equal(r.rotate, 270);
  const z = retanguloNaPagina({ box: { x: 10, y: 20, width: 595, height: 842 }, rot: 0, xf: 0, yf: 1, wf: 0.1, aspecto: 1 });
  assert.ok(z.y >= 20 - 60 && z.x === 10);
});
test('conter mantém a assinatura dentro da página', () => {
  const c = conter({ xf: 0.95, yf: 0.99, wf: 0.3 }, 2, 1.414);
  assert.ok(c.xf + c.wf <= 1 + 1e-9 && c.yf + c.hf <= 1 + 1e-9);
});

// ---- utilitários ----
test('sha256Hex confere com valor conhecido', async () => {
  assert.equal(await sha256Hex(new TextEncoder().encode('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
test('nomeArquivoAssinado limpa acentos e extensão', () => {
  assert.equal(nomeArquivoAssinado('Permissão de Trabalho nº 12.pdf'), 'Permissao_de_Trabalho_n_12-assinado.pdf');
  assert.equal(nomeArquivoAssinado(''), 'documento-assinado.pdf');
});
test('validarPerfil exige nome, função e matrícula', () => {
  assert.equal(validarPerfil({}).ok, false);
  const v = validarPerfil({ nome: '  Fulano   de Tal ', funcao: 'Supervisor', matricula: ' 12345 ' });
  assert.ok(v.ok);
  assert.deepEqual(v.perfil, { nome: 'Fulano de Tal', funcao: 'Supervisor', matricula: '12345' });
  assert.ok(validarPerfil({ nome: 'Fulano', funcao: 'X', matricula: '<b>' }).erros.matricula);
});
