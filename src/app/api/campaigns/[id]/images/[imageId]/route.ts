import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const updateImageSchema = z.object({
  gridColumns: z.number().int().min(1).max(200).optional(),
  gridRows: z.number().int().min(1).max(200).optional(),
});

export async function PATCH(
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
    return NextResponse.json({ error: "Só o mestre pode editar imagens" }, { status: 403 });
  }

  const image = await prisma.campaignImage.findUnique({ where: { id: imageId } });
  if (!image || image.campaignId !== campaignId) {
    return NextResponse.json({ error: "Imagem não encontrada" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateImageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updated = await prisma.campaignImage.update({
    where: { id: imageId },
    data: parsed.data,
  });

  return NextResponse.json({ image: updated });
}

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
