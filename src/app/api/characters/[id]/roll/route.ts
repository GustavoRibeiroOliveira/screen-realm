import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { ABILITIES, SKILLS, abilityModifier, type Attributes } from "@/lib/dnd";
import { parseDiceExpression, rollDie, formatSignedNumber } from "@/lib/dice";
import { CLASSES } from "@/data/dnd5e/classes";
import { getArmorByName } from "@/data/dnd5e/armor";
import { hasArmorProficiencyPenalty } from "@/lib/classProgression";
import { logChatMessage } from "@/lib/chat";

const rollRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("check"),
    checkType: z.enum(["ability", "skill", "save"]),
    key: z.string().max(30),
    advantage: z.enum(["normal", "advantage", "disadvantage"]).default("normal"),
  }),
  z.object({
    mode: z.literal("raw"),
    expression: z.string().max(20),
  }),
]);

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

  const body = await request.json();
  const parsed = rollRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  let content: string;
  let metadata: Prisma.InputJsonObject;

  if (parsed.data.mode === "check") {
    const { checkType, key, advantage } = parsed.data;
    let label: string;
    let modifier: number;
    let checkAbility: keyof Attributes;

    if (checkType === "ability") {
      const ability = ABILITIES.find((a) => a.key === key);
      if (!ability) {
        return NextResponse.json({ error: "Atributo desconhecido" }, { status: 400 });
      }
      label = ability.label;
      checkAbility = ability.key;
      modifier = abilityModifier((character.attributes as Attributes)[ability.key]);
    } else if (checkType === "skill") {
      const skill = SKILLS.find((s) => s.key === key);
      if (!skill) {
        return NextResponse.json({ error: "Perícia desconhecida" }, { status: 400 });
      }
      label = skill.label;
      checkAbility = skill.ability;
      const proficient = ((character.skillProficiencies as string[]) ?? []).includes(skill.key);
      modifier =
        abilityModifier((character.attributes as Attributes)[skill.ability]) +
        (proficient ? character.proficiencyBonus : 0);
    } else {
      const ability = ABILITIES.find((a) => a.key === key);
      if (!ability) {
        return NextResponse.json({ error: "Atributo desconhecido" }, { status: 400 });
      }
      label = `Salvaguarda de ${ability.label}`;
      checkAbility = ability.key;
      const proficient = ((character.savingThrowProficiencies as string[]) ?? []).includes(ability.key);
      modifier =
        abilityModifier((character.attributes as Attributes)[ability.key]) +
        (proficient ? character.proficiencyBonus : 0);
    }

    // Livro do Jogador: sem proficiência com a armadura/escudo equipado, testes de Força ou
    // Destreza têm desvantagem. Combina com a escolha explícita do jogador (vantagem e
    // desvantagem simultâneas se cancelam, regra padrão).
    const classDefinition = CLASSES.find((c) => c.name === character.class);
    const armorDef = character.equippedArmorName ? getArmorByName(character.equippedArmorName) : undefined;
    const forcedDisadvantage =
      (checkAbility === "strength" || checkAbility === "dexterity") &&
      hasArmorProficiencyPenalty(classDefinition, armorDef?.category ?? null, character.hasShieldEquipped);
    const hasAdvantage = advantage === "advantage";
    const hasDisadvantage = advantage === "disadvantage" || forcedDisadvantage;
    const effective: "normal" | "advantage" | "disadvantage" =
      hasAdvantage && hasDisadvantage ? "normal" : hasAdvantage ? "advantage" : hasDisadvantage ? "disadvantage" : "normal";

    const rolls = effective === "normal" ? [rollDie(20)] : [rollDie(20), rollDie(20)];
    const chosen = effective === "disadvantage" ? Math.min(...rolls) : Math.max(...rolls);
    const total = effective === "normal" ? rolls[0] + modifier : chosen + modifier;
    const advantageNote =
      effective === "advantage" ? " (vantagem)" : effective === "disadvantage" ? " (desvantagem)" : "";

    content = `${character.name} rolou ${label}${advantageNote} - d20: [${rolls.join(", ")}] ${formatSignedNumber(modifier)} = ${total}`;
    metadata = { kind: "check", characterName: character.name, checkType, key, advantage: effective, rolls, modifier, total };
  } else {
    const { expression } = parsed.data;
    const dice = parseDiceExpression(expression);
    if (!dice || dice.count < 1 || dice.count > 100 || dice.sides < 2 || dice.sides > 1000) {
      return NextResponse.json({ error: "Expressão de dado inválida (ex: 2d4, 1d8)" }, { status: 400 });
    }

    const rolls = Array.from({ length: dice.count }, () => rollDie(dice.sides));
    const total = rolls.reduce((sum, r) => sum + r, 0);

    content = `${character.name} rolou ${expression}: [${rolls.join(", ")}] = ${total}`;
    metadata = { kind: "raw-roll", characterName: character.name, expression, rolls, total };
  }

  const message = await logChatMessage({
    campaignId: character.campaignId,
    authorId: session.user.id,
    type: "SYSTEM",
    content,
    metadata,
  });

  return NextResponse.json({ message }, { status: 201 });
}
