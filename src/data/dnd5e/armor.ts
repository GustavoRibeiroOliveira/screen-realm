import type { ArmorDefinition } from "./types";

/**
 * Catálogo de armaduras do Livro do Jogador (capítulo de equipamento).
 * `dexBonus` controla como o modificador de Destreza entra na CA:
 * "full" (armadura leve), "max2" (armadura média, no máximo +2) ou
 * "none" (armadura pesada, Destreza não conta).
 */
export const ARMORS: ArmorDefinition[] = [
  { name: "Armadura Acolchoada", category: "leve", baseAC: 11, dexBonus: "full", stealthDisadvantage: true, cost: "5 po", weight: "3,5 kg" },
  { name: "Armadura de Couro", category: "leve", baseAC: 11, dexBonus: "full", stealthDisadvantage: false, cost: "10 po", weight: "4,5 kg" },
  { name: "Armadura de Couro Batido", category: "leve", baseAC: 12, dexBonus: "full", stealthDisadvantage: false, cost: "45 po", weight: "6 kg" },

  { name: "Armadura de Peles", category: "media", baseAC: 12, dexBonus: "max2", stealthDisadvantage: false, cost: "10 po", weight: "5,5 kg" },
  { name: "Cota de Malha", category: "media", baseAC: 13, dexBonus: "max2", stealthDisadvantage: false, cost: "50 po", weight: "9 kg" },
  { name: "Armadura de Escamas", category: "media", baseAC: 14, dexBonus: "max2", stealthDisadvantage: true, cost: "50 po", weight: "20 kg" },
  { name: "Peitoral", category: "media", baseAC: 14, dexBonus: "max2", stealthDisadvantage: false, cost: "400 po", weight: "9 kg" },
  { name: "Meia Armadura", category: "media", baseAC: 15, dexBonus: "max2", stealthDisadvantage: true, cost: "750 po", weight: "18 kg" },

  { name: "Cota de Anéis", category: "pesada", baseAC: 14, dexBonus: "none", stealthDisadvantage: true, cost: "30 po", weight: "18 kg" },
  { name: "Cota de Malha Completa", category: "pesada", baseAC: 16, dexBonus: "none", strengthRequirement: 13, stealthDisadvantage: true, cost: "75 po", weight: "25 kg" },
  { name: "Brigantina", category: "pesada", baseAC: 17, dexBonus: "none", strengthRequirement: 15, stealthDisadvantage: true, cost: "200 po", weight: "27 kg" },
  { name: "Armadura de Placas", category: "pesada", baseAC: 18, dexBonus: "none", strengthRequirement: 15, stealthDisadvantage: true, cost: "1500 po", weight: "29 kg" },

  { name: "Escudo", category: "escudo", baseAC: 2, dexBonus: "none", stealthDisadvantage: false, cost: "10 po", weight: "3 kg" },
];

export function getArmorByName(name: string): ArmorDefinition | undefined {
  return ARMORS.find((armor) => armor.name.trim().toLowerCase() === name.trim().toLowerCase());
}
