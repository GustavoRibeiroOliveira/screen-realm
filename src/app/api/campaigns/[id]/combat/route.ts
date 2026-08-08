import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";
import { rollDie } from "@/lib/dice";
import { abilityModifier, type Attributes } from "@/lib/dnd";
import { Prisma } from "@/generated/prisma/client";

const combatActionSchema = z.object({
  action: z.enum(["start", "next", "end"]),
});

type CombatOrderEntry = { tokenId: string; name: string; initiative: number };
type CombatState = { round: number; currentIndex: number; order: CombatOrderEntry[] };

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) {
    return NextResponse.json({ error: "Campanha não encontrada" }, { status: 404 });
  }
  if (campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode controlar o combate" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = combatActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.action === "start") {
    if (campaign.mode !== "BATTLE" || !campaign.activeMapImageId) {
      return NextResponse.json({ error: "Escolha um mapa de batalha ativo antes de rolar iniciativa" }, { status: 400 });
    }

    const tokens = await prisma.token.findMany({
      where: { campaignId: id, mapImageId: campaign.activeMapImageId },
      include: { character: { select: { name: true, attributes: true } } },
    });

    if (tokens.length === 0) {
      return NextResponse.json({ error: "Nenhum token no mapa pra entrar em combate" }, { status: 400 });
    }

    const order: CombatOrderEntry[] = tokens
      .map((token) => {
        const dexMod = token.character
          ? abilityModifier((token.character.attributes as Attributes | null)?.dexterity ?? 10)
          : 0;
        const initiative = rollDie(20) + dexMod;
        const name = token.character?.name ?? token.label ?? "?";
        return { tokenId: token.id, name, initiative };
      })
      .sort((a, b) => b.initiative - a.initiative);

    const combatState: CombatState = { round: 1, currentIndex: 0, order };
    await prisma.campaign.update({ where: { id }, data: { combatState } });
    broadcastCampaignUpdate(id);
    return NextResponse.json({ combatState });
  }

  const current = campaign.combatState as CombatState | null;
  if (!current) {
    return NextResponse.json({ error: "Nenhum combate ativo" }, { status: 400 });
  }

  if (parsed.data.action === "next") {
    let { round, currentIndex } = current;
    currentIndex += 1;
    if (currentIndex >= current.order.length) {
      currentIndex = 0;
      round += 1;
    }
    const combatState: CombatState = { round, currentIndex, order: current.order };
    await prisma.campaign.update({ where: { id }, data: { combatState } });
    broadcastCampaignUpdate(id);
    return NextResponse.json({ combatState });
  }

  // action === "end"
  await prisma.campaign.update({ where: { id }, data: { combatState: Prisma.DbNull } });
  broadcastCampaignUpdate(id);
  return NextResponse.json({ combatState: null });
}
