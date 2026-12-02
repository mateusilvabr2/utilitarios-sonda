// Definição dos módulos (uma aba da planilha original = um módulo).
// Cada módulo tem um ou mais "modos"; cada modo tem campos e uma função executa(valores) → blocos.
import * as C from './calc.js';
import { DATA } from './data.js';
import { fmt, fmtFixo } from './format.js';

const num = (id, label, unidade, extra = {}) => ({ id, label, unidade, tipo: 'num', ...extra });
const sel = (id, label, opcoes, extra = {}) => ({ id, label, tipo: 'select', opcoes, ...extra });
const item = (label, valor, unidade) => ({ label, valor, unidade });
const itens = (titulo, lista) => ({ tipo: 'itens', titulo, itens: lista });
const tabela = (cab, linhas, nota) => ({ tipo: 'tabela', cab, linhas, nota });
const nota = (msg) => ({ tipo: 'nota', msg });
const erro = (msg) => ({ tipo: 'erro', msg });
const ok = (msg) => ({ tipo: 'ok', msg });

const POL = (x) => `${x}″`;

const opcoesVolumes = DATA.volumes.map((r, i) => ({
  value: String(i),
  label: `Tubo ${r.tubing}`,
  grupo: `${r.casing} · ${r.weight} lb/pé`,
}));
const opcoesBean = Object.keys(C.BEAN_CONSTANTE).map((b) => ({ value: b, label: `${b} pol` }));
const TUBO_NOME = { '2.375': '2 3/8″', '2.875': '2 7/8″', '3.5': '3 1/2″' };
const opcoesTuboSlack = [2.375, 2.875, 3.5].map((t) => ({ value: String(t), label: TUBO_NOME[String(t)] }));

export const MODULOS = [
  // ---------- Volumes e capacidades ----------
  {
    id: 'volumes', grupo: 'Volumes e capacidades', titulo: 'Volumes de revestimento e tubo',
    origem: 'VOLUMES', resumo: 'Volume por metro de profundidade',
    modos: [{
      id: 'v', label: 'Cálculo',
      campos: [sel('row', 'Revestimento e tubo', opcoesVolumes), num('prof', 'Profundidade', 'm')],
      executa: (v) => {
        const row = DATA.volumes[Number(v.row)];
        const lista = C.volumes(row, v.prof);
        if (!lista) return null;
        return [itens('Volumes em barris (bbl)', lista.map((x) => item(x.label, x.value, x.unit)))];
      },
    }],
  },
  {
    id: 'capacidades', grupo: 'Volumes e capacidades', titulo: 'Capacidades',
    origem: 'CAPACIDADES', resumo: 'Capacidade interna, de anular e de anular + tubo',
    modos: [
      {
        id: 'int', label: 'Interna',
        campos: [num('idTubo', 'Diâmetro interno do tubo (ID)', 'pol')],
        executa: (v) => { const x = C.capacidadeInterna(v.idTubo); return x == null ? null : [itens('Capacidade', [item('Capacidade interna', x, 'bbl/m')])]; },
      },
      {
        id: 'anu', label: 'Anular',
        campos: [num('idRev', 'Diâmetro interno do revestimento (ID)', 'pol'), num('odTubo', 'Diâmetro externo do tubo (OD)', 'pol')],
        executa: (v) => { const x = C.capacidadeAnular(v.idRev, v.odTubo); return x == null ? null : [itens('Capacidade', [item('Capacidade de anular', x, 'bbl/m')])]; },
      },
      {
        id: 'at', label: 'Anular + tubo',
        campos: [num('idRev', 'ID do revestimento', 'pol'), num('odTubo', 'OD do tubo', 'pol'), num('idTubo', 'ID do tubo', 'pol')],
        executa: (v) => { const x = C.capacidadeAnularTubo(v.idRev, v.odTubo, v.idTubo); return x == null ? null : [itens('Capacidade', [item('Anular + tubo', x, 'bbl/m')])]; },
      },
    ],
  },
  {
    id: 'cilindro', grupo: 'Volumes e capacidades', titulo: 'Tanque cilíndrico deitado',
    origem: 'CILINDRO DEITADO', resumo: 'Volume total e volume por altura de líquido',
    modos: [{
      id: 'c', label: 'Cálculo',
      campos: [num('diam', 'Diâmetro do tanque', 'm'), num('comp', 'Comprimento', 'm'), num('alt', 'Altura do líquido (opcional)', 'm', { opcional: true })],
      executa: (v) => {
        const r = C.cilindroDeitado(v.diam, v.comp, v.alt);
        if (!r) return null;
        const blocos = [itens('Volume total', [item('Total', r.totalLitros, 'litros'), item('Total', r.totalBbl, 'bbl')])];
        if (r.nivel) blocos.push(itens('Na altura informada', [item('Volume', r.nivel.litros, 'litros'), item('Volume', r.nivel.bbl, 'bbl')]));
        const linhas = [];
        for (let k = 1; k <= 10; k++) {
          const h = (v.diam * k) / 10;
          linhas.push([fmtFixo(h, 2), fmtFixo(r.litrosEm(h), 0), fmtFixo(r.bblEm(h), 2)]);
        }
        blocos.push(tabela(['Altura (m)', 'Litros', 'bbl'], linhas, 'Tabela em passos de 10% do diâmetro.'));
        return blocos;
      },
    }],
  },
  {
    id: 'cubagem', grupo: 'Volumes e capacidades', titulo: 'Cubagem de tanque',
    origem: 'CUBAGEM DE TANQUE', resumo: 'Vertical, horizontal e retangular',
    modos: [
      {
        id: 'vert', label: 'Vertical',
        campos: [num('raio', 'Raio da base', 'm'), num('alt', 'Altura', 'm')],
        executa: (v) => cubagemBlocos(C.cubagemVertical(v.raio, v.alt)),
      },
      {
        id: 'hor', label: 'Horizontal',
        campos: [num('diam', 'Diâmetro', 'm'), num('comp', 'Comprimento', 'm')],
        executa: (v) => cubagemBlocos(C.cubagemHorizontal(v.diam, v.comp)),
      },
      {
        id: 'ret', label: 'Retangular',
        campos: [num('alt', 'Altura', 'm'), num('larg', 'Largura', 'm'), num('comp', 'Comprimento', 'm')],
        executa: (v) => cubagemBlocos(C.cubagemRetangular(v.alt, v.larg, v.comp)),
      },
    ],
  },

  // ---------- Produção ----------
  {
    id: 'vazao', grupo: 'Produção', titulo: 'Vazão diária',
    origem: 'CÁLCULO VAZÃO DIARIA', resumo: 'Total, óleo e água a partir do BSW',
    modos: [{
      id: 'v', label: 'Cálculo',
      campos: [num('oleo', 'Volume de óleo', 'm³/dia'), num('bsw', 'BSW', '%')],
      executa: (v) => {
        const r = C.vazaoDiaria(v.oleo, v.bsw);
        if (!r) return v.bsw >= 100 ? [erro('O BSW precisa ser menor que 100%.')] : null;
        const lin = (nome, x) => [nome, fmtFixo(x.m3d, 2), fmtFixo(x.m3h, 2), fmtFixo(x.bbld, 2), fmtFixo(x.bblh, 2)];
        return [tabela(['', 'm³/dia', 'm³/h', 'bbl/dia', 'bbl/h'],
          [lin('Total', r.total), lin('Óleo', r.oleo), lin('Água', r.agua)])];
      },
    }],
  },
  {
    id: 'bsw', grupo: 'Produção', titulo: 'BSW e produção por teste',
    origem: 'CÁLCULO DE BSW', resumo: 'Água e óleo a partir de um teste de produção',
    modos: [{
      id: 'b', label: 'Teste',
      campos: [num('ini', 'Horário inicial', 'h'), num('fim', 'Horário final', 'h'), num('vol', 'Volume recuperado', 'bbl'), num('agua', 'Volume de água', 'bbl')],
      executa: (v) => {
        const r = C.bswProducao(v.ini, v.fim, v.vol, v.agua);
        if (!r) return null;
        if (r.erro) return [erro(r.erro)];
        const lin = (nome, x) => [nome, fmtFixo(x.m3d, 2), fmtFixo(x.bbld, 2)];
        return [
          itens('Indicadores', [item('Tempo de operação', r.tempoH, 'h'), item('BSW', r.bswPct, '%')]),
          tabela(['', 'm³/dia', 'bbl/dia'], [lin('Total', r.total), lin('Óleo', r.oleo), lin('Água', r.agua)]),
        ];
      },
    }],
  },
  {
    id: 'medicao', grupo: 'Produção', titulo: 'Medição de produção',
    origem: 'MEDIÇÃO DE PRODUÇÃO', resumo: 'Gás pelo bean e líquido por hora',
    modos: [
      {
        id: 'gas', label: 'Gás',
        campos: [sel('bean', 'Abertura do bean', opcoesBean), num('pressao', 'Pressão na cabeça', 'psi')],
        executa: (v) => {
          const x = C.medicaoGas(v.bean, v.pressao);
          return x == null ? null : [itens('Vazão de gás', [item('Vazão', x, 'm³/dia')]), nota('Fórmula: (pressão + 15) × constante da abertura.')];
        },
      },
      {
        id: 'liq', label: 'Líquido',
        campos: [num('bblh', 'Volume produzido', 'bbl/h')],
        executa: (v) => {
          const x = C.medicaoLiquido(v.bblh);
          return x == null ? null : [itens('Vazão de líquido', [item('Vazão', x.bbld, 'bbl/dia'), item('Vazão', x.m3d, 'm³/dia')])];
        },
      },
    ],
  },
  {
    id: 'cavins', grupo: 'Produção', titulo: 'Filtros Cavins',
    origem: 'SEPARADORES CAVINS', resumo: 'Tabela de modelos e vazões', tabela: true,
    render: () => {
      const cab = ['Tubo 2 3/8″', 'Tubo 2 7/8″', 'Tubo 3 1/2″', 'Vazão BCS máx.', 'Vazão BCP mín.', 'Vazão BM máx.', 'Vazão BM mín.'];
      const bblM3 = (x) => (x == null ? '—' : `${fmtFixo(x, 0)} bbl · ${fmtFixo(x / C.BBL_POR_M3, 1)} m³`);
      const linhas = DATA.cavins.map((r) => [
        ...r.modelos.map((m) => m || '—'),
        bblM3(r.bcs_max), bblM3(r.bcp_min), bblM3(r.bm_max), bblM3(r.bm_min),
      ]);
      return [tabela(cab, linhas, 'Valores de vazão conforme a planilha original.')];
    },
  },

  // ---------- Bombas e circulação ----------
  {
    id: 'bombas', grupo: 'Bombas e circulação', titulo: 'Bombas de lama',
    origem: 'BOMBAS DE LAMA TRI / DUP', resumo: 'Vazão teórica e eficiência volumétrica',
    modos: [
      {
        id: 'tri', label: 'Triplex',
        campos: [num('cam', 'Diâmetro da camisa', 'pol'), num('curso', 'Curso da camisa', 'pol'), num('str', 'Strokes por minuto', 'spm'), num('real', 'Vazão real (opcional)', 'bbl/min', { opcional: true })],
        executa: (v) => bombaBlocos(C.bombaTriplex(v.cam, v.curso, v.str, v.real)),
      },
      {
        id: 'dup', label: 'Duplex',
        campos: [num('cam', 'Diâmetro da camisa', 'pol'), num('curso', 'Curso da camisa', 'pol'), num('haste', 'Diâmetro da haste', 'pol'), num('str', 'Strokes por minuto', 'spm'), num('real', 'Vazão real (opcional)', 'bbl/min', { opcional: true })],
        executa: (v) => bombaBlocos(C.bombaDuplex(v.cam, v.curso, v.haste, v.str, v.real)),
      },
    ],
  },
  {
    id: 'circulacao', grupo: 'Bombas e circulação', titulo: 'Vazão de circulação',
    origem: 'VAZÃO DE CIRCULAÇÃO', resumo: 'Vazão necessária para limpeza do poço', tabela: true,
    render: () => {
      const linhas = DATA.circulacao_rows.map((r) => [r.tubo, r.revestimento, fmtFixo(r.direta, 1), r.reversa == null ? 'não informado' : fmtFixo(r.reversa, 1)]);
      return [tabela(['Tubo', 'Revestimento', 'Circ. direta (bbl/min)', 'Circ. reversa (bbl/min)'], linhas,
        'Vazão requerida para uma limpeza adequada do poço, conforme a planilha original.')];
    },
  },

  // ---------- Fluidos e poço ----------
  {
    id: 'mistura', grupo: 'Fluidos e poço', titulo: 'Mistura de fluidos',
    origem: 'MISTURA DE FLUIDOS', resumo: 'Balanço, ajuste de peso e aditivos',
    modos: [
      {
        id: 'bal', label: 'Balanço',
        campos: [num('v1', 'Volume do fluido 1', 'bbl'), num('p1', 'Peso do fluido 1', 'lb/ft³'), num('v2', 'Volume do fluido 2', 'bbl'), num('p2', 'Peso do fluido 2', 'lb/ft³')],
        executa: (v) => {
          const r = C.misturaBalanco(v.v1, v.p1, v.v2, v.p2);
          return r == null ? null : [itens('Fluido final', [item('Volume final', r.volumeBbl, 'bbl'), item('Peso final', r.pesoLbFt3, 'lb/ft³')])];
        },
      },
      {
        id: 'aju', label: 'Ajuste',
        campos: [num('vd', 'Volume desejado', 'bbl'), num('pd', 'Peso desejado', 'lb/ft³'), num('ve', 'Volume existente na sonda', 'bbl'), num('pe', 'Peso existente na sonda', 'lb/ft³')],
        executa: (v) => {
          const r = C.misturaAjuste(v.vd, v.pd, v.ve, v.pe);
          if (!r) return null;
          if (r.erro) return [erro(r.erro)];
          return [itens('Adicionar', [item('Volume a adicionar', r.volumeAdicionar, 'bbl'), item('Peso do fluido a adicionar', r.pesoAdicionar, 'lb/ft³')])];
        },
      },
      {
        id: 'adi', label: 'Aditivos',
        campos: [num('vol', 'Volume desejado', 'bbl')],
        executa: (v) => {
          const r = C.misturaAditivos(v.vol);
          return r == null ? null : [itens('Aditivos (pack-fluid)', [item('Tetracid HIB (0,25%)', r.tetracidHibL, 'litros'), item('Tetracid G (0,05%)', r.tetracidGL, 'litros')])];
        },
      },
    ],
  },
  {
    id: 'amortecimento', grupo: 'Fluidos e poço', titulo: 'Amortecimento de poço',
    origem: 'AMORTECIMENTO e AMORTECIMENTO (2)', resumo: 'Peso do fluido de amortecimento',
    modos: [
      {
        id: 'kick', label: 'Poço em kick',
        campos: [num('peso', 'Peso do fluido produzido', 'lb/ft³'), num('cab', 'Pressão de cabeça', 'psi'), num('dif', 'Diferencial de pressão', 'psi'), num('prof', 'Profundidade da zona', 'm')],
        executa: (v) => amortBlocos(C.amortecimentoKick(v.peso, v.cab, v.dif, v.prof)),
      },
      {
        id: 'norm', label: 'Situação normal',
        campos: [num('pef', 'Pressão estática da formação', 'kgf/cm²'), num('dif', 'Diferencial de pressão', 'psi'), num('prof', 'Profundidade da zona', 'm')],
        executa: (v) => amortBlocos(C.amortecimentoNormal(v.pef, v.dif, v.prof)),
      },
    ],
  },
  {
    id: 'colchao', grupo: 'Fluidos e poço', titulo: 'Colchão de areia',
    origem: 'COLCHÃO DE AREIA', resumo: 'Quantidade de areia para o colchão',
    modos: [{
      id: 'c', label: 'Cálculo',
      campos: [num('cap', 'Capacidade do revestimento', 'bbl/m'), num('alt', 'Altura do colchão', 'm')],
      executa: (v) => {
        const r = C.colchaoAreia(v.cap, v.alt);
        return r == null ? null : [itens('Areia', [item('Volume', r.litros, 'litros'), item('Baldes de 15 L', r.baldes15L, 'baldes'), item('Sacos', r.sacos, 'sacos')])];
      },
    }],
  },
  {
    id: 'slackoff', grupo: 'Fluidos e poço', titulo: 'Slack-off no packer',
    origem: 'SLACK-OFF', resumo: 'Deslocamento do tubo com o peso sobre o packer',
    modos: [{
      id: 's', label: 'Cálculo',
      campos: [num('prof', 'Profundidade do packer', 'm'), num('peso', 'Peso sobre o packer', 'lb'), sel('tubo', 'Diâmetro do tubo', opcoesTuboSlack)],
      executa: (v) => {
        const r = C.slackOff(v.prof, v.peso, Number(v.tubo));
        return r == null ? null : [itens('Slack-off', [item('Deslocamento', r.cm, 'cm')]), nota(`Constante do tubo: ${r.constante}.`)];
      },
    }],
  },
  {
    id: 'diferencial', grupo: 'Fluidos e poço', titulo: 'Diferencial de pressão (packer)',
    origem: 'DIFERENCIAL DE PRESSÃO', resumo: 'Tração para desassentar o packer com o poço cheio',
    modos: [{
      id: 'd', label: 'Cálculo',
      campos: [
        sel('op', 'Operação', [{ value: '2', label: 'Desequipar (desassentar)' }, { value: '1', label: 'Equipar' }]),
        num('prof', 'Profundidade do packer', 'm'),
        sel('rev', 'Revestimento de produção', DATA.diferencial.casings.map((r, i) => ({ value: String(i), label: r.label }))),
        sel('tub', 'Coluna de produção', DATA.diferencial.tubings.map((r, i) => ({ value: String(i), label: r.label }))),
        num('peso', 'Fluido de amortecimento', 'lb/ft³'),
        num('cis', 'Anel de cisalhamento do packer', 'lbf'),
        num('pef', 'Pressão estática da formação', 'kgf/cm²'),
      ],
      executa: (v) => {
        const rev = DATA.diferencial.casings[Number(v.rev)];
        const tub = DATA.diferencial.tubings[Number(v.tub)];
        const r = C.diferencialPacker({
          operacao: Number(v.op), profM: v.prof, rev, tub,
          pesoFluidoLbFt3: v.peso, cisalhamentoLbf: v.cis, pressaoFormacaoKgCm2: v.pef,
        });
        if (!r) return null;
        const blocos = [
          itens('Coluna de produção', [
            item('Peso da coluna no ar', r.pesoArLbf, 'lbf'),
            item('Peso da coluna com empuxo', r.pesoEmpuxoLbf, 'lbf'),
            item('Tração do tubo novo', r.tracaoNovaLbf, 'lbf'),
            item('Limite (80% da tração)', r.limite80Lbf, 'lbf'),
          ]),
          itens('Forças no packer', [
            item('Pressão abaixo do packer', r.pressaoAbaixoPsi, 'psi'),
            item('Pressão acima do packer', r.pressaoAcimaPsi, 'psi'),
            item('Força abaixo do packer', r.forcaAbaixoLbf, 'lbf'),
            item('Força acima do packer', r.forcaAcimaLbf, 'lbf'),
          ]),
          itens('Tração necessária (poço cheio)', [item('Tração necessária', r.tracaoNecessariaLbf, 'lbf')]),
        ];
        const msgs = {
          1: 'Não será possível desassentar o packer pois a capacidade dos tubos é menor que a tração requerida.',
          2: 'Operação perigosa pois está no limite de capacidade dos tubos. Faça uma análise criteriosa da situação.',
          3: 'Verifique os itens de segurança e tracione a coluna com os devidos cuidados, respeitando os limites da sonda e equipamentos.',
        };
        blocos.push(r.sev === 3 ? ok(msgs[3]) : erro(msgs[r.sev]));
        blocos.push(nota(DATA.diferencial.textos[r.codigo]));
        if (r.recuperacao) {
          blocos.push(erro('Dados excedentes que impedem a operação de desassentamento com poço cheio.'));
          blocos.push(itens('Reduzir a pressão acima do packer', [
            item('Redução de pressão hidrostática', r.recuperacao.reducaoPressaoPsi, 'psi'),
            item('Nível de fluido deverá ficar no mínimo a', r.recuperacao.nivelMinimoM, 'm'),
            item('Volume a recuperar', r.recuperacao.volumeRecuperarBbl, 'bbl'),
            item('Nova tração necessária (sem o fluido acima)', r.recuperacao.novaTracaoLbf, 'lbf'),
          ]));
          blocos.push(itens('Colchão de fluido', [
            item('Altura do colchão', r.colchao.alturaM, 'm'),
            item('Volume do colchão', r.colchao.volumeBbl, 'bbl'),
            item('Pressão exercida pelo colchão', r.colchao.pressaoPsi, 'psi'),
          ]));
          blocos.push(nota('Caso a opção seja desassentar o packer sem amortecer o poço, faça um colchão com fluido acima do packer para balancear com a pressão estática que está atuando na parte inferior do packer.'));
        }
        return blocos;
      },
    }],
  },
];

// ---------- helpers de bloco ----------
function cubagemBlocos(r) {
  if (!r) return null;
  const lista = r.resultados.map((x) => item('Volume', x.value, x.unit));
  if (r.porCm != null) lista.push(item('Por centímetro de altura', r.porCm, 'm³/cm'));
  return [itens('Volume do tanque', lista)];
}
function bombaBlocos(r) {
  if (!r) return null;
  const lista = [
    item('Por curso', r.porCursoBbl, 'bbl'),
    item('Por curso', r.porCursoGal, 'gal'),
    item('Vazão teórica', r.teoricaBblMin, 'bbl/min'),
  ];
  if (r.eficienciaPct != null) lista.push(item('Eficiência volumétrica', r.eficienciaPct, '%'));
  return [itens('Bomba', lista)];
}
function amortBlocos(r) {
  if (!r) return null;
  return [itens('Resultados', [
    item('Pressão hidrostática necessária', r.pressaoHidrostaticaPsi, 'psi'),
    item('Peso específico', r.pesoEspecificoLbFt3, 'lb/ft³'),
    item('Gradiente da formação', r.gradienteFormacaoPsiM, 'psi/m'),
    item('Gradiente do fluido de amortecimento', r.gradienteAmortecimentoPsiM, 'psi/m'),
    item('Pressão de fratura', r.pressaoFraturaPsi, 'psi'),
    item('Pressão máxima na superfície', r.pressaoMaxSuperficiePsi, 'psi'),
  ])];
}
