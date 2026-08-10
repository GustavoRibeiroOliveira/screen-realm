import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { signSocketToken } from "@/lib/socketAuth";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const campaignId = new URL(request.url).searchParams.get("campaignId");
  if (!campaignId) {
    return NextResponse.json({ error: "campaignId obrigatório" }, { status: 400 });
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { masterId: true },
  });
  if (!campaign) {
    return NextResponse.json({ error: "Campanha não encontrada" }, { status: 404 });
  }

  const userId = session.user.id;
  const isMember =
    campaign.masterId === userId ||
    !!(await prisma.campaignMember.findUnique({
      where: { campaignId_userId: { campaignId, userId } },
    }));
  if (!isMember) {
    return NextResponse.json({ error: "Sem acesso a essa campanha" }, { status: 403 });
  }

  const token = await signSocketToken({
    userId,
    name: session.user.name ?? "Jogador",
    campaignId,
  });

  return NextResponse.json({ token });
}
