import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const createImageSchema = z.object({
  name: z.string().min(1).max(100),
  url: z.string().url().max(2000),
  type: z.enum(["BATTLE_GRID", "DISPLAY"]),
});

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
    return NextResponse.json({ error: "Só o mestre pode adicionar imagens" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createImageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const image = await prisma.campaignImage.create({
    data: { campaignId, ...parsed.data },
  });

  return NextResponse.json({ image }, { status: 201 });
}
