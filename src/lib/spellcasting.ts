import { CLASSES } from "@/data/dnd5e/classes";
import { abilityModifier, type AbilityKey, type Attributes } from "@/lib/dnd";

export type SpellcastingInfo = {
  ability: AbilityKey;
  abilityLabel: string;
  saveDC: number;
  attackBonus: number;
};

const ABILITY_LABELS: Record<AbilityKey, string> = {
  strength: "Força",
  dexterity: "Destreza",
  constitution: "Constituição",
  intelligence: "Inteligência",
  wisdom: "Sabedoria",
  charisma: "Carisma",
};

/**
 * Deriva o atributo de conjuração, CD e bônus de ataque mágico a partir da
 * classe do personagem — nunca são editados manualmente, sempre calculados.
 * Retorna null se a classe não for conjuradora na base (ex: Guerreiro sem
 * subclasse Cavaleiro Arcano).
 */
export function getSpellcastingInfo(
  className: string,
  attributes: Attributes,
  proficiencyBonus: number
): SpellcastingInfo | null {
  const classDefinition = CLASSES.find((c) => c.name === className);
  const ability = classDefinition?.spellcastingAbility as AbilityKey | undefined;
  if (!ability) return null;

  const mod = abilityModifier(attributes[ability]);
  return {
    ability,
    abilityLabel: ABILITY_LABELS[ability],
    saveDC: 8 + proficiencyBonus + mod,
    attackBonus: proficiencyBonus + mod,
  };
}
