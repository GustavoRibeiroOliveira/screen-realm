import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_SIZE_BYTES = 10 * 1024 * 1024;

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

  const extension = ALLOWED_TYPES[file.type];
  if (!extension) {
    return NextResponse.json(
      { error: "Formato de imagem não suportado (use PNG, JPEG, WEBP ou GIF)" },
      { status: 400 }
    );
  }
  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: "Imagem muito grande (máximo 10MB)" }, { status: 400 });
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

  // Nome de arquivo nunca vem do original (evita path traversal) - sempre um UUID novo.
  const uploadsDir = path.join(process.cwd(), "public", "uploads", "campaign-images");
  await mkdir(uploadsDir, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  await writeFile(path.join(uploadsDir, filename), bytes);

  const image = await prisma.campaignImage.create({
    data: {
      campaignId,
      name: parsed.data.name,
      type: parsed.data.type,
      url: `/uploads/campaign-images/${filename}`,
      ...(parsed.data.type === "BATTLE_GRID"
        ? { gridColumns: parsed.data.gridColumns ?? 20, gridRows: parsed.data.gridRows ?? 20 }
        : {}),
    },
  });

  return NextResponse.json({ image }, { status: 201 });
}
