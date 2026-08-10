import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { abilityModifier, formatSpellName, type Attributes, type SpellSlots } from "@/lib/dnd";
import { getSpellcastingInfo } from "@/lib/spellcasting";
import { CLASSES } from "@/data/dnd5e/classes";
import { getArmorByName } from "@/data/dnd5e/armor";
import { getSpellEffect } from "@/data/dnd5e/spellEffects";
import { getSpellCastKind, getSpellMechanics } from "@/data/dnd5e/spellMechanics";
import { hasArmorProficiencyPenalty } from "@/lib/classProgression";
import { rollDice, rollDie, formatSignedNumber } from "@/lib/dice";
import { logChatMessage } from "@/lib/chat";
import { gridDistanceMeters, isPointInCone, isPointInLine } from "@/lib/gridDistance";

const castRequestSchema = z.object({
  level: z.number().int().min(0).max(9),
  index: z.number().int().min(0),
  castAtLevel: z.number().int().min(1).max(9).optional(),
  advantage: z.boolean().default(false),
  targetTokenIds: z.array(z.string()).max(20).optional(),
  /** Ângulo de mira em graus (magia de área direcional - cone/linha, ver src/lib/gridDistance.ts
   * pra convenção do ângulo), só faz sentido pra `rangeType === "pessoal"` (origem = próprio
   * token do conjurador, não precisa de nenhum `targetTokenIds`). */
  aimAngleDeg: z.number().optional(),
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

  const classDefinition = CLASSES.find((c) => c.name === character.class);
  const armorDef = character.equippedArmorName ? getArmorByName(character.equippedArmorName) : undefined;
  if (hasArmorProficiencyPenalty(classDefinition, armorDef?.category ?? null, character.hasShieldEquipped)) {
    return NextResponse.json(
      { error: "Sem proficiência com a armadura/escudo equipado, não é possível conjurar magias" },
      { status: 400 }
    );
  }

  const body = await request.json();
  const parsed = castRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { level, index, castAtLevel } = parsed.data;

  let spellName: string;
  let updatedSpellSlots: SpellSlots | undefined;
  let slotInfo = "";
  let effectiveLevel = level;

  if (level === 0) {
    const cantrips = (character.cantrips as string[]) ?? [];
    const name = cantrips[index];
    if (!name) {
      return NextResponse.json({ error: "Truque não encontrado na ficha" }, { status: 404 });
    }
    spellName = name;
    slotInfo = "truque";
  } else {
    const spellSlots = (character.spellSlots as SpellSlots) ?? {};
    const slot = spellSlots[String(level)];
    const entry = slot?.spells[index];
    if (!slot || !entry) {
      return NextResponse.json({ error: "Magia não encontrada na ficha" }, { status: 404 });
    }

    effectiveLevel = castAtLevel ?? level;
    if (effectiveLevel < level) {
      return NextResponse.json({ error: "Não é possível conjurar num espaço menor que o nível da magia" }, { status: 400 });
    }

    const consumeSlot = spellSlots[String(effectiveLevel)];
    if (!consumeSlot || consumeSlot.used >= consumeSlot.total) {
      return NextResponse.json({ error: "Sem espaços de magia disponíveis nesse nível" }, { status: 400 });
    }

    spellName = entry.name;
    updatedSpellSlots = {
      ...spellSlots,
      [String(effectiveLevel)]: { ...consumeSlot, used: consumeSlot.used + 1 },
    };
    slotInfo = effectiveLevel === level ? `nível ${level}` : `nível ${level}, com espaço de nível ${effectiveLevel}`;
  }

  if (!spellName.trim()) {
    return NextResponse.json({ error: "Essa entrada não tem nome de magia preenchido" }, { status: 400 });
  }

  // Alvo(s) opcional(is) (tokens no mapa de batalha ativo) - distância/direção sempre recalculada
  // aqui, nunca confiando no client, antes de consumir qualquer espaço de magia (pra não gastar
  // espaço numa conjuração que vai ser rejeitada). O primeiro id de `targetTokenIds` serve de alvo
  // único ou de origem de área sem direção (esfera/cubo/cilindro); a lista inteira serve pra magia
  // de múltiplos alvos; `aimAngleDeg` serve pra área direcional (cone/linha) com origem no próprio
  // conjurador - não precisa de nenhum token escolhido, só do ângulo. As demais combinações
  // (cone/linha à distância/visão, ponto do ambiente) ainda não têm como validar contra um token e
  // continuam sem checagem, igual sempre foi.
  let targetNames: string[] = [];
  const targetTokenIds = parsed.data.targetTokenIds ?? [];
  const aimAngleDeg = parsed.data.aimAngleDeg;
  if (targetTokenIds.length > 0 || aimAngleDeg !== undefined) {
    const mechanics = getSpellMechanics(spellName);

    async function resolveTargetName(token: { characterId: string | null; label: string | null }) {
      if (!token.characterId) return token.label;
      const targetCharacter = await prisma.character.findUnique({
        where: { id: token.characterId },
        select: { name: true },
      });
      return targetCharacter?.name ?? token.label;
    }

    const isSingleTarget =
      mechanics?.targetType === "single-creature" ||
      mechanics?.targetType === "single-object" ||
      mechanics?.targetType === "single-creature-or-object";

    if (isSingleTarget && mechanics) {
      const maxRange =
        mechanics.rangeType === "distancia" ? mechanics.rangeMeters : mechanics.rangeType === "toque" ? 1.5 : null;
      if (maxRange !== null) {
        const [ownToken, targetToken] = await Promise.all([
          prisma.token.findFirst({ where: { characterId: id } }),
          prisma.token.findUnique({ where: { id: targetTokenIds[0] } }),
        ]);
        if (!ownToken || !targetToken || targetToken.campaignId !== character.campaignId) {
          return NextResponse.json({ error: "Alvo inválido" }, { status: 400 });
        }
        const distance = gridDistanceMeters(ownToken, targetToken);
        if (distance > maxRange) {
          return NextResponse.json(
            { error: `Alvo fora de alcance (${distance}m, alcance máximo ${maxRange}m)` },
            { status: 400 }
          );
        }
        const name = await resolveTargetName(targetToken);
        if (name) targetNames = [name];
      }
    } else if (
      mechanics?.targetType === "area" &&
      mechanics.area &&
      (mechanics.area.shape === "esfera" || mechanics.area.shape === "cubo" || mechanics.area.shape === "cilindro") &&
      ((mechanics.rangeType === "distancia" && mechanics.rangeMeters !== null) || mechanics.rangeType === "pessoal")
    ) {
      const area = mechanics.area;
      const [ownToken, originToken] = await Promise.all([
        prisma.token.findFirst({ where: { characterId: id } }),
        prisma.token.findUnique({ where: { id: targetTokenIds[0] } }),
      ]);
      if (!ownToken || !originToken || originToken.campaignId !== character.campaignId) {
        return NextResponse.json({ error: "Alvo inválido" }, { status: 400 });
      }
      // Área "pessoal" (ex: Onda Trovejante) nasce sempre no próprio conjurador, sem checagem de
      // distância - só as de rangeType "distancia" (ex: Bola de Fogo) precisam de um centro
      // escolhido dentro do alcance.
      if (mechanics.rangeType === "distancia" && mechanics.rangeMeters !== null) {
        const distanceToOrigin = gridDistanceMeters(ownToken, originToken);
        if (distanceToOrigin > mechanics.rangeMeters) {
          return NextResponse.json(
            { error: `Centro da área fora de alcance (${distanceToOrigin}m, alcance máximo ${mechanics.rangeMeters}m)` },
            { status: 400 }
          );
        }
      }
      const areaTokens = await prisma.token.findMany({ where: { mapImageId: originToken.mapImageId } });
      const radius = area.shape === "cubo" ? area.size / 2 : area.size;
      const affected = areaTokens.filter((t) => gridDistanceMeters(originToken, t) <= radius);
      const names = await Promise.all(affected.map((t) => resolveTargetName(t)));
      targetNames = names.filter((n): n is string => !!n);
    } else if (
      mechanics?.targetType === "area" &&
      mechanics.area &&
      (mechanics.area.shape === "cone" || mechanics.area.shape === "linha") &&
      mechanics.rangeType === "pessoal" &&
      aimAngleDeg !== undefined
    ) {
      // Área direcional (cone/linha) - origem é sempre o próprio conjurador, só falta o ângulo de
      // mira (calculado de novo aqui, nunca confiando no que o client mandou como afetado).
      const area = mechanics.area;
      const ownToken = await prisma.token.findFirst({ where: { characterId: id } });
      if (!ownToken) {
        return NextResponse.json({ error: "Personagem sem token no mapa" }, { status: 400 });
      }
      const areaTokens = await prisma.token.findMany({ where: { mapImageId: ownToken.mapImageId } });
      const affected = areaTokens.filter((t) =>
        area.shape === "cone"
          ? isPointInCone(ownToken, t, aimAngleDeg, area.size)
          : isPointInLine(ownToken, t, aimAngleDeg, area.size, area.size2 ?? 1.5)
      );
      const names = await Promise.all(affected.map((t) => resolveTargetName(t)));
      targetNames = names.filter((n): n is string => !!n);
    } else if (mechanics?.targetType === "multiple-creatures") {
      const maxRange =
        mechanics.rangeType === "distancia" ? mechanics.rangeMeters : mechanics.rangeType === "toque" ? 1.5 : null;
      if (maxRange !== null) {
        const maxTargets = mechanics.maxTargets ?? targetTokenIds.length;
        const ids = targetTokenIds.slice(0, maxTargets);
        const ownToken = await prisma.token.findFirst({ where: { characterId: id } });
        if (!ownToken) {
          return NextResponse.json({ error: "Alvo inválido" }, { status: 400 });
        }
        const tokens = await prisma.token.findMany({ where: { id: { in: ids } } });
        for (const t of tokens) {
          if (t.campaignId !== character.campaignId) {
            return NextResponse.json({ error: "Alvo inválido" }, { status: 400 });
          }
          const distance = gridDistanceMeters(ownToken, t);
          if (distance > maxRange) {
            return NextResponse.json(
              { error: `Alvo fora de alcance (${distance}m, alcance máximo ${maxRange}m)` },
              { status: 400 }
            );
          }
        }
        const names = await Promise.all(tokens.map((t) => resolveTargetName(t)));
        targetNames = names.filter((n): n is string => !!n);
      }
    }
  }

  const spellcasting = getSpellcastingInfo(
    character.class,
    character.attributes as Attributes,
    character.proficiencyBonus
  );

  // Upcasting: magias na tabela de src/data/dnd5e/spellEffects.ts ganham dano/cura calculado
  // automaticamente, escalando com o espaço usado (Livro do Jogador, "Em Níveis Superiores").
  let effectText = "";
  let hpCurrent: number | undefined;
  if (level > 0) {
    const effect = getSpellEffect(spellName);
    const baseDiceMatch = effect?.baseDice.match(/^(\d+)d(\d+)$/i);
    const extraDiceMatch = effect?.extraDicePerLevel.match(/^(\d+)d(\d+)$/i);
    if (effect && baseDiceMatch && extraDiceMatch) {
      const extraLevels = Math.max(0, effectiveLevel - effect.baseLevel);
      const sides = Number(baseDiceMatch[2]);
      const count = Number(baseDiceMatch[1]) + extraLevels * Number(extraDiceMatch[1]);
      const rolls = rollDice(count, sides);
      const modifier =
        effect.addAbilityModifier && spellcasting
          ? abilityModifier((character.attributes as Attributes)[spellcasting.ability])
          : 0;
      const flatBonus = effect.flatBonus ?? 0;
      const total = Math.max(0, rolls.reduce((sum, r) => sum + r, 0) + modifier + flatBonus);
      const label = effect.kind === "healing" ? "cura" : `dano${effect.damageType ? ` ${effect.damageType}` : ""}`;
      const modifierText = modifier ? ` ${formatSignedNumber(modifier)}` : "";
      const flatBonusText = flatBonus ? ` ${formatSignedNumber(flatBonus)}` : "";
      effectText = ` · ${label}: [${rolls.join(", ")}]${modifierText}${flatBonusText} = ${total}`;
      if (effect.kind === "healing") {
        hpCurrent = Math.min(character.hpMax, character.hpCurrent + total);
      }
    }
  }

  if (updatedSpellSlots || hpCurrent !== undefined) {
    await prisma.character.update({
      where: { id },
      data: {
        ...(updatedSpellSlots ? { spellSlots: updatedSpellSlots } : {}),
        ...(hpCurrent !== undefined ? { hpCurrent } : {}),
      },
    });
  }

  // Classifica a magia pra vantagem/desvantagem fazer sentido (src/data/dnd5e/spellMechanics.ts):
  // "attack" - o conjurador rola um ataque de magia, vantagem/desvantagem afeta essa rolagem;
  // "save" - só o alvo testa resistência contra a CD, a vantagem do conjurador não rola nada;
  // "support" - nem ataque nem resistência, vantagem também não se aplica.
  const castKind = getSpellCastKind(spellName);

  const extras: string[] = [];
  if (spellcasting) {
    if (castKind === "save") extras.push(`CD ${spellcasting.saveDC}`);
    if (castKind === "attack") extras.push(`ataque mágico ${formatSignedNumber(spellcasting.attackBonus)}`);
  }
  const extrasText = extras.length > 0 ? ` (${extras.join(", ")})` : "";

  let attackRollText = "";
  if (spellcasting && castKind === "attack") {
    const hasAdvantage = parsed.data.advantage;
    const rolls = hasAdvantage ? [rollDie(20), rollDie(20)] : [rollDie(20)];
    const die = hasAdvantage ? Math.max(...rolls) : rolls[0];
    const total = die + spellcasting.attackBonus;
    attackRollText = ` · ataque: d20: [${rolls.join(", ")}]${hasAdvantage ? " (vantagem)" : ""} ${formatSignedNumber(spellcasting.attackBonus)} = ${total}`;
  }

  const targetPart = targetNames.length > 0 ? ` em ${targetNames.join(", ")}` : "";
  const content = `${character.name} conjurou ${formatSpellName(spellName)}${targetPart} (${slotInfo})${extrasText}${attackRollText}${effectText}`;

  const message = await logChatMessage({
    campaignId: character.campaignId,
    authorId: session.user.id,
    type: "SYSTEM",
    content,
    metadata: {
      kind: "cast",
      characterName: character.name,
      spellName,
      targetNames,
      level,
      castAtLevel: effectiveLevel,
      castKind,
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
