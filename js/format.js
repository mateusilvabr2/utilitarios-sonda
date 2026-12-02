// Formatação numérica em pt-BR com casas decimais consistentes por grandeza.
const f0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const f1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const f2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const f3 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const fs = new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 4 });

export function fmt(x) {
  if (x == null || !Number.isFinite(x)) return '—';
  const a = Math.abs(x);
  if (a === 0) return '0';
  if (a >= 1000) return f0.format(x);
  if (a >= 100) return f1.format(x);
  if (a >= 10) return f2.format(x);
  if (a >= 1) return f3.format(x);
  return fs.format(x);
}

// Casas decimais fixas (usado em tabelas, para a coluna ficar alinhada e uniforme).
export function fmtFixo(x, casas) {
  if (x == null || !Number.isFinite(x)) return '—';
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(x);
}
