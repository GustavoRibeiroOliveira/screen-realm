"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export type CampaignImageData = {
  id: string;
  name: string;
  url: string;
  type: "BATTLE_GRID" | "DISPLAY";
};

const STORY_AUTOSAVE_DELAY_MS = 900;

export function CampaignMasterPanel({
  campaignId,
  initialStory,
  images,
}: {
  campaignId: string;
  initialStory: string | null;
  images: CampaignImageData[];
}) {
  const router = useRouter();
  const [story, setStory] = useState(initialStory ?? "");
  const [dirty, setDirty] = useState(false);
  const [newImageName, setNewImageName] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageType, setNewImageType] = useState<"BATTLE_GRID" | "DISPLAY">("DISPLAY");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const timeout = setTimeout(async () => {
      await fetch(`/api/campaigns/${campaignId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ story }),
      });
      setDirty(false);
    }, STORY_AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [story, dirty, campaignId]);

  async function handleAddImage() {
    if (!newImageName.trim() || !newImageUrl.trim()) return;
    setAdding(true);
    setError(null);
    const response = await fetch(`/api/campaigns/${campaignId}/images`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newImageName.trim(), url: newImageUrl.trim(), type: newImageType }),
    });
    setAdding(false);
    if (!response.ok) {
      setError("Não foi possível adicionar a imagem. Verifique a URL.");
      return;
    }
    setNewImageName("");
    setNewImageUrl("");
    router.refresh();
  }

  async function handleRemoveImage(imageId: string) {
    await fetch(`/api/campaigns/${campaignId}/images/${imageId}`, { method: "DELETE" });
    router.refresh();
  }

  const battleGridImages = images.filter((img) => img.type === "BATTLE_GRID");
  const displayImages = images.filter((img) => img.type === "DISPLAY");

  return (
    <section className="card">
      <h2>Área do Mestre</h2>

      <div className="field" style={{ marginTop: "0.75rem" }}>
        <label htmlFor="story">História da campanha</label>
        <textarea
          className="input"
          id="story"
          rows={8}
          value={story}
          onChange={(e) => {
            setStory(e.target.value);
            setDirty(true);
          }}
          placeholder="Anotações, história, acontecimentos - só o mestre vê isso."
        />
      </div>

      <div className="divider" />

      <h3 style={{ marginBottom: "0.5rem" }}>Imagens</h3>
      <p className="muted" style={{ fontSize: "0.8rem", marginBottom: "0.75rem" }}>
        Grid de Batalha: imagens de mapa para usar no grid interativo. Visualização: imagens pra mostrar aos
        jogadores sem serem um grid (retratos, cenas, itens).
      </p>

      <div className="grid-3" style={{ marginBottom: "0.75rem" }}>
        <div className="field">
          <label htmlFor="imageName">Nome</label>
          <input className="input" id="imageName" value={newImageName} onChange={(e) => setNewImageName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="imageUrl">URL da imagem</label>
          <input className="input" id="imageUrl" value={newImageUrl} onChange={(e) => setNewImageUrl(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="imageType">Tipo</label>
          <select
            className="input"
            id="imageType"
            value={newImageType}
            onChange={(e) => setNewImageType(e.target.value as "BATTLE_GRID" | "DISPLAY")}
          >
            <option value="DISPLAY">Visualização</option>
            <option value="BATTLE_GRID">Grid de Batalha</option>
          </select>
        </div>
      </div>
      <button type="button" className="button button-secondary button-sm" disabled={adding} onClick={handleAddImage}>
        {adding ? "Adicionando..." : "+ Imagem"}
      </button>
      {error && <p className="error" style={{ marginTop: "0.5rem" }}>{error}</p>}

      <div className="grid-2" style={{ marginTop: "1rem" }}>
        <div>
          <h3 style={{ marginBottom: "0.5rem" }}>Grid de Batalha</h3>
          {battleGridImages.length === 0 && <p className="muted">Nenhuma imagem de grid ainda.</p>}
          <div className="stack" style={{ gap: "0.5rem" }}>
            {battleGridImages.map((img) => (
              <div key={img.id} className="list-item">
                <span>{img.name}</span>
                <button type="button" className="button button-danger button-sm" onClick={() => handleRemoveImage(img.id)}>
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3 style={{ marginBottom: "0.5rem" }}>Visualização</h3>
          {displayImages.length === 0 && <p className="muted">Nenhuma imagem de visualização ainda.</p>}
          <div className="stack" style={{ gap: "0.5rem" }}>
            {displayImages.map((img) => (
              <div key={img.id} className="list-item">
                <span>{img.name}</span>
                <button type="button" className="button button-danger button-sm" onClick={() => handleRemoveImage(img.id)}>
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
