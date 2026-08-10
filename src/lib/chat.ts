import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Quantas mensagens ficam guardadas por campanha - o mesmo número usado pra
 * buscar o histórico ao entrar na sessão (`CHAT_HISTORY_LIMIT`). Não faz
 * sentido guardar mais do que isso pra sempre: é o log de uma sessão de
 * jogo, não um histórico permanente, e o grupo é pequeno (poucos jogadores
 * por campanha) - não precisa de paginação nem arquivamento.
 */
export const CHAT_HISTORY_LIMIT = 50;

/**
 * Cria uma mensagem de chat (texto do jogador ou evento de sistema -
 * ataque/magia/descanso/rolagem/level up), avisa a campanha em tempo real e
 * apara mensagens antigas além do limite - sem isso a tabela cresceria pra
 * sempre mesmo sendo só o log de uma sessão.
 */
export async function logChatMessage(data: {
  campaignId: string;
  authorId: string;
  type?: "TEXT" | "SYSTEM";
  content: string;
  metadata?: Prisma.InputJsonObject;
}) {
  const message = await prisma.chatMessage.create({
    data: {
      campaignId: data.campaignId,
      authorId: data.authorId,
      ...(data.type ? { type: data.type } : {}),
      content: data.content,
      ...(data.metadata ? { metadata: data.metadata } : {}),
    },
    include: { author: { select: { name: true } } },
  });

  const kept = await prisma.chatMessage.findMany({
    where: { campaignId: data.campaignId },
    orderBy: { createdAt: "desc" },
    take: CHAT_HISTORY_LIMIT,
    select: { id: true },
  });
  if (kept.length === CHAT_HISTORY_LIMIT) {
    await prisma.chatMessage.deleteMany({
      where: { campaignId: data.campaignId, id: { notIn: kept.map((m) => m.id) } },
    });
  }

  await broadcastCampaignUpdate(data.campaignId);

  return message;
}
