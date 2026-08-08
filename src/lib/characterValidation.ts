import { z } from "zod";
import { ABILITIES, SKILLS } from "@/lib/dnd";
import { WEAPONS } from "@/data/dnd5e";
import { CLASSES } from "@/data/dnd5e/classes";

const abilityKeys = ABILITIES.map((a) => a.key) as [string, ...string[]];
const skillKeys = SKILLS.map((s) => s.key) as [string, ...string[]];
const weaponNames = WEAPONS.map((w) => w.name) as [string, ...string[]];
const classNames = CLASSES.map((c) => c.name) as [string, ...string[]];

export const attributesSchema = z.object({
  strength: z.number().int().min(1).max(30),
  dexterity: z.number().int().min(1).max(30),
  constitution: z.number().int().min(1).max(30),
  intelligence: z.number().int().min(1).max(30),
  wisdom: z.number().int().min(1).max(30),
  charisma: z.number().int().min(1).max(30),
});

export const weaponEntrySchema = z.object({
  weaponName: z.enum(weaponNames),
  ability: z.enum(["strength", "dexterity"]),
  magicBonus: z.number().int().min(-5).max(5),
});

export const inventoryItemSchema = z.object({
  name: z.string().min(1).max(500),
  quantity: z.number().int().min(0).max(9999),
  weight: z.number().min(0).max(999),
  category: z.string().max(50),
  imageUrl: z.string().max(500).nullish(),
});

export const spellEntrySchema = z.object({
  name: z.string().max(100),
  prepared: z.boolean(),
});

export const spellSlotLevelSchema = z.object({
  total: z.number().int().min(0).max(20),
  used: z.number().int().min(0).max(20),
  spells: z.array(spellEntrySchema).max(50),
});

export const spellSlotsSchema = z.record(z.string(), spellSlotLevelSchema);

export const createCharacterSchema = z.object({
  name: z.string().min(1).max(100),
  class: z.enum(classNames),
  race: z.string().max(50).optional(),
  background: z.string().max(50).optional(),
  alignment: z.string().max(50).optional(),
  level: z.number().int().min(1).max(20).default(1),
  hpMax: z.number().int().min(1).max(999).default(10),
  speed: z.number().min(0).max(999).default(9),
  attributes: attributesSchema,
  savingThrowProficiencies: z.array(z.enum(abilityKeys)).optional(),
  skillProficiencies: z.array(z.enum(skillKeys)).optional(),
  languages: z.array(z.string().max(50)).max(20).optional(),
  inventory: z.array(inventoryItemSchema).max(30).optional(),
  goldCoins: z.number().int().min(0).optional(),
  equippedArmorName: z.string().max(50).nullish(),
  hasShieldEquipped: z.boolean().optional(),
  cantrips: z.array(z.string().max(100)).max(50).optional(),
  spellSlots: spellSlotsSchema.optional(),
  fightingStyle: z.string().max(50).optional(),
  subclass: z.string().max(50).optional(),
  expertiseSkills: z.array(z.enum(skillKeys)).max(10).optional(),
});

export const updateCharacterSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  class: z.enum(classNames).optional(),
  race: z.string().max(50).nullish(),
  background: z.string().max(50).nullish(),
  alignment: z.string().max(50).nullish(),
  level: z.number().int().min(1).max(20).optional(),
  experiencePoints: z.number().int().min(0).optional(),

  attributes: attributesSchema.optional(),
  inspiration: z.boolean().optional(),
  proficiencyBonus: z.number().int().min(0).max(10).optional(),

  savingThrowProficiencies: z.array(z.enum(abilityKeys)).optional(),
  skillProficiencies: z.array(z.enum(skillKeys)).optional(),
  languages: z.array(z.string().max(50)).max(20).optional(),

  speed: z.number().min(0).max(999).optional(),
  hpCurrent: z.number().int().min(0).max(999).optional(),
  hpMax: z.number().int().min(1).max(999).optional(),
  hpTemp: z.number().int().min(0).max(999).optional(),
  hitDiceTotal: z.string().max(20).nullish(),
  hitDiceUsed: z.number().int().min(0).max(20).optional(),
  deathSaveSuccesses: z.number().int().min(0).max(3).optional(),
  deathSaveFailures: z.number().int().min(0).max(3).optional(),

  weapons: z.array(weaponEntrySchema).max(30).optional(),

  inventory: z.array(inventoryItemSchema).max(200).optional(),
  equippedArmorName: z.string().max(50).nullish(),
  hasShieldEquipped: z.boolean().optional(),

  equipment: z.string().max(5000).nullish(),
  copperCoins: z.number().int().min(0).optional(),
  silverCoins: z.number().int().min(0).optional(),
  electrumCoins: z.number().int().min(0).optional(),
  goldCoins: z.number().int().min(0).optional(),
  platinumCoins: z.number().int().min(0).optional(),

  otherProficienciesLanguages: z.string().max(2000).nullish(),

  personalityTraits: z.string().max(2000).nullish(),
  ideals: z.string().max(2000).nullish(),
  bonds: z.string().max(2000).nullish(),
  flaws: z.string().max(2000).nullish(),
  fightingStyle: z.string().max(50).nullish(),
  subclass: z.string().max(50).nullish(),
  expertiseSkills: z.array(z.enum(skillKeys)).max(10).optional(),

  age: z.string().max(30).nullish(),
  height: z.string().max(30).nullish(),
  weight: z.string().max(30).nullish(),
  eyeColor: z.string().max(30).nullish(),
  skinColor: z.string().max(30).nullish(),
  hairColor: z.string().max(30).nullish(),
  appearance: z.string().max(3000).nullish(),
  alliesOrganizations: z.string().max(3000).nullish(),
  additionalFeaturesAndTraits: z.string().max(3000).nullish(),
  backstory: z.string().max(10000).nullish(),
  treasure: z.string().max(3000).nullish(),

  cantrips: z.array(z.string().max(100)).max(50).optional(),
  spellSlots: spellSlotsSchema.optional(),
});
