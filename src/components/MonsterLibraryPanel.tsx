"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MONSTER_SIZES, type MonsterAttack } from "@/lib/dnd";

export type MonsterData = {
  id: string;
  name: string;
  armorClass: number;
  hpMax: number;
  speed: number | null;
  attacks: MonsterAttack[];
  notes: string | null;
  color: string | null;
  xp: number | null;
  size: string | null;
};

const EMPTY_ATTACK: MonsterAttack = { name: "", toHit: 0, damageDice: "1d6", damageBonus: 0, damageType: "cortante" };

function emptyForm() {
  return { name: "", armorClass: 10, hpMax: 10, speed: "", xp: "", size: "Médio", notes: "", attacks: [] as MonsterAttack[] };
}

export function MonsterLibraryPanel({ campaignId, monsters }: { campaignId: string; monsters: MonsterData[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startEdit(monster: MonsterData) {
    setEditingId(monster.id);
    setForm({
      name: monster.name,
      armorClass: monster.armorClass,
      hpMax: monster.hpMax,
      speed: monster.speed !== null ? String(monster.speed) : "",
      xp: monster.xp !== null ? String(monster.xp) : "",
      size: monster.size ?? "Médio",
      notes: monster.notes ?? "",
      attacks: monster.attacks,
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm());
  }

  function updateAttack(index: number, patch: Partial<MonsterAttack>) {
    setForm((prev) => ({
      ...prev,
      attacks: prev.attacks.map((a, i) => (i === index ? { ...a, ...patch } : a)),
    }));
  }

  async function handleSubmit() {
    if (!form.name.trim()) return;
    setBusy(true);
    setError(null);
    const payload = {
      name: form.name.trim(),
      armorClass: form.armorClass,
      hpMax: form.hpMax,
      speed: form.speed.trim() ? Number(form.speed) : null,
      xp: form.xp.trim() ? Number(form.xp) : null,
      size: form.size,
      notes: form.notes.trim() || null,
      attacks: form.attacks.filter((a) => a.name.trim()),
    };
    const url = editingId ? `/api/monsters/${editingId}` : `/api/campaigns/${campaignId}/monsters`;
    const method = editingId ? "PATCH" : "POST";
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setBusy(false);
    if (!response.ok) {
      setError("Não foi possível salvar a criatura.");
      return;
    }
    resetForm();
    router.refresh();
  }

  async function handleDelete(id: string) {
    setBusy(true);
    await fetch(`/api/monsters/${id}`, { method: "DELETE" });
    setBusy(false);
    if (editingId === id) resetForm();
    router.refresh();
  }

  return (
    <section className="card">
      <h2>Biblioteca de criaturas</h2>
      <p className="muted" style={{ fontSize: "0.8rem", marginTop: "0.4rem" }}>
        Modelos reutilizáveis de NPC/monstro - preencha uma vez, depois é só soltar no mapa quantas
        vezes precisar (cada token guarda a própria vida, independente dos outros do mesmo modelo).
      </p>

      {monsters.length > 0 && (
        <div className="stack" style={{ gap: "0.4rem", marginTop: "0.75rem" }}>
          {monsters.map((monster) => (
            <div key={monster.id} className="list-item">
              <div>
                <strong>{monster.name}</strong>
                <div className="muted" style={{ fontSize: "0.8rem" }}>
                  CA {monster.armorClass} · PV {monster.hpMax}
                  {monster.size ? ` · ${monster.size}` : ""}
                  {monster.speed ? ` · ${monster.speed}m` : ""}
                  {monster.xp !== null ? ` · ${monster.xp} XP` : ""}
                  {monster.attacks.length > 0 ? ` · ${monster.attacks.length} ataque(s)` : ""}
                </div>
              </div>
              <div className="row" style={{ gap: "0.35rem" }}>
                <button type="button" className="button button-secondary button-sm" onClick={() => startEdit(monster)}>
                  Editar
                </button>
                <button
                  type="button"
                  className="button button-danger button-sm"
                  disabled={busy}
                  onClick={() => handleDelete(monster.id)}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="divider" />

      <h3 style={{ marginBottom: "0.5rem" }}>{editingId ? "Editar criatura" : "Nova criatura"}</h3>
      <div className="grid-3" style={{ marginBottom: "0.75rem" }}>
        <div className="field">
          <label htmlFor="monsterName">Nome</label>
          <input
            className="input"
            id="monsterName"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          />
        </div>
        <div className="field">
          <label htmlFor="monsterAc">Classe de Armadura</label>
          <input
            className="input"
            id="monsterAc"
            type="number"
            min={0}
            max={40}
            value={form.armorClass}
            onChange={(e) => setForm((prev) => ({ ...prev, armorClass: Number(e.target.value) }))}
          />
        </div>
        <div className="field">
          <label htmlFor="monsterHp">Pontos de Vida</label>
          <input
            className="input"
            id="monsterHp"
            type="number"
            min={1}
            max={2000}
            value={form.hpMax}
            onChange={(e) => setForm((prev) => ({ ...prev, hpMax: Number(e.target.value) }))}
          />
        </div>
      </div>
      <div className="row" style={{ gap: "0.75rem", marginBottom: "0.75rem", flexWrap: "wrap" }}>
        <div className="field" style={{ maxWidth: 200 }}>
          <label htmlFor="monsterSpeed">Deslocamento (m, opcional)</label>
          <input
            className="input"
            id="monsterSpeed"
            type="number"
            min={0}
            max={200}
            value={form.speed}
            onChange={(e) => setForm((prev) => ({ ...prev, speed: e.target.value }))}
          />
        </div>
        <div className="field" style={{ maxWidth: 200 }}>
          <label htmlFor="monsterXp">XP (opcional)</label>
          <input
            className="input"
            id="monsterXp"
            type="number"
            min={0}
            max={1000000}
            value={form.xp}
            onChange={(e) => setForm((prev) => ({ ...prev, xp: e.target.value }))}
          />
        </div>
        <div className="field" style={{ maxWidth: 200 }}>
          <label htmlFor="monsterSize">Tamanho</label>
          <select
            className="input"
            id="monsterSize"
            value={form.size}
            onChange={(e) => setForm((prev) => ({ ...prev, size: e.target.value }))}
          >
            {MONSTER_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="field" style={{ marginBottom: "0.75rem" }}>
        <label>Ataques</label>
        <div className="stack" style={{ gap: "0.4rem" }}>
          {form.attacks.map((attack, index) => (
            <div key={index} className="row" style={{ gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
              <input
                className="input input-sm"
                style={{ flex: "1 1 140px" }}
                placeholder="Nome do ataque"
                value={attack.name}
                onChange={(e) => updateAttack(index, { name: e.target.value })}
              />
              <input
                className="input input-sm"
                style={{ width: 70 }}
                type="number"
                title="Bônus de acerto"
                value={attack.toHit}
                onChange={(e) => updateAttack(index, { toHit: Number(e.target.value) })}
              />
              <input
                className="input input-sm"
                style={{ width: 80 }}
                placeholder="1d6"
                title="Dado de dano"
                value={attack.damageDice}
                onChange={(e) => updateAttack(index, { damageDice: e.target.value })}
              />
              <input
                className="input input-sm"
                style={{ width: 60 }}
                type="number"
                title="Bônus de dano"
                value={attack.damageBonus}
                onChange={(e) => updateAttack(index, { damageBonus: Number(e.target.value) })}
              />
              <input
                className="input input-sm"
                style={{ flex: "1 1 100px" }}
                placeholder="tipo de dano"
                value={attack.damageType}
                onChange={(e) => updateAttack(index, { damageType: e.target.value })}
              />
              <button
                type="button"
                className="button button-danger button-sm"
                onClick={() => setForm((prev) => ({ ...prev, attacks: prev.attacks.filter((_, i) => i !== index) }))}
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className="button button-secondary button-sm"
            style={{ alignSelf: "flex-start" }}
            onClick={() => setForm((prev) => ({ ...prev, attacks: [...prev.attacks, { ...EMPTY_ATTACK }] }))}
          >
            + Ataque
          </button>
        </div>
      </div>

      <div className="field" style={{ marginBottom: "0.75rem" }}>
        <label htmlFor="monsterNotes">Notas (opcional)</label>
        <textarea
          className="input"
          id="monsterNotes"
          rows={3}
          value={form.notes}
          onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
        />
      </div>

      <div className="row" style={{ gap: "0.5rem" }}>
        <button type="button" className="button button-sm" disabled={busy || !form.name.trim()} onClick={handleSubmit}>
          {editingId ? "Salvar alterações" : "+ Criar criatura"}
        </button>
        {editingId && (
          <button type="button" className="button button-secondary button-sm" onClick={resetForm}>
            Cancelar edição
          </button>
        )}
      </div>
      {error && <p className="error" style={{ marginTop: "0.5rem" }}>{error}</p>}
    </section>
  );
}
