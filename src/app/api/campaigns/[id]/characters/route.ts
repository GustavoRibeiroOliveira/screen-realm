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

const createCharacterSchema = z.object({
  name: z.string().min(1).max(100),
  class: z.string().min(1).max(50),
  race: z.string().max(50).optional(),
  level: z.number().int().min(1).max(20).default(1),
  hpMax: z.number().int().min(1).max(999).default(10),
  armorClass: z.number().int().min(1).max(40).default(10),
  speed: z.number().int().min(0).max(999).default(30),
  attributes: attributesSchema,
});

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
