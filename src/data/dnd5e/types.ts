/**
 * Tipos do catálogo de regras D&D 5e (dados de referência, extraídos do
 * Livro do Jogador). Isso é conteúdo estático compartilhado entre todas as
 * campanhas — não confundir com os dados de uma ficha de personagem
 * específica (esses ficam no Postgres via Prisma).
 */

export type WeaponCategory =
  | "simples-corpo-a-corpo"
  | "simples-distancia"
  | "marcial-corpo-a-corpo"
  | "marcial-distancia";

export interface WeaponDefinition {
  name: string;
  category: WeaponCategory;
  cost: string;
  damage: string;
  damageType: string;
  weight: string;
  properties: string[];
}

export interface ClassSpellSlotRow {
  level: number;
  cantripsKnown?: number;
  spellsKnown?: number;
  slots: number[];
}

export interface ClassDefinition {
  key: string;
  name: string;
  hitDie: string;
  primaryAbilities: string[];
  savingThrowProficiencies: string[];
  armorAndWeaponProficiencies: string;
  spellcastingAbility?: string;
  spellSlotProgression?: ClassSpellSlotRow[];
  spellListSpellNames?: string[];
}

export interface SpellDefinition {
  name: string;
  level: number;
  school: string;
  ritual: boolean;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  description: string;
  higherLevels?: string;
  classes: string[];
}
