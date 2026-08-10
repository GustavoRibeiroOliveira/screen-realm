"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  DieIcon,
  InfoIcon,
  LevelUpIcon,
  MoonIcon,
  SparkleIcon,
  SwordIcon,
} from "@/components/SessionIcons";

type ChatMessageData = {
  id: string;
  content: string;
  createdAt: string;
  authorName: string;
  type?: "TEXT" | "SYSTEM";
  metadata?: { kind?: string } | null;
};

const EVENT_ICONS: Record<string, () => React.ReactElement> = {
  attack: SwordIcon,
  cast: SparkleIcon,
  rest: MoonIcon,
  check: DieIcon,
  "raw-roll": DieIcon,
  "level-up": LevelUpIcon,
};

export function ChatBox({
  campaignId,
  messages,
  variant = "compact",
}: {
  campaignId: string;
  messages: ChatMessageData[];
  variant?: "compact" | "fill";
}) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const lastMessageId = messages[messages.length - 1]?.id;

  // Rola sozinho pra mensagem mais nova sempre que chegar uma - toda mensagem nova (própria ou de
  // outro jogador) chega via router.refresh(), que reconstrói essa lista com um id novo no fim.
  useEffect(() => {
    const el = messagesRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [lastMessageId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content.trim()) return;

    setSending(true);
    setError(null);

    const response = await fetch(`/api/campaigns/${campaignId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });

    setSending(false);

    if (!response.ok) {
      setError("Não foi possível enviar a mensagem.");
      return;
    }

    setContent("");
    router.refresh();
  }

  const isFill = variant === "fill";

  return (
    <div
      style={
        isFill ? { display: "flex", flexDirection: "column", minHeight: 0, height: "100%" } : undefined
      }
    >
      <div className="row-between">
        <h2>Chat</h2>
        <button className="button button-secondary button-sm" onClick={() => router.refresh()}>
          Atualizar
        </button>
      </div>

      <div
        ref={messagesRef}
        className="panel"
        style={{
          marginTop: "0.75rem",
          overflowY: "auto",
          ...(isFill ? { flex: 1, minHeight: 0 } : { maxHeight: 280 }),
        }}
      >
        {messages.length === 0 ? (
          <p className="muted">Nenhuma mensagem ainda.</p>
        ) : (
          <div className="stack" style={{ gap: "0.4rem" }}>
            {messages.map((message) => {
              const isSystemEvent = message.type === "SYSTEM";
              const Icon = (message.metadata?.kind && EVENT_ICONS[message.metadata.kind]) || InfoIcon;
              return (
                <div key={message.id} className={isSystemEvent ? "chat-event" : undefined}>
                  <span className="muted">
                    {new Date(message.createdAt).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                  </span>
                  {isSystemEvent ? (
                    <span className="row" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <Icon />
                      {message.content}
                    </span>
                  ) : (
                    <>
                      <strong>{message.authorName}:</strong> {message.content}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "0.5rem", marginTop: "0.75rem" }}>
        <input
          className="input"
          style={{ flex: 1 }}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Escreva uma mensagem..."
          maxLength={2000}
        />
        <button className="button" type="submit" disabled={sending}>
          Enviar
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
