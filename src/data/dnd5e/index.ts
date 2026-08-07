import { WEAPONS } from "./weapons";
import { CLASSES } from "./classes";
import { SPELLS } from "./spells";
import type { SpellDefinition } from "./types";

export { WEAPONS, CLASSES, SPELLS };
export type { WeaponDefinition, ClassDefinition, ClassSpellSlotRow, SpellDefinition } from "./types";

function normalizeSpellName(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const spellsByNormalizedName = new Map<string, SpellDefinition>();
for (const spell of SPELLS) {
  spellsByNormalizedName.set(normalizeSpellName(spell.name), spell);
}

// Preenche o campo `classes` de cada magia cruzando com as listas de magia
// de cada classe (spellListSpellNames), já que os dois catálogos foram
// extraídos separadamente do livro.
for (const classDefinition of CLASSES) {
  if (!classDefinition.spellListSpellNames) continue;
  for (const name of classDefinition.spellListSpellNames) {
    const spell = spellsByNormalizedName.get(normalizeSpellName(name));
    if (spell && !spell.classes.includes(classDefinition.key)) {
      spell.classes.push(classDefinition.key);
    }
  }
}

export function findSpellByName(name: string): SpellDefinition | undefined {
  return spellsByNormalizedName.get(normalizeSpellName(name));
}

export function getClassByKey(key: string) {
  return CLASSES.find((classDefinition) => classDefinition.key === key);
}

export function getSpellsForClass(classKey: string): SpellDefinition[] {
  return SPELLS.filter((spell) => spell.classes.includes(classKey));
}

export function getWeaponByName(name: string) {
  return WEAPONS.find((weapon) => weapon.name.trim().toLowerCase() === name.trim().toLowerCase());
}
