// Núcleo de cálculo — funções puras, sem DOM. Cada fórmula replica a aba de origem.
// Constantes de conversão usadas na planilha original:
export const BBL_POR_M3 = 6.29;   // 1 m³ = 6,29 bbl (como na planilha)
export const GAL_POR_BBL = 42;
export const LITROS_POR_BBL = 159;

const PI = Math.PI;
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const req = (...xs) => xs.every(isNum);

// ---------- VOLUMES (aba VOLUMES) ----------
// factors = [anular+tubo, revestimento, anular, coluna, aço] em bbl por metro de profundidade
export function volumes(row, profundidadeM) {
  if (!row || !req(profundidadeM)) return null;
  const [anTubo, rev, anular, coluna, aco] = row.factors;
  return [
    { label: 'Anular + tubo', value: profundidadeM * anTubo, unit: 'bbl' },
    { label: 'Revestimento', value: profundidadeM * rev, unit: 'bbl' },
    { label: 'Anular', value: profundidadeM * anular, unit: 'bbl' },
    { label: 'Coluna (tubo)', value: profundidadeM * coluna, unit: 'bbl' },
    { label: 'Volume do aço', value: profundidadeM * aco, unit: 'bbl' },
  ];
}

// ---------- CAPACIDADES (aba CAPACIDADES) — resultados em bbl/m ----------
export function capacidadeInterna(idTuboIn) {
  if (!req(idTuboIn)) return null;
  return 0.003187094 * idTuboIn * idTuboIn;
}
export function capacidadeAnular(idRevIn, odTuboIn) {
  if (!req(idRevIn, odTuboIn)) return null;
  return 0.0031871 * (idRevIn ** 2 - odTuboIn ** 2);
}
export function capacidadeAnularTubo(idRevIn, odTuboIn, idTuboIn) {
  if (!req(idRevIn, odTuboIn, idTuboIn)) return null;
  return 0.0031871 * (idRevIn ** 2 - odTuboIn ** 2) + 0.003187 * idTuboIn ** 2;
}

// ---------- CUBAGEM DE TANQUE (aba CUBAGEM DE TANQUE) ----------
// Todas as entradas em metros. Retorna volume em m³ e conversões.
function converteVolume(m3) {
  const bbl = m3 * BBL_POR_M3;
  return [
    { label: 'Volume', value: m3, unit: 'm³' },
    { label: 'Volume', value: bbl, unit: 'bbl' },
    { label: 'Volume', value: bbl * GAL_POR_BBL, unit: 'gal' },
    { label: 'Volume', value: bbl * LITROS_POR_BBL, unit: 'litros' },
  ];
}
export function cubagemVertical(raioM, alturaM) {
  if (!req(raioM, alturaM)) return null;
  const m3 = PI * raioM ** 2 * alturaM;
  return { resultados: converteVolume(m3), porCm: m3 / (alturaM * 100) };
}
export function cubagemHorizontal(diametroM, comprimentoM) {
  if (!req(diametroM, comprimentoM)) return null;
  const m3 = (PI / 4) * diametroM ** 2 * comprimentoM;
  return { resultados: converteVolume(m3) };
}
export function cubagemRetangular(alturaM, larguraM, comprimentoM) {
  if (!req(alturaM, larguraM, comprimentoM)) return null;
  const m3 = alturaM * larguraM * comprimentoM;
  return { resultados: converteVolume(m3), porCm: m3 / (alturaM * 100) };
}

// ---------- CILINDRO DEITADO (aba CILINDRO DEITADO) ----------
// Área do segmento circular ocupada pelo líquido, para nível h (m) e diâmetro D (m).
export function areaSegmento(diametroM, h) {
  const R = diametroM / 2;
  if (h <= 0) return 0;
  if (h >= diametroM) return PI * R * R;
  const x = (R - h) / R;
  return R * R * Math.acos(x) - (R - h) * Math.sqrt(2 * R * h - h * h);
}
export function cilindroDeitado(diametroM, comprimentoM, alturaDesejadaM) {
  if (!req(diametroM, comprimentoM) || diametroM <= 0 || comprimentoM <= 0) return null;
  const litrosTotal = (PI / 4) * diametroM ** 2 * comprimentoM * 1000;
  const litrosEm = (h) => areaSegmento(diametroM, h) * comprimentoM * 1000;
  const out = {
    totalLitros: litrosTotal,
    totalBbl: (litrosTotal / 1000) * BBL_POR_M3,
    litrosEm,
    bblEm: (h) => (litrosEm(h) / 1000) * BBL_POR_M3,
  };
  if (isNum(alturaDesejadaM)) {
    out.nivel = { altura: alturaDesejadaM, litros: litrosEm(alturaDesejadaM), bbl: out.bblEm(alturaDesejadaM) };
  }
  return out;
}

// ---------- VAZÃO DIÁRIA (aba CÁLCULO VAZÃO DIARIA) ----------
// oleoM3Dia = volume de óleo (m³/dia); bsw em %.
export function vazaoDiaria(oleoM3Dia, bswPct) {
  if (!req(oleoM3Dia, bswPct) || bswPct >= 100) return null;
  const bsw = bswPct / 100;
  const total = oleoM3Dia / (1 - bsw);
  const agua = total - oleoM3Dia;
  const linha = (m3d) => ({ m3d, m3h: m3d / 24, bbld: m3d * BBL_POR_M3, bblh: (m3d * BBL_POR_M3) / 24 });
  return { total: linha(total), oleo: linha(oleoM3Dia), agua: linha(agua) };
}

// ---------- BSW (aba CÁLCULO DE BSW) ----------
export function bswProducao(inicioH, fimH, volRecuperadoBbl, volAguaBbl) {
  if (!req(inicioH, fimH, volRecuperadoBbl, volAguaBbl)) return null;
  const tempo = fimH - inicioH;
  if (tempo <= 0) return { erro: 'O horário final precisa ser maior que o inicial.' };
  if (volRecuperadoBbl <= 0) return { erro: 'O volume recuperado precisa ser maior que zero.' };
  const oleoBbl = volRecuperadoBbl - volAguaBbl;
  const porDia = (bbl) => (bbl / tempo) * 24 / BBL_POR_M3; // m³/dia
  return {
    tempoH: tempo,
    total: { m3d: porDia(volRecuperadoBbl), bbld: porDia(volRecuperadoBbl) * BBL_POR_M3 },
    oleo: { m3d: porDia(oleoBbl), bbld: oleoBbl / tempo * 24 },
    agua: { m3d: porDia(volAguaBbl), bbld: volAguaBbl / tempo * 24 },
    bswPct: (volAguaBbl / volRecuperadoBbl) * 100,
  };
}

// ---------- MEDIÇÃO DE PRODUÇÃO (aba MEDIÇÃO DE PRODUÇÃO) ----------
export const BEAN_CONSTANTE = {
  '8/64': 10, '12/64': 20, '16/64': 40, '20/64': 50, '24/64': 100,
  '28/64': 130, '32/64': 180, '40/64': 280, '48/64': 410, '64/64': 640,
};
// Vazão de gás (m³/dia) = (pressão na cabeça + 15) × constante do bean
export function medicaoGas(bean, pressaoPsi) {
  if (!BEAN_CONSTANTE[bean] || !req(pressaoPsi)) return null;
  return (pressaoPsi + 15) * BEAN_CONSTANTE[bean];
}
// Líquido: volume em bbl/h → bbl/dia e m³/dia
export function medicaoLiquido(bblH) {
  if (!req(bblH)) return null;
  return { bbld: bblH * 24, m3d: (bblH * 24) / BBL_POR_M3 };
}

// ---------- BOMBAS DE LAMA (abas BOMBAS DE LAMA TRI / DUP) — polegadas ----------
// Triplex: deslocamento por curso = 0,0002428 × D² × L (bbl/curso)
export function bombaTriplex(camisaIn, cursoIn, cursosMin, realBblMin) {
  if (!req(camisaIn, cursoIn, cursosMin)) return null;
  const porCurso = 0.0002428 * camisaIn * camisaIn * cursoIn;
  const teorica = cursosMin * porCurso;
  return {
    porCursoBbl: porCurso,
    porCursoGal: porCurso * GAL_POR_BBL,
    teoricaBblMin: teorica,
    eficienciaPct: isNum(realBblMin) && teorica > 0 ? (realBblMin / teorica) * 100 : null,
  };
}
// Duplex: volume por curso = 2 × [π/4·D²·L + π/4·(D² − d²)·L] (in³), × 0,0001031 → bbl
export function bombaDuplex(camisaIn, cursoIn, hasteIn, cursosMin, realBblMin) {
  if (!req(camisaIn, cursoIn, hasteIn, cursosMin)) return null;
  // A planilha usa 3.1416 (não PI()) nesta fórmula; mantém-se igual para fidelidade.
  const PI_PLANILHA = 3.1416;
  const cuIn3 = (PI_PLANILHA * camisaIn ** 2 / 4 * cursoIn + PI_PLANILHA * (camisaIn ** 2 - hasteIn ** 2) * cursoIn / 4) * 2;
  const porCurso = cuIn3 * 0.0001031;
  const teorica = cursosMin * porCurso;
  return {
    porCursoBbl: porCurso,
    porCursoGal: porCurso * GAL_POR_BBL,
    teoricaBblMin: teorica,
    eficienciaPct: isNum(realBblMin) && teorica > 0 ? (realBblMin / teorica) * 100 : null,
  };
}

// ---------- SLACK-OFF (aba SLACK-OFF) ----------
export const SLACK_CONSTANTE = { 2.375: 0.99, 2.875: 0.66, 3.5: 0.43 };
export function slackOff(profundidadeM, pesoLb, tuboIn) {
  const k = SLACK_CONSTANTE[tuboIn];
  if (!k || !req(profundidadeM, pesoLb)) return null;
  return { cm: (profundidadeM * 3.28 * pesoLb * k) / 1000000, constante: k };
}

// ---------- AMORTECIMENTO — poço em kick (aba AMORTECIMENTO) — psi, lb/ft³, m ----------
export function amortecimentoKick(pesoFluidoLbFt3, pressaoCabecaPsi, difPsi, profM) {
  if (!req(pesoFluidoLbFt3, pressaoCabecaPsi, difPsi, profM) || profM <= 0) return null;
  const hidro = pesoFluidoLbFt3 * 0.023 * profM + (pressaoCabecaPsi + difPsi);
  return {
    pressaoHidrostaticaPsi: hidro,
    pesoEspecificoLbFt3: hidro / (0.023 * profM),
    gradienteFormacaoPsiM: pesoFluidoLbFt3 * 0.023,
    gradienteAmortecimentoPsiM: hidro / profM,
    pressaoFraturaPsi: profM * 2.1,
    pressaoMaxSuperficiePsi: profM * 2.1 - hidro,
  };
}

// ---------- AMORTECIMENTO — situação normal (aba AMORTECIMENTO (2)) ----------
export function amortecimentoNormal(pressaoEstaticaKgCm2, difPsi, profM) {
  if (!req(pressaoEstaticaKgCm2, difPsi, profM) || profM <= 0) return null;
  const hidro = pressaoEstaticaKgCm2 * 14.22 + difPsi;
  return {
    pressaoHidrostaticaPsi: hidro,
    pesoEspecificoLbFt3: hidro / (0.023 * profM),
    gradienteFormacaoPsiM: (pressaoEstaticaKgCm2 * 14.22) / profM,
    gradienteAmortecimentoPsiM: hidro / profM,
    pressaoFraturaPsi: profM * 2.1,
    pressaoMaxSuperficiePsi: profM * 2.1 - hidro,
  };
}

// ---------- COLCHÃO DE AREIA (aba COLCHÃO DE AREIA) ----------
export function colchaoAreia(capacidadeBblM, alturaM) {
  if (!req(capacidadeBblM, alturaM)) return null;
  const litros = alturaM * capacidadeBblM * LITROS_POR_BBL;
  return { litros, baldes15L: litros / 15, sacos: litros / 30.4 };
}

// ---------- MISTURA DE FLUIDOS (aba MISTURA DE FLUIDOS) ----------
// Balanço: volumes em bbl, pesos em lb/ft³
export function misturaBalanco(v1, p1, v2, p2) {
  if (!req(v1, p1, v2, p2)) return null;
  const massa = v1 * p1 + v2 * p2;
  const vol = v1 + v2;
  if (vol <= 0) return null;
  return { volumeBbl: vol, pesoLbFt3: massa / vol, massa };
}
// Ajuste: a partir do fluido existente, quanto adicionar para atingir volume e peso desejados
export function misturaAjuste(vDesejado, pDesejado, vExistente, pExistente) {
  if (!req(vDesejado, pDesejado, vExistente, pExistente)) return null;
  const vAdd = vDesejado - vExistente;
  if (vAdd <= 0) return { erro: 'O volume desejado precisa ser maior que o volume existente.' };
  const massaAdd = vDesejado * pDesejado - vExistente * pExistente;
  return { volumeAdicionar: vAdd, pesoAdicionar: massaAdd / vAdd };
}
// Aditivos do pack-fluid (litros, sobre volume em bbl)
export function misturaAditivos(volumeBbl) {
  if (!req(volumeBbl)) return null;
  return { tetracidHibL: volumeBbl * 0.0025 * LITROS_POR_BBL, tetracidGL: volumeBbl * 0.0005 * LITROS_POR_BBL };
}

// ---------- DIFERENCIAL DE PRESSÃO — desassentamento do packer (aba DIFERENCIAL DE PRESSÃO) ----------
// operacao: 1 = equipar, 2 = desequipar. rev = {id} (pol), tub = {id, od, peso (lb/pé), tracao (lbf)}.
// Unidades como na planilha: profundidade em m, fluido em lb/ft³, pressão da formação em kgf/cm².
// Códigos de resultado: 1 = impossível, 2 = perigosa (entre 80% e 100% da tração do tubo), 3 = segura.
export function diferencialPacker({ operacao, profM, rev, tub, pesoFluidoLbFt3, cisalhamentoLbf, pressaoFormacaoKgCm2 }) {
  if (!req(profM, pesoFluidoLbFt3, cisalhamentoLbf, pressaoFormacaoKgCm2) || !rev || !tub) return null;
  const COMP_FT = 3.281;                                    // pés por metro (J4)
  const B4 = rev.id, C4 = tub.id, D4 = tub.od, H4 = tub.peso;
  const E4 = pesoFluidoLbFt3 / 7.4806;                      // fluido em lb/gal
  const G4 = 1 - E4 / 65.5;                                 // fator de flutuação
  const J14 = profM * COMP_FT * H4;                         // peso da coluna no ar (lbf)
  const J15 = J14 * G4;                                     // peso da coluna com empuxo (lbf)
  const J16 = tub.tracao;                                   // tração do tubo novo (lbf)
  const J17 = J16 * 0.8;                                    // 80% da tração
  const J18 = (3.14 * B4 * B4) / 4;                         // área do revestimento (pol²)
  const J19 = J18 - (3.14 * (D4 * D4 - C4 * C4)) / 4;       // área acima do packer (pol²)
  const J20 = pressaoFormacaoKgCm2 * 14.22;                 // pressão abaixo do packer (psi)
  const J21 = 0.023 * pesoFluidoLbFt3 * profM;              // pressão acima do packer (psi)
  const J22 = J20 * J18;                                    // força abaixo do packer (lbf)
  const J23 = J21 * J19;                                    // força acima do packer (lbf)
  const N8 = J15 + cisalhamentoLbf + J23 - J22;             // tração necessária, poço cheio (lbf)

  let sev;
  if (N8 >= J16) sev = 1;
  else if (N8 <= J17) sev = 3;
  else sev = 2;
  const codigo = `${operacao}${sev}`;
  const out = {
    fluidoLbGal: E4, fatorFlutuacao: G4, pesoArLbf: J14, pesoEmpuxoLbf: J15,
    tracaoNovaLbf: J16, limite80Lbf: J17, areaRevPol2: J18, areaAcimaPol2: J19,
    pressaoAbaixoPsi: J20, pressaoAcimaPsi: J21, forcaAbaixoLbf: J22, forcaAcimaLbf: J23,
    tracaoNecessariaLbf: N8, sev, codigo,
  };
  // Só na desequipagem com resultado impossível ou perigoso (códigos 21 e 22)
  if (operacao === 2 && sev !== 3) {
    const K4 = 0.003187 * B4 * B4;
    const N4 = 0.003187 * (D4 * D4 - C4 * C4);
    const O4 = K4 - N4;                                     // volume anular/tubo (bbl/m)
    const N20 = (N8 - J17) / J19;                            // redução de pressão acima do packer (psi)
    const Q20 = N20 / 0.023 / pesoFluidoLbFt3;               // altura correspondente (m)
    const R4 = profM - Q20;
    const T4 = R4 * 0.1706 * E4;
    const U4 = T4 * J19;
    out.recuperacao = {
      reducaoPressaoPsi: N20,
      nivelMinimoM: Q20,
      volumeRecuperarBbl: Q20 * O4,
      novaTracaoLbf: U4 + cisalhamentoLbf + J15 - J22,
    };
    const N24 = (pressaoFormacaoKgCm2 * 14.22) / 0.023 / pesoFluidoLbFt3;   // colchão (m)
    out.colchao = {
      alturaM: N24,
      volumeBbl: N24 * O4,
      pressaoPsi: N24 * 0.023 * pesoFluidoLbFt3,
    };
  }
  return out;
}
