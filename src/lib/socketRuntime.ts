import type { Server as SocketIOServer } from "socket.io";
import { verifySocketToken } from "./socketAuth";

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

/**
 * Wiring de conexão do Socket.IO compartilhado entre `server.ts` (dev, Next.js + socket no mesmo
 * processo) e `socket-server.ts` (processo local standalone usado em produção) - evita manter a
 * mesma lógica duplicada em dois arquivos.
 */
export function attachSocketHandlers(io: SocketIOServer) {
  io.on("connection", (socket) => {
    let currentCampaignId: string | null = null;

    socket.on("join-campaign", async (payload: unknown) => {
      if (typeof payload !== "object" || payload === null) return;
      const { campaignId, token } = payload as Record<string, unknown>;
      if (typeof campaignId !== "string" || !campaignId.trim()) return;
      if (typeof token !== "string") return;

      const claims = await verifySocketToken(token);
      if (!claims || claims.campaignId !== campaignId) return;

      if (currentCampaignId && currentCampaignId !== campaignId) {
        socket.leave(`campaign:${currentCampaignId}`);
        leaveCampaign(io, socket.id, currentCampaignId);
      }

      currentCampaignId = campaignId;
      socket.join(`campaign:${campaignId}`);

      const room = presenceByCampaign.get(campaignId) ?? new Map<string, PresenceEntry>();
      room.set(socket.id, { userId: claims.userId, name: claims.name || "Jogador" });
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
}
