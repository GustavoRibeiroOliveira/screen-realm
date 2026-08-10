import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { validateImageFile, saveUploadedImage } from "@/lib/storage";

const metadataSchema = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(["BATTLE_GRID", "DISPLAY"]),
  gridColumns: z.coerce.number().int().min(1).max(200).optional(),
  gridRows: z.coerce.number().int().min(1).max(200).optional(),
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

  const formData = await request.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 });
  }

  const validation = validateImageFile(file);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const parsed = metadataSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    gridColumns: formData.get("gridColumns") ?? undefined,
    gridRows: formData.get("gridRows") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const url = await saveUploadedImage(file, validation.extension, "campaign-images");

  const image = await prisma.campaignImage.create({
    data: {
      campaignId,
      name: parsed.data.name,
      type: parsed.data.type,
      url,
      ...(parsed.data.type === "BATTLE_GRID"
        ? { gridColumns: parsed.data.gridColumns ?? 20, gridRows: parsed.data.gridRows ?? 20 }
        : {}),
    },
  });

  return NextResponse.json({ image }, { status: 201 });
}
