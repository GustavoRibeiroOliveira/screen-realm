export const ABILITIES = [
  { key: "strength", label: "Força" },
  { key: "dexterity", label: "Destreza" },
  { key: "constitution", label: "Constituição" },
  { key: "intelligence", label: "Inteligência" },
  { key: "wisdom", label: "Sabedoria" },
  { key: "charisma", label: "Carisma" },
] as const;

export type AbilityKey = (typeof ABILITIES)[number]["key"];

export type Attributes = Record<AbilityKey, number>;

export const DEFAULT_ATTRIBUTES: Attributes = {
  strength: 10,
  dexterity: 10,
  constitution: 10,
  intelligence: 10,
  wisdom: 10,
  charisma: 10,
};

export const SKILLS = [
  { key: "athletics", label: "Atletismo", ability: "strength" },
  { key: "acrobatics", label: "Acrobacia", ability: "dexterity" },
  { key: "sleightOfHand", label: "Prestidigitação", ability: "dexterity" },
  { key: "stealth", label: "Furtividade", ability: "dexterity" },
  { key: "arcana", label: "Arcanismo", ability: "intelligence" },
  { key: "history", label: "História", ability: "intelligence" },
  { key: "investigation", label: "Investigação", ability: "intelligence" },
  { key: "nature", label: "Natureza", ability: "intelligence" },
  { key: "religion", label: "Religião", ability: "intelligence" },
  { key: "animalHandling", label: "Lidar com Animais", ability: "wisdom" },
  { key: "insight", label: "Intuição", ability: "wisdom" },
  { key: "medicine", label: "Medicina", ability: "wisdom" },
  { key: "perception", label: "Percepção", ability: "wisdom" },
  { key: "survival", label: "Sobrevivência", ability: "wisdom" },
  { key: "deception", label: "Enganação", ability: "charisma" },
  { key: "intimidation", label: "Intimidação", ability: "charisma" },
  { key: "performance", label: "Atuação", ability: "charisma" },
  { key: "persuasion", label: "Persuasão", ability: "charisma" },
] as const satisfies ReadonlyArray<{ key: string; label: string; ability: AbilityKey }>;

export type SkillKey = (typeof SKILLS)[number]["key"];

export const ALIGNMENTS = [
  "Leal e Bom",
  "Neutro e Bom",
  "Caótico e Bom",
  "Leal e Neutro",
  "Neutro",
  "Caótico e Neutro",
  "Leal e Mau",
  "Neutro e Mau",
  "Caótico e Mau",
];

export const SPELL_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

/**
 * Uma arma registrada na ficha do personagem. `weaponName` referencia o
 * catálogo estático em `src/data/dnd5e/weapons.ts` pelo campo `name`.
 */
export type CharacterWeapon = {
  weaponName: string;
  ability: "strength" | "dexterity";
  proficient: boolean;
  magicBonus: number;
};

export type InventoryItem = {
  name: string;
  quantity: number;
  weight: number;
  category: string;
  equipped: boolean;
};

export type SpellEntry = {
  name: string;
  prepared: boolean;
};

export type SpellSlotLevel = {
  total: number;
  used: number;
  spells: SpellEntry[];
};

export type SpellSlots = Partial<Record<string, SpellSlotLevel>>;

export const EMPTY_SPELL_SLOT: SpellSlotLevel = { total: 0, used: 0, spells: [] };
