import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { abilityModifier, type Attributes, type SpellSlots } from "@/lib/dnd";
import { parseDiceExpression, rollDie, formatSignedNumber } from "@/lib/dice";

const restRequestSchema = z.object({
  kind: z.enum(["short", "long"]),
  hitDiceSpent: z.number().int().min(0).max(20).optional(),
});

function isWarlock(className: string): boolean {
  return className.toLowerCase().includes("bruxo");
}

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
  const parsed = restRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const attributes = character.attributes as Attributes;
  const conMod = abilityModifier(attributes.constitution);
  const dice = character.hitDiceTotal ? parseDiceExpression(character.hitDiceTotal) : null;
  const spellSlots = (character.spellSlots as SpellSlots) ?? {};

  let hpCurrent = character.hpCurrent;
  let hitDiceUsed = character.hitDiceUsed;
  let deathSaveSuccesses = character.deathSaveSuccesses;
  let deathSaveFailures = character.deathSaveFailures;
  let newSpellSlots = spellSlots;
  const messageParts: string[] = [];

  if (parsed.data.kind === "short") {
    const available = dice ? Math.max(0, dice.count - hitDiceUsed) : 0;
    const spend = Math.min(parsed.data.hitDiceSpent ?? 0, available);

    if (spend > 0 && dice) {
      const healRolls: number[] = [];
      let healed = 0;
      for (let i = 0; i < spend; i++) {
        const roll = rollDie(dice.sides);
        healRolls.push(roll);
        healed += Math.max(1, roll + conMod);
      }
      hpCurrent = Math.min(character.hpMax, hpCurrent + healed);
      hitDiceUsed += spend;
      messageParts.push(
        `gastou ${spend}x d${dice.sides}: [${healRolls.join(", ")}] ${formatSignedNumber(conMod)} cada, recuperou ${healed} PV (agora ${hpCurrent}/${character.hpMax})`
      );
    } else {
      messageParts.push("fez um descanso curto");
    }

    if (isWarlock(character.class)) {
      newSpellSlots = Object.fromEntries(
        Object.entries(spellSlots).map(([level, slot]) => [level, slot ? { ...slot, used: 0 } : slot])
      );
      messageParts.push("espaços de Magia de Pacto renovados");
    }
  } else {
    hpCurrent = character.hpMax;
    if (dice) {
      const recovered = Math.max(1, Math.floor(dice.count / 2));
      hitDiceUsed = Math.max(0, hitDiceUsed - recovered);
      messageParts.push(`PV restaurado para ${character.hpMax}, recuperou ${recovered} dado(s) de vida`);
    } else {
      messageParts.push(`PV restaurado para ${character.hpMax}`);
    }
    newSpellSlots = Object.fromEntries(
      Object.entries(spellSlots).map(([level, slot]) => [level, slot ? { ...slot, used: 0 } : slot])
    );
    messageParts.push("todos os espaços de magia renovados");
    deathSaveSuccesses = 0;
    deathSaveFailures = 0;
  }

  const updated = await prisma.character.update({
    where: { id },
    data: {
      hpCurrent,
      hitDiceUsed,
      spellSlots: newSpellSlots,
      deathSaveSuccesses,
      deathSaveFailures,
    },
  });

  const restLabel = parsed.data.kind === "short" ? "descanso curto" : "descanso longo";
  const content = `${character.name} fez um ${restLabel}: ${messageParts.join(", ")}`;

  const message = await prisma.chatMessage.create({
    data: {
      campaignId: character.campaignId,
      authorId: session.user.id,
      type: "SYSTEM",
      content,
      metadata: { kind: "rest", characterName: character.name, restType: parsed.data.kind },
    },
  });

  return NextResponse.json({
    message,
    character: {
      hpCurrent: updated.hpCurrent,
      hitDiceUsed: updated.hitDiceUsed,
      spellSlots: updated.spellSlots,
      deathSaveSuccesses: updated.deathSaveSuccesses,
      deathSaveFailures: updated.deathSaveFailures,
    },
  });
}
