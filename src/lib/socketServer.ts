import type { Server as SocketIOServer } from "socket.io";

/**
 * Guarda a instância do Socket.IO em `globalThis`, igual ao Prisma Client
 * em `src/lib/prisma.ts` - o custom server (`server.ts`) roda no mesmo
 * processo Node que as rotas de API, mas em dev o Turbopack pode reavaliar
 * módulos em hot-reload; `globalThis` sobrevive a isso, uma variável de
 * módulo comum não sobreviveria.
 */
const globalForIO = globalThis as unknown as { __screenRealmIO?: SocketIOServer };

export function setIO(io: SocketIOServer) {
  globalForIO.__screenRealmIO = io;
}

export function getIO(): SocketIOServer | undefined {
  return globalForIO.__screenRealmIO;
}

/**
 * Avisa todo mundo conectado na campanha que há dado novo pra buscar (nova mensagem de chat,
 * ataque, magia, descanso...). O cliente reage rodando `router.refresh()`.
 *
 * Em dev, o servidor de socket roda no mesmo processo (`server.ts`) - emite direto via `getIO()`.
 * Em produção, o socket roda à parte (processo local + túnel, ver socket-server.ts) - `SOCKET_SERVER_URL`
 * fica setada na Vercel e o aviso vira uma chamada HTTP autenticada por `INTERNAL_API_SECRET`. O
 * erro é engolido de propósito: se o túnel estiver fora do ar (ex: sessão já acabou), isso não pode
 * derrubar a resposta da rota que chamou essa função.
 */
export async function broadcastCampaignUpdate(campaignId: string): Promise<void> {
  const socketServerUrl = process.env.SOCKET_SERVER_URL;
  if (socketServerUrl) {
    try {
      await fetch(`${socketServerUrl}/internal/broadcast`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-secret": process.env.INTERNAL_API_SECRET ?? "",
        },
        body: JSON.stringify({ campaignId }),
      });
    } catch {
      // best-effort - não deve quebrar a requisição que disparou o aviso
    }
    return;
  }

  getIO()?.to(`campaign:${campaignId}`).emit("campaign:update");
}
