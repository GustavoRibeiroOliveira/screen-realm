import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const attributesSchema = z.object({
  strength: z.number().int().min(1).max(30),
  dexterity: z.number().int().min(1).max(30),
  constitution: z.number().int().min(1).max(30),
  intelligence: z.number().int().min(1).max(30),
  wisdom: z.number().int().min(1).max(30),
  charisma: z.number().int().min(1).max(30),
});

const updateCharacterSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  class: z.string().min(1).max(50).optional(),
  race: z.string().max(50).optional(),
  level: z.number().int().min(1).max(20).optional(),
  hpCurrent: z.number().int().min(0).max(999).optional(),
  hpMax: z.number().int().min(1).max(999).optional(),
  armorClass: z.number().int().min(1).max(40).optional(),
  speed: z.number().int().min(0).max(999).optional(),
  proficiencyBonus: z.number().int().min(0).max(10).optional(),
  notes: z.string().max(10000).optional(),
  attributes: attributesSchema.optional(),
});

async function canEdit(characterId: string, userId: string) {
  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: { campaign: true },
  });
  if (!character) return { character: null, allowed: false };

  const allowed = character.ownerId === userId || character.campaign.masterId === userId;
  return { character, allowed };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const { character, allowed } = await canEdit(id, session.user.id);
  if (!character) {
    return NextResponse.json({ error: "Personagem não encontrado" }, { status: 404 });
  }
  if (!allowed) {
    return NextResponse.json({ error: "Sem permissão para editar" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateCharacterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const updated = await prisma.character.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ character: updated });
}
