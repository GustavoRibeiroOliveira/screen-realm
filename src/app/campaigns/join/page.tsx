"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function JoinCampaignPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/campaigns/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode: formData.get("inviteCode") }),
    });

    setLoading(false);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(data?.error === "Código de convite inválido" ? data.error : "Não foi possível entrar na campanha.");
      return;
    }

    const { campaign } = await response.json();
    router.push(`/campaigns/${campaign.id}`);
  }

  return (
    <main className="page">
      <h1>Entrar em uma campanha</h1>
      <form className="form" onSubmit={handleSubmit} style={{ marginTop: "1.5rem" }}>
        <div className="field">
          <label htmlFor="inviteCode">Código de convite</label>
          <input className="input" id="inviteCode" name="inviteCode" type="text" required />
        </div>
        {error && <p className="error">{error}</p>}
        <button className="button" type="submit" disabled={loading}>
          {loading ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </main>
  );
}
