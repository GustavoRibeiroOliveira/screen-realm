/**
 * Servidor de Socket.IO standalone, sem Next.js - roda localmente durante as sessões de jogo,
 * exposto pra internet via `cloudflared tunnel --url` (ver PROJETO.md pra rotina completa). Não
 * toca no banco: pertencimento à campanha já foi conferido quando o token foi emitido em
 * /api/socket-token (que roda dentro do app Next.js na Vercel, onde há acesso ao Prisma); aqui só
 * se verifica a assinatura/validade do token via verifySocketToken. Compartilha o wiring de
 * conexão (presença, join-campaign, token:move) com server.ts (dev) através de socketRuntime.ts.
 */
import "dotenv/config";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { attachSocketHandlers } from "./src/lib/socketRuntime";

const port = Number(process.env.SOCKET_PORT) || 4000;
const appOrigin = process.env.APP_ORIGIN;
const internalSecret = process.env.INTERNAL_API_SECRET;

if (!appOrigin) {
  throw new Error("APP_ORIGIN não configurado (URL do app na Vercel, usada pro CORS)");
}
if (!internalSecret) {
  throw new Error("INTERNAL_API_SECRET não configurado");
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

async function handleBroadcast(req: IncomingMessage, res: ServerResponse, io: SocketIOServer) {
  if (req.headers["x-internal-secret"] !== internalSecret) {
    res.writeHead(401).end();
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch {
    res.writeHead(400).end();
    return;
  }

  const campaignId = (body as Record<string, unknown>)?.campaignId;
  if (typeof campaignId !== "string" || !campaignId.trim()) {
    res.writeHead(400).end();
    return;
  }

  io.to(`campaign:${campaignId}`).emit("campaign:update");
  res.writeHead(204).end();
}

const httpServer = createServer((req, res) => {
  if (req.method === "POST" && req.url === "/internal/broadcast") {
    void handleBroadcast(req, res, io);
    return;
  }
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "Content-Type": "text/plain" }).end("screen-realm socket server");
    return;
  }
  res.writeHead(404).end();
});

const io = new SocketIOServer(httpServer, {
  path: "/socket.io",
  cors: { origin: appOrigin },
});
attachSocketHandlers(io);

httpServer.listen(port, () => {
  console.log(`> Servidor de socket ouvindo em http://localhost:${port} (CORS: ${appOrigin})`);
});
