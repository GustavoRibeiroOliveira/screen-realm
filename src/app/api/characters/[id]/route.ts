import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { updateCharacterSchema } from "@/lib/characterValidation";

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
