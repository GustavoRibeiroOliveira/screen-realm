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

/**
 * Alcance de uma arma, sempre em metros. `normal` é a faixa de ataque sem
 * penalidade (corpo-a-corpo: 1,5 padrão ou 3 se tiver a propriedade
 * "alcance"; à distância/arremesso: primeiro número da propriedade). `long`
 * só existe pra armas com "munição" ou "arremesso" - atacar um alvo entre
 * `normal` e `long` metros usa o mesmo ataque, mas com desvantagem (Livro
 * do Jogador, tabela de Armas).
 */
export interface WeaponRange {
  normal: number;
  long: number | null;
}

export interface WeaponDefinition {
  name: string;
  category: WeaponCategory;
  cost: string;
  damage: string;
  damageType: string;
  weight: string;
  properties: string[];
  /** Alcance do modo de uso principal da arma: corpo-a-corpo usa alcance de toque/alcance estendido; à distância usa a faixa de munição. */
  range: WeaponRange;
  /** Só armas com a propriedade "arremesso" (ex: Adaga, Machadinha, Lança) - alcance quando usada pra arremessar em vez de golpear. Null nas demais. */
  thrownRange: WeaponRange | null;
}

export interface ClassSpellSlotRow {
  level: number;
  cantripsKnown?: number;
  spellsKnown?: number;
  slots: number[];
}

export interface ClassFeatureLevel {
  level: number;
  features: string[];
}

/** Maior categoria de armadura com a qual a classe é proficiente (tiers cumulativos: leve < media < pesada). */
export type ArmorProficiencyTier = "nenhuma" | "leve" | "media" | "pesada";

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

  /** Progressão de características de classe base (sem conteúdo de subclasse), nível 1-20. */
  featureProgression: ClassFeatureLevel[];
  /** Níveis em que a classe ganha Incremento no Valor de Habilidade. */
  abilityScoreImprovementLevels: number[];
  /** Níveis em que a classe ganha (ou aumenta) Ataque Extra, se aplicável. */
  extraAttackLevels?: number[];
  /** Nível em que a classe escolhe um Estilo de Luta, se aplicável. */
  fightingStyleLevel?: number;
  /** Chaves de FIGHTING_STYLES disponíveis pra essa classe, se aplicável. */
  fightingStyleOptions?: string[];
  /** Nível em que a classe escolhe subclasse (Domínio Divino, Arquétipo Marcial...). */
  subclassChoiceLevel: number;

  /** Estruturação de proficiências de armadura/arma (igual a idiomas: dados, não texto livre). */
  armorProficiencyTier: ArmorProficiencyTier;
  shieldProficiency: boolean;
  simpleWeaponProficiency: boolean;
  martialWeaponProficiency: boolean;
  /** Armas nomeadas específicas, além (ou no lugar) das categorias acima. */
  weaponProficiencyNames?: string[];
}

export interface FightingStyleDefinition {
  key: string;
  name: string;
  description: string;
}

export interface SubclassGrantedSpells {
  /** Nível do personagem (não da magia) em que esse grupo de magias é concedido. */
  level: number;
  spells: string[];
}

export interface SubclassDefinition {
  key: string;
  classKey: string;
  name: string;
  /** Características da subclasse por nível (inclui o nível da escolha, se ela já vier com algo). */
  featureProgression: ClassFeatureLevel[];
  /**
   * Magias automaticamente concedidas (Magias de Domínio/Juramento/Pacto) - contam como sempre
   * preparadas/conhecidas, não ocupam vaga de magia aprendida na criação/level up.
   */
  grantedSpellsByLevel?: SubclassGrantedSpells[];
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

/** Chaves de atributo em inglês, mesmo vocabulário de AbilityKey em @/lib/dnd (duplicado aqui de propósito - src/data/dnd5e é catálogo de referência autocontido, sem depender de src/lib). */
export type AbilityKeyName = "strength" | "dexterity" | "constitution" | "intelligence" | "wisdom" | "charisma";

/**
 * Dados parametrizados de alcance/área/alvo/ataque/resistência de uma magia,
 * pensados pro futuro combate automático em grid (não usados ainda em
 * nenhuma tela). Ficam num catálogo companheiro (spellMechanics.ts), à parte
 * de SpellDefinition acima, pro texto descritivo já extraído do livro nunca
 * ser tocado por essa camada.
 */
export type SpellRangeType = "pessoal" | "toque" | "distancia" | "visao" | "ilimitado" | "especial";

/** Formato geométrico de área de efeito (Livro do Jogador, cap. 10 "Áreas de Efeito"). */
export type SpellAreaShape = "esfera" | "cone" | "cubo" | "cilindro" | "linha";

export interface SpellArea {
  shape: SpellAreaShape;
  /** Metros: esfera/cilindro = raio; cubo = lado; cone/linha = comprimento. */
  size: number;
  /** Metros: cilindro = altura; linha = largura. Null pros outros formatos (não se aplica). */
  size2: number | null;
}

export type SpellTargetType =
  // só o próprio conjurador, nunca outra criatura (ex: Alterar-se, Voo)
  | "self"
  // uma única criatura (aliada, hostil ou qualquer uma) dentro do alcance
  | "single-creature"
  // um único objeto (não-criatura) dentro do alcance
  | "single-object"
  // uma única criatura OU objeto, à escolha do conjurador (ex: Detectar Magia não, mas Dissipar Magia sim)
  | "single-creature-or-object"
  // "até N criaturas" nomeadas individualmente pelo conjurador (não é área) - ver maxTargets
  | "multiple-creatures"
  // toda criatura dentro de area (SpellArea) é afetada, sem escolha individual de alvo
  | "area"
  // a magia afeta um ponto/local/objeto do ambiente, sem "atingir" uma criatura (ex: criar comida, luz)
  | "point"
  // efeito atípico que não se encaixa nas categorias acima (ex: convocar aliado planar, magias de longa duração/plot)
  | "special";

export type SpellAttackType = "melee-spell-attack" | "ranged-spell-attack" | "none";

export type SavingThrowEffect = "negates" | "half" | "special";

export interface SpellMechanics {
  rangeType: SpellRangeType;
  /** Metros, só quando rangeType === "distancia". Null nos demais casos. */
  rangeMeters: number | null;
  /** Null quando a magia não tem área de efeito. */
  area: SpellArea | null;
  targetType: SpellTargetType;
  /** Número máximo de alvos, só quando targetType === "multiple-creatures". Null nos demais casos. */
  maxTargets: number | null;
  /** Restrição de quem pode ser alvo, além do targetType - texto curto, ex: "besta", "humanoide", "morto-vivo", "criatura voluntária", "objeto não-mágico". Null quando não há restrição além do targetType. */
  targetRestriction: string | null;
  attackType: SpellAttackType;
  /** Atributo que O ALVO usa pra resistir (não o do conjurador). Null quando a magia não pede teste de resistência. */
  saveAbility: AbilityKeyName | null;
  /** O que um sucesso no teste de resistência faz. Null quando saveAbility é null. */
  saveEffect: SavingThrowEffect | null;
  /** Só preenchido quando a mecânica é atípica e não cabe integralmente nos campos acima. */
  notes: string | null;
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
  /** Perícias concedidas automaticamente pela raça (chaves de SKILLS), estruturado - não só texto no traço. */
  skillProficiencies?: string[];
  /** Armas nomeadas com proficiência concedida pela raça (estruturado - não só texto no traço). */
  weaponProficiencyNames?: string[];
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
