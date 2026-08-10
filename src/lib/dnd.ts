export const ABILITIES = [
  { key: "strength", label: "Força", abbr: "FOR" },
  { key: "dexterity", label: "Destreza", abbr: "DES" },
  { key: "constitution", label: "Constituição", abbr: "CON" },
  { key: "intelligence", label: "Inteligência", abbr: "INT" },
  { key: "wisdom", label: "Sabedoria", abbr: "SAB" },
  { key: "charisma", label: "Carisma", abbr: "CAR" },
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

/** Tabelas "Idiomas Padrão" e "Idiomas Exóticos" do Livro do Jogador, capítulo 4. */
export const LANGUAGES = [
  "Comum",
  "Anão",
  "Élfico",
  "Gigante",
  "Gnômico",
  "Goblin",
  "Halfling",
  "Orc",
  "Abissal",
  "Celestial",
  "Dracônico",
  "Infernal",
  "Primordial",
  "Silvestre",
  "Subcomum",
  "Dialeto Subterrâneo",
] as const;

function extractLanguageChoiceCount(text: string): number {
  const normalized = text.toLowerCase();
  if (!normalized.includes("escolha")) return 0;
  if (/\b(dois|duas)\b/.test(normalized)) return 2;
  if (/\btr[eê]s\b/.test(normalized)) return 3;
  return 1;
}

/**
 * Raças guardam os idiomas fixos junto com um texto-placeholder pra escolha
 * livre (ex: "um idioma adicional à sua escolha") na mesma lista - separa
 * os dois pra saber quantos selects de escolha mostrar na criação.
 */
export function getRaceLanguageGrant(languages: string[]): { fixed: string[]; choices: number } {
  const fixed: string[] = [];
  let choices = 0;
  for (const lang of languages) {
    const count = extractLanguageChoiceCount(lang);
    if (count > 0) choices += count;
    else fixed.push(lang);
  }
  return { fixed, choices };
}

/** Antecedentes só concedem idiomas de escolha livre (nunca um idioma fixo nomeado). */
export function getBackgroundLanguageChoices(languagesText: string | undefined): number {
  return languagesText ? extractLanguageChoiceCount(languagesText) : 0;
}

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function proficiencyBonusForLevel(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

export function formatModifier(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

/**
 * Uma arma registrada na ficha do personagem. `weaponName` referencia o
 * catálogo estático em `src/data/dnd5e/weapons.ts` pelo campo `name`.
 * Proficiência nunca é armazenada aqui - é sempre derivada da classe (ver
 * `isProficientWithWeapon` em `src/lib/classProgression.ts`), pra nunca
 * desincronizar de quem pode usar qual arma.
 */
export type CharacterWeapon = {
  weaponName: string;
  ability: "strength" | "dexterity";
  magicBonus: number;
};

/** Um ataque no bloco de atributos de uma criatura da biblioteca (ver Monster no schema).
 * `toHit` é o modificador total já pronto (ex: +4), `damageDice` é só a parte de dado (ex:
 * "1d6", sem o modificador embutido - mesmo padrão de `rollDamage()` em src/lib/dice.ts). */
export type MonsterAttack = {
  name: string;
  toHit: number;
  damageDice: string;
  damageBonus: number;
  damageType: string;
};

/** Categorias de tamanho de criatura do Livro do Jogador (tradução PT-BR usada no Manual dos
 * Monstros) - a ordem aqui é a ordem de exibição no formulário de criatura homebrew. */
export const MONSTER_SIZES = ["Miúdo", "Pequeno", "Médio", "Grande", "Enorme", "Imenso"] as const;

/**
 * Espaço que a criatura ocupa no grid (lado do quadrado NxN, em células) - regra padrão do Livro
 * do Jogador (cap. 9, "Tamanho da Criatura"): Miúdo/Pequeno/Médio compartilham 1 célula, Grande
 * ocupa 2x2, Enorme 3x3, Imenso ("Gargantuano" no original em inglês) 4x4. Casa por prefixo
 * normalizado (sem acento, minúsculo) pra cobrir as variações de gênero do texto extraído do
 * catálogo (ex: "Médio" vs "Média", "Miúdo" vs "Miúda") sem precisar listar cada uma. Tamanho
 * desconhecido/ausente (criatura homebrew sem esse campo preenchido) cai no padrão de 1 célula.
 */
export function gridSpanForMonsterSize(size: string | null | undefined): number {
  if (!size) return 1;
  const normalized = size
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  if (normalized.startsWith("grand")) return 2;
  if (normalized.startsWith("enorm")) return 3;
  if (normalized.startsWith("imens") || normalized.startsWith("gargantu")) return 4;
  return 1;
}

export type InventoryItem = {
  name: string;
  quantity: number;
  weight: number;
  category: string;
  // Só existe em itens que o mestre mandou como presente (ver
  // /api/characters/[id]/inventory/gift) - nunca setado pela edição normal do jogador.
  imageUrl?: string | null;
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

const SPELL_NAME_LOWERCASE_WORDS = new Set(["de", "da", "do", "das", "dos", "e", "em", "a", "o", "com"]);

/** O catálogo guarda nomes de magia em CAIXA ALTA - deixa mais legível pra exibir no chat/painéis. */
export function formatSpellName(name: string): string {
  return name
    .toLowerCase()
    .split(" ")
    .map((word, index) =>
      index > 0 && SPELL_NAME_LOWERCASE_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(" ");
}

function normalizeForMatch(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

/**
 * Antecedentes descrevem as perícias concedidas em texto livre (ex:
 * "Intuição e Religião"). Casa esse texto com as chaves de SKILLS pra
 * marcar a proficiência automaticamente na criação do personagem.
 */
export function matchSkillKeysFromText(text: string): SkillKey[] {
  const normalizedText = normalizeForMatch(text);
  return SKILLS.filter((skill) => normalizedText.includes(normalizeForMatch(skill.label))).map((skill) => skill.key);
}
