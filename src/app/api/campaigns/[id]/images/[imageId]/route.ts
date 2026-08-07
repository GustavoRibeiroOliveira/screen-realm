import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId, imageId } = await params;

  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) {
    return NextResponse.json({ error: "Campanha não encontrada" }, { status: 404 });
  }
  if (campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode remover imagens" }, { status: 403 });
  }

  const image = await prisma.campaignImage.findUnique({ where: { id: imageId } });
  if (!image || image.campaignId !== campaignId) {
    return NextResponse.json({ error: "Imagem não encontrada" }, { status: 404 });
  }

  await prisma.campaignImage.delete({ where: { id: imageId } });

  return NextResponse.json({ ok: true });
}
