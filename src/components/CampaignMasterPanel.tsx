"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export type CampaignImageData = {
  id: string;
  name: string;
  url: string;
  type: "BATTLE_GRID" | "DISPLAY";
  gridColumns: number;
  gridRows: number;
};

const STORY_AUTOSAVE_DELAY_MS = 900;

export function CampaignMasterPanel({
  campaignId,
  initialStory,
  initialPlayerNotes,
  images,
}: {
  campaignId: string;
  initialStory: string | null;
  initialPlayerNotes: string | null;
  images: CampaignImageData[];
}) {
  const router = useRouter();
  const [story, setStory] = useState(initialStory ?? "");
  const [dirty, setDirty] = useState(false);
  const [playerNotes, setPlayerNotes] = useState(initialPlayerNotes ?? "");
  const [playerNotesDirty, setPlayerNotesDirty] = useState(false);
  const [newImageName, setNewImageName] = useState("");
  const [newImageFile, setNewImageFile] = useState<File | null>(null);
  const [newImageType, setNewImageType] = useState<"BATTLE_GRID" | "DISPLAY">("DISPLAY");
  const [newImageColumns, setNewImageColumns] = useState(20);
  const [newImageRows, setNewImageRows] = useState(20);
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

  useEffect(() => {
    if (!playerNotesDirty) return;
    const timeout = setTimeout(async () => {
      await fetch(`/api/campaigns/${campaignId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerNotes }),
      });
      setPlayerNotesDirty(false);
      router.refresh();
    }, STORY_AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [playerNotes, playerNotesDirty, campaignId, router]);

  async function handleAddImage() {
    if (!newImageName.trim() || !newImageFile) return;
    setAdding(true);
    setError(null);
    const formData = new FormData();
    formData.set("file", newImageFile);
    formData.set("name", newImageName.trim());
    formData.set("type", newImageType);
    if (newImageType === "BATTLE_GRID") {
      formData.set("gridColumns", String(newImageColumns));
      formData.set("gridRows", String(newImageRows));
    }
    const response = await fetch(`/api/campaigns/${campaignId}/images/upload`, {
      method: "POST",
      body: formData,
    });
    setAdding(false);
    if (!response.ok) {
      setError("Não foi possível enviar a imagem. Verifique o formato (PNG/JPEG/WEBP/GIF) e o tamanho (máx. 10MB).");
      return;
    }
    setNewImageName("");
    setNewImageFile(null);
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

      <div className="field" style={{ marginTop: "0.75rem" }}>
        <label htmlFor="playerNotes">Notas para os jogadores</label>
        <textarea
          className="input"
          id="playerNotes"
          rows={6}
          value={playerNotes}
          onChange={(e) => {
            setPlayerNotes(e.target.value);
            setPlayerNotesDirty(true);
          }}
          placeholder="Recapitulação, acontecimentos públicos - isso aparece pra todo mundo na campanha (campo separado da história privada acima, pra nunca vazar segredo por engano)."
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
          <label htmlFor="imageFile">Arquivo (PNG/JPEG/WEBP/GIF, máx. 10MB)</label>
          <input
            className="input"
            id="imageFile"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={(e) => setNewImageFile(e.target.files?.[0] ?? null)}
          />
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
      {newImageType === "BATTLE_GRID" && (
        <div className="grid-2" style={{ marginBottom: "0.75rem", maxWidth: 320 }}>
          <div className="field">
            <label htmlFor="imageColumns">Colunas</label>
            <input
              className="input"
              id="imageColumns"
              type="number"
              min={1}
              max={200}
              value={newImageColumns}
              onChange={(e) => setNewImageColumns(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="imageRows">Linhas</label>
            <input
              className="input"
              id="imageRows"
              type="number"
              min={1}
              max={200}
              value={newImageRows}
              onChange={(e) => setNewImageRows(Number(e.target.value))}
            />
          </div>
        </div>
      )}
      <button
        type="button"
        className="button button-secondary button-sm"
        disabled={adding || !newImageName.trim() || !newImageFile}
        onClick={handleAddImage}
      >
        {adding ? "Enviando..." : "+ Imagem"}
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
