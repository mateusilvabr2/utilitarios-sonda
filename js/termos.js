// Termos de uso: texto, versão e registro local do aceite (nome + data + versão).
// Ao mudar o texto dos termos, suba TERMOS_VERSAO: todos os usuários precisarão aceitar de novo.
export const TERMOS_VERSAO = '1.0';
export const TERMOS_DATA = '17/12/2026';
const CHAVE = 'utilitarios-sonda:aceite';

// Resumo curto mostrado na tela de aceite (o texto completo fica no <details>).
export const RESUMO = [
  'Os resultados são estimativas de referência e podem conter erros.',
  'Não substituem procedimentos da empresa, normas técnicas, dados de fabricante nem a avaliação do responsável técnico.',
  'Confira entradas, unidades e resultados antes de qualquer decisão em campo.',
  'O uso é por sua conta e risco: o desenvolvedor não responde por erros de cálculo, acidentes ou prejuízos.',
];

export const TERMOS_HTML = `
  <h3>Termos de Uso e Isenção de Responsabilidade</h3>
  <p class="termos-meta">Versão ${TERMOS_VERSAO} — vigente desde ${TERMOS_DATA}</p>

  <h4>1. O que é o aplicativo</h4>
  <p>O Utilitários de Sonda é uma ferramenta gratuita, de caráter auxiliar, que reúne cálculos de referência
  usados no dia a dia de sondas de produção terrestre (volumes, capacidades, produção, bombas, fluidos e
  parâmetros de poço). Ele é disponibilizado pela Grifo 12 (“desenvolvedor”).</p>

  <h4>2. Natureza dos resultados</h4>
  <p>Os resultados são <strong>estimativas teóricas</strong>, baseadas em fórmulas e tabelas simplificadas e nos
  dados informados pelo próprio usuário. Eles podem conter erros, arredondamentos, imprecisões de tabela ou
  falhas de programação, e podem não refletir as condições reais do poço, dos equipamentos ou da operação.</p>

  <h4>3. O aplicativo não substitui</h4>
  <ul>
    <li>os procedimentos, padrões e instruções de trabalho da empresa operadora e da contratada;</li>
    <li>as normas regulamentadoras e técnicas aplicáveis (NRs, normas ABNT, API, ISO e resoluções da ANP);</li>
    <li>os dados, manuais e limites informados pelos fabricantes dos equipamentos;</li>
    <li>os cálculos oficiais da engenharia, o programa de intervenção e a avaliação do supervisor ou responsável técnico;</li>
    <li>a Análise de Risco, a Permissão de Trabalho e demais controles de segurança da atividade.</li>
  </ul>

  <h4>4. Responsabilidade do usuário</h4>
  <p>Ao usar o aplicativo, você declara que é um profissional capacitado para interpretar os resultados e assume
  integralmente a responsabilidade por:</p>
  <ul>
    <li>conferir os dados de entrada e as unidades de medida;</li>
    <li>validar qualquer resultado com fonte oficial antes de utilizá-lo em decisão operacional;</li>
    <li>não utilizar o aplicativo como única base para decisões que envolvam segurança de pessoas,
      integridade de poço, controle de poço, meio ambiente ou patrimônio;</li>
    <li>interromper o uso caso identifique resultado incoerente e comunicar o fato ao seu supervisor.</li>
  </ul>

  <h4>5. Isenção de responsabilidade</h4>
  <p>O aplicativo é fornecido <strong>“no estado em que se encontra”</strong>, sem garantia de exatidão,
  completude, disponibilidade ou adequação a qualquer finalidade específica. Na máxima extensão permitida pela
  legislação brasileira, o desenvolvedor <strong>não se responsabiliza</strong> por quaisquer danos diretos ou
  indiretos decorrentes do uso, do mau uso ou da impossibilidade de uso do aplicativo, incluindo, sem
  limitação: erros de cálculo, acidentes e incidentes, lesões pessoais, danos materiais ou ambientais,
  perdas de produção, paradas operacionais, multas e lucros cessantes.</p>

  <h4>6. Seus dados</h4>
  <p>O nome informado e a data do aceite ficam salvos <strong>somente neste aparelho</strong> (armazenamento
  local do navegador) e servem para registrar que você leu e aceitou estes termos. Nenhuma informação é
  enviada a servidores do desenvolvedor. Você pode apagar esse registro a qualquer momento pela opção
  “Trocar usuário” ou limpando os dados do navegador.</p>

  <h4>7. Alterações</h4>
  <p>Estes termos podem ser atualizados. Quando isso acontecer, o aplicativo pedirá um novo aceite antes de
  continuar.</p>

  <h4>8. Legislação</h4>
  <p>Estes termos são regidos pelas leis da República Federativa do Brasil. Dúvidas:
  <a href="mailto:contato@grifodoze.com.br">contato@grifodoze.com.br</a>.</p>
`;

export function lerAceite() {
  try {
    const a = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (a && a.versao === TERMOS_VERSAO && typeof a.nome === 'string' && a.nome.trim()) return a;
  } catch { /* armazenamento indisponível ou corrompido: pede o aceite de novo */ }
  return null;
}

export function salvarAceite(nome) {
  const aceite = { nome: nome.trim(), versao: TERMOS_VERSAO, data: new Date().toISOString() };
  try { localStorage.setItem(CHAVE, JSON.stringify(aceite)); } catch { /* segue só nesta sessão */ }
  return aceite;
}

export function apagarAceite() {
  try { localStorage.removeItem(CHAVE); } catch { /* nada a fazer */ }
}
