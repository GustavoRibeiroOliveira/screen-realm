import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { abilityModifier, type Attributes, type CharacterWeapon } from "@/lib/dnd";
import { getWeaponByName } from "@/data/dnd5e";
import { CLASSES } from "@/data/dnd5e/classes";
import { RACES } from "@/data/dnd5e/races";
import { getArmorByName } from "@/data/dnd5e/armor";
import { hasArmorProficiencyPenalty, isProficientWithWeapon } from "@/lib/classProgression";
import { rollDie, rollDamage, formatSignedNumber } from "@/lib/dice";
import { logChatMessage } from "@/lib/chat";
import { gridDistanceMeters } from "@/lib/gridDistance";

const attackRequestSchema = z.object({
  weaponIndex: z.number().int().min(0),
  advantage: z.boolean().default(false),
  targetTokenId: z.string().optional(),
  thrown: z.boolean().default(false),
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

  const body = await request.json();
  const parsed = attackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const weapons = (character.weapons as CharacterWeapon[]) ?? [];
  const entry = weapons[parsed.data.weaponIndex];
  if (!entry) {
    return NextResponse.json({ error: "Arma não encontrada na ficha" }, { status: 404 });
  }

  const weaponDef = getWeaponByName(entry.weaponName);
  if (!weaponDef) {
    return NextResponse.json({ error: "Arma desconhecida no catálogo" }, { status: 400 });
  }

  const classDefinition = CLASSES.find((c) => c.name === character.class);
  const raceDefinition = RACES.find((r) => r.name === character.race);
  const proficient = isProficientWithWeapon(classDefinition, weaponDef, raceDefinition);
  const armorDef = character.equippedArmorName ? getArmorByName(character.equippedArmorName) : undefined;

  if (parsed.data.thrown && !weaponDef.thrownRange) {
    return NextResponse.json({ error: "Essa arma não pode ser arremessada" }, { status: 400 });
  }
  const activeRange = parsed.data.thrown && weaponDef.thrownRange ? weaponDef.thrownRange : weaponDef.range;

  // Alvo opcional (token no mapa de batalha ativo) - distância sempre recalculada aqui, nunca
  // confiando em nada vindo do client, pra decidir desvantagem de alcance longo ou rejeitar o
  // ataque de alvo fora de alcance.
  let targetName: string | null = null;
  let rangeDisadvantage = false;
  if (parsed.data.targetTokenId) {
    const [ownToken, targetToken] = await Promise.all([
      prisma.token.findFirst({ where: { characterId: id } }),
      prisma.token.findUnique({ where: { id: parsed.data.targetTokenId } }),
    ]);
    if (!ownToken || !targetToken || targetToken.campaignId !== character.campaignId) {
      return NextResponse.json({ error: "Alvo inválido" }, { status: 400 });
    }

    const distance = gridDistanceMeters(ownToken, targetToken);
    const maxRange = activeRange.long ?? activeRange.normal;
    if (distance > maxRange) {
      return NextResponse.json(
        { error: `Alvo fora de alcance (${distance}m, alcance máximo ${maxRange}m)` },
        { status: 400 }
      );
    }
    rangeDisadvantage = distance > activeRange.normal;

    targetName = targetToken.characterId
      ? ((await prisma.character.findUnique({ where: { id: targetToken.characterId }, select: { name: true } }))
          ?.name ?? targetToken.label)
      : targetToken.label;
  }

  // Ataques com arma sempre usam Força ou Destreza (CharacterWeapon.ability), então a
  // penalidade de armadura sem proficiência sempre se aplica quando ativa (Livro do Jogador). Um
  // alvo em alcance longo também força desvantagem (ver WeaponRange em src/data/dnd5e/types.ts).
  const forcedDisadvantage =
    hasArmorProficiencyPenalty(classDefinition, armorDef?.category ?? null, character.hasShieldEquipped) ||
    rangeDisadvantage;
  const requestedAdvantage = parsed.data.advantage;
  // Vantagem e desvantagem simultâneas se cancelam (regra padrão do Livro do Jogador).
  const hasAdvantage = requestedAdvantage && !forcedDisadvantage;
  const hasDisadvantage = forcedDisadvantage && !requestedAdvantage;

  const attributes = character.attributes as Attributes;
  const abilityMod = abilityModifier(attributes[entry.ability]);
  const attackBonus = abilityMod + (proficient ? character.proficiencyBonus : 0) + entry.magicBonus;

  const rolls = hasAdvantage || hasDisadvantage ? [rollDie(20), rollDie(20)] : [rollDie(20)];
  const attackDie = hasDisadvantage ? Math.min(...rolls) : hasAdvantage ? Math.max(...rolls) : rolls[0];
  const attackTotal = attackDie + attackBonus;

  const damageModifier = abilityMod + entry.magicBonus;
  const damage = rollDamage(weaponDef.damage, damageModifier);
  const hasDamage = weaponDef.damage.trim() !== "–";

  const advantageNote = hasAdvantage
    ? " (vantagem)"
    : hasDisadvantage
      ? rangeDisadvantage
        ? " (desvantagem: alvo em alcance longo)"
        : " (desvantagem: sem proficiência com a armadura)"
      : "";
  const attackPart = `d20: [${rolls.join(", ")}]${advantageNote} ${formatSignedNumber(attackBonus)} = ${attackTotal}`;
  const damagePart = hasDamage
    ? damage.rolls.length > 0
      ? ` · dano: [${damage.rolls.join(", ")}] ${formatSignedNumber(damageModifier)} = ${damage.total} ${weaponDef.damageType}`
      : ` · dano: ${damage.flatDamage} ${formatSignedNumber(damageModifier)} = ${damage.total} ${weaponDef.damageType}`
    : "";
  const targetPart = targetName ? ` em ${targetName}` : "";
  const thrownPart = parsed.data.thrown ? " (arremessada)" : "";
  const content = `${character.name} atacou${targetPart} com ${weaponDef.name}${thrownPart} - ${attackPart}${damagePart}`;

  const message = await logChatMessage({
    campaignId: character.campaignId,
    authorId: session.user.id,
    type: "SYSTEM",
    content,
    metadata: {
      kind: "attack",
      characterName: character.name,
      weaponName: weaponDef.name,
      targetName,
      attackRoll: {
        die: attackDie,
        rolls,
        advantage: hasAdvantage,
        disadvantage: hasDisadvantage,
        modifier: attackBonus,
        total: attackTotal,
      },
      damageRoll: hasDamage
        ? {
            expression: weaponDef.damage,
            rolls: damage.rolls,
            modifier: damageModifier,
            total: damage.total,
            damageType: weaponDef.damageType,
          }
        : null,
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
