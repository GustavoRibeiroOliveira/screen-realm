export function rollDie(sides: number): number {
  return 1 + Math.floor(Math.random() * sides);
}

export function rollDice(count: number, sides: number): number[] {
  return Array.from({ length: count }, () => rollDie(sides));
}

/** Parseia expressões simples como "1d8", "2d6". Retorna null se não for dado (ex: "–", "1"). */
export function parseDiceExpression(expr: string): { count: number; sides: number } | null {
  const match = expr.trim().match(/^(\d+)d(\d+)$/i);
  if (!match) return null;
  return { count: Number(match[1]), sides: Number(match[2]) };
}

export type DamageRollResult = {
  expression: string;
  rolls: number[];
  flatDamage: number;
  modifier: number;
  total: number;
};

/**
 * Rola uma expressão de dano de arma (ex: "1d8", "2d6") somando um
 * modificador. Se a expressão não for um dado (ex: "1" de dano fixo da
 * Zarabatana, ou "–" da Rede, que não causa dano), trata como dano fixo.
 */
export function rollDamage(expression: string, modifier: number): DamageRollResult {
  const dice = parseDiceExpression(expression);
  if (dice) {
    const rolls = rollDice(dice.count, dice.sides);
    const total = Math.max(0, rolls.reduce((sum, r) => sum + r, 0) + modifier);
    return { expression, rolls, flatDamage: 0, modifier, total };
  }

  const flat = Number(expression.trim());
  const flatDamage = Number.isFinite(flat) ? flat : 0;
  const total = Math.max(0, flatDamage + modifier);
  return { expression, rolls: [], flatDamage, modifier, total };
}

export function formatSignedNumber(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}
