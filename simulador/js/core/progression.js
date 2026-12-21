// Progressão de carreira, níveis de dificuldade e desbloqueios.

export const RANKS = [
  { nivel: 1, titulo: 'Supervisor de Área I', xp: 0 },
  { nivel: 2, titulo: 'Supervisor de Área II', xp: 300 },
  { nivel: 3, titulo: 'Supervisor de Campo', xp: 800 },
  { nivel: 4, titulo: 'Supervisor Sênior', xp: 1500 },
  { nivel: 5, titulo: 'Coordenador de Operações', xp: 2600 },
];

export const DIFICULDADES = {
  iniciante: { id: 'iniciante', nome: 'Iniciante', mult: 1, dicas: true, dicaCusto: 0, timer: 0, taxaFalha: 0.035,
    desc: 'Dicas gratuitas, sem tempo limite, poucas falhas no campo.' },
  intermediario: { id: 'intermediario', nome: 'Intermediário', mult: 1.25, dicas: true, dicaCusto: 0.3, timer: 0, taxaFalha: 0.055,
    desc: 'Dicas custam 30% dos pontos da etapa. Falhas mais frequentes.' },
  avancado: { id: 'avancado', nome: 'Avançado', mult: 1.5, dicas: false, dicaCusto: 1, timer: 120, taxaFalha: 0.08,
    desc: 'Sem dicas, 120 s por decisão, campo exigente.' },
  especialista: { id: 'especialista', nome: 'Especialista', mult: 2, dicas: false, dicaCusto: 1, timer: 75, taxaFalha: 0.11,
    desc: 'Sem dicas, 75 s por decisão, alta taxa de falhas. Pontuação em dobro.' },
};

export const rankFor = (xp) => RANKS.reduce((acc, r) => (xp >= r.xp ? r : acc), RANKS[0]);
export const nextRank = (xp) => RANKS.find((r) => r.xp > xp) || null;

export function rankProgress(xp) {
  const atual = rankFor(xp);
  const prox = nextRank(xp);
  if (!prox) return { atual, prox: null, frac: 1 };
  return { atual, prox, frac: (xp - atual.xp) / (prox.xp - atual.xp) };
}

export const unlocked = (itemNivel, xp) => rankFor(xp).nivel >= (itemNivel || 1);
