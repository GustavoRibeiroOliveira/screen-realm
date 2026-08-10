import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";
import { Prisma } from "@/generated/prisma/client";

const updateCampaignSchema = z.object({
  story: z.string().max(20000).nullish(),
  playerNotes: z.string().max(20000).nullish(),
  activeMapImageId: z.string().nullish(),
  activeDisplayImageId: z.string().nullish(),
  mode: z.enum(["BATTLE", "NARRATIVE"]).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
    return NextResponse.json({ error: "Só o mestre pode editar a campanha" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateCampaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.activeMapImageId) {
    const image = await prisma.campaignImage.findUnique({ where: { id: parsed.data.activeMapImageId } });
    if (!image || image.campaignId !== id || image.type !== "BATTLE_GRID") {
      return NextResponse.json({ error: "Mapa inválido" }, { status: 400 });
    }
  }

  if (parsed.data.activeDisplayImageId) {
    const image = await prisma.campaignImage.findUnique({ where: { id: parsed.data.activeDisplayImageId } });
    if (!image || image.campaignId !== id || image.type !== "DISPLAY") {
      return NextResponse.json({ error: "Imagem inválida" }, { status: 400 });
    }
  }

  // Trocar de mapa ativo invalida qualquer ordem de turno em andamento (ela referencia tokens
  // do mapa anterior).
  const resetCombat =
    "activeMapImageId" in parsed.data && parsed.data.activeMapImageId !== campaign.activeMapImageId;

  const data: Prisma.CampaignUncheckedUpdateInput = { ...parsed.data };
  if (resetCombat) {
    data.combatState = Prisma.DbNull;
  }

  const updated = await prisma.campaign.update({
    where: { id },
    data,
  });

  await broadcastCampaignUpdate(id);

  return NextResponse.json({ campaign: updated });
}
