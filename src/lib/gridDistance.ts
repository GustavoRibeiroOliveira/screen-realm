/**
 * 1 quadrado de grid = 1,5 m (5 pés) - mesma conversão que o catálogo de regras já usa
 * (RaceDefinition.speed em metros: velocidade padrão 9 m = 6 quadrados × 1,5, ver
 * src/data/dnd5e/types.ts).
 */
export const METERS_PER_SQUARE = 1.5;

export type GridPosition = { gridX: number; gridY: number };

/**
 * Distância real entre dois tokens, regra "5-5-5" do D&D 5e (diagonal conta igual a
 * ortogonal - convenção padrão de VTT, Livro do Jogador não define isso rigorosamente e
 * essa é a variante mais usada).
 */
export function gridDistanceMeters(a: GridPosition, b: GridPosition): number {
  const dx = Math.abs(a.gridX - b.gridX);
  const dy = Math.abs(a.gridY - b.gridY);
  return Math.max(dx, dy) * METERS_PER_SQUARE;
}

/**
 * Metade do ângulo total do cone (Livro do Jogador não define a geometria exata do cone em grid
 * quadriculado - essa é a mesma convenção que outros VTTs usam: o cone cresce 1 quadrado de
 * largura por quadrado de comprimento, formando um triângulo isósceles com largura = comprimento
 * na ponta, o que dá esse ângulo).
 */
const CONE_HALF_ANGLE_DEG = 26.565;

/**
 * `origin`/`target` em células de grid, `aimAngleDeg` no mesmo sistema usado por
 * `Math.atan2(dy, dx)` (0° = direita, 90° = pra baixo, já que gridY cresce pra baixo) -
 * cliente e servidor precisam calcular com a mesma convenção pra bater exatamente.
 */
export function isPointInCone(origin: GridPosition, target: GridPosition, aimAngleDeg: number, rangeMeters: number): boolean {
  const dx = (target.gridX - origin.gridX) * METERS_PER_SQUARE;
  const dy = (target.gridY - origin.gridY) * METERS_PER_SQUARE;
  const dist = Math.hypot(dx, dy);
  if (dist > rangeMeters) return false;
  if (dist === 0) return true;
  const targetAngle = Math.atan2(dy, dx) * (180 / Math.PI);
  let diff = Math.abs(targetAngle - aimAngleDeg) % 360;
  if (diff > 180) diff = 360 - diff;
  return diff <= CONE_HALF_ANGLE_DEG;
}

/** Mesma convenção de `aimAngleDeg` de `isPointInCone`. `widthMeters` é a largura total da linha. */
export function isPointInLine(
  origin: GridPosition,
  target: GridPosition,
  aimAngleDeg: number,
  lengthMeters: number,
  widthMeters: number
): boolean {
  const dx = (target.gridX - origin.gridX) * METERS_PER_SQUARE;
  const dy = (target.gridY - origin.gridY) * METERS_PER_SQUARE;
  const rad = aimAngleDeg * (Math.PI / 180);
  const dirX = Math.cos(rad);
  const dirY = Math.sin(rad);
  const along = dx * dirX + dy * dirY;
  const perp = Math.abs(dx * -dirY + dy * dirX);
  return along >= 0 && along <= lengthMeters && perp <= widthMeters / 2;
}
