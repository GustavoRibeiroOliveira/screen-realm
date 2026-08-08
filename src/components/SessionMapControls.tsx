"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FloatingPanel } from "@/components/FloatingPanel";
import { MapIcon } from "@/components/SessionIcons";
import type { TokenData } from "@/components/SessionMap";
import type { CombatState } from "@/components/SessionTurnTracker";

const NPC_COLORS = ["#b23a3a", "#3f7a4f", "#3f6f9c", "#9c6b1f", "#7a1f6e", "#4a4a4a"];

export type BattleGridImageOption = {
  id: string;
  name: string;
};

export type DisplayImageOption = {
  id: string;
  name: string;
};

export type CampaignCharacterOption = {
  id: string;
  name: string;
};

export function SessionMapControls({
  campaignId,
  mode,
  battleGridImages,
  displayImages,
  activeMapImageId,
  activeDisplayImageId,
  campaignCharacters,
  tokens,
  combatState,
}: {
  campaignId: string;
  mode: "BATTLE" | "NARRATIVE";
  battleGridImages: BattleGridImageOption[];
  displayImages: DisplayImageOption[];
  activeMapImageId: string | null;
  activeDisplayImageId: string | null;
  campaignCharacters: CampaignCharacterOption[];
  tokens: TokenData[];
  combatState: CombatState | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [npcName, setNpcName] = useState("");
  const [npcColor, setNpcColor] = useState(NPC_COLORS[0]);

  function toggle() {
    setOpen((prev) => {
      if (prev) return null;
      return { x: Math.max(0, window.innerWidth / 2 - 170), y: Math.max(0, window.innerHeight / 2 - 160) };
    });
  }

  async function patchCampaign(body: Record<string, unknown>) {
    setBusy(true);
    await fetch(`/api/campaigns/${campaignId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleSetMode(nextMode: "BATTLE" | "NARRATIVE") {
    if (nextMode === mode) return;
    await patchCampaign({ mode: nextMode });
  }

  async function handleSetActiveMap(imageId: string) {
    await patchCampaign({ activeMapImageId: imageId || null });
  }

  async function handleSetActiveDisplayImage(imageId: string) {
    await patchCampaign({ activeDisplayImageId: imageId || null });
  }

  async function addToken(body: Record<string, unknown>) {
    if (!activeMapImageId) return;
    setBusy(true);
    await fetch("/api/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId, mapImageId: activeMapImageId, gridX: 0, gridY: 0, ...body }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleAddNpc() {
    if (!npcName.trim()) return;
    await addToken({ label: npcName.trim(), color: npcColor });
    setNpcName("");
  }

  async function handleRemoveToken(tokenId: string) {
    setBusy(true);
    await fetch(`/api/tokens/${tokenId}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  async function handleCombatAction(action: "start" | "next" | "end") {
    setBusy(true);
    await fetch(`/api/campaigns/${campaignId}/combat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    setBusy(false);
    router.refresh();
  }

  const placedCharacterIds = new Set(tokens.map((t) => t.characterId).filter(Boolean));
  const availableCharacters = campaignCharacters.filter((c) => !placedCharacterIds.has(c.id));

  return (
    <>
      <button className="icon-btn" title="Cena" onClick={toggle}>
        <MapIcon />
      </button>

      {open && (
        <FloatingPanel title="Cena" initialPosition={open} onClose={() => setOpen(null)}>
          <div className="row" style={{ gap: "0.4rem" }}>
            <button
              type="button"
              className={mode === "BATTLE" ? "button button-sm" : "button button-secondary button-sm"}
              disabled={busy}
              onClick={() => handleSetMode("BATTLE")}
              style={{ flex: 1 }}
            >
              Batalha
            </button>
            <button
              type="button"
              className={mode === "NARRATIVE" ? "button button-sm" : "button button-secondary button-sm"}
              disabled={busy}
              onClick={() => handleSetMode("NARRATIVE")}
              style={{ flex: 1 }}
            >
              Narrativa
            </button>
          </div>

          <div className="divider" />

          {mode === "NARRATIVE" ? (
            <div className="field">
              <label htmlFor="activeDisplayImage">Imagem exibida</label>
              <select
                className="input"
                id="activeDisplayImage"
                value={activeDisplayImageId ?? ""}
                disabled={busy}
                onChange={(e) => handleSetActiveDisplayImage(e.target.value)}
              >
                <option value="">Nenhuma</option>
                {displayImages.map((img) => (
                  <option key={img.id} value={img.id}>
                    {img.name}
                  </option>
                ))}
              </select>
              {displayImages.length === 0 && (
                <p className="muted" style={{ marginTop: "0.5rem" }}>
                  Nenhuma imagem de Visualização cadastrada ainda - envie uma na Área do Mestre.
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="field">
                <label htmlFor="activeMap">Mapa ativo</label>
                <select
                  className="input"
                  id="activeMap"
                  value={activeMapImageId ?? ""}
                  disabled={busy}
                  onChange={(e) => handleSetActiveMap(e.target.value)}
                >
                  <option value="">Nenhum</option>
                  {battleGridImages.map((img) => (
                    <option key={img.id} value={img.id}>
                      {img.name}
                    </option>
                  ))}
                </select>
              </div>

              {!activeMapImageId ? (
                <p className="muted" style={{ marginTop: "0.75rem" }}>
                  Escolha um mapa acima pra poder adicionar tokens.
                </p>
              ) : (
                <>
                  <div className="divider" />

                  <h3 style={{ marginBottom: "0.5rem" }}>Adicionar personagem</h3>
                  {availableCharacters.length === 0 && (
                    <p className="muted">Todos os personagens já estão no mapa.</p>
                  )}
                  <div className="stack" style={{ gap: "0.3rem" }}>
                    {availableCharacters.map((c) => (
                      <div key={c.id} className="row-between">
                        <span>{c.name}</span>
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          disabled={busy}
                          onClick={() => addToken({ characterId: c.id })}
                        >
                          +
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="divider" />

                  <h3 style={{ marginBottom: "0.5rem" }}>Adicionar NPC/inimigo</h3>
                  <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
                    <input
                      className="input input-sm"
                      style={{ flex: 1 }}
                      placeholder="Nome"
                      value={npcName}
                      onChange={(e) => setNpcName(e.target.value)}
                    />
                    <div className="row" style={{ gap: "0.25rem" }}>
                      {NPC_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setNpcColor(color)}
                          title={color}
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: "50%",
                            background: color,
                            border: npcColor === color ? "2px solid var(--text)" : "1px solid var(--border)",
                            cursor: "pointer",
                            padding: 0,
                          }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      disabled={busy || !npcName.trim()}
                      onClick={handleAddNpc}
                    >
                      + Adicionar
                    </button>
                  </div>

                  <div className="divider" />

                  <h3 style={{ marginBottom: "0.5rem" }}>Tokens no mapa</h3>
                  {tokens.length === 0 && <p className="muted">Nenhum token ainda.</p>}
                  <div className="stack" style={{ gap: "0.3rem" }}>
                    {tokens.map((token) => (
                      <div key={token.id} className="row-between">
                        <span>{token.characterName ?? token.label}</span>
                        <button
                          type="button"
                          className="button button-danger button-sm"
                          disabled={busy}
                          onClick={() => handleRemoveToken(token.id)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="divider" />

                  <h3 style={{ marginBottom: "0.5rem" }}>Combate</h3>
                  {!combatState ? (
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      disabled={busy || tokens.length === 0}
                      onClick={() => handleCombatAction("start")}
                    >
                      Rolar iniciativa
                    </button>
                  ) : (
                    <div className="row" style={{ gap: "0.35rem", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={busy}
                        onClick={() => handleCombatAction("start")}
                      >
                        Rerolar
                      </button>
                      <button
                        type="button"
                        className="button button-sm"
                        disabled={busy}
                        onClick={() => handleCombatAction("next")}
                      >
                        Próximo turno
                      </button>
                      <button
                        type="button"
                        className="button button-danger button-sm"
                        disabled={busy}
                        onClick={() => handleCombatAction("end")}
                      >
                        Encerrar combate
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </FloatingPanel>
      )}
    </>
  );
}
