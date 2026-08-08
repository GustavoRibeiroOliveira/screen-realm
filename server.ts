/**
 * Custom server (Fase 2 - tempo real): envolve o handler padrão do Next.js
 * num `http.Server` próprio pra poder anexar o Socket.IO na mesma porta.
 * Ver node_modules/next/dist/docs/01-app/02-guides/custom-server.md - essa
 * versão do Next aceita `turbopack: boolean` na factory `next()`, então o
 * dev server continua usando Turbopack normalmente.
 */
import "dotenv/config";
import { createServer } from "node:http";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import { getToken } from "next-auth/jwt";
import { prisma } from "./src/lib/prisma";
import { setIO } from "./src/lib/socketServer";

const port = Number(process.env.PORT) || 3000;
const dev = process.env.NODE_ENV !== "production";
const app = next({ dev, turbopack: dev });
const handle = app.getRequestHandler();

type PresenceEntry = { userId: string; name: string };
// campaignId -> socketId -> quem é
const presenceByCampaign = new Map<string, Map<string, PresenceEntry>>();

function broadcastPresence(io: SocketIOServer, campaignId: string) {
  const room = presenceByCampaign.get(campaignId);
  const byUser = new Map<string, PresenceEntry>();
  for (const entry of room?.values() ?? []) {
    byUser.set(entry.userId, entry);
  }
  io.to(`campaign:${campaignId}`).emit("presence:list", [...byUser.values()]);
}

function leaveCampaign(io: SocketIOServer, socketId: string, campaignId: string) {
  const room = presenceByCampaign.get(campaignId);
  if (!room) return;
  room.delete(socketId);
  if (room.size === 0) {
    presenceByCampaign.delete(campaignId);
  }
  broadcastPresence(io, campaignId);
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new SocketIOServer(httpServer, { path: "/socket.io" });
  setIO(io);

  io.on("connection", (socket) => {
    let currentCampaignId: string | null = null;

    socket.on("join-campaign", async (campaignId: unknown) => {
      if (typeof campaignId !== "string" || !campaignId.trim()) return;

      const token = await getToken({
        req: { headers: socket.handshake.headers as unknown as Record<string, string> },
        secret: process.env.AUTH_SECRET,
      });
      if (!token) return;
      const userId = typeof token.id === "string" ? token.id : undefined;
      if (!userId) return;

      const campaign = await prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { masterId: true },
      });
      if (!campaign) return;

      const isMember =
        campaign.masterId === userId ||
        !!(await prisma.campaignMember.findUnique({
          where: { campaignId_userId: { campaignId, userId } },
        }));
      if (!isMember) return;

      if (currentCampaignId && currentCampaignId !== campaignId) {
        socket.leave(`campaign:${currentCampaignId}`);
        leaveCampaign(io, socket.id, currentCampaignId);
      }

      currentCampaignId = campaignId;
      socket.join(`campaign:${campaignId}`);

      const room = presenceByCampaign.get(campaignId) ?? new Map<string, PresenceEntry>();
      const name = typeof token.name === "string" && token.name ? token.name : "Jogador";
      room.set(socket.id, { userId, name });
      presenceByCampaign.set(campaignId, room);
      broadcastPresence(io, campaignId);
    });

    // Movimento de token durante o arraste: só re-transmite pra room (sem tocar no banco) -
    // a posição final é persistida à parte via PATCH /api/tokens/[id], que dispara
    // broadcastCampaignUpdate como checkpoint. Isso evita um refresh de página por frame de
    // drag, que seria pesado e travado demais pra ser arrastado com suavidade.
    socket.on(
      "token:move",
      (payload: unknown) => {
        if (!currentCampaignId) return;
        if (typeof payload !== "object" || payload === null) return;
        const { campaignId, tokenId, gridX, gridY } = payload as Record<string, unknown>;
        if (campaignId !== currentCampaignId) return;
        if (typeof tokenId !== "string" || typeof gridX !== "number" || typeof gridY !== "number") return;
        socket.to(`campaign:${currentCampaignId}`).emit("token:move", { tokenId, gridX, gridY });
      }
    );

    socket.on("disconnect", () => {
      if (currentCampaignId) {
        leaveCampaign(io, socket.id, currentCampaignId);
      }
    });
  });

  httpServer.listen(port, () => {
    console.log(`> Screen Realm ouvindo em http://localhost:${port} (${dev ? "dev" : "production"})`);
  });
});
