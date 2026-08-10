import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const attackSchema = z.object({
  name: z.string().min(1).max(60),
  toHit: z.number().int(),
  damageDice: z.string().max(20),
  damageBonus: z.number().int(),
  damageType: z.string().max(30),
});

const createMonsterSchema = z.object({
  name: z.string().min(1).max(80),
  armorClass: z.number().int().min(0).max(40).default(10),
  hpMax: z.number().int().min(1).max(2000).default(10),
  speed: z.number().int().min(0).max(200).nullish(),
  attacks: z.array(attackSchema).max(10).default([]),
  notes: z.string().max(4000).nullish(),
  color: z.string().max(20).nullish(),
  xp: z.number().int().min(0).max(1000000).nullish(),
  size: z.string().max(20).nullish(),
});

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await params;

  const isMember = await prisma.campaignMember.findFirst({ where: { campaignId, userId: session.user.id } });
  if (!isMember) {
    return NextResponse.json({ error: "Sem acesso a essa campanha" }, { status: 403 });
  }

  const monsters = await prisma.monster.findMany({ where: { campaignId }, orderBy: { name: "asc" } });
  return NextResponse.json({ monsters });
}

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
    return NextResponse.json({ error: "Só o mestre pode criar criaturas" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createMonsterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const monster = await prisma.monster.create({
    data: { campaignId, ...parsed.data },
  });

  return NextResponse.json({ monster }, { status: 201 });
}
