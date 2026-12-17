export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function sha256Hex(bytes) {
  const h = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function nomeArquivoAssinado(nomeOriginal) {
  const base = String(nomeOriginal || 'documento').replace(/\.[^.]+$/, '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'documento';
  return `${base}-assinado.pdf`;
}

export function validarPerfil(p) {
  const nome = String(p?.nome ?? '').trim().replace(/\s+/g, ' ');
  const funcao = String(p?.funcao ?? '').trim().replace(/\s+/g, ' ');
  const matricula = String(p?.matricula ?? '').trim();
  const erros = {};
  if (nome.length < 3) erros.nome = 'Informe o nome completo.';
  if (funcao.length < 2) erros.funcao = 'Informe a função.';
  if (!matricula) erros.matricula = 'Informe a matrícula.';
  else if (!/^[A-Za-z0-9._\/-]{1,20}$/.test(matricula)) erros.matricula = 'Use só letras, números, ponto, hífen ou barra (até 20).';
  return { ok: Object.keys(erros).length === 0, erros, perfil: { nome, funcao, matricula } };
}
