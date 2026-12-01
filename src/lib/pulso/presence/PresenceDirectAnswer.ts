// One exact, context-free binary calculation. Never execute arbitrary expressions.
export function presenceDirectAnswer(input: string): string | null {
  const words: Record<string, number> = {zero:0,um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10};
  const normalized = input.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[?!.,]+$/g, '').trim()
    .replace(/^(?:lotus[, ]+)?(?:quanto (?:e|da|sao)|calcule|calcula)\s+/, '')
    .replace(/\s+por favor$/, '')
    .replace(/\b(zero|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\b/g, word => String(words[word]));
  const match = normalized.match(/^(-?\d{1,9}(?:[,.]\d{1,6})?)\s*(\+|mais|-|menos|\*|x|vezes|multiplicado por|\/|dividido por)\s*(-?\d{1,9}(?:[,.]\d{1,6})?)$/);
  if (!match) return null;
  const left = Number(match[1].replace(',', '.')), right = Number(match[3].replace(',', '.'));
  const op = match[2];
  if (['/', 'dividido por'].includes(op) && right === 0) return 'Não é possível dividir por zero.';
  const value = ['+', 'mais'].includes(op) ? left + right : ['-', 'menos'].includes(op) ? left - right : ['*', 'x', 'vezes', 'multiplicado por'].includes(op) ? left * right : left / right;
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) return null;
  return `O resultado é ${new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 12 }).format(value)}.`;
}
