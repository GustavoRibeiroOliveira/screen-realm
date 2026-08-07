"use client";

import { useState, type FormEvent } from "react";

type Attributes = {
  strength: number;
  dexterity: number;
  constitution: number;
  intelligence: number;
  wisdom: number;
  charisma: number;
};

type CharacterData = {
  id: string;
  name: string;
  class: string;
  race: string | null;
  level: number;
  hpCurrent: number;
  hpMax: number;
  armorClass: number;
  speed: number;
  proficiencyBonus: number;
  notes: string | null;
  attributes: Attributes;
};

const ATTRIBUTES: { key: keyof Attributes; label: string }[] = [
  { key: "strength", label: "Força" },
  { key: "dexterity", label: "Destreza" },
  { key: "constitution", label: "Constituição" },
  { key: "intelligence", label: "Inteligência" },
  { key: "wisdom", label: "Sabedoria" },
  { key: "charisma", label: "Carisma" },
];

function modifier(score: number) {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function CharacterSheetForm({
  character,
  readOnly,
}: {
  character: CharacterData;
  readOnly: boolean;
}) {
  const [form, setForm] = useState(character);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof CharacterData>(key: K, value: CharacterData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateAttribute(key: keyof Attributes, value: number) {
    setForm((prev) => ({ ...prev, attributes: { ...prev.attributes, [key]: value } }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const response = await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        class: form.class,
        race: form.race || undefined,
        level: form.level,
        hpCurrent: form.hpCurrent,
        hpMax: form.hpMax,
        armorClass: form.armorClass,
        speed: form.speed,
        proficiencyBonus: form.proficiencyBonus,
        notes: form.notes || undefined,
        attributes: form.attributes,
      }),
    });

    setSaving(false);

    if (!response.ok) {
      setError("Não foi possível salvar a ficha.");
      return;
    }

    setSavedAt(Date.now());
  }

  return (
    <form className="form" onSubmit={handleSubmit} style={{ maxWidth: 480 }}>
      <div className="field">
        <label htmlFor="name">Nome</label>
        <input
          className="input"
          id="name"
          value={form.name}
          disabled={readOnly}
          onChange={(e) => update("name", e.target.value)}
          required
        />
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="class">Classe</label>
          <input
            className="input"
            id="class"
            value={form.class}
            disabled={readOnly}
            onChange={(e) => update("class", e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="race">Raça</label>
          <input
            className="input"
            id="race"
            value={form.race ?? ""}
            disabled={readOnly}
            onChange={(e) => update("race", e.target.value)}
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="level">Nível</label>
          <input
            className="input"
            id="level"
            type="number"
            min={1}
            max={20}
            value={form.level}
            disabled={readOnly}
            onChange={(e) => update("level", Number(e.target.value))}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="proficiencyBonus">Bônus de proficiência</label>
          <input
            className="input"
            id="proficiencyBonus"
            type="number"
            min={0}
            max={10}
            value={form.proficiencyBonus}
            disabled={readOnly}
            onChange={(e) => update("proficiencyBonus", Number(e.target.value))}
            required
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="hpCurrent">PV atual</label>
          <input
            className="input"
            id="hpCurrent"
            type="number"
            min={0}
            value={form.hpCurrent}
            disabled={readOnly}
            onChange={(e) => update("hpCurrent", Number(e.target.value))}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="hpMax">PV máximo</label>
          <input
            className="input"
            id="hpMax"
            type="number"
            min={1}
            value={form.hpMax}
            disabled={readOnly}
            onChange={(e) => update("hpMax", Number(e.target.value))}
            required
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="armorClass">CA</label>
          <input
            className="input"
            id="armorClass"
            type="number"
            min={1}
            value={form.armorClass}
            disabled={readOnly}
            onChange={(e) => update("armorClass", Number(e.target.value))}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="speed">Deslocamento</label>
          <input
            className="input"
            id="speed"
            type="number"
            min={0}
            value={form.speed}
            disabled={readOnly}
            onChange={(e) => update("speed", Number(e.target.value))}
            required
          />
        </div>
      </div>

      <h3 style={{ marginTop: "0.5rem" }}>Atributos</h3>
      <div className="grid-2">
        {ATTRIBUTES.map(({ key, label }) => (
          <div className="field" key={key}>
            <label htmlFor={key}>
              {label} <span className="muted">({modifier(form.attributes[key])})</span>
            </label>
            <input
              className="input"
              id={key}
              type="number"
              min={1}
              max={30}
              value={form.attributes[key]}
              disabled={readOnly}
              onChange={(e) => updateAttribute(key, Number(e.target.value))}
              required
            />
          </div>
        ))}
      </div>

      <div className="field">
        <label htmlFor="notes">Anotações</label>
        <textarea
          className="input"
          id="notes"
          rows={5}
          value={form.notes ?? ""}
          disabled={readOnly}
          onChange={(e) => update("notes", e.target.value)}
        />
      </div>

      {error && <p className="error">{error}</p>}
      {!readOnly && (
        <button className="button" type="submit" disabled={saving}>
          {saving ? "Salvando..." : "Salvar"}
        </button>
      )}
      {savedAt && <p className="muted">Salvo.</p>}
    </form>
  );
}
