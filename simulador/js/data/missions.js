// Missões do simulador. Conteúdo educacional baseado em boas práticas de operação onshore.
// As referências normativas são indicativas e NÃO substituem padrões e procedimentos oficiais da empresa.
//
// Tipos de etapa:
//  ir          → o operador precisa se deslocar fisicamente no mapa 3D até o alvo
//  info        → briefing com dados de campo/SCADA, gráficos e esquema do equipamento
//  escolha     → decisão única (ok: true | 'parcial' | false; risco: 'paralisacao' | 'acidente')
//  multipla    → marcar todas as corretas (critica: true → omitir gera paralisação)
//  ferramentas → selecionar ferramentas do inventário
//  sequencia   → ordenar procedimento (restricoes [i, j] = i antes de j, senão paralisação)
//  alocacao    → associar recursos a demandas
//
// Placeholders em textos: {poco} (alvo principal) e {BM}, {BM2}, {BCP}, {BCP2}, {BCS}, {GL}, {LINHA}.

const O = (t, ok, exp, risco) => ({ t, ok, exp, ...(risco ? { risco } : {}) });

export const TIERS = ['Iniciante', 'Intermediário', 'Avançado', 'Especialista'];

export const MISSIONS = [
  // =====================================================================
  {
    id: 'M1', num: 1, titulo: 'Falha em poço BCP', tier: 'Iniciante', nivel: 1, xp: 160,
    metodo: 'BCP', alvo: 'BCP',
    resumo: 'O {poco} (BCP) apresentou queda brusca de produção. Analise os sintomas, identifique a falha e defina a intervenção.',
    setup: { BCP: { falha: 'HASTE' } },
    normas: [
      'ISO 15136-1 / 15136-2 — Sistemas de bombeio por cavidades progressivas (bomba e acionamento de superfície)',
      'API Spec 11B — Hastes de bombeio',
      'NR-12 — Segurança em máquinas e equipamentos (energias residuais, proteções)',
      'Padrão interno de Permissão de Trabalho e de Bloqueio/Etiquetagem',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'poco', texto: 'Desloque-se até o {poco} para avaliar o poço em campo.' },
      {
        tipo: 'info', titulo: 'Leituras de campo — {poco}', esquema: 'BCP', destaque: 'hastes',
        texto: 'O SCADA registrou queda de produção nas últimas 24 h. A equipe de elevação levantou os dados abaixo.',
        dados: [
          ['Produção de óleo (teste)', '52 → 0 bbl/d', true],
          ['Rotação do cabeçote', '280 rpm (inalterada)'],
          ['Torque na haste polida', '620 → 110 N·m', true],
          ['Torque em vazio (comissionamento)', '100 N·m'],
          ['Corrente do motor', '38 → 17 A'],
          ['Submergência (Sonolog)', '40 m → 380 m', true],
          ['Teste de pressurização da coluna', 'pressão na cabeça não cresce'],
        ],
        grafico: { tipo: 'tendencia', titulo: 'Produção (bbl/d) × Torque (N·m) — últimas 48 h',
          series: [
            { nome: 'Produção', cor: '#f97316', pontos: [52, 51, 53, 52, 50, 52, 51, 49, 8, 0, 0, 0] },
            { nome: 'Torque/10', cor: '#38bdf8', pontos: [62, 62, 63, 61, 62, 62, 61, 60, 12, 11, 11, 11] },
          ] },
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Qual é o diagnóstico mais provável?',
        dica: 'Compare o torque atual com o torque em vazio. O que acontece com o nível no anular quando a bomba deixa de bombear?',
        opcoes: [
          O('Rompimento ou desconexão da coluna de hastes', true, 'Correto. O torque caiu para praticamente o valor em vazio (só atrito da parte superior da coluna), a corrente caiu, a coluna não pressuriza e o nível no anular subiu: a bomba deixou de ser acionada. É o quadro típico de haste partida/desconectada.'),
          O('Desgaste do estator (perda de eficiência volumétrica)', 'parcial', 'Desgaste do estator também reduz torque e produção, mas a queda é gradual (semanas) e a bomba ainda gera alguma pressão. Aqui a queda foi abrupta e o torque chegou ao valor em vazio.'),
          O('Estator inchado / bomba travada', false, 'Inchamento ou travamento AUMENTAM o torque e a corrente — normalmente até o desarme. Os dados mostram o contrário.'),
          O('Bomba trabalhando a seco por baixa submergência', false, 'Baixa submergência teria nível próximo da bomba. O Sonolog mostra o nível SUBINDO (380 m de submergência): há fluido disponível e a bomba não está bombeando.'),
        ],
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'Qual a intervenção adequada para o {poco}?',
        opcoes: [
          O('Programar sonda (SPT) para retirar a coluna de hastes, pescar o trecho rompido, inspecionar hastes/luvas e investigar a causa (fadiga, torque, desgaste)', true, 'Correto. A recuperação da coluna de hastes exige sonda. A análise da causa raiz (local da quebra, tipo de fratura, histórico de torque) evita reincidência.'),
          O('Aumentar a rotação para recuperar a vazão', false, 'Com a coluna rompida, a rotação não chega à bomba. Aumentar rpm não tem efeito e acelera o desgaste da parte superior.'),
          O('Acionar a desparafinação (hot oil)', false, 'Parafina aumenta o torque, não o reduz ao valor em vazio. Não há indício de deposição.'),
          O('Trocar o motor e as correias', false, 'O motor e a transmissão estão funcionando (rotação mantida). O problema está no fundo.'),
        ],
      },
      {
        tipo: 'ferramentas', pontos: 100,
        pergunta: 'Selecione as ferramentas que devem ser previstas na programação da sonda para esta pescaria.',
        dica: 'Pense em: manobrar hastes, capturar o peixe, controlar o poço e bloquear energias.',
        requeridas: ['pescador_haste', 'elevador_haste', 'chave_hidraulica_haste', 'bop', 'kit_loto'],
        uteis: ['bloco_impressao', 'isolamento_area', 'radio', 'chave_flutuante'],
        inadequadas: {
          megometro: 'Megômetro é para teste de isolamento de BCS; o BCP tem motor de superfície e o problema é mecânico.',
          valvula_gl: 'Válvula de gas lift não tem relação com BCP.',
          overshot_tubo: 'O peixe é haste, não tubo. O overshot de tubo não captura o diâmetro da haste.',
          hot_oil: 'Não há indício de parafina.',
        },
      },
      {
        tipo: 'multipla', pontos: 100,
        pergunta: 'Na APR/PT para a montagem da sonda e retirada das hastes, quais controles são obrigatórios?',
        opcoes: [
          O('Bloqueio e etiquetagem (LOTO) do motor do cabeçote no quadro, com teste de ausência de energia', true, 'Obrigatório: impede partida inadvertida durante a desmontagem do cabeçote.', null),
          O('Confirmar ausência de rotação reversa e de torque residual antes de soltar o grampo da haste polida', true, 'Mesmo com haste partida, a parte superior pode guardar torção. Energia residual deve ser dissipada antes do acesso.'),
          O('Isolar a área de movimentação de cargas e o raio do mastro', true, 'Controle de movimentação de cargas e queda de objetos.'),
          O('Ferramentas manuais amarradas na plataforma (prevenção de DROPS)', true, 'Objetos soltos em altura são causa recorrente de acidentes graves.'),
          O('Dispensar a PT, pois a sonda já tem autorização geral do contrato', false, 'Nenhuma autorização contratual substitui a PT da atividade. Atividade sem PT é paralisada.', 'paralisacao'),
          O('Liberar a desmontagem com o motor apenas desligado pela botoeira', false, 'Desligar na botoeira não é bloqueio: outra pessoa ou o religamento automático pode partir o motor.', 'paralisacao'),
        ].map((o, i) => (i < 2 ? { ...o, critica: true } : o)),
      },
    ],
    conclusao: {
      texto: 'Sonda SPT programada para pescaria de hastes no {poco}. Após a intervenção, o poço retorna à produção.',
      efeito: { BCP: { horas: 18 } },
    },
  },

  // =====================================================================
  {
    id: 'M2', num: 2, titulo: 'Reversão de BCP', tier: 'Iniciante', nivel: 1, xp: 180,
    metodo: 'BCP', alvo: 'BCP2',
    resumo: 'Queda de energia parou o {poco} (BCP). A haste polida está girando em sentido reverso. Avalie os riscos e conduza o procedimento.',
    setup: { BCP2: { falha: 'ENERGIA' } },
    normas: [
      'ISO 15136-2 — Acionamento de superfície de BCP (sistema de freio anti-reversão)',
      'NR-12 — Máquinas: proteções fixas e controle de energias residuais',
      'NR-10 — Segurança em instalações elétricas (bloqueio do quadro)',
      'Manual do fabricante do cabeçote de acionamento',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'poco', texto: 'Desloque-se até o {poco}. A equipe do GOE aguarda orientação no local.' },
      {
        tipo: 'info', titulo: 'Situação no {poco}', esquema: 'BCP', destaque: 'cabecote',
        texto: 'Uma queda de energia no ramal parou o poço às 14:20. O GOE quer aproveitar a parada para trocar as correias, que estavam desgastadas no último checklist.',
        dados: [
          ['Rotação de operação antes da parada', '320 rpm'],
          ['Coluna de hastes', '7/8" até 600 m'],
          ['Torque de operação', '750 N·m'],
          ['Haste polida (tacômetro óptico)', 'girando em REVERSO a 180 rpm, decrescendo', true],
          ['Coluna de produção', 'cheia de fluido'],
          ['Freio anti-reversão do cabeçote', 'hidráulico — inspeção em dia'],
          ['Energia do ramal', 'previsão de retorno em 30 min'],
        ],
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'O que provoca a rotação reversa (backspin)?',
        opcoes: [
          O('A energia de torção acumulada na coluna de hastes somada ao retorno da coluna de fluido do tubing pela bomba, que passa a funcionar como motor hidráulico', true, 'Correto. Em operação, a coluna de hastes fica torcida (energia elástica) e o tubing cheio de fluido. Na parada, a torção se libera e o fluido desce pela bomba, girando o rotor em sentido contrário. Por isso o freio anti-reversão é item crítico do cabeçote.'),
          O('Inversão de fases do motor', false, 'O motor está desenergizado. Inversão de fases faz o motor girar ao contrário apenas quando energizado.'),
          O('Gás do anular empurrando o rotor', false, 'O gás do anular não aciona o rotor. A energia vem da torção das hastes e da coluna hidrostática do tubing.'),
          O('Folga no rolamento do cabeçote', false, 'Folga causa ruído/vibração, não gera rotação reversa.'),
        ],
      },
      {
        tipo: 'multipla', pontos: 100,
        pergunta: 'Quais riscos estão associados à reversão? (marque todos)',
        opcoes: [
          O('Projeção de polias, correias ou partes do cabeçote por sobrevelocidade se o freio falhar', true, 'Sem freio, a rotação reversa pode exceder o limite das polias.'),
          O('Desenroscamento (desconexão) de hastes pelo giro reverso', true, 'O giro reverso tende a desapertar luvas, podendo desconectar a coluna.'),
          O('Aprisionamento de vestimenta ou membros na haste polida e grampo girando', true, 'Haste polida girando é ponto de aprisionamento.'),
          O('Lesão por contato com polias ao abrir a proteção durante o giro', true, 'A proteção só pode ser aberta com rotação zero e energia bloqueada.'),
          O('Partida do motor durante a reversão, se a energia retornar sem bloqueio', true, 'Partida contra a reversão aplica torque de choque na coluna (risco de ruptura de hastes) e expõe quem estiver no cabeçote.'),
          O('Não há risco, pois o motor está desenergizado', false, 'Desenergizar o motor não elimina energias mecânica (torção) e hidráulica (coluna de fluido).', 'paralisacao'),
        ],
      },
      {
        tipo: 'sequencia', pontos: 140,
        pergunta: 'Ordene o procedimento para liberar a troca de correias com segurança.',
        dica: 'A energia pode voltar a qualquer momento. E ninguém acessa o cabeçote antes de a energia residual acabar.',
        itens: [
          'Manter a proteção das polias fechada e isolar a área ao redor do cabeçote (fora da linha de fogo)',
          'Bloquear e etiquetar o motor no quadro (LOTO) para impedir partida quando a energia retornar',
          'Acompanhar à distância a atuação do freio anti-reversão (rotação reversa controlada e decrescente)',
          'Aguardar a rotação chegar a zero e a coluna de fluido equalizar, sem tentar frear manualmente',
          'Confirmar ausência de torque residual conforme procedimento do fabricante do cabeçote',
          'Emitir a PT e liberar a troca de correias',
        ],
        restricoes: [[1, 5, 'A PT só pode ser liberada com o motor bloqueado.'], [3, 4, 'Só é possível confirmar ausência de torque após a rotação chegar a zero.'], [3, 5, 'Liberar a tarefa com o cabeçote girando expõe o executante às polias e à haste polida.'], [4, 5, 'Torque residual liberado com as mãos nas polias causa lesões graves.']],
        exp: 'Isolar a área e bloquear a fonte elétrica vêm primeiro (a energia pode voltar). Depois, acompanhar a reversão à distância, esperar rotação zero, confirmar ausência de torque residual e só então liberar a PT.',
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Durante a espera, a rotação reversa sobe para 450 rpm e há ruído forte no cabeçote: o freio não está atuando. O que fazer?',
        opcoes: [
          O('Afastar todos para fora do raio de projeção, não tentar conter a haste, comunicar supervisão/CCO e aguardar a dissipação; registrar a anomalia e só intervir após rotação zero e inspeção do cabeçote', true, 'Correto. Com freio inoperante, a única barreira é a distância. A energia se dissipa sozinha; o freio deve ser inspecionado antes do retorno à operação.'),
          O('Travar a haste polida com uma chave de grifo para frear', false, 'Conter manualmente uma coluna em reversão projeta a ferramenta e o executante. Exemplo clássico de linha de fogo.', 'acidente'),
          O('Religar o motor assim que a energia voltar para frear a coluna', false, 'Partir o motor contra a reversão aplica torque de choque: pode romper hastes, danificar o cabeçote e projetar componentes.', 'paralisacao'),
          O('Abrir a proteção das polias para verificar o freio', false, 'Acesso às polias girando a alta rotação causa amputações e projeção de partes.', 'acidente'),
        ],
      },
    ],
    conclusao: {
      texto: 'Reversão dissipada com segurança, freio inspecionado e correias trocadas. O {poco} retorna à operação com energia restabelecida.',
      efeito: { BCP2: { horas: 3 } },
    },
  },

  // =====================================================================
  {
    id: 'M8', num: 3, titulo: 'Carta dinamométrica no BM', tier: 'Iniciante', nivel: 1, xp: 170,
    metodo: 'BM', alvo: 'BM',
    resumo: 'O {poco} (BM) perdeu 30% da produção e apresenta vibração. Registre e interprete as cartas dinamométricas.',
    setup: { BM: { falha: 'PANCADA' } },
    normas: [
      'API RP 11L — Cálculo de sistemas de bombeio mecânico',
      'API Spec 11E — Unidades de bombeio',
      'API Spec 11B — Hastes de bombeio',
      'NR-12 — Partes móveis, manivelas e contrapesos',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'poco', texto: 'Desloque-se até o {poco} com o dinamômetro.' },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'Para instalar a célula de carga entre a barra carreadora e o grampo da haste polida, qual condição é obrigatória?',
        opcoes: [
          O('Unidade parada com freio aplicado, motor bloqueado e etiquetado (LOTO), manivela/contrapesos sem movimento e equipe fora do raio de giro', true, 'Correto. Manivela e contrapesos acumulam energia potencial e são a principal linha de fogo do BM.'),
          O('Unidade em movimento lento, aproveitando o ponto morto inferior', false, 'Instalar instrumento com a unidade em movimento expõe mãos à barra carreadora e ao cabresto.', 'acidente'),
          O('Apenas desligar o motor na botoeira', false, 'Sem freio e sem bloqueio, o desbalanceamento pode girar a manivela e o motor pode ser religado.', 'paralisacao'),
        ],
      },
      {
        tipo: 'info', titulo: 'Registro dinamométrico — {poco}', esquema: 'BM', destaque: 'bomba',
        texto: 'Carta de fundo calculada a partir da carta de superfície.',
        dados: [
          ['CPM / Curso', '9 cpm / 86"'],
          ['Produção de óleo', '34 → 24 bbl/d', true],
          ['Submergência (Sonolog)', '12 m', true],
          ['Observação de campo', 'batida na haste polida no início da descida'],
        ],
        grafico: { tipo: 'carta', padrao: 'pancada', titulo: 'Carta de fundo — {poco}' },
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Qual o padrão desta carta de fundo?',
        dica: 'Observe o curso descendente: a carga cai aos poucos ou de uma vez?',
        opcoes: [
          O('Pancada de fluido (enchimento incompleto da bomba)', true, 'Correto. No início da descida a carga permanece alta (o pistão desce sobre a parte vazia da camisa) até bater no fluido, quando a carga cai bruscamente — a "quina" vertical. A baixa submergência confirma que o deslocamento supera o influxo.'),
          O('Interferência de gás', 'parcial', 'A interferência de gás também mostra enchimento incompleto, mas a transferência de carga é GRADUAL (curva suave), pois o gás se comprime. Aqui a queda é abrupta.'),
          O('Bomba cheia (operação normal)', false, 'A carta normal é aproximadamente um paralelogramo, com a carga caindo logo no início da descida.'),
          O('Haste rompida', false, 'Com haste rompida, a carta fica estreita e próxima do peso parcial das hastes, sem carga de fluido.'),
        ],
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'Qual ação corrige a causa?',
        opcoes: [
          O('Adequar o deslocamento ao influxo: reduzir CPM/curso ou instalar controlador de bomba (POC) / temporizador', true, 'Correto. Reduzir o deslocamento ou operar de forma intermitente controlada elimina a pancada, reduz falhas e o consumo de energia sem perder produção.'),
          O('Aumentar o CPM para compensar a perda de produção', false, 'Aumentar o deslocamento agrava a pancada: o influxo é o limitante.'),
          O('Aprofundar a bomba (se houver espaço abaixo)', 'parcial', 'Pode aumentar a submergência, mas exige sonda e só ajuda se houver intervalo disponível. A primeira ação é ajustar o deslocamento.'),
          O('Desparafinar o poço', false, 'Não há indício de parafina.'),
        ],
      },
      {
        tipo: 'multipla', pontos: 100,
        pergunta: 'Quais são consequências da pancada de fluido se não corrigida?',
        opcoes: [
          O('Cargas de impacto e flambagem na parte inferior da coluna de hastes (fadiga e rompimento)', true, 'O choque se propaga pela coluna.'),
          O('Danos à bomba (válvulas, pistão) e desgaste de tubos por flambagem das hastes', true, 'Flambagem aumenta o contato haste-tubo.'),
          O('Cargas de choque na caixa redutora e na estrutura da unidade', true, 'O impacto chega à superfície como pico de torque.'),
          O('Aumento da produção', false, 'Não. A pancada é sintoma de deslocamento acima do influxo.'),
        ],
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Outra carta, registrada no {BM2}, é mostrada abaixo. Qual o padrão?',
        grafico: { tipo: 'carta', padrao: 'gas', titulo: 'Carta de fundo — {BM2}' },
        opcoes: [
          O('Interferência de gás', true, 'Correto. A transferência de carga na descida é gradual (curva), pois o gás livre na camisa é comprimido até abrir a válvula de passeio. Separador de gás (âncora) e posicionamento da bomba abaixo dos canhoneados ajudam.'),
          O('Pancada de fluido', 'parcial', 'Parecido, mas na pancada a queda de carga é abrupta.'),
          O('Vazamento na válvula de pé', false, 'Vazamento na válvula de pé faz a carga aumentar durante a descida (parte inferior direita arredondada).'),
          O('Bomba cheia', false, 'Não: há enchimento incompleto.'),
        ],
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'E esta carta, do {poco} após uma semana de operação?',
        grafico: { tipo: 'carta', padrao: 'passeio', titulo: 'Carta de fundo — {poco}' },
        opcoes: [
          O('Vazamento na válvula de passeio / pistão', true, 'Correto. No curso ascendente, o fluido escapa pela válvula de passeio: a carga sobe lentamente e começa a cair antes do topo (cantos superiores arredondados).'),
          O('Interferência de gás', false, 'Gás afeta o curso descendente, não o ascendente.'),
          O('Pancada de fluido', false, 'A pancada aparece no curso descendente.'),
          O('Bomba cheia', false, 'Os cantos arredondados no curso ascendente indicam perda de carga de fluido.'),
        ],
      },
    ],
    conclusao: {
      texto: 'Deslocamento ajustado no {poco}. Produção estabilizada e cargas de impacto eliminadas.',
      efeito: { BM: { horas: 1.5 } },
    },
  },

  // =====================================================================
  {
    id: 'M3', num: 4, titulo: 'Intervenção com chave hidráulica', tier: 'Intermediário', nivel: 2, xp: 220,
    metodo: 'Sonda', alvo: 'sonda',
    resumo: 'A sonda SPT-01 vai descer a coluna de produção no {poco}. Avalie a compatibilidade do sistema hidráulico e libere a operação.',
    normas: [
      'API RP 5C1 — Cuidados e uso de tubos de revestimento e produção',
      'API Spec 5CT — Tubos de produção',
      'NR-12 — Máquinas e equipamentos',
      'Manual do fabricante da chave e da unidade hidráulica',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'sonda', texto: 'Desloque-se até a sonda SPT-01 no {poco}.' },
      {
        tipo: 'info', titulo: 'Verificação pré-operacional — chave hidráulica', esquema: null,
        texto: 'Operação: descida de coluna 2 7/8" EUE J-55 6,5 lb/ft. A equipe montou o sistema e pede liberação.',
        dados: [
          ['Torque da conexão (tabela)', 'mín. 2.340 / ótimo 3.120 / máx. 3.900 N·m'],
          ['Chave hidráulica — faixa', '2 3/8" a 4 1/2" (troca de mordentes)'],
          ['Chave — pressão máx. de trabalho', '2.000 psi (plaqueta)'],
          ['Mordentes instalados', '3 1/2"', true],
          ['Unidade hidráulica — válvula de alívio', 'ajustada em 2.500 psi', true],
          ['Unidade hidráulica — vazão', '35 gpm (compatível)'],
          ['Mangueira de pressão', 'classe 3.000 psi, certificada, com amarração anti-chicote'],
          ['Engate da linha de retorno', 'modelo diferente do da chave — equipe propõe adaptador improvisado', true],
          ['Linha de contra-torque', 'a 90° do braço da chave, ancorada em ponto estrutural'],
          ['Indicador de torque', 'calibração válida'],
        ],
      },
      {
        tipo: 'multipla', pontos: 120,
        pergunta: 'Quais não conformidades impedem o início da operação?',
        opcoes: [
          O('Válvula de alívio da unidade (2.500 psi) acima da pressão máxima da chave (2.000 psi)', true, 'O alívio deve proteger o equipamento acionado. Ajustar para ≤ 2.000 psi.', null),
          O('Mordentes de 3 1/2" para tubo de 2 7/8"', true, 'Mordente incompatível não agarra corretamente: escorrega, danifica o tubo e pode projetar partes.'),
          O('Engate do retorno improvisado com adaptador', true, 'Engate improvisado pode desacoplar ou restringir o retorno, pressurizando o motor da chave.'),
          O('Mangueira de pressão classe 3.000 psi', false, 'Conforme: classe acima da pressão de trabalho, certificada e amarrada.'),
          O('Linha de contra-torque a 90° do braço', false, 'Conforme: posição recomendada para absorver a reação de torque.'),
          O('Indicador de torque com calibração válida', false, 'Conforme.'),
        ].map((o, i) => (i < 3 ? { ...o, critica: true } : o)),
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'Como resolver o engate incompatível da linha de retorno?',
        opcoes: [
          O('Substituir por mangueira/engate originais compatíveis com a chave e a unidade, especificados pelo fabricante', true, 'Correto. Engates são componentes do sistema pressurizado: só com especificação e certificação.'),
          O('Usar o adaptador com fita veda-rosca, pois o retorno trabalha com baixa pressão', false, 'Retorno com restrição ou desacoplamento pressuriza o motor da chave. "Baixa pressão" não justifica improviso.', 'paralisacao'),
          O('Operar sem a linha de retorno só durante este aperto', false, 'Sem retorno, o óleo não tem para onde ir: pressurização da carcaça do motor, ruptura de vedação e projeção de óleo.', 'acidente'),
        ],
      },
      {
        tipo: 'sequencia', pontos: 120,
        pergunta: 'Ordene a sequência de conexão e teste do sistema hidráulico.',
        itens: [
          'Unidade hidráulica desligada e sem pressão nas linhas',
          'Conectar a linha de RETORNO',
          'Conectar a linha de PRESSÃO',
          'Ligar a unidade em baixa rotação e verificar vazamentos e sentido de giro',
          'Testar a chave em vazio (sem tubo) com a porta fechada e o intertravamento funcionando',
          'Iniciar o aperto monitorando o indicador de torque',
        ],
        restricoes: [[0, 2, 'Conectar linhas com a unidade em operação expõe a jato de óleo.'], [1, 2, 'O retorno deve ser conectado ANTES da pressão (e desconectado por último).'], [4, 5, 'A chave deve ser testada em vazio antes de agarrar o tubo.']],
        exp: 'Regra de ouro de sistemas hidráulicos: conecta-se o retorno primeiro e desconecta-se por último, sempre sem pressão. Teste em vazio confirma intertravamento antes do uso.',
      },
      {
        tipo: 'ferramentas', pontos: 100,
        pergunta: 'Selecione os itens necessários para a descida da coluna de produção.',
        requeridas: ['chave_hidraulica', 'unidade_hidraulica', 'linha_ancoragem', 'indicador_torque', 'elevador_tubo', 'cunha', 'bop'],
        uteis: ['chave_flutuante', 'tubos_producao', 'radio', 'isolamento_area', 'guincho'],
        inadequadas: {
          chave_hidraulica_haste: 'Chave de hastes não tem mordentes nem faixa de torque para tubos.',
          pescador_haste: 'Não há pescaria nesta operação.',
          megometro: 'Não se aplica.',
          elevador_haste: 'Elevador de hastes não suspende tubos.',
        },
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'Em uma conexão, o indicador marcou 4.400 N·m (acima do máximo). O que fazer?',
        opcoes: [
          O('Interromper, desconectar e inspecionar pino e luva; substituir a junta/luva se houver dano ou escoamento de rosca', true, 'Correto. Torque acima do máximo pode escoar a rosca e comprometer a estanqueidade (furo/vazamento futuro).'),
          O('Aceitar, pois torque maior garante vedação', false, 'Excesso de torque deforma a rosca: a conexão perde vedação e resistência.'),
          O('Desapertar e reapertar no torque ótimo sem inspecionar', 'parcial', 'Reapertar sem inspeção pode manter uma rosca danificada na coluna.'),
        ],
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'Durante o aperto, onde deve ficar o operador da chave?',
        opcoes: [
          O('No comando da chave, com as mãos nos controles, fora do raio de giro e fora da linha do cabo de contra-torque', true, 'Correto. Se a linha de contra-torque romper, o cabo e a chave giram com energia: ninguém pode estar na trajetória.'),
          O('Segurando o tubo para mantê-lo centralizado', false, 'Mãos no tubo durante o aperto = prensamento nos mordentes.', 'acidente'),
          O('Ao lado do cabo de contra-torque, para observar a tensão', false, 'É exatamente a linha de fogo do cabo.', 'paralisacao'),
        ],
      },
    ],
    conclusao: { texto: 'Sistema hidráulico corrigido e liberado. Coluna descida com torque dentro da especificação.', efeito: {} },
  },

  // =====================================================================
  {
    id: 'M4', num: 5, titulo: 'Falha de bomba hidráulica do Munck', tier: 'Intermediário', nivel: 2, xp: 220,
    metodo: 'Munck', alvo: 'munck',
    resumo: 'Durante a troca do motor da unidade de bombeio do {poco}, o Munck apresenta lentidão e aquecimento. Identifique a causa e impeça a continuidade insegura.',
    normas: [
      'NR-11 — Transporte, movimentação, armazenagem e manuseio de materiais',
      'NR-12 — Máquinas e equipamentos',
      'ABNT NBR 14768 — Guindaste articulado hidráulico',
      'ASME B30.22 — Articulating Boom Cranes',
      'Manual do fabricante do guindauto',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'munck', texto: 'Desloque-se até o caminhão Munck no {poco}.' },
      {
        tipo: 'info', titulo: 'Relato do operador do guindauto', esquema: null,
        texto: 'Içamento do motor elétrico (320 kg) da unidade de bombeio. O operador relata que a lança "está pesada e dando trancos".',
        dados: [
          ['Raio de operação', '6 m — capacidade 1.400 kg nesse raio (tabela)'],
          ['Carga', 'suspensa a 1,5 m do solo', true],
          ['Movimentos da lança', 'lentos, com trancos', true],
          ['Bomba hidráulica', 'ruído agudo'],
          ['Temperatura do óleo hidráulico', '82 °C (normal ≤ 60 °C)', true],
          ['Manômetro da linha de retorno', '14 bar (normal < 3 bar)', true],
          ['Indicador do filtro de retorno', 'VERMELHO (saturado)', true],
          ['Mangueira de retorno', 'dobrada sob o chassi após troca recente', true],
        ],
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Qual a conduta imediata?',
        opcoes: [
          O('Parar os movimentos, baixar a carga ao solo de forma controlada (se os comandos responderem), recolher a lança e desligar a tomada de força (PTO)', true, 'Correto. Primeiro elimina-se a carga suspensa e a fonte de energia. Sem carga e sem PTO, o sistema pode ser avaliado com segurança.'),
          O('Continuar, pois a carga está muito abaixo da capacidade', false, 'A capacidade estrutural não é o problema: o circuito hidráulico está em sobrepressão e pode falhar com carga suspensa.', 'acidente'),
          O('Acelerar o motor do caminhão para compensar a lentidão', false, 'Mais rotação = mais vazão contra a restrição: mais pressão no retorno e mais calor.', 'paralisacao'),
          O('Desconectar a mangueira de retorno para aliviar a pressão', false, 'Desconectar linha pressurizada projeta óleo quente (injeção na pele) e pode derrubar a carga.', 'acidente'),
        ],
      },
      {
        tipo: 'multipla', pontos: 100,
        pergunta: 'Quais causas explicam a restrição no retorno? (marque todas)',
        opcoes: [
          O('Filtro de retorno saturado', true, 'O indicador vermelho confirma.'),
          O('Mangueira de retorno dobrada/estrangulada', true, 'Dobra reduz a seção de passagem.'),
          O('Engate rápido do retorno mal acoplado ou válvula de retorno parcialmente fechada', true, 'Causas comuns após manutenção.'),
          O('Carga acima da capacidade da lança', false, 'Excesso de carga eleva a pressão na linha de PRESSÃO (atua o alívio), não no retorno. E a carga está dentro da tabela.'),
          O('Nível baixo de diesel', false, 'Não afeta o circuito hidráulico.'),
        ],
      },
      {
        tipo: 'multipla', pontos: 100,
        pergunta: 'Que consequências a sobrepressão no retorno pode gerar?',
        opcoes: [
          O('Aquecimento e degradação do óleo hidráulico', true, 'Energia perdida na restrição vira calor.'),
          O('Rompimento de retentores e vazamentos em cilindros e na bomba', true, 'Vedações de retorno não são projetadas para pressão elevada.'),
          O('Ruptura de mangueira com projeção/injeção de óleo', true, 'Injeção de óleo sob a pele é emergência médica.'),
          O('Comportamento errático dos comandos com carga suspensa', true, 'Risco de queda ou movimento inesperado da carga.'),
          O('Aumento da capacidade de carga', false, 'Não.'),
        ],
      },
      {
        tipo: 'sequencia', pontos: 120,
        pergunta: 'Ordene o tratamento até a liberação do equipamento.',
        itens: [
          'Carga apoiada no solo e lança recolhida/apoiada',
          'Desligar a PTO e o motor; retirar a chave da ignição',
          'Aliviar a pressão residual acionando os comandos conforme o manual',
          'Bloquear, etiquetar e sinalizar o Munck como "fora de operação"',
          'Manutenção substitui o filtro e a mangueira de retorno (com roteamento correto)',
          'Teste funcional sem carga e registro antes de liberar',
        ],
        restricoes: [[0, 4, 'Manutenção com carga suspensa é proibida.'], [2, 4, 'Abrir circuito com pressão residual projeta óleo.'], [3, 4, 'Sem bloqueio, alguém pode ligar a PTO com a manutenção em andamento.'], [4, 5, 'O teste confirma o reparo.']],
        exp: 'Eliminar a carga, desligar a fonte (PTO), aliviar a energia residual, bloquear e só então reparar. A liberação exige teste funcional registrado.',
      },
      {
        tipo: 'escolha', pontos: 80,
        pergunta: 'O encarregado propõe terminar a troca do motor com o Munck "só mais 10 minutos". Como você responde?',
        opcoes: [
          O('Recusar: o equipamento só retorna após reparo e teste. Mobilizar o Munck reserva com checklist e inspeção válidos e replanejar a tarefa', true, 'Correto. Parar por segurança é uma decisão do supervisor (e direito de recusa de todos). O replanejamento evita pressão de prazo.'),
          O('Autorizar com a área isolada', false, 'Isolamento não corrige a falha do circuito.', 'paralisacao'),
          O('Autorizar, pois o óleo vai esfriar com a operação parada por 10 min', false, 'A restrição continua; o óleo voltará a aquecer.', 'paralisacao'),
        ],
      },
    ],
    conclusao: { texto: 'Munck bloqueado e reparado (filtro e mangueira de retorno). Troca do motor concluída com o equipamento reserva.', efeito: { BM2: { horas: 4 } } },
    setup: { BM2: { falha: 'CORREIA' } },
  },

  // =====================================================================
  {
    id: 'M5', num: 6, titulo: 'Poço parado — análise e priorização', tier: 'Intermediário', nivel: 2, xp: 260,
    metodo: 'BCS', alvo: 'BCS',
    resumo: 'O {poco} (BCS) está parado após desarmes. Outros poços também pararam. Analise o histórico, priorize e mobilize os recursos.',
    setup: { BCS: { falha: 'SOBRECARGA' }, BM2: { falha: 'CORREIA' }, BCP2: { falha: 'HASTE' }, BM: { falha: 'PARAFINA' } },
    normas: [
      'API RP 11S / 11S3 — Instalação, operação e manutenção de BCS',
      'NR-10 — Segurança em instalações elétricas',
      'Regime de Segurança Operacional para Integridade de Poços — SGIP (ANP): barreiras na intervenção',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'poco', texto: 'Desloque-se até o {poco} e consulte o quadro de comando.' },
      {
        tipo: 'info', titulo: 'Histórico do {poco}', esquema: 'BCS', destaque: 'bomba',
        texto: 'Registros do quadro de comando, testes de produção e da manutenção elétrica.',
        dados: [
          ['D-30', 'BCS instalado após workover; 41–44 A a 55 Hz'],
          ['D-5', 'Teste: 300 bbl/d de líquido, BSW 80% (60 bbl/d de óleo)'],
          ['D-2', 'Corrente subindo de 44 para 52 A; PIP estável', true],
          ['D-1', 'Areia observada no separador de teste', true],
          ['D-1 22:40', 'Desarme por sobrecorrente; religado 23:10'],
          ['D0 03:15', 'Novo desarme por sobrecorrente', true],
          ['Megômetro (Elétrica)', 'isolamento fase-terra aceitável, estável'],
        ],
        grafico: { tipo: 'amperimetrica', titulo: 'Carta amperimétrica (A) — 72 h' },
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Qual o diagnóstico mais provável?',
        opcoes: [
          O('Aumento de esforço na bomba por produção de areia (abrasão/travamento)', true, 'Correto. Corrente crescente com PIP estável, areia no teste e isolamento elétrico preservado indicam causa mecânica/hidráulica no conjunto de fundo.'),
          O('Falha de isolamento do cabo', false, 'O megômetro indica isolamento aceitável. Falha de isolamento gera desarme por fuga à terra.'),
          O('Bloqueio por gás (gas lock)', false, 'Gás livre na bomba REDUZ a corrente (subcorrente). Aqui houve sobrecorrente.'),
          O('Frequência do VSD muito baixa', false, 'Nada indica alteração de frequência.'),
        ],
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Qual a conduta para o {poco}?',
        opcoes: [
          O('Manter o poço parado, registrar a anomalia e acionar a engenharia de elevação; programar sonda para retirada e substituição do conjunto', true, 'Correto. Religamentos sucessivos sob sobrecorrente podem queimar o motor e o cabo, transformando um reparo em perda total do conjunto.'),
          O('Religar sucessivamente até a bomba "soltar"', false, 'Cada partida com bomba travada gera corrente elevada e aquecimento: risco de queimar motor e cabo.'),
          O('Aumentar o ajuste da proteção de sobrecorrente para evitar novos desarmes', false, 'Alterar proteção sem engenharia anula a barreira que protege o equipamento e a instalação (risco de incêndio no quadro).', 'paralisacao'),
        ],
      },
      {
        tipo: 'alocacao', pontos: 160,
        pergunta: 'Recursos disponíveis hoje: 1 GOE, 1 unidade de desparafinação e a sonda SPT-01 (uma intervenção por vez). Aloque o melhor recurso para cada poço parado.',
        linhas: [
          { id: 'BM2', t: '{BM2} — BM, 22 bbl/d', desc: 'Motor girando, balancim parado, correias no chão.' },
          { id: 'BCS', t: '{BCS} — BCS, 60 bbl/d', desc: 'Sobrecorrente por areia (diagnóstico acima).' },
          { id: 'BCP2', t: '{BCP2} — BCP, 18 bbl/d', desc: 'Torque no valor em vazio, sem fluxo.' },
          { id: 'BM', t: '{BM} — BM, 34 bbl/d', desc: 'Pressão de cabeça alta, carga crescente, histórico de parafina.' },
        ],
        recursos: [
          { id: 'GOE', t: 'GOE' },
          { id: 'HO', t: 'Desparafinação (hot oil)' },
          { id: 'SONDA1', t: 'Sonda SPT-01 — 1ª da fila' },
          { id: 'SONDA2', t: 'Sonda SPT-01 — 2ª da fila' },
          { id: 'ELE', t: 'Elétrica — nova tentativa de partida' },
          { id: 'AGUARDAR', t: 'Aguardar' },
        ],
        gabarito: { BM2: ['GOE'], BCS: ['SONDA1'], BCP2: ['SONDA2'], BM: ['HO'] },
        exp: {
          BM2: 'Correias rompidas: reparo rápido sem sonda, escopo do GOE.',
          BCS: 'Maior perda de produção entre os que precisam de sonda: 1º da fila.',
          BCP2: 'Haste partida exige sonda; menor produção: 2º da fila.',
          BM: 'Parafina: desparafinação com hot oil.',
        },
      },
      {
        tipo: 'multipla', pontos: 120,
        pergunta: 'Antes de a sonda iniciar a retirada da coluna no {poco}, quais itens são obrigatórios?',
        opcoes: [
          O('Plano de amortecimento do poço e BOP testado (barreiras de segurança do poço)', true, 'A integridade do poço durante a intervenção depende de duas barreiras independentes.'),
          O('Verificar interferência de rede elétrica aérea na locação antes de levantar o mastro', true, 'Contato do mastro com rede energizada é causa de fatalidades.'),
          O('PT e APR da montagem (DTM) e da operação', true, 'Atividades distintas, riscos distintos.'),
          O('Desenergizar e bloquear o quadro do BCS antes de desconectar o cabo na cabeça do poço', true, 'Bloqueio elétrico (NR-10) antes de manusear o cabo.'),
          O('Dispensar o isolamento de área por ser locação remota', false, 'Isolamento não depende da distância de comunidades: protege a própria equipe e terceiros que acessem a estrada.', 'paralisacao'),
        ].map((o, i) => (i < 4 ? { ...o, critica: true } : o)),
      },
    ],
    conclusao: {
      texto: 'Recursos mobilizados conforme a priorização. Os poços retornam conforme a conclusão de cada intervenção.',
      efeito: { BM2: { horas: 3 }, BM: { horas: 5 }, BCS: { horas: 30 }, BCP2: { horas: 50 } },
    },
  },

  // =====================================================================
  {
    id: 'M6', num: 7, titulo: 'Vazamento em linha de produção', tier: 'Avançado', nivel: 3, xp: 300,
    metodo: 'Linha', alvo: 'LINHA',
    resumo: 'Foi identificado vazamento na linha de produção do {poco} até a estação. Conduza a resposta à ocorrência.',
    setup: { LINHA: { falha: 'VAZAMENTO', vazamento: true } },
    normas: [
      'NR-20 — Segurança com inflamáveis e combustíveis',
      'Resolução ANP nº 44/2009 — Comunicação de incidentes',
      'Plano de Resposta a Emergências (PRE) da instalação',
      'Órgão ambiental estadual (INEMA-BA) — comunicação conforme licença',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'vazamento', texto: 'Desloque-se até o ponto do vazamento na linha do {poco} (marcador vermelho).' },
      {
        tipo: 'info', titulo: 'Cenário do vazamento', esquema: null,
        texto: 'Jato de óleo e água em um furo na linha de 3" do {poco} para a estação. Área atingida de ~3 m², avançando para uma valeta de drenagem.',
        dados: [
          ['Fluido', 'óleo + água (BSW ~60%), gás associado'],
          ['Vento', 'de nordeste, moderado'],
          ['Distância até córrego', '80 m (via valeta)', true],
          ['Detector pessoal', 'sem alarme a 15 m, a favor do vento'],
          ['Poço', 'em operação (BM bombeando)', true],
          ['Fontes de ignição próximas', 'roçadeira em uso a 40 m', true],
        ],
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'Qual a primeira ação?',
        opcoes: [
          O('Posicionar-se fora da área (contra o vento), comunicar o CCO/supervisão acionando o PRE e interromper fontes de ignição próximas (roçadeira)', true, 'Correto. Pessoas primeiro: comunicação imediata e controle de ignição. Ninguém se aproxima de um jato pressurizado.'),
          O('Apertar a abraçadeira existente para conter o jato', false, 'Intervir em linha pressurizada sem isolamento: jato de fluido, contato com hidrocarboneto e risco de ignição.', 'acidente'),
          O('Começar a recolher o óleo com absorventes', false, 'Contenção vem depois de isolar a fonte e avaliar a atmosfera.', 'paralisacao'),
          O('Fotografar e enviar relatório no fim do turno', false, 'Ocorrência ambiental e de segurança exige comunicação imediata.', 'paralisacao'),
        ],
      },
      {
        tipo: 'multipla', pontos: 100,
        pergunta: 'Quais riscos estão presentes? (marque todos)',
        opcoes: [
          O('Incêndio/explosão (vapores de hidrocarboneto — verificar % LIE)', true, 'Gás associado e vapores.'),
          O('Exposição a H2S', true, 'Mesmo sem alarme a distância, a concentração pode ser maior junto ao jato. Monitorar.'),
          O('Contaminação do solo e do córrego', true, 'A valeta conduz o óleo ao córrego: prioridade de contenção.'),
          O('Jato pressurizado (lesão e contato com fluido)', true, 'Linha ainda pressurizada pelo poço em operação.'),
          O('Escorregamento em área com óleo', true, 'Óleo no solo.'),
        ],
      },
      { tipo: 'ir', alvo: 'poco', texto: 'Desloque-se até o {poco} para parar e bloquear o poço.' },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Como parar o {poco} (BM) para isolar a fonte?',
        opcoes: [
          O('Desligar no quadro com a manivela em posição segura, aplicar o freio, bloquear e etiquetar (LOTO) e fechar a válvula de produção da árvore', true, 'Correto. Parar o bombeio antes de fechar a válvula evita pressurizar a cabeça; o bloqueio impede religamento durante o reparo.'),
          O('Fechar a válvula da linha com a unidade bombeando', false, 'Bombear contra válvula fechada sobrepressuriza a cabeça e a caixa de vedação (novo vazamento).', 'paralisacao'),
          O('Apenas desligar na botoeira', false, 'Sem bloqueio, alguém pode religar. Sem fechar a válvula, a linha continua alimentada pelo poço.', 'paralisacao'),
        ],
      },
      { tipo: 'ir', alvo: 'estacao', texto: 'Desloque-se até a estação coletora para fechar a válvula do {poco} no manifold (bloqueio do outro extremo da linha).' },
      {
        tipo: 'sequencia', pontos: 120,
        pergunta: 'Ordene as próximas etapas da resposta.',
        itens: [
          'Isolar e sinalizar a área do vazamento (cones, fita, placas)',
          'Monitorar a atmosfera com detector multigás (LIE, H2S, O2) antes de entrar na área',
          'Conter o derramamento (barreiras e valeta bloqueada) protegendo o córrego',
          'Despressurizar e drenar o trecho com caminhão vácuo (aterrado)',
          'Reparar a linha pela equipe de dutos, com PT',
          'Teste de estanqueidade, retorno do poço e registro da ocorrência',
        ],
        restricoes: [[1, 2, 'Entrar na área sem avaliar a atmosfera expõe a equipe a H2S/atmosfera explosiva.'], [3, 4, 'Reparo em trecho pressurizado: projeção de fluido.'], [4, 5, 'Retornar o poço antes do reparo e do teste reabre o vazamento.']],
        exp: 'Isolar → medir atmosfera → conter → despressurizar → reparar → testar e retornar. Cada etapa elimina um risco antes da exposição seguinte.',
      },
      {
        tipo: 'ferramentas', pontos: 100,
        pergunta: 'Selecione os recursos necessários para a resposta.',
        requeridas: ['detector_multigas', 'isolamento_area', 'kit_contencao', 'radio', 'kit_loto', 'caminhao_vacuo'],
        uteis: [],
        inadequadas: {
          hot_oil: 'A unidade de hot oil tem queimador: fonte de ignição próxima de derramamento de hidrocarboneto.',
          chave_hidraulica: 'Não há manobra de coluna.',
          munck: 'Não há carga a içar.',
        },
      },
      {
        tipo: 'escolha', pontos: 100,
        pergunta: 'O volume derramado foi estimado em 0,4 m³. Como proceder com a comunicação?',
        opcoes: [
          O('Registrar e comunicar conforme procedimento: CCO/SMS internamente, órgão ambiental conforme licença e ANP quando aplicável (Res. 44/2009); abrir investigação da causa (RTA)', true, 'Correto. Comunicação formal e investigação são obrigações legais e de gestão.'),
          O('Limpar e não comunicar, pois o volume é pequeno', false, 'Omitir ocorrência é desvio grave e pode configurar infração ambiental.', 'paralisacao'),
          O('Comunicar apenas se o óleo atingir o córrego', false, 'A obrigação existe independentemente de atingir corpo hídrico.'),
        ],
      },
    ],
    conclusao: { texto: 'Linha isolada, derramamento contido e reparo executado pela equipe de dutos. Ocorrência registrada e investigada.', efeito: { LINHA: { horas: 6 } } },
  },

  // =====================================================================
  {
    id: 'M7', num: 8, titulo: 'Planejamento operacional do dia', tier: 'Avançado', nivel: 3, xp: 280,
    metodo: 'Gestão', alvo: 'base',
    resumo: 'Organize equipes, veículos, prioridades e a programação diária da área a partir da base operacional.',
    normas: [
      'NR-1 — Gerenciamento de riscos ocupacionais (GRO/PGR)',
      'NR-11 — Equipamentos de guindar: inspeção e operador habilitado',
      'CLT art. 66 — Intervalo mínimo de 11 h entre jornadas',
      'Padrão interno de inspeção veicular e de sobreaviso',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'base', texto: 'Desloque-se até a base operacional para a reunião de programação (R60).' },
      {
        tipo: 'info', titulo: 'Situação da frota e demandas', esquema: null,
        texto: 'Programação das 07:00. Checklists veiculares e inspeções dos equipamentos de guindar foram verificados.',
        dados: [
          ['MK-01 (Munck)', 'checklist OK, inspeção de guindar válida'],
          ['MK-02 (Munck)', 'inspeção do equipamento de guindar VENCIDA', true],
          ['HO-01 (hot oil)', 'checklist OK'],
          ['PK-01 / PK-02 (pickups)', 'checklist OK'],
          ['PK-03 (pickup)', 'checklist REPROVADO: pneu abaixo do TWI e farol queimado', true],
          ['Demandas', '6 ordens de serviço abertas (ver próxima etapa)'],
        ],
      },
      {
        tipo: 'multipla', pontos: 120,
        pergunta: 'Quais veículos podem ser liberados para o dia?',
        opcoes: [
          O('MK-01 (Munck)', true, 'Liberado.'),
          O('MK-02 (Munck)', false, 'Inspeção do equipamento de guindar vencida: não pode operar até nova inspeção.', 'paralisacao'),
          O('HO-01 (hot oil)', true, 'Liberado.'),
          O('PK-01', true, 'Liberado.'),
          O('PK-02', true, 'Liberado.'),
          O('PK-03', false, 'Checklist reprovado: só retorna após correção.', 'paralisacao'),
        ],
      },
      {
        tipo: 'alocacao', pontos: 160,
        pergunta: 'Aloque uma equipe para cada ordem de serviço.',
        linhas: [
          { id: 'T1', t: 'Troca do motor da unidade de bombeio — {BM2}', desc: 'Com Munck MK-01.' },
          { id: 'T2', t: 'Desparafinação programada — {BM}', desc: 'Histórico de parafina a cada 45 dias.' },
          { id: 'T3', t: 'Reaperto de conexões e termografia no quadro — {BCS}', desc: 'Ponto quente identificado na inspeção.' },
          { id: 'T4', t: 'Sonolog e ajuste de CPM — {LINHA}', desc: 'Suspeita de pancada de fluido.' },
          { id: 'T5', t: 'Inspeção da faixa de dutos — {LINHA} → estação', desc: 'Pós-reparo de vazamento.' },
          { id: 'T6', t: 'Troca de gaxetas da caixa de vedação — {BCP}', desc: 'Gotejamento na haste polida.' },
        ],
        recursos: [
          { id: 'GOE-1', t: 'GOE 1' }, { id: 'GOE-2', t: 'GOE 2' }, { id: 'ELE-1', t: 'Elétrica' },
          { id: 'ELV-1', t: 'Elevação' }, { id: 'HO-01', t: 'Desparafinação' }, { id: 'DUT-1', t: 'Dutos' },
        ],
        gabarito: { T1: ['GOE-1', 'GOE-2'], T2: ['HO-01'], T3: ['ELE-1'], T4: ['ELV-1'], T5: ['DUT-1'], T6: ['GOE-1', 'GOE-2'] },
        exp: {
          T1: 'Troca de motor com Munck: GOE (mecânica), com a elétrica desconectando/conectando o motor sob bloqueio.',
          T2: 'Unidade de hot oil.',
          T3: 'Serviço em painel elétrico: somente profissionais autorizados (NR-10).',
          T4: 'Diagnóstico e ajuste de parâmetros: elevação.',
          T5: 'Integridade de dutos.',
          T6: 'Caixa de vedação: GOE, com o cabeçote bloqueado e sem reversão.',
        },
      },
      {
        tipo: 'sequencia', pontos: 120,
        pergunta: 'Ordene os critérios de prioridade de atendimento do dia.',
        itens: [
          'Ocorrências com risco à segurança das pessoas ou ao meio ambiente',
          'Poços parados de maior produção, com recurso disponível',
          'Poços com produção restringida (alarmes)',
          'Manutenção preventiva e programada',
          'Rotinas de acompanhamento (testes, Sonolog)',
        ],
        restricoes: [[0, 1, 'Segurança e meio ambiente vêm antes de produção.'], [0, 2, 'Segurança e meio ambiente vêm antes de produção.']],
        exp: 'Primeiro pessoas e meio ambiente; depois recuperar a maior produção possível com os recursos do dia; em seguida restrições, preventivas e rotinas.',
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Às 22:00, o {BM2} para por correias rompidas (22 bbl/d). A equipe do GOE encerrou a jornada às 17:00 após 10 h de trabalho. Qual a conduta?',
        opcoes: [
          O('Acionar a equipe de sobreaviso escalada e descansada, avaliando a criticidade; sem risco envolvido, programar o reparo para o início do turno', true, 'Correto. O sobreaviso existe para isso. Respeitar descanso é controle de fadiga — um dos principais fatores humanos em acidentes.'),
          O('Convocar a equipe que encerrou às 17:00 para resolver rápido', false, 'Viola o intervalo mínimo entre jornadas e expõe a equipe à fadiga.', 'paralisacao'),
          O('Deixar o poço parado sem registro até o dia seguinte', false, 'A parada deve ser registrada e comunicada para priorização.'),
        ],
      },
    ],
    conclusao: { texto: 'Programação do dia aprovada: frota segura, equipes alocadas por competência e prioridades claras.', efeito: {} },
  },

  // =====================================================================
  {
    id: 'M9', num: 9, titulo: 'Instabilidade em poço de gas lift', tier: 'Especialista', nivel: 4, xp: 340,
    metodo: 'GL', alvo: 'GL',
    resumo: 'O {poco} (gas lift contínuo) produz em golfadas e a pressão de revestimento oscila. Diagnostique e corrija sem comprometer a integridade do poço.',
    setup: { GL: { falha: 'HEADING' } },
    normas: [
      'API RP 11V6 — Projeto de instalações de gas lift contínuo',
      'API RP 11V5 — Operação, manutenção e diagnóstico de gas lift',
      'Regime de Segurança Operacional para Integridade de Poços — SGIP (ANP)',
      'Padrão interno de operações com arame (slickline)',
    ],
    etapas: [
      { tipo: 'ir', alvo: 'poco', texto: 'Desloque-se até o {poco}.' },
      {
        tipo: 'info', titulo: 'Registros do {poco}', esquema: 'GL', destaque: 'valvulas',
        texto: 'Projeto: injeção contínua pela válvula operadora (4ª, mais profunda). Pressão máxima admissível no anular definida no programa de integridade.',
        dados: [
          ['Pressão de revestimento', 'oscilando 68–92 kgf/cm²', true],
          ['Pressão máx. admissível no anular', '100 kgf/cm²'],
          ['Vazão de gás de injeção', '9.000 m³/d (projeto: 12.000)', true],
          ['Pressão da rede de gás', 'estável'],
          ['Produção', 'golfadas a cada ~40 min; média 40 → 24 bbl/d', true],
        ],
        grafico: { tipo: 'tendencia', titulo: 'Pressão de revestimento (kgf/cm²) — 6 h',
          series: [{ nome: 'P. rev.', cor: '#facc15', pontos: [80, 88, 92, 76, 68, 74, 86, 92, 79, 69, 72, 85, 91, 80, 68, 73] }] },
      },
      {
        tipo: 'escolha', pontos: 120,
        pergunta: 'Qual ação inicial é adequada?',
        opcoes: [
          O('Confirmar o suprimento e ajustar a vazão de injeção na choke de superfície para o valor de projeto, acompanhando pressões de revestimento e de cabeça', true, 'Correto. Vazão de injeção abaixo do projeto é causa comum de instabilidade (heading). Ajuste gradual e monitorado é a primeira ação, sem intervenção no poço.'),
          O('Elevar a pressão de injeção acima da pressão máxima admissível no anular para "empurrar" o fluido', false, 'Ultrapassar o limite do anular compromete a integridade do poço (barreira) — violação do SGIP.', 'paralisacao'),
          O('Fechar periodicamente a válvula de produção para acumular pressão', false, 'Gera mais instabilidade e sobrepressão na cabeça.'),
          O('Despressurizar rapidamente o anular pelo vent', false, 'Despressurização brusca descontrolada libera gás para a atmosfera e pode danificar válvulas.', 'paralisacao'),
        ],
      },
      {
        tipo: 'escolha', pontos: 140,
        pergunta: 'Com a vazão ajustada, a instabilidade persiste. Um registro de pressão e temperatura de fundo indica injeção pela 2ª válvula de descarga, além da operadora. Qual o diagnóstico e a correção?',
        opcoes: [
          O('Injeção multiponto por válvula de descarga que não fecha (sede/fole danificados ou calibração alterada): trocar a válvula por slickline', true, 'Correto. A válvula de descarga deveria estar fechada em regime. A troca em mandril de bolsa lateral é feita com ferramenta de desvio (kickover tool) a arame.'),
          O('Furo na coluna de produção: programar sonda', 'parcial', 'Furo também comunica anular e coluna, mas o registro localizou a injeção exatamente na profundidade do mandril da 2ª válvula.'),
          O('Reservatório depletado: converter para BM', false, 'O problema é de injeção, não de reservatório.'),
        ],
      },
      {
        tipo: 'ferramentas', pontos: 100,
        pergunta: 'Selecione os recursos da operação de troca de válvula.',
        requeridas: ['slickline', 'lubrificador', 'valvula_gl', 'kit_loto'],
        uteis: ['detector_multigas', 'radio', 'isolamento_area'],
        inadequadas: {
          chave_hidraulica: 'Não há manobra de coluna: a válvula é trocada a arame.',
          pescador_haste: 'Poço de gas lift não tem coluna de hastes.',
          dinamometro: 'Dinamômetro é para BM.',
          mandril: 'O mandril é parte da coluna e permanece no poço; troca-se apenas a válvula.',
        },
      },
      {
        tipo: 'sequencia', pontos: 140,
        pergunta: 'Ordene a operação com slickline.',
        itens: [
          'Emitir PT/APR, fechar a injeção e bloquear/etiquetar a linha de gás',
          'Montar o lubrificador e o BOP de wireline e testá-los com pressão',
          'Descer a ferramenta de desvio (kickover) e retirar a válvula de descarga',
          'Assentar a válvula recalibrada no mandril',
          'Retirar a ferramenta, despressurizar e desmontar o lubrificador',
          'Retomar a injeção gradualmente e acompanhar a estabilização',
        ],
        restricoes: [[0, 2, 'Operar com injeção ativa expõe a equipe à pressão do anular.'], [1, 2, 'Descer ferramenta sem barreira testada.'], [4, 5, 'Retomar injeção com lubrificador montado/pressurizado.']],
        exp: 'Bloquear a energia (gás), garantir barreiras testadas, executar, desmontar sem pressão e só então retomar a injeção de forma gradual.',
      },
    ],
    conclusao: { texto: 'Válvula de descarga substituída. Injeção estável pela válvula operadora e produção recuperada.', efeito: { GL: { horas: 8 } } },
  },
];

export const missionById = (id) => MISSIONS.find((m) => m.id === id);
