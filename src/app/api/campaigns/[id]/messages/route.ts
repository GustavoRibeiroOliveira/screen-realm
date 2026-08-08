import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logChatMessage } from "@/lib/chat";

const createMessageSchema = z.object({
  content: z.string().min(1).max(2000),
});

async function requireMembership(campaignId: string, userId: string) {
  return prisma.campaignMember.findUnique({
    where: { campaignId_userId: { campaignId, userId } },
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await params;

  const membership = await requireMembership(campaignId, session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "Você não faz parte dessa campanha" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const message = await logChatMessage({
    campaignId,
    authorId: session.user.id,
    content: parsed.data.content,
  });

  return NextResponse.json({ message }, { status: 201 });
}
