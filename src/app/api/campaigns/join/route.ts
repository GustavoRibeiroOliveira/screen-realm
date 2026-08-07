import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const joinSchema = z.object({
  inviteCode: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const campaign = await prisma.campaign.findUnique({
    where: { inviteCode: parsed.data.inviteCode },
  });
  if (!campaign) {
    return NextResponse.json({ error: "Código de convite inválido" }, { status: 404 });
  }

  await prisma.campaignMember.upsert({
    where: { campaignId_userId: { campaignId: campaign.id, userId: session.user.id } },
    create: { campaignId: campaign.id, userId: session.user.id, role: "PLAYER" },
    update: {},
  });

  return NextResponse.json({ campaign }, { status: 200 });
}
