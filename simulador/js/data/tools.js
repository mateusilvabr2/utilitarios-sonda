// Inventário de ferramentas e equipamentos de intervenção.
// Conteúdo educacional: não substitui manuais de fabricante nem padrões da empresa.

export const CATEGORIAS = {
  manobra: 'Manobra de coluna',
  icamento: 'Içamento e movimentação de cargas',
  hidraulica: 'Sistemas hidráulicos',
  pesca: 'Pescaria',
  controle: 'Controle de poço',
  elevacao: 'Elevação artificial',
  diagnostico: 'Medição e diagnóstico',
  sms: 'SMS / EPC',
  veiculos: 'Veículos e unidades',
};

export const TOOLS = [
  // ---------------- Manobra ----------------
  {
    id: 'chave_hidraulica', nome: 'Chave hidráulica de tubos', cat: 'manobra', nivel: 1,
    aplicacao: 'Aperto (make-up) e desaperto (break-out) de conexões de tubos de produção com torque controlado, acionada por motor hidráulico alimentado por unidade hidráulica.',
    limitacoes: 'Faixa de diâmetro definida pela cabeça e pelos mordentes instalados; pressão e vazão máximas de entrada definidas pelo fabricante; exige indicador de torque calibrado e linha de contra-torque (snub line) ancorada.',
    riscos: 'Prensamento de mãos nos mordentes e na porta; giro da chave por reação de torque (linha de fogo do cabo de contra-torque); ruptura de mangueira pressurizada; aperto fora de especificação danificando roscas.',
  },
  {
    id: 'chave_hidraulica_haste', nome: 'Chave hidráulica de hastes', cat: 'manobra', nivel: 1,
    aplicacao: 'Aperto e desaperto de luvas de hastes de bombeio com deslocamento circunferencial (ou torque) controlado conforme o grau e o diâmetro da haste.',
    limitacoes: 'Mordentes específicos por diâmetro de haste (5/8" a 1 1/8"); ajuste de aperto conforme tabela do fabricante da haste (API Spec 11B / API RP 11BR).',
    riscos: 'Prensamento; aperto insuficiente gera desconexão em operação; aperto excessivo gera fadiga do pino e da luva.',
  },
  {
    id: 'chave_flutuante', nome: 'Chave flutuante (manual)', cat: 'manobra', nivel: 1,
    aplicacao: 'Chave manual suspensa por cabo com contrapeso, usada para aperto/desaperto de tubos e como contra-chave (backup) em manobras.',
    limitacoes: 'Torque limitado ao esforço aplicado pelo cabo/guincho; não fornece leitura de torque sem dinamômetro acoplado.',
    riscos: 'Recuo violento da chave (linha de fogo), queda de mordentes, esforço ergonômico, prensamento entre chave e tubo.',
  },
  {
    id: 'elevador_tubo', nome: 'Elevador de tubos', cat: 'manobra', nivel: 1,
    aplicacao: 'Içamento de tubos de produção pela luva/upset, suspenso nos links do bloco da sonda.',
    limitacoes: 'Compatível apenas com o diâmetro e tipo de conexão especificados (ex.: 2 7/8" EUE); capacidade nominal gravada no corpo; trava da porta deve estar funcional.',
    riscos: 'Queda da coluna se a porta/trava não estiver fechada; queda de objetos (DROPS); prensamento ao fechar a porta.',
  },
  {
    id: 'elevador_haste', nome: 'Elevador de hastes', cat: 'manobra', nivel: 1,
    aplicacao: 'Suspensão e manobra de hastes de bombeio pelo upset abaixo da luva.',
    limitacoes: 'Específico para o diâmetro da haste; capacidade nominal; inspeção periódica de desgaste do berço.',
    riscos: 'Queda de haste por elevador incompatível ou trava aberta; chicoteamento de haste longa ao estaleirar.',
  },
  {
    id: 'cunha', nome: 'Cunhas de tubos', cat: 'manobra', nivel: 1,
    aplicacao: 'Sustentação da coluna de tubos na mesa/flange durante a conexão ou desconexão de juntas.',
    limitacoes: 'Insertos compatíveis com o diâmetro do tubo; não sustentam carga além do especificado; exigem tubo centralizado.',
    riscos: 'Escorregamento da coluna (queda de coluna no poço); prensamento de mãos ao assentar; esmagamento do tubo por carga excessiva.',
  },
  {
    id: 'tubos_producao', nome: 'Tubos de produção (tubing)', cat: 'manobra', nivel: 1,
    aplicacao: 'Coluna de produção que conduz o fluido do fundo à superfície e ancora o estator (BCP), a bomba (BM) ou o conjunto BCS. Ex.: 2 7/8" EUE J-55 6,5 lb/ft (API 5CT).',
    limitacoes: 'Limites de tração, colapso e pressão interna conforme grau/peso; torque de aperto conforme tabela de conexão; desgaste interno por atrito com hastes.',
    riscos: 'Furo na coluna por desgaste/corrosão (perda de produção); queda durante manobra; escoamento de rosca por torque inadequado.',
  },
  {
    id: 'hastes', nome: 'Hastes de bombeio', cat: 'manobra', nivel: 1,
    aplicacao: 'Transmitem o movimento alternativo (BM) ou rotativo (BCP) da superfície até a bomba de fundo. Fabricadas conforme API Spec 11B em graus C, K, D e especiais.',
    limitacoes: 'Limite de carga/torque por grau e diâmetro; vida em fadiga reduzida por corrosão, flambagem e aperto inadequado.',
    riscos: 'Rompimento por fadiga ou torção; desconexão de luvas; empenamento ao estaleirar.',
  },
  // ---------------- Hidráulica ----------------
  {
    id: 'unidade_hidraulica', nome: 'Unidade hidráulica (power pack)', cat: 'hidraulica', nivel: 1,
    aplicacao: 'Fornece vazão e pressão de óleo hidráulico para chaves hidráulicas e outros atuadores da sonda.',
    limitacoes: 'A válvula de alívio deve estar ajustada para no máximo a pressão de trabalho do equipamento acionado; vazão compatível com o motor da chave; engates compatíveis.',
    riscos: 'Ruptura de mangueira com projeção/injeção de óleo na pele; superaquecimento; pressurização do retorno se a linha de retorno for bloqueada ou desconectada.',
  },
  {
    id: 'bomba_hidraulica', nome: 'Bomba hidráulica (acionada por PTO)', cat: 'hidraulica', nivel: 1,
    aplicacao: 'Bomba de deslocamento positivo acionada pela tomada de força (PTO) do caminhão; alimenta o circuito do guindauto (Munck).',
    limitacoes: 'Rotação de acionamento definida pelo fabricante; depende de sucção afogada e retorno livre ao reservatório; filtro de retorno com indicador de saturação.',
    riscos: 'Cavitação, aquecimento do óleo e sobrepressão no retorno quando há restrição (filtro saturado, mangueira dobrada, engate mal acoplado).',
  },
  {
    id: 'cabeca_circulacao', nome: 'Cabeçote de circulação', cat: 'hidraulica', nivel: 2,
    aplicacao: 'Conexão no topo da coluna para bombear/circular fluido (amortecimento, limpeza, teste de estanqueidade) com a coluna suspensa.',
    limitacoes: 'Pressão de trabalho do cabeçote e das conexões; exige linha de alta pressão ancorada (whip check) e válvula de bloqueio.',
    riscos: 'Linha de alta pressão chicoteando; projeção de fluido; despressurização inadequada antes de desconectar.',
  },
  // ---------------- Içamento ----------------
  {
    id: 'guincho', nome: 'Guincho', cat: 'icamento', nivel: 1,
    aplicacao: 'Tracionamento e içamento de cargas por cabo de aço (guincho principal ou auxiliar da sonda).',
    limitacoes: 'Capacidade nominal; cabo de aço inspecionado (ABNT NBR ISO 4309); freio e limitadores funcionais.',
    riscos: 'Rompimento de cabo; queda de carga; aprisionamento no tambor; carga suspensa sobre pessoas.',
  },
  {
    id: 'munck', nome: 'Caminhão Munck (guindauto)', cat: 'icamento', nivel: 1,
    aplicacao: 'Içamento e transporte de cargas leves/médias (motores, redutores, tubos) com lança articulada hidráulica.',
    limitacoes: 'Tabela de carga x raio; patolamento completo em solo firme; inspeção do equipamento de guindar válida; operador habilitado (NR-11, ASME B30.22).',
    riscos: 'Tombamento; contato com rede elétrica; falha hidráulica; queda de carga; esmagamento.',
  },
  {
    id: 'guindaste', nome: 'Guindaste móvel', cat: 'icamento', nivel: 2,
    aplicacao: 'Içamentos de maior capacidade ou raio (montagem/desmontagem de unidades de bombeio, tanques).',
    limitacoes: 'Plano de rigging para içamentos críticos; tabela de carga; área de patolamento preparada; vento.',
    riscos: 'Tombamento; colisão com estruturas e linhas energizadas; queda de carga.',
  },
  // ---------------- Pesca ----------------
  {
    id: 'pescador_haste', nome: 'Pescador de hastes (overshot de haste)', cat: 'pesca', nivel: 1,
    aplicacao: 'Captura a parte rompida (peixe) da coluna de hastes pelo corpo ou pela luva, permitindo retirá-la do poço.',
    limitacoes: 'Grampos/garras dimensionados para o diâmetro do peixe; exige conhecimento do topo do peixe.',
    riscos: 'Prisão do pescador; perda de mais material no poço; esforço excessivo na coluna.',
  },
  {
    id: 'overshot_tubo', nome: 'Overshot de tubo', cat: 'pesca', nivel: 2,
    aplicacao: 'Pescaria externa de tubos rompidos ou desconectados, por garras (grapple) que agarram o diâmetro externo do peixe.',
    limitacoes: 'Garra e guia compatíveis com o OD do peixe; limitação de tração e torque.',
    riscos: 'Prisão; danos ao revestimento; esforço acima do limite da coluna de trabalho.',
  },
  {
    id: 'bloco_impressao', nome: 'Bloco de impressão', cat: 'pesca', nivel: 2,
    aplicacao: 'Obtém a impressão (marca em chumbo) do topo do peixe para definir a ferramenta de pesca adequada.',
    limitacoes: 'Ferramenta de diagnóstico: não recupera material; peso aplicado controlado.',
    riscos: 'Impressão inconclusiva se houver detritos; queda do bloco no poço.',
  },
  // ---------------- Controle de poço ----------------
  {
    id: 'bop', nome: 'BOP (preventor de erupção)', cat: 'controle', nivel: 1,
    aplicacao: 'Barreira de segurança instalada na cabeça do poço durante a intervenção, com gavetas para fechar sobre a coluna ou o poço vazio.',
    limitacoes: 'Pressão de trabalho; gavetas compatíveis com o diâmetro da coluna em manobra; teste de pressão e função antes do uso.',
    riscos: 'Perda de controle do poço se não testado ou gaveta incompatível; vazamento em flanges.',
  },
  {
    id: 'lubrificador', nome: 'Lubrificador + BOP de wireline', cat: 'controle', nivel: 3,
    aplicacao: 'Permite introduzir ferramentas de slickline no poço pressurizado mantendo as barreiras; o BOP de wireline fecha sobre o arame.',
    limitacoes: 'Comprimento suficiente para a coluna de ferramentas; teste de pressão antes da operação.',
    riscos: 'Ruptura do arame; queda de ferramenta; vazamento sob pressão.',
  },
  // ---------------- Elevação artificial ----------------
  {
    id: 'mandril', nome: 'Mandril de gas lift (bolsa lateral)', cat: 'elevacao', nivel: 3,
    aplicacao: 'Componente da coluna com bolsa lateral que aloja válvulas de gas lift recuperáveis por slickline.',
    limitacoes: 'Posições definidas no projeto da coluna; compatível com o tipo de válvula (1" ou 1 1/2").',
    riscos: 'Válvula mal assentada (passagem de gás indesejada); bolsa danificada exige sonda.',
  },
  {
    id: 'valvula_gl', nome: 'Válvula de gas lift', cat: 'elevacao', nivel: 3,
    aplicacao: 'Controla a passagem do gás do anular para a coluna (descarga e válvula operadora), calibrada para pressão de abertura definida no projeto.',
    limitacoes: 'Calibração em bancada; desgaste da sede e falha de fole alteram o comportamento.',
    riscos: 'Injeção por válvula errada (multiponto), instabilidade de produção.',
  },
  {
    id: 'slickline', nome: 'Unidade de slickline', cat: 'veiculos', nivel: 3,
    aplicacao: 'Opera ferramentas a arame liso: troca de válvulas de gas lift, calibração, registro de pressão/temperatura de fundo.',
    limitacoes: 'Tração limitada pela resistência do arame; não aplica rotação; exige lubrificador e BOP de wireline.',
    riscos: 'Ruptura do arame e queda de ferramenta; pressão no lubrificador.',
  },
  // ---------------- Diagnóstico ----------------
  {
    id: 'sonolog', nome: 'Registrador acústico de nível (Sonolog/Echometer)', cat: 'diagnostico', nivel: 1,
    aplicacao: 'Determina o nível de fluido no anular por disparo acústico e cálculo da submergência da bomba.',
    limitacoes: 'Leitura afetada por espuma no anular e por referência de luvas imprecisa.',
    riscos: 'Disparo com cilindro de gás/pistola: pressão e ruído (proteção auditiva).',
  },
  {
    id: 'dinamometro', nome: 'Dinamômetro (célula de carga + sensor de posição)', cat: 'diagnostico', nivel: 1,
    aplicacao: 'Registra carga x posição da haste polida (carta dinamométrica de superfície) para diagnóstico do BM.',
    limitacoes: 'Instalação somente com a unidade parada, freio aplicado e bloqueada; carta de fundo é calculada (equação da onda).',
    riscos: 'Partes móveis (manivela, contrapesos, cabeça do cavalo); prensamento na barra carreadora.',
  },
  {
    id: 'megometro', nome: 'Megômetro', cat: 'diagnostico', nivel: 2,
    aplicacao: 'Mede resistência de isolamento do cabo e do motor do BCS (fase-terra) para avaliar integridade elétrica.',
    limitacoes: 'Somente com o circuito desenergizado e bloqueado; tensão de teste conforme procedimento; resultado influenciado por temperatura.',
    riscos: 'Choque elétrico por energia residual/capacitiva do cabo longo — descarregar após o teste (NR-10).',
  },
  {
    id: 'alicate_amperimetro', nome: 'Alicate amperímetro', cat: 'diagnostico', nivel: 1,
    aplicacao: 'Medição de corrente por fase em motores de superfície (BM/BCP) para diagnóstico de balanceamento e carga.',
    limitacoes: 'Categoria de medição compatível com a instalação; apenas profissional autorizado (NR-10).',
    riscos: 'Choque e arco elétrico em painel aberto.',
  },
  {
    id: 'indicador_torque', nome: 'Indicador de torque calibrado', cat: 'diagnostico', nivel: 1,
    aplicacao: 'Manômetro/célula que indica o torque aplicado pela chave hidráulica, permitindo aperto dentro da faixa especificada.',
    limitacoes: 'Calibração válida; escala compatível com o braço/relação da chave.',
    riscos: 'Leitura errada conduz a aperto fora de especificação.',
  },
  // ---------------- SMS ----------------
  {
    id: 'kit_loto', nome: 'Kit de bloqueio e etiquetagem (LOTO)', cat: 'sms', nivel: 1,
    aplicacao: 'Cadeados pessoais, garras multiplicadoras e etiquetas para bloquear fontes de energia (elétrica, hidráulica, mecânica) antes da intervenção.',
    limitacoes: 'Um cadeado por executante; exige teste de ausência de energia após o bloqueio.',
    riscos: 'Bloqueio incompleto (outra fonte de energia) ou retirado por terceiros.',
  },
  {
    id: 'detector_multigas', nome: 'Detector multigás', cat: 'sms', nivel: 1,
    aplicacao: 'Monitora LEL/LIE (explosividade), H2S, CO e O2 na área de trabalho.',
    limitacoes: 'Teste de resposta (bump test) e calibração válidos; posicionamento correto em relação ao vento.',
    riscos: 'Falsa sensação de segurança se não calibrado.',
  },
  {
    id: 'isolamento_area', nome: 'Isolamento de área (cones, fita, placas)', cat: 'sms', nivel: 1,
    aplicacao: 'Delimita a área de risco (raio de queda, linha de fogo, derramamento) e controla o acesso.',
    limitacoes: 'Precisa abranger todo o raio de risco; não substitui barreiras físicas quando exigidas.',
    riscos: 'Isolamento subdimensionado.',
  },
  {
    id: 'kit_contencao', nome: 'Kit de contenção ambiental', cat: 'sms', nivel: 1,
    aplicacao: 'Barreiras absorventes, mantas e pás antifaísca para conter e recolher derramamento de óleo.',
    limitacoes: 'Capacidade de absorção limitada; grandes volumes exigem caminhão vácuo e diques.',
    riscos: 'Contato com hidrocarboneto (EPI), resíduo classe I a ser destinado corretamente.',
  },
  {
    id: 'radio', nome: 'Rádio de comunicação', cat: 'sms', nivel: 1,
    aplicacao: 'Comunicação entre operador de guindauto/sonda, sinaleiro, supervisão e CCO.',
    limitacoes: 'Canal combinado; certificação para área classificada quando aplicável.',
    riscos: 'Falha de comunicação em operação crítica.',
  },
  {
    id: 'linha_ancoragem', nome: 'Linha de contra-torque (snub line)', cat: 'sms', nivel: 1,
    aplicacao: 'Cabo que ancora a chave hidráulica e absorve a reação de torque durante aperto/desaperto.',
    limitacoes: 'Ponto de ancoragem estrutural e posição a 90° do braço da chave, conforme fabricante.',
    riscos: 'Linha de fogo: chicoteamento se romper ou estiver mal ancorada.',
  },
  // ---------------- Veículos ----------------
  {
    id: 'caminhao_vacuo', nome: 'Caminhão vácuo', cat: 'veiculos', nivel: 1,
    aplicacao: 'Recolhimento de fluidos (óleo/água) em derramamentos, drenagem de linhas e limpeza de caixas.',
    limitacoes: 'Volume do tanque; aterramento obrigatório na sucção de inflamáveis.',
    riscos: 'Eletricidade estática; vapores; colapso de mangote.',
  },
  {
    id: 'hot_oil', nome: 'Unidade de desparafinação (hot oil)', cat: 'veiculos', nivel: 1,
    aplicacao: 'Bombeio de fluido aquecido pelo anular/coluna para remover parafina depositada.',
    limitacoes: 'Temperatura e pressão máximas da linha e do poço; queimador com controle.',
    riscos: 'Queimaduras; linha pressurizada; incêndio por vazamento próximo ao queimador.',
  },
];

export const toolById = (id) => TOOLS.find((t) => t.id === id);
