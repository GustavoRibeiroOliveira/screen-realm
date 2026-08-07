import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const createCampaignSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(2000).optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = createCampaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { name, description } = parsed.data;
  const masterId = session.user.id;

  const campaign = await prisma.campaign.create({
    data: {
      name,
      description,
      masterId,
      members: {
        create: { userId: masterId, role: "MASTER" },
      },
    },
  });

  return NextResponse.json({ campaign }, { status: 201 });
}
