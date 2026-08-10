"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSocket } from "@/lib/socketClient";

type PresenceEntry = { userId: string; name: string };

/**
 * Entra na room Socket.IO da campanha (`campaign:<id>`) e mantém a tela em
 * dia sozinha: qualquer mensagem de chat, ataque, magia, descanso ou
 * rolagem de outro jogador dispara `router.refresh()` aqui, sem precisar do
 * botão manual "Atualizar". Também mostra quem está online na sessão agora.
 */
export function SessionRealtime({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const [online, setOnline] = useState<PresenceEntry[]>([]);

  useEffect(() => {
    const socket = getSocket();

    async function join() {
      const res = await fetch(`/api/socket-token?campaignId=${encodeURIComponent(campaignId)}`);
      if (!res.ok) return;
      const { token } = await res.json();
      socket.emit("join-campaign", { campaignId, token });
    }

    function handlePresence(list: PresenceEntry[]) {
      setOnline(list);
    }

    function handleUpdate() {
      router.refresh();
    }

    socket.on("connect", join);
    socket.on("presence:list", handlePresence);
    socket.on("campaign:update", handleUpdate);

    if (socket.connected) join();

    return () => {
      socket.off("connect", join);
      socket.off("presence:list", handlePresence);
      socket.off("campaign:update", handleUpdate);
    };
  }, [campaignId, router]);

  return (
    <div className="row" style={{ gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
      <span className="muted" style={{ fontSize: "0.72rem" }}>
        Online:
      </span>
      {online.length === 0 ? (
        <span className="muted" style={{ fontSize: "0.72rem" }}>
          conectando...
        </span>
      ) : (
        online.map((entry) => (
          <span key={entry.userId} className="badge badge-accent">
            {entry.name}
          </span>
        ))
      )}
    </div>
  );
}
