"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function NewCampaignPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        description: formData.get("description") || undefined,
      }),
    });

    setLoading(false);

    if (!response.ok) {
      setError("Não foi possível criar a campanha.");
      return;
    }

    const { campaign } = await response.json();
    router.push(`/campaigns/${campaign.id}`);
  }

  return (
    <main className="page">
      <h1>Criar campanha</h1>
      <form className="form" onSubmit={handleSubmit} style={{ marginTop: "1.5rem" }}>
        <div className="field">
          <label htmlFor="name">Nome da campanha</label>
          <input className="input" id="name" name="name" type="text" required />
        </div>
        <div className="field">
          <label htmlFor="description">Descrição (opcional)</label>
          <textarea className="input" id="description" name="description" rows={4} />
        </div>
        {error && <p className="error">{error}</p>}
        <button className="button" type="submit" disabled={loading}>
          {loading ? "Criando..." : "Criar"}
        </button>
      </form>
    </main>
  );
}
