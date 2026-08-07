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

export interface RaceTrait {
  name: string;
  description: string;
}

export interface RaceSubrace {
  key: string; // slug minúsculo sem acento, ex: "anao-da-colina"
  name: string; // ex: "Anão da Colina"
  abilityBonuses: Record<string, number>; // chaves em INGLÊS: strength, dexterity, constitution, intelligence, wisdom, charisma
  traits: RaceTrait[];
}

export interface RaceDefinition {
  key: string; // slug minúsculo sem acento, ex: "anao", "meio-elfo"
  name: string; // nome em português, ex: "Anão", "Meio-Elfo"
  abilityBonuses: Record<string, number>; // chaves em INGLÊS (ver acima) — bônus da raça base, antes de sub-raça
  age: string;
  alignment: string;
  size: string; // "Médio" ou "Pequeno"
  speed: number; // em metros, ex: 9 ou 7.5
  languages: string[];
  traits: RaceTrait[];
  subraces?: RaceSubrace[];
}

export type ArmorCategory = "leve" | "media" | "pesada" | "escudo";

export interface ArmorDefinition {
  name: string;
  category: ArmorCategory;
  baseAC: number;
  dexBonus: "full" | "max2" | "none";
  strengthRequirement?: number;
  stealthDisadvantage: boolean;
  cost: string;
  weight: string;
}

export interface BackgroundEquipmentItem {
  name: string;
  quantity: number;
}

export interface BackgroundDefinition {
  key: string; // slug minúsculo sem acento, ex: "acolito", "heroi-do-povo"
  name: string; // nome em português, ex: "Acólito"
  skillProficiencies: string; // texto livre, ex: "Intuição e Religião"
  toolProficiencies?: string;
  languages?: string;
  equipment: string; // texto livre (exibido na tela de criação), ver equipmentItems pra versão estruturada
  equipmentItems: BackgroundEquipmentItem[]; // mesma lista do campo `equipment`, item por item, pro inventário
  startingGold: number; // peças de ouro da algibeira, já separadas dos itens
  featureName: string;
  featureDescription: string;
  summary: string; // 1-2 frases pra ajuda contextual
}
