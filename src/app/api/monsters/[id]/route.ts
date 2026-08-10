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

const updateMonsterSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  armorClass: z.number().int().min(0).max(40).optional(),
  hpMax: z.number().int().min(1).max(2000).optional(),
  speed: z.number().int().min(0).max(200).nullish(),
  attacks: z.array(attackSchema).max(10).optional(),
  notes: z.string().max(4000).nullish(),
  color: z.string().max(20).nullish(),
  xp: z.number().int().min(0).max(1000000).nullish(),
  size: z.string().max(20).nullish(),
});

async function requireMaster(monsterId: string, userId: string) {
  const monster = await prisma.monster.findUnique({ where: { id: monsterId }, include: { campaign: true } });
  if (!monster) return { error: NextResponse.json({ error: "Criatura não encontrada" }, { status: 404 }) };
  if (monster.campaign.masterId !== userId) {
    return { error: NextResponse.json({ error: "Só o mestre pode editar criaturas" }, { status: 403 }) };
  }
  return { monster };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const check = await requireMaster(id, session.user.id);
  if (check.error) return check.error;

  const body = await request.json();
  const parsed = updateMonsterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const monster = await prisma.monster.update({ where: { id }, data: parsed.data });
  return NextResponse.json({ monster });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;
  const check = await requireMaster(id, session.user.id);
  if (check.error) return check.error;

  await prisma.monster.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
