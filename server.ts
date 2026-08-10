/**
 * Custom server (Fase 2 - tempo real): envolve o handler padrão do Next.js
 * num `http.Server` próprio pra poder anexar o Socket.IO na mesma porta.
 * Ver node_modules/next/dist/docs/01-app/02-guides/custom-server.md - essa
 * versão do Next aceita `turbopack: boolean` na factory `next()`, então o
 * dev server continua usando Turbopack normalmente.
 *
 * Só usado em desenvolvimento local - a Vercel não executa servidores customizados, então em
 * produção o Next.js roda sozinho lá e o Socket.IO roda à parte via socket-server.ts (ver esse
 * arquivo e src/lib/socketRuntime.ts pro wiring compartilhado entre os dois).
 */
import "dotenv/config";
import { createServer } from "node:http";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import { setIO } from "./src/lib/socketServer";
import { attachSocketHandlers } from "./src/lib/socketRuntime";

const port = Number(process.env.PORT) || 3000;
const dev = process.env.NODE_ENV !== "production";
const app = next({ dev, turbopack: dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new SocketIOServer(httpServer, { path: "/socket.io" });
  setIO(io);
  attachSocketHandlers(io);

  httpServer.listen(port, () => {
    console.log(`> Screen Realm ouvindo em http://localhost:${port} (${dev ? "dev" : "production"})`);
  });
});
