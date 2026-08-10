"use client";

import { io, type Socket } from "socket.io-client";

let socket: Socket | undefined;

/**
 * Uma única conexão Socket.IO por aba, reaproveitada por qualquer componente que precise dela.
 * Em dev conecta na mesma origem (servidor de socket embutido em server.ts); em produção
 * `NEXT_PUBLIC_SOCKET_URL` aponta pro processo local exposto via túnel (ver socket-server.ts).
 */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_SOCKET_URL, { path: "/socket.io" });
  }
  return socket;
}
