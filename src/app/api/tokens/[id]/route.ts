import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";

const moveTokenSchema = z.object({
  gridX: z.number().int().min(0).max(200).optional(),
  gridY: z.number().int().min(0).max(200).optional(),
  // Ajuste manual de vida - só faz sentido pra token de criatura da biblioteca (`monsterId`),
  // mesmo padrão de "ajuste manual de PV" já usado na ficha de personagem.
  hpCurrent: z.number().int().min(0).optional(),
});

async function canMoveToken(
  token: { campaignId: string; characterId: string | null },
  userId: string
) {
  const campaign = await prisma.campaign.findUnique({ where: { id: token.campaignId } });
  if (!campaign) return false;
  if (campaign.masterId === userId) return true;
  if (!token.characterId) return false;
  const character = await prisma.character.findUnique({ where: { id: token.characterId } });
  return character?.ownerId === userId;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const token = await prisma.token.findUnique({ where: { id } });
  if (!token) {
    return NextResponse.json({ error: "Token não encontrado" }, { status: 404 });
  }
  if (!(await canMoveToken(token, session.user.id))) {
    return NextResponse.json({ error: "Sem permissão para mover esse token" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = moveTokenSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.hpCurrent !== undefined) {
    const campaign = await prisma.campaign.findUnique({ where: { id: token.campaignId } });
    if (!campaign || campaign.masterId !== session.user.id) {
      return NextResponse.json({ error: "Só o mestre pode ajustar a vida do token" }, { status: 403 });
    }
  }

  const updated = await prisma.token.update({
    where: { id },
    data: {
      ...(parsed.data.gridX !== undefined ? { gridX: parsed.data.gridX } : {}),
      ...(parsed.data.gridY !== undefined ? { gridY: parsed.data.gridY } : {}),
      ...(parsed.data.hpCurrent !== undefined ? { hpCurrent: parsed.data.hpCurrent } : {}),
    },
  });

  await broadcastCampaignUpdate(token.campaignId);

  return NextResponse.json({ token: updated });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const token = await prisma.token.findUnique({ where: { id } });
  if (!token) {
    return NextResponse.json({ error: "Token não encontrado" }, { status: 404 });
  }

  const campaign = await prisma.campaign.findUnique({ where: { id: token.campaignId } });
  if (!campaign || campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode remover tokens" }, { status: 403 });
  }

  await prisma.token.delete({ where: { id } });

  await broadcastCampaignUpdate(token.campaignId);

  return NextResponse.json({ ok: true });
}
