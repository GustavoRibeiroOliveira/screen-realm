import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatSpellName, type Attributes, type SpellSlots } from "@/lib/dnd";
import { getSpellcastingInfo } from "@/lib/spellcasting";

const castRequestSchema = z.object({
  level: z.number().int().min(0).max(9),
  index: z.number().int().min(0),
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
  const parsed = castRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { level, index } = parsed.data;

  let spellName: string;
  let updatedSpellSlots: SpellSlots | undefined;
  let slotInfo = "";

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
    if (slot.used >= slot.total) {
      return NextResponse.json({ error: "Sem espaços de magia disponíveis nesse círculo" }, { status: 400 });
    }

    spellName = entry.name;
    const newUsed = slot.used + 1;
    updatedSpellSlots = { ...spellSlots, [String(level)]: { ...slot, used: newUsed } };
    slotInfo = `círculo ${level}, espaço ${newUsed}/${slot.total} usado`;
  }

  if (!spellName.trim()) {
    return NextResponse.json({ error: "Essa entrada não tem nome de magia preenchido" }, { status: 400 });
  }

  if (updatedSpellSlots) {
    await prisma.character.update({
      where: { id },
      data: { spellSlots: updatedSpellSlots },
    });
  }

  const spellcasting = getSpellcastingInfo(
    character.class,
    character.attributes as Attributes,
    character.proficiencyBonus
  );
  const extras: string[] = [];
  if (spellcasting) {
    extras.push(`CD ${spellcasting.saveDC}`);
    extras.push(`ataque mágico ${spellcasting.attackBonus >= 0 ? "+" : ""}${spellcasting.attackBonus}`);
  }
  const extrasText = extras.length > 0 ? ` (${extras.join(", ")})` : "";

  const content = `${character.name} conjurou ${formatSpellName(spellName)} (${slotInfo})${extrasText}`;

  const message = await prisma.chatMessage.create({
    data: {
      campaignId: character.campaignId,
      authorId: session.user.id,
      type: "SYSTEM",
      content,
      metadata: {
        kind: "cast",
        characterName: character.name,
        spellName,
        level,
      },
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
