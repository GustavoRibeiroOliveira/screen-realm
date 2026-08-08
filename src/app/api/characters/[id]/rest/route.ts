import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { parseDiceExpression } from "@/lib/dice";
import type { SpellSlots } from "@/lib/dnd";
import { logChatMessage } from "@/lib/chat";

const restRequestSchema = z.object({
  kind: z.enum(["short", "long"]),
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

  if (parsed.data.kind === "short" && !character.shortRestAvailable) {
    return NextResponse.json(
      { error: "Descanso curto já usado - só disponível novamente depois de um descanso longo" },
      { status: 400 }
    );
  }

  const dice = character.hitDiceTotal ? parseDiceExpression(character.hitDiceTotal) : null;
  const spellSlots = (character.spellSlots as SpellSlots) ?? {};

  let hpCurrent = character.hpCurrent;
  let hitDiceUsed = character.hitDiceUsed;
  let shortRestAvailable = character.shortRestAvailable;
  let deathSaveSuccesses = character.deathSaveSuccesses;
  let deathSaveFailures = character.deathSaveFailures;
  let newSpellSlots = spellSlots;
  const messageParts: string[] = [];

  if (parsed.data.kind === "short") {
    // Regra da mesa: descanso curto cura metade do PV máximo (sem gastar dado de vida) e só
    // pode ser usado uma vez até o próximo descanso longo.
    const healed = Math.floor(character.hpMax / 2);
    hpCurrent = Math.min(character.hpMax, character.hpCurrent + healed);
    shortRestAvailable = false;
    messageParts.push(`recuperou ${healed} PV (agora ${hpCurrent}/${character.hpMax})`);

    if (isWarlock(character.class)) {
      newSpellSlots = Object.fromEntries(
        Object.entries(spellSlots).map(([level, slot]) => [level, slot ? { ...slot, used: 0 } : slot])
      );
      messageParts.push("espaços de Magia de Pacto renovados");
    }
  } else {
    hpCurrent = character.hpMax;
    shortRestAvailable = true;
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
    messageParts.push("todos os espaços de magia renovados", "descanso curto disponível novamente");
    deathSaveSuccesses = 0;
    deathSaveFailures = 0;
  }

  const updated = await prisma.character.update({
    where: { id },
    data: {
      hpCurrent,
      hitDiceUsed,
      shortRestAvailable,
      spellSlots: newSpellSlots,
      deathSaveSuccesses,
      deathSaveFailures,
    },
  });

  const restLabel = parsed.data.kind === "short" ? "descanso curto" : "descanso longo";
  const content = `${character.name} fez um ${restLabel}: ${messageParts.join(", ")}`;

  const message = await logChatMessage({
    campaignId: character.campaignId,
    authorId: session.user.id,
    type: "SYSTEM",
    content,
    metadata: { kind: "rest", characterName: character.name, restType: parsed.data.kind },
  });

  return NextResponse.json({
    message,
    character: {
      hpCurrent: updated.hpCurrent,
      hitDiceUsed: updated.hitDiceUsed,
      shortRestAvailable: updated.shortRestAvailable,
      spellSlots: updated.spellSlots,
      deathSaveSuccesses: updated.deathSaveSuccesses,
      deathSaveFailures: updated.deathSaveFailures,
    },
  });
}
