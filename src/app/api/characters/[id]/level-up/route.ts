import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { CLASSES, FIGHTING_STYLES } from "@/data/dnd5e/classes";
import { getSubclassByKey, getSubclassesForClass, findSpellByName } from "@/data/dnd5e";
import { ABILITIES, SKILLS, abilityModifier, proficiencyBonusForLevel, type Attributes, type SpellSlots } from "@/lib/dnd";
import {
  expertiseSkillsGrantedAtLevel,
  featuresGainedAtLevel,
  getCantripQuota,
  getKnownSpellQuota,
  grantedSpellsAtLevel,
  hitDieAverage,
  needsAbilityScoreImprovement,
  needsExpertiseChoice,
  needsFightingStyleChoice,
  needsSubclassChoice,
  subclassFeaturesGainedAtLevel,
} from "@/lib/classProgression";
import { logChatMessage } from "@/lib/chat";

const abilityKeys = ABILITIES.map((a) => a.key) as [string, ...string[]];
const skillKeys = SKILLS.map((s) => s.key) as [string, ...string[]];

const levelUpRequestSchema = z.object({
  fightingStyle: z.string().max(50).optional(),
  abilityIncreases: z
    .array(
      z.object({
        ability: z.enum(abilityKeys),
        amount: z.union([z.literal(1), z.literal(2)]),
      })
    )
    .max(2)
    .optional(),
  subclass: z.string().max(50).optional(),
  expertiseSkills: z.array(z.enum(skillKeys)).max(4).optional(),
  newCantrips: z.array(z.string().max(100)).max(10).optional(),
  newSpells: z.array(z.string().max(100)).max(10).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const character = await prisma.character.findUnique({
    where: { id },
    include: { campaign: true },
  });
  if (!character) {
    return NextResponse.json({ error: "Personagem não encontrado" }, { status: 404 });
  }

  const canAct = character.ownerId === session.user.id || character.campaign.masterId === session.user.id;
  if (!canAct) {
    return NextResponse.json({ error: "Sem permissão para agir com esse personagem" }, { status: 403 });
  }

  if (character.level >= 20) {
    return NextResponse.json({ error: "Personagem já está no nível máximo" }, { status: 400 });
  }

  const classDefinition = CLASSES.find((c) => c.name === character.class);
  if (!classDefinition) {
    return NextResponse.json({ error: "Classe desconhecida no catálogo" }, { status: 400 });
  }

  const body = await request.json();
  const parsed = levelUpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const newLevel = character.level + 1;
  const originalAttributes = character.attributes as Attributes;

  let fightingStyle = character.fightingStyle;
  if (needsFightingStyleChoice(classDefinition, newLevel) && !fightingStyle) {
    const chosen = parsed.data.fightingStyle;
    if (!chosen || !classDefinition.fightingStyleOptions?.includes(chosen)) {
      return NextResponse.json({ error: "Escolha um Estilo de Luta válido para essa classe" }, { status: 400 });
    }
    fightingStyle = chosen;
  }

  let subclassKey = character.subclass;
  if (needsSubclassChoice(classDefinition, newLevel) && !subclassKey) {
    const chosen = parsed.data.subclass;
    const validOptions = getSubclassesForClass(classDefinition.key);
    if (!chosen || !validOptions.some((s) => s.key === chosen)) {
      return NextResponse.json({ error: "Escolha uma subclasse válida para essa classe" }, { status: 400 });
    }
    subclassKey = chosen;
  }
  const subclass = subclassKey ? getSubclassByKey(subclassKey) : undefined;

  const existingSkillProficiencies = (character.skillProficiencies as string[]) ?? [];
  const existingExpertise = (character.expertiseSkills as string[]) ?? [];
  let expertiseSkills = existingExpertise;
  if (needsExpertiseChoice(classDefinition, newLevel)) {
    const wanted = expertiseSkillsGrantedAtLevel(newLevel);
    const chosen = parsed.data.expertiseSkills ?? [];
    const distinct = new Set(chosen);
    const allProficient = chosen.every((s) => existingSkillProficiencies.includes(s));
    const noneAlreadyExpert = chosen.every((s) => !existingExpertise.includes(s));
    if (chosen.length !== wanted || distinct.size !== chosen.length || !allProficient || !noneAlreadyExpert) {
      return NextResponse.json(
        { error: `Especialização: escolha ${wanted} perícias diferentes em que já é proficiente` },
        { status: 400 }
      );
    }
    expertiseSkills = [...existingExpertise, ...chosen];
  }

  const attributes = { ...originalAttributes };
  if (needsAbilityScoreImprovement(classDefinition, newLevel)) {
    const increases = parsed.data.abilityIncreases;
    const totalPoints = increases?.reduce((sum, i) => sum + i.amount, 0) ?? 0;
    const distinctAbilities = new Set(increases?.map((i) => i.ability));
    if (!increases || increases.length === 0 || totalPoints !== 2 || distinctAbilities.size !== increases.length) {
      return NextResponse.json(
        { error: "Incremento no Valor de Habilidade: escolha +2 em um atributo ou +1 em dois atributos" },
        { status: 400 }
      );
    }
    for (const increase of increases) {
      const key = increase.ability as keyof Attributes;
      attributes[key] = Math.min(20, attributes[key] + increase.amount);
    }
  }

  const hpGain = hitDieAverage(classDefinition.hitDie) + abilityModifier(attributes.constitution);
  const hpMax = character.hpMax + hpGain;
  const hpCurrent = Math.min(character.hpCurrent + hpGain, hpMax);

  const hitDiceMatch = character.hitDiceTotal?.match(/^(\d+)d(\d+)$/i);
  const hitDiceTotal = hitDiceMatch
    ? `${Number(hitDiceMatch[1]) + 1}d${hitDiceMatch[2]}`
    : `${newLevel}${classDefinition.hitDie}`;

  const spellSlots = { ...(character.spellSlots as SpellSlots) };
  const slotRow = classDefinition.spellSlotProgression?.find((row) => row.level === newLevel);
  if (slotRow) {
    for (let i = 0; i < slotRow.slots.length; i++) {
      const level = String(i + 1);
      const total = slotRow.slots[i];
      const existing = spellSlots[level];
      spellSlots[level] = { total, used: Math.min(existing?.used ?? 0, total), spells: existing?.spells ?? [] };
    }
  }

  function addSpellToSlots(name: string) {
    const spellLevel = findSpellByName(name)?.level;
    if (spellLevel === undefined || spellLevel === 0) return;
    const key = String(spellLevel);
    const slot = spellSlots[key] ?? { total: 0, used: 0, spells: [] };
    if (slot.spells.some((s) => s.name.toLowerCase() === name.toLowerCase())) return;
    spellSlots[key] = { ...slot, spells: [...slot.spells, { name, prepared: true }] };
  }

  const existingCantrips = (character.cantrips as string[]) ?? [];
  let cantrips = existingCantrips;
  const cantripQuotaDelta = getCantripQuota(classDefinition, newLevel) - getCantripQuota(classDefinition, character.level);
  if (cantripQuotaDelta > 0) {
    const chosen = parsed.data.newCantrips ?? [];
    const distinct = new Set(chosen);
    const noneAlreadyKnown = chosen.every((c) => !existingCantrips.includes(c));
    if (chosen.length !== cantripQuotaDelta || distinct.size !== chosen.length || !noneAlreadyKnown) {
      return NextResponse.json(
        { error: `Escolha ${cantripQuotaDelta} truque(s) novo(s) para aprender nesse nível` },
        { status: 400 }
      );
    }
    cantrips = [...existingCantrips, ...chosen];
  }

  const existingKnownSpells = Object.values(spellSlots).flatMap((slot) => slot?.spells.map((s) => s.name) ?? []);
  const spellQuotaDelta =
    getKnownSpellQuota(classDefinition, newLevel, attributes) - getKnownSpellQuota(classDefinition, character.level, originalAttributes);
  if (spellQuotaDelta > 0) {
    const chosen = parsed.data.newSpells ?? [];
    const distinct = new Set(chosen);
    const noneAlreadyKnown = chosen.every((s) => !existingKnownSpells.includes(s));
    if (chosen.length !== spellQuotaDelta || distinct.size !== chosen.length || !noneAlreadyKnown) {
      return NextResponse.json(
        { error: `Escolha ${spellQuotaDelta} magia(s) nova(s) para aprender nesse nível` },
        { status: 400 }
      );
    }
    for (const name of chosen) addSpellToSlots(name);
  }

  const newGrantedSpells = grantedSpellsAtLevel(subclass, newLevel);
  for (const name of newGrantedSpells) addSpellToSlots(name);

  const newFeatures = [...featuresGainedAtLevel(classDefinition, newLevel), ...subclassFeaturesGainedAtLevel(subclass, newLevel)];

  const updated = await prisma.character.update({
    where: { id },
    data: {
      level: newLevel,
      proficiencyBonus: proficiencyBonusForLevel(newLevel),
      attributes,
      hpMax,
      hpCurrent,
      hitDiceTotal,
      spellSlots,
      fightingStyle,
      subclass: subclassKey,
      expertiseSkills,
      cantrips,
    },
  });

  const fightingStyleNote =
    fightingStyle && fightingStyle !== character.fightingStyle
      ? ` · Estilo de Luta: ${FIGHTING_STYLES.find((s) => s.key === fightingStyle)?.name ?? fightingStyle}`
      : "";
  const subclassNote = subclassKey && subclassKey !== character.subclass ? ` · Subclasse: ${subclass?.name ?? subclassKey}` : "";
  const newSpellsNote =
    newGrantedSpells.length > 0 || (parsed.data.newSpells?.length ?? 0) > 0 || (parsed.data.newCantrips?.length ?? 0) > 0
      ? ` · Novas magias: ${[...(parsed.data.newCantrips ?? []), ...(parsed.data.newSpells ?? []), ...newGrantedSpells].join(", ")}`
      : "";
  const content = `${character.name} subiu para o nível ${newLevel} (${classDefinition.name})${
    newFeatures.length > 0 ? ` - ganhou: ${newFeatures.join(", ")}` : ""
  }${fightingStyleNote}${subclassNote}${newSpellsNote}`;

  const metadata: Prisma.InputJsonObject = {
    kind: "level-up",
    characterName: character.name,
    newLevel,
    features: newFeatures,
  };

  await logChatMessage({
    campaignId: character.campaignId,
    authorId: session.user.id,
    type: "SYSTEM",
    content,
    metadata,
  });

  return NextResponse.json({ character: updated });
}
