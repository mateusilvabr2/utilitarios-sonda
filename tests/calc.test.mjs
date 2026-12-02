// Testes do núcleo de cálculo contra os valores calculados pela planilha original (em cache).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/calc.js';
import { DATA } from '../js/data.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test('capacidade interna — CAPACIDADES!E11 = 0,018990239', () => {
  near(C.capacidadeInterna(2.441), 0.018990239044214, 1e-9);
});
test('capacidade anular — CAPACIDADES!M13 = 0,1050578306', () => {
  near(C.capacidadeAnular(6.366, 2.75), 0.1050578306176, 1e-9);
});
test('capacidade anular + tubo — CAPACIDADES!U15 = 0,1240475096', () => {
  near(C.capacidadeAnularTubo(6.366, 2.75, 2.441), 0.1240475095646, 1e-9);
});

test('BSW — CÁLCULO DE BSW (B8=10, D8=13, E11=125, E13=54)', () => {
  const r = C.bswProducao(10, 13, 125, 54);
  near(r.tempoH, 3);
  near(r.total.m3d, 158.982511923688, 1e-9);   // N4
  near(r.agua.m3d, 68.6804451510334, 1e-9);     // N9
  near(r.oleo.m3d, 90.302066772655, 1e-9);      // N15
  near(r.bswPct, 43.2, 1e-9);                   // E17
});
test('BSW — horário final não pode ser menor ou igual ao inicial', () => {
  assert.ok(C.bswProducao(13, 10, 125, 54).erro);
});

test('Medição de gás — MEDIÇÃO DE PRODUÇÃO!D12 = 39200 (bean 40/64, pressão 125 psi)', () => {
  assert.equal(C.medicaoGas('40/64', 125), 39200);
});

test('Slack-off — SLACK-OFF!D12 = 29,2854144 (prof 1691, peso 8000, tubo 2 7/8")', () => {
  near(C.slackOff(1691, 8000, 2.875).cm, 29.2854144, 1e-9);
  assert.equal(C.slackOff(1691, 8000, 2.875).constante, 0.66);
});

test('Amortecimento (kick) — AMORTECIMENTO!G9:G14', () => {
  const r = C.amortecimentoKick(73, 120, 142, 2501);
  near(r.pressaoHidrostaticaPsi, 4461.179, 1e-9);     // G9
  near(r.pesoEspecificoLbFt3, 77.5546998591868, 1e-9); // G10
  near(r.gradienteFormacaoPsiM, 1.679, 1e-9);          // G11
  near(r.gradienteAmortecimentoPsiM, 1.7837580967613, 1e-9); // G12
  near(r.pressaoFraturaPsi, 5252.1, 1e-9);             // G13
  near(r.pressaoMaxSuperficiePsi, 790.921, 1e-9);      // G14
});

test('Amortecimento (normal) — AMORTECIMENTO (2)!F8:F13', () => {
  const r = C.amortecimentoNormal(93, 130, 907);
  near(r.pressaoHidrostaticaPsi, 1452.46, 1e-9);       // F8
  near(r.pesoEspecificoLbFt3, 69.6256171803845, 1e-9); // F9
  near(r.gradienteFormacaoPsiM, 1.45805953693495, 1e-9); // F10
  near(r.gradienteAmortecimentoPsiM, 1.60138919514884, 1e-9); // F11
  near(r.pressaoFraturaPsi, 1904.7, 1e-9);             // F12
  near(r.pressaoMaxSuperficiePsi, 452.24, 1e-9);       // F13
});

test('Mistura — balanço: MISTURA!B14, F11, L14 (90 bbl/65 lb; 100 bbl/88 lb)', () => {
  const r = C.misturaBalanco(90, 65, 100, 88);
  near(r.volumeBbl, 190);      // B14
  near(r.massa, 14650);        // F11
  near(r.pesoLbFt3, 77.1052631578947, 1e-9); // L14
});

test('Mistura — ajuste: volume e peso a adicionar (fórmulas B30 / L30)', () => {
  const r = C.misturaAjuste(200, 80, 100, 70); // vAdd=100, massaAdd=16000-7000=9000 → 90
  near(r.volumeAdicionar, 100);
  near(r.pesoAdicionar, 90, 1e-9);
  assert.ok(C.misturaAjuste(50, 80, 100, 70).erro);
});

test('Cubagem vertical — π·r²·h (raio 1,5 m, altura 4 m)', () => {
  near(C.cubagemVertical(1.5, 4).resultados[0].value, Math.PI * 2.25 * 4, 1e-9);
});
test('Cubagem horizontal — π/4·D²·L (D 2 m, L 5 m)', () => {
  near(C.cubagemHorizontal(2, 5).resultados[0].value, Math.PI / 4 * 4 * 5, 1e-9);
});
test('Cubagem retangular — A·L·C (2 × 3 × 4)', () => {
  near(C.cubagemRetangular(2, 3, 4).resultados[0].value, 24, 1e-9);
});

test('Cilindro deitado — nível cheio = volume total; nível zero = 0', () => {
  const r = C.cilindroDeitado(2.4, 10);
  near(r.totalLitros, Math.PI / 4 * 5.76 * 10 * 1000, 1e-9);
  near(r.litrosEm(2.4), r.totalLitros, 1e-9);
  near(r.litrosEm(0), 0, 1e-12);
  near(r.litrosEm(1.2), r.totalLitros / 2, 1e-9); // meio tanque
});

test('Vazão diária — total = óleo/(1−BSW); água = total − óleo', () => {
  const r = C.vazaoDiaria(70, 30);
  near(r.total.m3d, 100, 1e-9);
  near(r.agua.m3d, 30, 1e-9);
  near(r.total.bbld, 629, 1e-9);
});

test('Bomba triplex — 0,0002428·D²·L por curso', () => {
  const r = C.bombaTriplex(5.5, 10, 60, 4.2);
  near(r.porCursoBbl, 0.0002428 * 302.5, 1e-9);
  near(r.teoricaBblMin, 60 * 0.0002428 * 302.5, 1e-9);
});
test('Bomba duplex — volume por curso e eficiência', () => {
  const r = C.bombaDuplex(5.5, 10, 2, 60, 4);
  assert.ok(r.porCursoBbl > 0);
  near(r.eficienciaPct, (4 / r.teoricaBblMin) * 100, 1e-9);
});

test('Colchão de areia — litros = altura × capacidade × 159', () => {
  const r = C.colchaoAreia(0.062, 100);
  near(r.litros, 100 * 0.062 * 159, 1e-9);
  near(r.baldes15L, r.litros / 15, 1e-9);
});

test('Volumes — fatores da tabela batem com as fórmulas da planilha (amostra)', () => {
  const linha = DATA.volumes.find((l) => l.casing.startsWith('5 1/2') && l.weight === 14 && l.tubing.startsWith('2 3/8'));
  const v = C.volumes(linha, 1000);
  near(v[0].value, 74.8, 1e-9); // F8 = D8 × 0,0748
  near(v[4].value, 5, 1e-9);    // J8 = D8 × 0,005
});
test('Volumes — 33 linhas, uma por combinação da aba VOLUMES', () => {
  assert.equal(DATA.volumes.length, 33);
});

test('Circulação e Cavins — dados presentes', () => {
  assert.equal(DATA.circulacao_rows.length, 6);
  assert.equal(DATA.cavins.length, 9);
  assert.equal(DATA.cavins[0].bcs_max, 150);
});

// ---------- Diferencial de pressão (packer) — valores em cache da planilha ----------
const REV_7_23 = { id: 6.366 };
const TUB_2_3_8_EU = { id: 1.995, od: 2.375, peso: 4.7, tracao: 104340 };
test('packer — tração necessária e forças (planilha: N8, J14, J15, J22, J23)', () => {
  const r = C.diferencialPacker({ operacao: 2, profM: 1490, rev: REV_7_23, tub: TUB_2_3_8_EU, pesoFluidoLbFt3: 70, cisalhamentoLbf: 30000, pressaoFormacaoKgCm2: 155 });
  near(r.pesoArLbf, 22976.843, 1e-7);        // J14
  near(r.pesoEmpuxoLbf, 19694.2981863722, 1e-7); // J15
  near(r.tracaoNecessariaLbf, 52764.3098540801, 1e-7); // N8
  near(r.forcaAbaixoLbf, 70118.758801386, 1e-7); // J22
  near(r.forcaAcimaLbf, 73188.770469094, 1e-7);  // J23
  near(r.pressaoAbaixoPsi, 2204.1, 1e-9);    // J20
  near(r.pressaoAcimaPsi, 2398.9, 1e-9);     // J21
  near(r.areaRevPol2, 31.81287546, 1e-7);    // J18
  near(r.areaAcimaPol2, 30.50930446, 1e-7);  // J19
  near(r.fatorFlutuacao, 0.857136821902476, 1e-9); // G4
  assert.equal(r.codigo, '23');              // segura (N8 <= 80% de 104340)
});
test('packer — desequipar com tração acima do limite gera recomendações', () => {
  const r = C.diferencialPacker({ operacao: 2, profM: 1490, rev: REV_7_23, tub: TUB_2_3_8_EU, pesoFluidoLbFt3: 70, cisalhamentoLbf: 62000, pressaoFormacaoKgCm2: 155 });
  assert.equal(r.codigo, '22');               // entre 80% e 100%: perigosa
  assert.ok(r.recuperacao.volumeRecuperarBbl > 0);
  assert.ok(r.colchao.alturaM > 0);
});
test('packer — tração acima da resistência do tubo = impossível (código 1x)', () => {
  const r = C.diferencialPacker({ operacao: 1, profM: 1490, rev: REV_7_23, tub: TUB_2_3_8_EU, pesoFluidoLbFt3: 70, cisalhamentoLbf: 120000, pressaoFormacaoKgCm2: 155 });
  assert.equal(r.codigo, '11');
  assert.equal(r.recuperacao, undefined);     // só aparece na desequipagem
});
