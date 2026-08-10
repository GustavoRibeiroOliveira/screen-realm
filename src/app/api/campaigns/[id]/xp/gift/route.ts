import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logChatMessage } from "@/lib/chat";

const giftXpSchema = z.object({
  entries: z
    .array(z.object({ characterId: z.string(), amount: z.number().int().min(1).max(1000000) }))
    .min(1)
    .max(20),
});

/** Distribuição manual de XP escolhida pelo mestre (diferente de .../xp/award, que calcula
 * sozinho a partir das criaturas no mapa) - cada personagem marcado recebe a quantidade digitada
 * pra ele especificamente, não uma divisão igual. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await params;
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) {
    return NextResponse.json({ error: "Campanha não encontrada" }, { status: 404 });
  }
  if (campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode dar XP" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = giftXpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const characters = await prisma.character.findMany({
    where: { id: { in: parsed.data.entries.map((e) => e.characterId) }, campaignId },
    select: { id: true, name: true },
  });
  const characterById = new Map(characters.map((c) => [c.id, c]));

  const entries = parsed.data.entries.filter((e) => characterById.has(e.characterId));
  if (entries.length === 0) {
    return NextResponse.json({ error: "Nenhum personagem válido" }, { status: 400 });
  }

  await prisma.$transaction(
    entries.map((e) =>
      prisma.character.update({
        where: { id: e.characterId },
        data: { experiencePoints: { increment: e.amount } },
      })
    )
  );

  const summary = entries.map((e) => `${characterById.get(e.characterId)!.name} +${e.amount}`).join(", ");
  await logChatMessage({
    campaignId,
    authorId: session.user.id,
    type: "SYSTEM",
    content: `O mestre deu XP: ${summary}.`,
    metadata: { kind: "xp-award", entries: entries.map((e) => ({ characterName: characterById.get(e.characterId)!.name, amount: e.amount })) },
  });

  return NextResponse.json({ ok: true });
}
