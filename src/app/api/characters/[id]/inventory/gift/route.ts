import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";
import { validateImageFile, saveUploadedImage } from "@/lib/storage";
import type { InventoryItem } from "@/lib/dnd";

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
    const validation = validateImageFile(file);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }
    imageUrl = await saveUploadedImage(file, validation.extension, "item-images");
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

  await broadcastCampaignUpdate(character.campaignId);

  return NextResponse.json({ item: newItem }, { status: 201 });
}
