import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { createCharacterSchema } from "@/lib/characterValidation";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await params;

  const membership = await prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId: session.user.id } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Você não faz parte dessa campanha" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createCharacterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { hpMax, ...rest } = parsed.data;

  const character = await prisma.character.create({
    data: {
      ...rest,
      hpMax,
      hpCurrent: hpMax,
      campaignId,
      ownerId: session.user.id,
    },
  });

  return NextResponse.json({ character }, { status: 201 });
}
