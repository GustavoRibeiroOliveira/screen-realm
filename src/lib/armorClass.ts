import { getArmorByName } from "@/data/dnd5e/armor";
import { abilityModifier } from "@/lib/dnd";

export type ArmorClassResult = {
  total: number;
  armorName: string | null;
  hasShield: boolean;
};

/**
 * CA nunca é escolhida pelo jogador - sempre derivada da Destreza mais a
 * armadura equipada (select dedicado, no card Equipamento) e o escudo. Sem
 * armadura equipada, é 10 + mod. Destreza (regra padrão de "sem armadura").
 */
export function computeArmorClass(
  dexterityScore: number,
  equippedArmorName: string | null,
  hasShield: boolean
): ArmorClassResult {
  const dexMod = abilityModifier(dexterityScore);
  const def = equippedArmorName ? getArmorByName(equippedArmorName) : undefined;

  let total: number;
  let armorName: string | null = null;

  if (def) {
    armorName = def.name;
    const dexContribution = def.dexBonus === "full" ? dexMod : def.dexBonus === "max2" ? Math.min(dexMod, 2) : 0;
    total = def.baseAC + dexContribution;
  } else {
    total = 10 + dexMod;
  }

  if (hasShield) total += 2;

  return { total, armorName, hasShield };
}
