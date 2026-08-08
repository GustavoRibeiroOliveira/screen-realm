import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";

const createTokenSchema = z
  .object({
    campaignId: z.string(),
    mapImageId: z.string(),
    characterId: z.string().optional(),
    label: z.string().max(50).optional(),
    color: z.string().max(20).optional(),
    gridX: z.number().int().min(0).max(200).default(0),
    gridY: z.number().int().min(0).max(200).default(0),
  })
  .refine((data) => Boolean(data.characterId) !== Boolean(data.label), {
    message: "Informe characterId (personagem) ou label (NPC), nunca os dois nem nenhum",
  });

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createTokenSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { campaignId, mapImageId, characterId, label, color, gridX, gridY } = parsed.data;

  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) {
    return NextResponse.json({ error: "Campanha não encontrada" }, { status: 404 });
  }
  if (campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode adicionar tokens" }, { status: 403 });
  }

  const mapImage = await prisma.campaignImage.findUnique({ where: { id: mapImageId } });
  if (!mapImage || mapImage.campaignId !== campaignId || mapImage.type !== "BATTLE_GRID") {
    return NextResponse.json({ error: "Mapa inválido" }, { status: 400 });
  }

  if (characterId) {
    const character = await prisma.character.findUnique({ where: { id: characterId } });
    if (!character || character.campaignId !== campaignId) {
      return NextResponse.json({ error: "Personagem não encontrado nessa campanha" }, { status: 400 });
    }
  }

  const token = await prisma.token.create({
    data: { campaignId, mapImageId, characterId, label, color, gridX, gridY },
  });

  broadcastCampaignUpdate(campaignId);

  return NextResponse.json({ token }, { status: 201 });
}
