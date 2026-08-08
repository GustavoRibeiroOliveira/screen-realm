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

/** Avisa todo mundo conectado na campanha que há dado novo pra buscar (nova mensagem de chat, ataque, magia, descanso...). O cliente reage rodando `router.refresh()`. */
export function broadcastCampaignUpdate(campaignId: string) {
  getIO()?.to(`campaign:${campaignId}`).emit("campaign:update");
}
