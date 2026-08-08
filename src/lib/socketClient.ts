"use client";

import { io, type Socket } from "socket.io-client";

let socket: Socket | undefined;

/** Uma única conexão Socket.IO por aba, reaproveitada por qualquer componente que precise dela. */
export function getSocket(): Socket {
  if (!socket) {
    socket = io({ path: "/socket.io" });
  }
  return socket;
}
