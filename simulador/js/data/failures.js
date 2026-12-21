// Catálogo de ocorrências aleatórias do campo e equipes disponíveis para atendimento.
// O jogador vê apenas os SINTOMAS e precisa escolher a equipe adequada.

export const TEAMS = [
  { id: 'GOE-1', tipo: 'GOE', nome: 'GOE 1', desc: 'Grupo de Operações Especiais — intervenções sem sonda em BM/BCP (correias, contrapesos, caixa de vedação).', custoH: 450 },
  { id: 'GOE-2', tipo: 'GOE', nome: 'GOE 2', desc: 'Grupo de Operações Especiais — segunda equipe.', custoH: 450 },
  { id: 'ELE-1', tipo: 'ELE', nome: 'Manutenção Elétrica', desc: 'Eletricistas autorizados (NR-10): quadros, motores, rede de distribuição, testes de isolamento.', custoH: 380 },
  { id: 'ELV-1', tipo: 'ELV', nome: 'Elevação e Otimização', desc: 'Técnicos de elevação: ajuste de CPM/curso, rotação, frequência do VSD, choke de injeção e diagnóstico.', custoH: 300 },
  { id: 'HO-01', tipo: 'HO', nome: 'Desparafinação (hot oil)', desc: 'Unidade de bombeio de fluido aquecido para remoção de parafina.', custoH: 900 },
  { id: 'DUT-1', tipo: 'DUT', nome: 'Manutenção de Dutos', desc: 'Reparo de linhas de produção e injeção, com apoio de caminhão vácuo.', custoH: 600 },
  { id: 'SLK-1', tipo: 'SLK', nome: 'Slickline', desc: 'Operações a arame: válvulas de gas lift, registros de fundo, calibração.', custoH: 1500 },
  { id: 'SPT-01', tipo: 'SONDA', nome: 'Sonda SPT-01', desc: 'Sonda de produção terrestre: retirada/descida de colunas, pescaria, troca de bomba e conjunto BCS. Mobilização inclui DTM.', custoH: 2800, mobExtra: 300 },
];

export const TEAM_TIPOS = {
  GOE: 'GOE', ELE: 'Elétrica', ELV: 'Elevação', HO: 'Desparafinação', DUT: 'Dutos', SLK: 'Slickline', SONDA: 'Sonda',
};

export const FAILURES = [
  {
    id: 'CORREIA', nome: 'Correias rompidas', tipos: ['BM'], status: 'PARADO', fator: 0,
    sintomas: 'Motor energizado e girando, mas o balancim está parado. Pedaços de correia no chão próximo à proteção.',
    equipe: 'GOE', reparoH: 3, custo: 1800,
    explicacao: 'Sem correias, o motor gira em vazio e não aciona a caixa redutora. Troca de correias e alinhamento de polias é escopo do GOE, com a unidade bloqueada (LOTO) e freio aplicado.',
  },
  {
    id: 'CORREIA_BCP', nome: 'Correias rompidas (BCP)', tipos: ['BCP'], status: 'PARADO', fator: 0,
    sintomas: 'Motor girando com corrente próxima da corrente em vazio; haste polida parada; cheiro de borracha queimada na proteção das polias.',
    equipe: 'GOE', reparoH: 2, custo: 1500,
    explicacao: 'Sem transmissão, o cabeçote não gira. Antes de abrir a proteção, confirmar ausência de rotação reversa e bloquear o motor.',
  },
  {
    id: 'DESBAL', nome: 'Unidade desbalanceada', tipos: ['BM'], status: 'ALARME', fator: 0.9,
    sintomas: 'Corrente de pico no curso ascendente ~40% maior que no descendente; ruído na caixa redutora.',
    equipe: 'GOE', reparoH: 4, custo: 2200,
    explicacao: 'Picos de corrente assimétricos indicam contrapesos mal posicionados. O reposicionamento é feito com a manivela travada em posição segura e unidade bloqueada.',
  },
  {
    id: 'PANCADA', nome: 'Pancada de fluido', tipos: ['BM'], status: 'ALARME', fator: 0.8,
    sintomas: 'Batida e vibração na haste polida no início do curso descendente; Sonolog indica submergência muito baixa.',
    equipe: 'ELV', reparoH: 1.5, custo: 600,
    explicacao: 'A bomba desloca mais que o influxo do reservatório. Ajuste de CPM/curso ou controlador de bomba (POC/timer) adequa o deslocamento ao influxo.',
  },
  {
    id: 'HASTE', nome: 'Haste rompida/desconectada', tipos: ['BM', 'BCP'], status: 'PARADO', fator: 0,
    sintomas: {
      BM: 'Unidade operando, carga na haste polida muito abaixo do normal (apenas parte do peso das hastes); sem fluxo na cabeça do poço.',
      BCP: 'Rotação normal com torque próximo ao valor em vazio; sem fluxo na cabeça; nível no anular subindo.',
    },
    equipe: 'SONDA', reparoH: 18, custo: 42000,
    explicacao: 'Com a coluna de hastes rompida, a bomba não é acionada. É necessária sonda para retirar as hastes e pescar o trecho remanescente.',
  },
  {
    id: 'ESTATOR', nome: 'Desgaste do estator', tipos: ['BCP'], status: 'ALARME', fator: 0.45,
    sintomas: 'Produção em queda gradual há semanas; torque menor que o histórico; aumento de rotação recupera pouco a vazão.',
    equipe: 'SONDA', reparoH: 22, custo: 52000,
    explicacao: 'Perda de interferência rotor/estator reduz a eficiência volumétrica. Troca da bomba exige sonda.',
  },
  {
    id: 'ENERGIA', nome: 'Falta de energia no ramal', tipos: ['BM', 'BCP', 'BCS'], status: 'PARADO', fator: 0,
    sintomas: 'Quadro de comando sem tensão; chave geral desarmada; outro equipamento do mesmo ramal também desligado.',
    equipe: 'ELE', reparoH: 2, custo: 900,
    explicacao: 'Problema na alimentação elétrica: escopo da manutenção elétrica autorizada (NR-10). Em BCP, aguardar o fim da reversão antes de qualquer acesso ao cabeçote.',
  },
  {
    id: 'SOBRECARGA', nome: 'Sobrecarga por areia na bomba', tipos: ['BCS'], status: 'PARADO', fator: 0,
    sintomas: 'Desarme por sobrecorrente; corrente subindo nas horas anteriores; areia observada na amostra do teste de produção.',
    equipe: 'SONDA', reparoH: 26, custo: 85000,
    explicacao: 'Areia aumenta o torque da bomba centrífuga até o travamento. Religamentos sucessivos podem queimar o motor; o conjunto precisa ser retirado pela sonda.',
  },
  {
    id: 'ISOLAMENTO', nome: 'Baixa isolação cabo/motor', tipos: ['BCS'], status: 'PARADO', fator: 0,
    sintomas: 'Desarme por fuga à terra; megômetro indica isolamento fase-terra muito baixo no conjunto cabo + motor.',
    equipe: 'SONDA', reparoH: 30, custo: 95000,
    explicacao: 'Falha de isolamento no fundo não é reparável na superfície: retirar coluna e conjunto BCS com sonda.',
  },
  {
    id: 'TEMP_BCS', nome: 'Aquecimento do motor de fundo', tipos: ['BCS'], status: 'ALARME', fator: 0.7,
    sintomas: 'Temperatura do motor de fundo acima do alarme; pressão de intake (PIP) muito baixa; corrente oscilando.',
    equipe: 'ELV', reparoH: 1, custo: 400,
    explicacao: 'Com baixa submergência, pouco fluido passa pelo motor e a refrigeração cai. Reduzir a frequência no VSD adequa a vazão ao influxo.',
  },
  {
    id: 'GAS_INJ', nome: 'Falta de gás de injeção', tipos: ['GL'], status: 'PARADO', fator: 0,
    sintomas: 'Pressão da rede de gás de injeção abaixo do mínimo; vazão de injeção zero; compressor da estação parado.',
    equipe: 'ELV', reparoH: 3, custo: 1200,
    explicacao: 'Sem suprimento de gás o poço de gas lift para. A equipe de elevação/compressão restabelece o suprimento e reinicia a injeção de forma gradual.',
  },
  {
    id: 'HEADING', nome: 'Instabilidade de gas lift', tipos: ['GL'], status: 'ALARME', fator: 0.6,
    sintomas: 'Pressão de revestimento oscilando; produção em golfadas; registro sugere injeção por válvula de descarga.',
    equipe: 'SLK', reparoH: 8, custo: 14000,
    explicacao: 'Injeção multiponto ou válvula danificada gera instabilidade. A troca da válvula em mandril de bolsa lateral é feita por slickline.',
  },
  {
    id: 'PARAFINA', nome: 'Deposição de parafina', tipos: ['BM', 'BCP'], status: 'ALARME', fator: 0.6,
    sintomas: 'Pressão na cabeça elevada; carga/torque crescentes; fluido frio na cabeça; histórico de parafina no poço.',
    equipe: 'HO', reparoH: 5, custo: 3800,
    explicacao: 'Parafina restringe o escoamento e aumenta o esforço na coluna de hastes. Desparafinação com fluido aquecido (hot oil) remove o depósito.',
  },
  {
    id: 'VAZAMENTO', nome: 'Vazamento na linha de produção', tipos: ['BM', 'BCP', 'BCS', 'GL'], status: 'PARADO', fator: 0,
    sintomas: 'Mancha de óleo ao longo da linha de produção; pressão na cabeça abaixo do normal. Poço parado pela operação por segurança.',
    equipe: 'DUT', reparoH: 6, custo: 7000,
    explicacao: 'Reparo de linha é escopo da manutenção de dutos, com a linha isolada e despressurizada, PT emitida e área contida.',
  },
];

export const failureById = (id) => FAILURES.find((f) => f.id === id);
export const sintomasDe = (falha, tipo) =>
  typeof falha.sintomas === 'string' ? falha.sintomas : (falha.sintomas[tipo] || Object.values(falha.sintomas)[0]);

// Controles de SMS exigidos para liberar uma equipe (PT/APR).
export const CONTROLES_DESPACHO = [
  { id: 'pt', texto: 'Permissão de Trabalho (PT) emitida e assinada pelo emitente e requisitante', critica: true },
  { id: 'apr', texto: 'APR revisada com a equipe no local (riscos específicos da tarefa)', critica: true },
  { id: 'loto', texto: 'Plano de bloqueio e etiquetagem (LOTO) definido para as fontes de energia', critica: true },
  { id: 'veic', texto: 'Checklist pré-uso dos veículos/equipamentos aprovado', critica: true },
  { id: 'dds', texto: 'DDS realizado com o tema da atividade', critica: false },
];
