"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type ChatMessageData = {
  id: string;
  content: string;
  createdAt: string;
  authorName: string;
};

export function ChatBox({
  campaignId,
  messages,
}: {
  campaignId: string;
  messages: ChatMessageData[];
}) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2>Chat</h2>
        <button className="button button-secondary" onClick={() => router.refresh()}>
          Atualizar
        </button>
      </div>

      <div
        className="list"
        style={{
          marginTop: "0.75rem",
          maxHeight: 280,
          overflowY: "auto",
          border: "1px solid rgba(128, 128, 128, 0.3)",
          borderRadius: 8,
          padding: "0.75rem",
        }}
      >
        {messages.length === 0 ? (
          <p className="muted">Nenhuma mensagem ainda.</p>
        ) : (
          messages.map((message) => (
            <div key={message.id}>
              <span className="muted">
                {new Date(message.createdAt).toLocaleTimeString("pt-BR", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}{" "}
              </span>
              <strong>{message.authorName}:</strong> {message.content}
            </div>
          ))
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
