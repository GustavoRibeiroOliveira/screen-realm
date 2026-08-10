"use client";

import { useEffect, useRef, useState } from "react";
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

export type MonsterOption = {
  id: string;
  name: string;
  hpMax: number;
  armorClass: number;
};

type CatalogResult = {
  key: string;
  name: string;
  size: string;
  type: string;
  challengeRating: string | null;
  xp: number | null;
  armorClass: number;
  hpMax: number;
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
  monsters,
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
  monsters: MonsterOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [npcName, setNpcName] = useState("");
  const [npcColor, setNpcColor] = useState(NPC_COLORS[0]);
  const [selectedMonsterId, setSelectedMonsterId] = useState("");
  const [rollAttackIndex, setRollAttackIndex] = useState<Record<string, number>>({});
  // Rascunho local do campo de vida por token - só manda pro servidor (e recarrega a página) ao
  // sair do campo, senão cada dígito digitado dispararia um refresh e perderia o foco/cursor no
  // meio da digitação.
  const [hpDrafts, setHpDrafts] = useState<Record<string, string>>({});
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogResults, setCatalogResults] = useState<CatalogResult[]>([]);
  const [catalogSearching, setCatalogSearching] = useState(false);
  const [catalogQuantity, setCatalogQuantity] = useState(1);
  const [xpError, setXpError] = useState<string | null>(null);
  const catalogDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const q = catalogQuery.trim();
    catalogDebounceRef.current = setTimeout(async () => {
      if (!q) {
        setCatalogResults([]);
        setCatalogSearching(false);
        return;
      }
      setCatalogSearching(true);
      const res = await fetch(`/api/campaigns/${campaignId}/monster-catalog?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setCatalogResults(data.results ?? []);
      setCatalogSearching(false);
    }, 300);
    return () => {
      if (catalogDebounceRef.current) clearTimeout(catalogDebounceRef.current);
    };
  }, [catalogQuery, campaignId]);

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

  async function handleAddMonster() {
    if (!selectedMonsterId) return;
    await addToken({ monsterId: selectedMonsterId });
  }

  async function handleSpawnFromCatalog(catalogKey: string) {
    if (!activeMapImageId) return;
    setBusy(true);
    await fetch(`/api/campaigns/${campaignId}/monster-catalog/spawn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ catalogKey, mapImageId: activeMapImageId, quantity: catalogQuantity, gridX: 0, gridY: 0 }),
    });
    setBusy(false);
    setCatalogQuery("");
    setCatalogResults([]);
    setCatalogQuantity(1);
    router.refresh();
  }

  async function handleRemoveToken(tokenId: string) {
    setBusy(true);
    await fetch(`/api/tokens/${tokenId}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  async function handleAdjustHp(tokenId: string, hpCurrent: number) {
    setBusy(true);
    await fetch(`/api/tokens/${tokenId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hpCurrent: Math.max(0, hpCurrent) }),
    });
    setBusy(false);
    setHpDrafts((prev) => {
      const next = { ...prev };
      delete next[tokenId];
      return next;
    });
    router.refresh();
  }

  async function handleRollAttack(tokenId: string, attackIndex: number) {
    setBusy(true);
    await fetch(`/api/tokens/${tokenId}/attack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attackIndex }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleAwardXp() {
    setBusy(true);
    setXpError(null);
    const res = await fetch(`/api/campaigns/${campaignId}/xp/award`, { method: "POST" });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setXpError(data.error ?? "Não foi possível calcular o XP.");
      return;
    }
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

                  <h3 style={{ marginBottom: "0.5rem" }}>Adicionar da biblioteca</h3>
                  {monsters.length === 0 ? (
                    <p className="muted">
                      Nenhuma criatura cadastrada ainda - crie na página da campanha, em &quot;Biblioteca de
                      criaturas&quot;.
                    </p>
                  ) : (
                    <div className="row" style={{ gap: "0.4rem" }}>
                      <select
                        className="input input-sm"
                        style={{ flex: 1 }}
                        value={selectedMonsterId}
                        onChange={(e) => setSelectedMonsterId(e.target.value)}
                      >
                        <option value="">- selecione -</option>
                        {monsters.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (CA {m.armorClass}, PV {m.hpMax})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={busy || !selectedMonsterId}
                        onClick={handleAddMonster}
                      >
                        + Adicionar
                      </button>
                    </div>
                  )}

                  <div className="divider" />

                  <h3 style={{ marginBottom: "0.5rem" }}>Adicionar do Manual dos Monstros</h3>
                  <div className="row" style={{ gap: "0.4rem", flexWrap: "wrap" }}>
                    <input
                      className="input input-sm"
                      style={{ flex: "1 1 160px" }}
                      placeholder="Buscar criatura (ex: goblin, dragão...)"
                      value={catalogQuery}
                      onChange={(e) => setCatalogQuery(e.target.value)}
                    />
                    <input
                      className="input input-sm"
                      type="number"
                      min={1}
                      max={20}
                      style={{ width: 60 }}
                      value={catalogQuantity}
                      onChange={(e) => setCatalogQuantity(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                      title="Quantidade"
                    />
                  </div>
                  {catalogSearching && (
                    <p className="muted" style={{ marginTop: "0.4rem" }}>
                      Buscando...
                    </p>
                  )}
                  {!catalogSearching && catalogQuery.trim() && catalogResults.length === 0 && (
                    <p className="muted" style={{ marginTop: "0.4rem" }}>
                      Nenhuma criatura encontrada.
                    </p>
                  )}
                  {catalogResults.length > 0 && (
                    <div className="stack" style={{ gap: "0.3rem", marginTop: "0.4rem" }}>
                      {catalogResults.map((m) => (
                        <div key={m.key} className="row-between">
                          <span>
                            {m.name}
                            <span className="muted" style={{ marginLeft: "0.4rem", fontSize: "0.78rem" }}>
                              CA {m.armorClass} · PV {m.hpMax}
                              {m.challengeRating != null && ` · ND ${m.challengeRating}`}
                              {m.xp != null && ` (${m.xp} XP)`}
                            </span>
                          </span>
                          <button
                            type="button"
                            className="button button-secondary button-sm"
                            disabled={busy}
                            onClick={() => handleSpawnFromCatalog(m.key)}
                          >
                            + Adicionar{catalogQuantity > 1 ? ` (${catalogQuantity})` : ""}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="divider" />

                  <h3 style={{ marginBottom: "0.5rem" }}>Tokens no mapa</h3>
                  {tokens.length === 0 && <p className="muted">Nenhum token ainda.</p>}
                  <div className="stack" style={{ gap: "0.5rem" }}>
                    {tokens.map((token) => {
                      const isMonster = Boolean(token.monsterId);
                      const attacks = token.monsterAttacks ?? [];
                      const chosenAttackIndex = rollAttackIndex[token.id] ?? 0;
                      return (
                        <div key={token.id} className="stack" style={{ gap: "0.25rem" }}>
                          <div className="row-between">
                            <span>
                              {token.characterName ?? token.label}
                              {isMonster && (
                                <span className="muted" style={{ marginLeft: "0.4rem", fontSize: "0.78rem" }}>
                                  CA {token.monsterArmorClass} · PV {token.hpCurrent}/{token.monsterHpMax}
                                </span>
                              )}
                            </span>
                            <button
                              type="button"
                              className="button button-danger button-sm"
                              disabled={busy}
                              onClick={() => handleRemoveToken(token.id)}
                            >
                              ×
                            </button>
                          </div>
                          {isMonster && (
                            <div className="row" style={{ gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
                              <input
                                className="input input-sm"
                                type="number"
                                min={0}
                                style={{ width: 70 }}
                                value={hpDrafts[token.id] ?? String(token.hpCurrent ?? 0)}
                                onChange={(e) => setHpDrafts((prev) => ({ ...prev, [token.id]: e.target.value }))}
                                onBlur={(e) => {
                                  const value = Number(e.target.value);
                                  if (Number.isFinite(value)) void handleAdjustHp(token.id, value);
                                }}
                                disabled={busy}
                                title="Vida atual"
                              />
                              {attacks.length > 0 && (
                                <>
                                  <select
                                    className="input input-sm"
                                    style={{ flex: "1 1 120px" }}
                                    value={chosenAttackIndex}
                                    onChange={(e) =>
                                      setRollAttackIndex((prev) => ({ ...prev, [token.id]: Number(e.target.value) }))
                                    }
                                  >
                                    {attacks.map((attack, index) => (
                                      <option key={index} value={index}>
                                        {attack.name}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    className="button button-secondary button-sm"
                                    disabled={busy}
                                    onClick={() => handleRollAttack(token.id, chosenAttackIndex)}
                                  >
                                    Rolar
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="divider" />

                  <h3 style={{ marginBottom: "0.5rem" }}>Combate</h3>
                  {!combatState ? (
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      disabled={busy || tokens.length === 0}
                      onClick={() => handleCombatAction("start")}
                      title="Criaturas e NPCs rolam iniciativa sozinhos; cada jogador rola a própria pelo botão que aparece no painel dele"
                    >
                      Iniciar batalha
                    </button>
                  ) : (
                    <div className="row" style={{ gap: "0.35rem", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={busy}
                        onClick={() => handleCombatAction("start")}
                        title="Rerola a iniciativa de criaturas/NPCs e pede pros jogadores rolarem de novo"
                      >
                        Reiniciar batalha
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
                        title="Distribui o XP da batalha automaticamente e remove as criaturas do mapa (personagens ficam)"
                      >
                        Encerrar batalha
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    style={{ marginTop: "0.5rem" }}
                    disabled={busy}
                    onClick={handleAwardXp}
                    title="Calcula o XP das criaturas no mapa (regra de multiplicador de encontro da DMG) e distribui entre os personagens no mapa"
                  >
                    Distribuir XP da batalha
                  </button>
                  {xpError && (
                    <p className="error" style={{ marginTop: "0.4rem" }}>
                      {xpError}
                    </p>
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
