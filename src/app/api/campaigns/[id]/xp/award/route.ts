import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { computeAndAwardBattleXp } from "@/lib/battleXp";

const REASON_MESSAGES: Record<string, string> = {
  "no-map": "Nenhum mapa de batalha ativo",
  "no-monsters": "Nenhuma criatura no mapa pra calcular XP",
  "no-characters": "Nenhum personagem no mapa pra receber XP",
};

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
    return NextResponse.json({ error: "Só o mestre pode distribuir XP" }, { status: 403 });
  }

  const result = await computeAndAwardBattleXp(campaignId, campaign.activeMapImageId, session.user.id);
  if (!result.ok) {
    return NextResponse.json({ error: REASON_MESSAGES[result.reason] }, { status: 400 });
  }

  return NextResponse.json(result);
}
