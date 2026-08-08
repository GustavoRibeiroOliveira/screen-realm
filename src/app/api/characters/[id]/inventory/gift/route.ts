import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";
import type { InventoryItem } from "@/lib/dnd";

const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_SIZE_BYTES = 10 * 1024 * 1024;

const metadataSchema = z.object({
  name: z.string().min(1).max(500),
  quantity: z.coerce.number().int().min(1).max(9999).default(1),
  weight: z.coerce.number().min(0).max(999).default(0),
  category: z.string().max(50).default(""),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const character = await prisma.character.findUnique({ where: { id }, include: { campaign: true } });
  if (!character) {
    return NextResponse.json({ error: "Personagem não encontrado" }, { status: 404 });
  }
  if (character.campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode mandar itens" }, { status: 403 });
  }

  const formData = await request.formData();
  const parsed = metadataSchema.safeParse({
    name: formData.get("name"),
    quantity: formData.get("quantity") ?? undefined,
    weight: formData.get("weight") ?? undefined,
    category: formData.get("category") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  let imageUrl: string | null = null;
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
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

    const uploadsDir = path.join(process.cwd(), "public", "uploads", "item-images");
    await mkdir(uploadsDir, { recursive: true });
    const filename = `${randomUUID()}.${extension}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadsDir, filename), bytes);
    imageUrl = `/uploads/item-images/${filename}`;
  }

  // Busca o inventário fresco do banco (não confia em nada vindo do client) pra não pisar em
  // edição concorrente do próprio jogador na ficha.
  const fresh = await prisma.character.findUnique({ where: { id }, select: { inventory: true } });
  const currentInventory = (fresh?.inventory as InventoryItem[]) ?? [];
  const newItem: InventoryItem = {
    name: parsed.data.name,
    quantity: parsed.data.quantity,
    weight: parsed.data.weight,
    category: parsed.data.category,
    imageUrl,
  };
  const inventory = [...currentInventory, newItem];

  await prisma.character.update({ where: { id }, data: { inventory } });

  broadcastCampaignUpdate(character.campaignId);

  return NextResponse.json({ item: newItem }, { status: 201 });
}
