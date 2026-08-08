import type { ArmorCategory, RaceDefinition, BackgroundDefinition, SubclassDefinition } from "@/data/dnd5e/types";
import type { ClassDefinition, WeaponDefinition } from "@/data/dnd5e";
import { getSubclassByKey, getSubclassesForClass } from "@/data/dnd5e";
import { abilityModifier, type Attributes } from "@/lib/dnd";

const ARMOR_TIER_ORDER = ["nenhuma", "leve", "media", "pesada"] as const;

function armorTierRank(tier: (typeof ARMOR_TIER_ORDER)[number]): number {
  return ARMOR_TIER_ORDER.indexOf(tier);
}

function armorCategoryToTier(category: ArmorCategory): "leve" | "media" | "pesada" | null {
  if (category === "leve" || category === "media" || category === "pesada") return category;
  return null;
}

/** Livro do Jogador: vestir armadura sem proficiência causa desvantagem em testes/salvaguardas/ataques de Força ou Destreza, e impede conjurar magias. */
export function hasArmorProficiencyPenalty(
  classDefinition: ClassDefinition | undefined,
  equippedArmorCategory: ArmorCategory | null,
  hasShieldEquipped: boolean
): boolean {
  if (!classDefinition) return false;
  const armorTier = equippedArmorCategory ? armorCategoryToTier(equippedArmorCategory) : null;
  const armorPenalty = armorTier !== null && armorTierRank(armorTier) > armorTierRank(classDefinition.armorProficiencyTier);
  const shieldPenalty = hasShieldEquipped && !classDefinition.shieldProficiency;
  return armorPenalty || shieldPenalty;
}

/**
 * Livro do Jogador: atacar com uma arma sem proficiência não soma o bônus de proficiência na
 * jogada de ataque. Proficiência pode vir da classe (categoria simples/marcial ou arma nomeada)
 * ou da raça (ex: Treinamento Anão em Combate) - por isso a raça é opcional aqui.
 */
export function isProficientWithWeapon(
  classDefinition: ClassDefinition | undefined,
  weapon: WeaponDefinition,
  race?: RaceDefinition
): boolean {
  if (race?.weaponProficiencyNames?.some((name) => name.toLowerCase() === weapon.name.toLowerCase())) {
    return true;
  }
  if (!classDefinition) return false;
  if (classDefinition.weaponProficiencyNames?.some((name) => name.toLowerCase() === weapon.name.toLowerCase())) {
    return true;
  }
  const isSimple = weapon.category.startsWith("simples");
  const isMartial = weapon.category.startsWith("marcial");
  if (isSimple && classDefinition.simpleWeaponProficiency) return true;
  if (isMartial && classDefinition.martialWeaponProficiency) return true;
  return false;
}

export function needsFightingStyleChoice(classDefinition: ClassDefinition | undefined, level: number): boolean {
  return classDefinition?.fightingStyleLevel !== undefined && level >= classDefinition.fightingStyleLevel;
}

export function needsAbilityScoreImprovement(classDefinition: ClassDefinition | undefined, level: number): boolean {
  return classDefinition?.abilityScoreImprovementLevels.includes(level) ?? false;
}

/** Nível em que a classe exige a escolha de subclasse (Domínio Divino, Arquétipo Marcial...). */
export function needsSubclassChoice(classDefinition: ClassDefinition | undefined, level: number): boolean {
  return classDefinition !== undefined && level === classDefinition.subclassChoiceLevel;
}

/** Especialização (Expertise) do Ladino: escolhe 2 perícias já proficientes no 1° e mais 2 no 6°. */
const EXPERTISE_LEVELS = [1, 6];

export function needsExpertiseChoice(classDefinition: ClassDefinition | undefined, level: number): boolean {
  return classDefinition?.key === "ladino" && EXPERTISE_LEVELS.includes(level);
}

export function expertiseSkillsGrantedAtLevel(level: number): number {
  return EXPERTISE_LEVELS.includes(level) ? 2 : 0;
}

/** Média fixa de PV por dado de vida ao subir de nível, regra alternativa à rolagem (Livro do Jogador). */
export function hitDieAverage(hitDie: string): number {
  const sides = Number(hitDie.replace(/[^0-9]/g, ""));
  return Math.floor(sides / 2) + 1;
}

export function featuresGainedAtLevel(classDefinition: ClassDefinition | undefined, level: number): string[] {
  return classDefinition?.featureProgression.find((entry) => entry.level === level)?.features ?? [];
}

export function subclassFeaturesGainedAtLevel(subclass: SubclassDefinition | undefined, level: number): string[] {
  return subclass?.featureProgression.find((entry) => entry.level === level)?.features ?? [];
}

/** Magias de domínio/juramento/pacto automaticamente concedidas (sempre preparadas) num nível específico. */
export function grantedSpellsAtLevel(subclass: SubclassDefinition | undefined, level: number): string[] {
  return subclass?.grantedSpellsByLevel?.find((entry) => entry.level === level)?.spells ?? [];
}

/** Todas as magias de domínio/juramento já concedidas até (e incluindo) um nível. */
export function allGrantedSpellsUpToLevel(subclass: SubclassDefinition | undefined, level: number): string[] {
  if (!subclass?.grantedSpellsByLevel) return [];
  return subclass.grantedSpellsByLevel.filter((entry) => entry.level <= level).flatMap((entry) => entry.spells);
}

export { getSubclassByKey, getSubclassesForClass };

/**
 * Texto de "Características e Talentos" da ficha - sempre computado a
 * partir de classe/nível/raça/antecedente/subclasse, nunca digitado à mão (mesmo
 * princípio de CA, iniciativa, etc: dado derivado de regra nunca desincroniza).
 */
export function buildFeaturesAndTraitsText(params: {
  classDefinition?: ClassDefinition;
  level: number;
  race?: RaceDefinition;
  background?: BackgroundDefinition;
  fightingStyleName?: string;
  subclass?: SubclassDefinition;
  expertiseSkillLabels?: string[];
}): string {
  const { classDefinition, level, race, background, fightingStyleName, subclass, expertiseSkillLabels } = params;
  const blocks: string[] = [];

  if (race) {
    const raceLines = race.traits.map((trait) => `- ${trait.name}: ${trait.description}`);
    blocks.push(`RAÇA - ${race.name}\n${raceLines.join("\n")}`);
  }

  if (background) {
    blocks.push(`ANTECEDENTE - ${background.name}\n${background.featureName}: ${background.featureDescription}`);
  }

  if (classDefinition) {
    const levelLines = classDefinition.featureProgression
      .filter((entry) => entry.level <= level)
      .map((entry) => `Nível ${entry.level}: ${entry.features.join(", ")}`);
    let classBlock = `${classDefinition.name.toUpperCase()} (nível ${level})\n${levelLines.join("\n")}`;
    if (fightingStyleName) {
      classBlock += `\n\nEstilo de Luta escolhido: ${fightingStyleName}`;
    }
    if (expertiseSkillLabels && expertiseSkillLabels.length > 0) {
      classBlock += `\n\nEspecialização (bônus de proficiência dobrado): ${expertiseSkillLabels.join(", ")}`;
    }
    blocks.push(classBlock);
  }

  if (subclass) {
    const subclassLines = subclass.featureProgression
      .filter((entry) => entry.level <= level)
      .map((entry) => `Nível ${entry.level}: ${entry.features.join(", ")}`);
    let subclassBlock = `${subclass.name.toUpperCase()}\n${subclassLines.join("\n")}`;
    const grantedSpells = allGrantedSpellsUpToLevel(subclass, level);
    if (grantedSpells.length > 0) {
      subclassBlock += `\n\nMagias sempre preparadas: ${grantedSpells.join(", ")}`;
    }
    blocks.push(subclassBlock);
  }

  return blocks.join("\n\n");
}

// ---------------------------------------------------------------------------
// Magias conhecidas/preparadas - cota unificada por classe e estilo de conjuração
// ---------------------------------------------------------------------------

/** Quantos truques a classe conhece num nível (0 se a classe não ganha truques). */
export function getCantripQuota(classDefinition: ClassDefinition | undefined, level: number): number {
  const row = classDefinition?.spellSlotProgression?.find((r) => r.level === level);
  return row?.cantripsKnown ?? 0;
}

/**
 * Quantas magias (não-truque) a classe deve ter escritas na ficha num nível dado.
 * - Conjuradores "de magias conhecidas" (Bardo/Bruxo/Feiticeiro/Patrulheiro): direto da tabela.
 * - Conjuradores "preparados" (Clérigo/Druida): mod. de habilidade + nível, mínimo 1.
 * - Paladino (semi-conjurador preparado): mod. de Carisma + metade do nível, mínimo 1.
 * - Mago (grimório): 6 no 1° nível, +2 por nível depois disso (tamanho do grimório).
 * Retorna 0 se a classe ainda não conjura magias nesse nível.
 */
export function getKnownSpellQuota(
  classDefinition: ClassDefinition | undefined,
  level: number,
  attributes: Attributes
): number {
  if (!classDefinition?.spellcastingAbility) return 0;

  const row = classDefinition.spellSlotProgression?.find((r) => r.level === level);
  if (!row || row.slots.every((s) => s === 0)) return 0;

  if (row.spellsKnown !== undefined) return row.spellsKnown;

  if (classDefinition.key === "mago") return 6 + 2 * (level - 1);

  const mod = abilityModifier(attributes[classDefinition.spellcastingAbility as keyof Attributes]);
  if (classDefinition.key === "paladino") return Math.max(1, mod + Math.floor(level / 2));
  return Math.max(1, mod + level);
}
