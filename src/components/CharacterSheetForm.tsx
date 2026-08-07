"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ABILITIES,
  SKILLS,
  SPELL_LEVELS,
  abilityModifier,
  formatModifier,
  type Attributes,
  type CharacterWeapon,
  type InventoryItem,
  type SpellEntry,
  type SpellSlots,
} from "@/lib/dnd";
import { WEAPONS } from "@/data/dnd5e/weapons";
import { CLASSES } from "@/data/dnd5e/classes";
import { getSpellcastingInfo } from "@/lib/spellcasting";

export type CharacterData = {
  id: string;
  name: string;
  class: string;
  race: string | null;
  level: number;
  background: string | null;
  alignment: string | null;
  experiencePoints: number;

  attributes: Attributes;
  inspiration: boolean;
  proficiencyBonus: number;

  savingThrowProficiencies: string[];
  skillProficiencies: string[];

  armorClass: number;
  initiativeBonus: number;
  speed: number;
  hpCurrent: number;
  hpMax: number;
  hpTemp: number;
  hitDiceTotal: string | null;
  hitDiceUsed: number;
  deathSaveSuccesses: number;
  deathSaveFailures: number;

  weapons: CharacterWeapon[];
  inventory: InventoryItem[];

  equipment: string | null;
  copperCoins: number;
  silverCoins: number;
  electrumCoins: number;
  goldCoins: number;
  platinumCoins: number;

  otherProficienciesLanguages: string | null;

  personalityTraits: string | null;
  ideals: string | null;
  bonds: string | null;
  flaws: string | null;
  featuresAndTraits: string | null;

  age: string | null;
  height: string | null;
  weight: string | null;
  eyeColor: string | null;
  skinColor: string | null;
  hairColor: string | null;
  appearance: string | null;
  alliesOrganizations: string | null;
  additionalFeaturesAndTraits: string | null;
  backstory: string | null;
  treasure: string | null;

  cantrips: string[];
  spellSlots: SpellSlots;
};

const TABS = ["Principal", "Inventário", "Personalidade", "Aparência & História", "Conjuração"] as const;
type Tab = (typeof TABS)[number];

function toggleInArray(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function isTab(value: string | undefined): value is Tab {
  return !!value && (TABS as readonly string[]).includes(value);
}

export function CharacterSheetForm({
  character,
  readOnly,
  initialTab,
}: {
  character: CharacterData;
  readOnly: boolean;
  initialTab?: string;
}) {
  const [form, setForm] = useState(character);
  const [tab, setTab] = useState<Tab>(isTab(initialTab) ? initialTab : "Principal");
  const [spellOptions, setSpellOptions] = useState<Record<number, string[]>>({});
  const [spellOptionsClass, setSpellOptionsClass] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attackingIndex, setAttackingIndex] = useState<number | null>(null);
  const [attackResult, setAttackResult] = useState<string | null>(null);
  const [castingKey, setCastingKey] = useState<string | null>(null);
  const [castResult, setCastResult] = useState<string | null>(null);
  const [restDiceToSpend, setRestDiceToSpend] = useState(1);
  const [resting, setResting] = useState<"short" | "long" | null>(null);
  const [restResult, setRestResult] = useState<string | null>(null);

  const classDefinition = CLASSES.find((c) => c.name === form.class);
  const spellcasting = getSpellcastingInfo(form.class, form.attributes, form.proficiencyBonus);

  useEffect(() => {
    if (tab !== "Conjuração") return;
    if (spellOptionsClass === form.class) return;
    if (!classDefinition) return;

    let cancelled = false;
    Promise.all(
      Array.from({ length: 10 }, (_, level) =>
        fetch(`/api/spells?classKey=${classDefinition.key}&level=${level}`)
          .then((r) => (r.ok ? r.json() : { names: [] }))
          .then((data) => [level, (data.names as string[]) ?? []] as const)
          .catch(() => [level, []] as const)
      )
    ).then((entries) => {
      if (cancelled) return;
      setSpellOptions(Object.fromEntries(entries));
      setSpellOptionsClass(form.class);
    });

    return () => {
      cancelled = true;
    };
  }, [tab, form.class, spellOptionsClass, classDefinition]);

  function set<K extends keyof CharacterData>(key: K, value: CharacterData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSavedAt(null);
  }

  function setAttribute(key: keyof Attributes, value: number) {
    setForm((prev) => ({ ...prev, attributes: { ...prev.attributes, [key]: value } }));
    setSavedAt(null);
  }

  const savingBonus = (ability: keyof Attributes) =>
    abilityModifier(form.attributes[ability]) +
    (form.savingThrowProficiencies.includes(ability) ? form.proficiencyBonus : 0);

  const skillBonus = (skillKey: string, ability: keyof Attributes) =>
    abilityModifier(form.attributes[ability]) +
    (form.skillProficiencies.includes(skillKey) ? form.proficiencyBonus : 0);

  const passivePerception = 10 + skillBonus("perception", "wisdom");

  function updateWeapon(index: number, patch: Partial<CharacterWeapon>) {
    setForm((prev) => ({
      ...prev,
      weapons: prev.weapons.map((weapon, i) => (i === index ? { ...weapon, ...patch } : weapon)),
    }));
    setSavedAt(null);
  }

  function addWeapon() {
    setForm((prev) => ({
      ...prev,
      weapons: [
        ...prev.weapons,
        { weaponName: WEAPONS[0].name, ability: "strength", proficient: true, magicBonus: 0 },
      ],
    }));
  }

  function removeWeapon(index: number) {
    setForm((prev) => ({ ...prev, weapons: prev.weapons.filter((_, i) => i !== index) }));
    setSavedAt(null);
  }

  function updateInventoryItem(index: number, patch: Partial<InventoryItem>) {
    setForm((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
    setSavedAt(null);
  }

  function addInventoryItem() {
    setForm((prev) => ({
      ...prev,
      inventory: [...prev.inventory, { name: "", quantity: 1, weight: 0, category: "", equipped: false }],
    }));
  }

  function removeInventoryItem(index: number) {
    setForm((prev) => ({ ...prev, inventory: prev.inventory.filter((_, i) => i !== index) }));
    setSavedAt(null);
  }

  function updateCantrip(index: number, value: string) {
    setForm((prev) => ({
      ...prev,
      cantrips: prev.cantrips.map((c, i) => (i === index ? value : c)),
    }));
    setSavedAt(null);
  }

  function addCantrip() {
    setForm((prev) => ({ ...prev, cantrips: [...prev.cantrips, ""] }));
  }

  function removeCantrip(index: number) {
    setForm((prev) => ({ ...prev, cantrips: prev.cantrips.filter((_, i) => i !== index) }));
    setSavedAt(null);
  }

  function slotFor(level: number) {
    return form.spellSlots[String(level)] ?? { total: 0, used: 0, spells: [] };
  }

  function slotFrom(prev: CharacterData, level: number) {
    return prev.spellSlots[String(level)] ?? { total: 0, used: 0, spells: [] };
  }

  function updateSlot(level: number, patch: { total?: number; used?: number }) {
    setForm((prev) => ({
      ...prev,
      spellSlots: {
        ...prev.spellSlots,
        [String(level)]: { ...slotFrom(prev, level), ...patch },
      },
    }));
    setSavedAt(null);
  }

  function updateSpellEntry(level: number, index: number, patch: Partial<SpellEntry>) {
    setForm((prev) => {
      const slot = slotFrom(prev, level);
      const spells = slot.spells.map((s, i) => (i === index ? { ...s, ...patch } : s));
      return { ...prev, spellSlots: { ...prev.spellSlots, [String(level)]: { ...slot, spells } } };
    });
    setSavedAt(null);
  }

  function addSpellEntry(level: number) {
    setForm((prev) => {
      const slot = slotFrom(prev, level);
      const spells = [...slot.spells, { name: "", prepared: false }];
      return { ...prev, spellSlots: { ...prev.spellSlots, [String(level)]: { ...slot, spells } } };
    });
  }

  function removeSpellEntry(level: number, index: number) {
    setForm((prev) => {
      const slot = slotFrom(prev, level);
      const spells = slot.spells.filter((_, i) => i !== index);
      return { ...prev, spellSlots: { ...prev.spellSlots, [String(level)]: { ...slot, spells } } };
    });
    setSavedAt(null);
  }

  async function saveCharacter(): Promise<boolean> {
    const { id, ...payload } = form;
    void id;

    const response = await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    return response.ok;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const ok = await saveCharacter();

    setSaving(false);

    if (!ok) {
      setError("Não foi possível salvar a ficha.");
      return;
    }

    setSavedAt(Date.now());
  }

  async function handleAttack(index: number) {
    setAttackingIndex(index);
    setAttackResult(null);

    const saved = await saveCharacter();
    if (!saved) {
      setAttackingIndex(null);
      setAttackResult("Não foi possível salvar a ficha antes de atacar.");
      return;
    }

    const response = await fetch(`/api/characters/${character.id}/attack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weaponIndex: index }),
    });

    setAttackingIndex(null);

    if (!response.ok) {
      setAttackResult("Não foi possível atacar.");
      return;
    }

    const data = await response.json();
    setAttackResult(`Enviado ao chat: ${data.message.content}`);
  }

  async function handleCast(level: number, index: number) {
    const key = `${level}-${index}`;
    setCastingKey(key);
    setCastResult(null);

    const saved = await saveCharacter();
    if (!saved) {
      setCastingKey(null);
      setCastResult("Não foi possível salvar a ficha antes de conjurar.");
      return;
    }

    const response = await fetch(`/api/characters/${character.id}/cast`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level, index }),
    });

    setCastingKey(null);

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setCastResult(
        data?.error === "Sem espaços de magia disponíveis nesse círculo" ? data.error : "Não foi possível conjurar."
      );
      return;
    }

    const data = await response.json();
    setCastResult(`Enviado ao chat: ${data.message.content}`);

    if (level > 0) {
      setForm((prev) => {
        const slot = slotFrom(prev, level);
        return { ...prev, spellSlots: { ...prev.spellSlots, [String(level)]: { ...slot, used: slot.used + 1 } } };
      });
    }
  }

  async function handleRest(kind: "short" | "long") {
    setResting(kind);
    setRestResult(null);

    const saved = await saveCharacter();
    if (!saved) {
      setResting(null);
      setRestResult("Não foi possível salvar a ficha antes do descanso.");
      return;
    }

    const response = await fetch(`/api/characters/${character.id}/rest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, hitDiceSpent: kind === "short" ? restDiceToSpend : undefined }),
    });

    setResting(null);

    if (!response.ok) {
      setRestResult("Não foi possível descansar.");
      return;
    }

    const data = await response.json();
    setRestResult(`Enviado ao chat: ${data.message.content}`);
    setForm((prev) => ({
      ...prev,
      hpCurrent: data.character.hpCurrent,
      hitDiceUsed: data.character.hitDiceUsed,
      spellSlots: data.character.spellSlots,
      deathSaveSuccesses: data.character.deathSaveSuccesses,
      deathSaveFailures: data.character.deathSaveFailures,
    }));
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="tabs">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={`tab ${tab === t ? "tab-active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Principal" && (
        <div className="stack">
          <div className="card">
            <div className="grid-3">
              <div className="field">
                <label htmlFor="class">Classe</label>
                <select className="input" id="class" value={form.class} disabled={readOnly} onChange={(e) => set("class", e.target.value)} required>
                  {!classDefinition && <option value={form.class}>{form.class} (desconhecida)</option>}
                  {CLASSES.map((c) => (
                    <option key={c.key} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="level">Nível</label>
                <input className="input" id="level" type="number" min={1} max={20} value={form.level} disabled={readOnly} onChange={(e) => set("level", Number(e.target.value))} required />
              </div>
              <div className="field">
                <label htmlFor="race">Raça</label>
                <input className="input" id="race" value={form.race ?? ""} disabled={readOnly} onChange={(e) => set("race", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="background">Antecedente</label>
                <input className="input" id="background" value={form.background ?? ""} disabled={readOnly} onChange={(e) => set("background", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="alignment">Alinhamento</label>
                <input className="input" id="alignment" value={form.alignment ?? ""} disabled={readOnly} onChange={(e) => set("alignment", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="experiencePoints">Pontos de experiência</label>
                <input className="input" id="experiencePoints" type="number" min={0} value={form.experiencePoints} disabled={readOnly} onChange={(e) => set("experiencePoints", Number(e.target.value))} />
              </div>
            </div>
          </div>

          <div className="sheet-columns">
            {/* Coluna: atributos, salvaguardas, perícias */}
            <div className="stack">
              <div className="card">
                <div className="row-between" style={{ marginBottom: "0.75rem" }}>
                  <h3 style={{ marginBottom: 0 }}>Inspiração / Proficiência</h3>
                </div>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <label className="checkbox-row">
                    <input type="checkbox" checked={form.inspiration} disabled={readOnly} onChange={(e) => set("inspiration", e.target.checked)} />
                    Inspiração
                  </label>
                  <div className="field" style={{ maxWidth: 110 }}>
                    <label htmlFor="proficiencyBonus">Bônus de prof.</label>
                    <input className="input" id="proficiencyBonus" type="number" min={0} max={10} value={form.proficiencyBonus} disabled={readOnly} onChange={(e) => set("proficiencyBonus", Number(e.target.value))} />
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: "0.75rem" }}>Atributos</h3>
                <div className="grid-3">
                  {ABILITIES.map(({ key, label }) => (
                    <div key={key} className="ability-box">
                      <span className="muted">{label}</span>
                      <span className="ability-mod">{formatModifier(abilityModifier(form.attributes[key]))}</span>
                      <input
                        className="input ability-score-input"
                        type="number"
                        min={1}
                        max={30}
                        value={form.attributes[key]}
                        disabled={readOnly}
                        onChange={(e) => setAttribute(key, Number(e.target.value))}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: "0.5rem" }}>Salvaguardas</h3>
                {ABILITIES.map(({ key, label }) => (
                  <div key={key} className="checkbox-row" style={{ justifyContent: "space-between" }}>
                    <span className="row">
                      <input
                        type="checkbox"
                        checked={form.savingThrowProficiencies.includes(key)}
                        disabled={readOnly}
                        onChange={() => set("savingThrowProficiencies", toggleInArray(form.savingThrowProficiencies, key))}
                      />
                      {label}
                    </span>
                    <span className="skill-mod">{formatModifier(savingBonus(key))}</span>
                  </div>
                ))}
              </div>

              <div className="card">
                <h3 style={{ marginBottom: "0.5rem" }}>Perícias</h3>
                {SKILLS.map(({ key, label, ability }) => (
                  <div key={key} className="checkbox-row" style={{ justifyContent: "space-between" }}>
                    <span className="row">
                      <input
                        type="checkbox"
                        checked={form.skillProficiencies.includes(key)}
                        disabled={readOnly}
                        onChange={() => set("skillProficiencies", toggleInArray(form.skillProficiencies, key))}
                      />
                      {label} <span className="muted">({ABILITIES.find((a) => a.key === ability)?.label.slice(0, 3)})</span>
                    </span>
                    <span className="skill-mod">{formatModifier(skillBonus(key, ability))}</span>
                  </div>
                ))}
              </div>

              <div className="card">
                <div className="stat-box" style={{ marginBottom: "0.75rem" }}>
                  <span className="muted">Sabedoria passiva (Percepção)</span>
                  <span className="stat-value">{passivePerception}</span>
                </div>
                <div className="field">
                  <label htmlFor="otherProficienciesLanguages">Outras proficiências e idiomas</label>
                  <textarea className="input" id="otherProficienciesLanguages" rows={4} value={form.otherProficienciesLanguages ?? ""} disabled={readOnly} onChange={(e) => set("otherProficienciesLanguages", e.target.value)} />
                </div>
              </div>
            </div>

            {/* Coluna: combate */}
            <div className="stack">
              <div className="card">
                <div className="grid-3">
                  <div className="stat-box">
                    <span className="muted">CA</span>
                    <input className="stat-value" type="number" min={1} value={form.armorClass} disabled={readOnly} onChange={(e) => set("armorClass", Number(e.target.value))} />
                  </div>
                  <div className="stat-box">
                    <span className="muted">Iniciativa</span>
                    <input className="stat-value" type="number" value={form.initiativeBonus} disabled={readOnly} onChange={(e) => set("initiativeBonus", Number(e.target.value))} />
                  </div>
                  <div className="stat-box">
                    <span className="muted">Deslocamento</span>
                    <input className="stat-value" type="number" min={0} value={form.speed} disabled={readOnly} onChange={(e) => set("speed", Number(e.target.value))} />
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: "0.5rem" }}>Pontos de vida</h3>
                <div className="grid-3">
                  <div className="field">
                    <label htmlFor="hpMax">Máximo</label>
                    <input className="input" id="hpMax" type="number" min={1} value={form.hpMax} disabled={readOnly} onChange={(e) => set("hpMax", Number(e.target.value))} />
                  </div>
                  <div className="field">
                    <label htmlFor="hpCurrent">Atual</label>
                    <input className="input" id="hpCurrent" type="number" min={0} value={form.hpCurrent} disabled={readOnly} onChange={(e) => set("hpCurrent", Number(e.target.value))} />
                  </div>
                  <div className="field">
                    <label htmlFor="hpTemp">Temporário</label>
                    <input className="input" id="hpTemp" type="number" min={0} value={form.hpTemp} disabled={readOnly} onChange={(e) => set("hpTemp", Number(e.target.value))} />
                  </div>
                </div>
                <div className="grid-2" style={{ marginTop: "0.6rem" }}>
                  <div className="field">
                    <label htmlFor="hitDiceTotal">Dado de vida</label>
                    <input className="input" id="hitDiceTotal" placeholder="ex: 3d8" value={form.hitDiceTotal ?? ""} disabled={readOnly} onChange={(e) => set("hitDiceTotal", e.target.value)} />
                  </div>
                  <div className="field">
                    <label htmlFor="hitDiceUsed">Usados</label>
                    <input className="input" id="hitDiceUsed" type="number" min={0} value={form.hitDiceUsed} disabled={readOnly} onChange={(e) => set("hitDiceUsed", Number(e.target.value))} />
                  </div>
                </div>
                <div style={{ marginTop: "0.75rem" }}>
                  <label className="muted" style={{ display: "block", marginBottom: "0.3rem" }}>
                    Salvaguarda contra morte
                  </label>
                  <div className="row-between">
                    <div className="death-save">
                      <span className="muted">Sucessos</span>
                      {[1, 2, 3].map((n) => (
                        <input
                          key={n}
                          type="checkbox"
                          checked={form.deathSaveSuccesses >= n}
                          disabled={readOnly}
                          onChange={() => set("deathSaveSuccesses", form.deathSaveSuccesses >= n ? n - 1 : n)}
                        />
                      ))}
                    </div>
                    <div className="death-save">
                      <span className="muted">Falhas</span>
                      {[1, 2, 3].map((n) => (
                        <input
                          key={n}
                          type="checkbox"
                          checked={form.deathSaveFailures >= n}
                          disabled={readOnly}
                          onChange={() => set("deathSaveFailures", form.deathSaveFailures >= n ? n - 1 : n)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                {!readOnly && (
                  <div style={{ marginTop: "0.75rem" }}>
                    <div className="divider" />
                    <label className="muted" style={{ display: "block", marginBottom: "0.4rem" }}>
                      Descanso
                    </label>
                    <div className="row-between">
                      <div className="row">
                        <span className="muted">Gastar</span>
                        <input
                          className="input input-sm"
                          type="number"
                          min={0}
                          style={{ width: 60 }}
                          value={restDiceToSpend}
                          onChange={(e) => setRestDiceToSpend(Number(e.target.value))}
                        />
                        <span className="muted">dado(s) de vida</span>
                      </div>
                    </div>
                    <div className="row" style={{ marginTop: "0.5rem" }}>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={resting !== null}
                        onClick={() => handleRest("short")}
                      >
                        {resting === "short" ? "Descansando..." : "Descanso Curto"}
                      </button>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={resting !== null}
                        onClick={() => handleRest("long")}
                      >
                        {resting === "long" ? "Descansando..." : "Descanso Longo"}
                      </button>
                    </div>
                    {restResult && <p className="muted" style={{ marginTop: "0.5rem" }}>{restResult}</p>}
                  </div>
                )}
              </div>

              <div className="card">
                <div className="row-between" style={{ marginBottom: "0.5rem" }}>
                  <h3 style={{ marginBottom: 0 }}>Armas</h3>
                  {!readOnly && (
                    <button type="button" className="button button-secondary button-sm" onClick={addWeapon}>
                      + Arma
                    </button>
                  )}
                </div>
                <div className="stack" style={{ gap: "0.6rem" }}>
                  {form.weapons.map((weapon, index) => {
                    const weaponDef = WEAPONS.find((w) => w.name === weapon.weaponName);
                    const mod = abilityModifier(form.attributes[weapon.ability]);
                    const attackBonus = mod + (weapon.proficient ? form.proficiencyBonus : 0) + weapon.magicBonus;
                    const damageMod = mod + weapon.magicBonus;
                    return (
                      <div key={index} className="panel">
                        <div className="grid-2" style={{ marginBottom: "0.5rem" }}>
                          <div className="field">
                            <label>Arma</label>
                            <select
                              className="input input-sm"
                              value={weapon.weaponName}
                              disabled={readOnly}
                              onChange={(e) => updateWeapon(index, { weaponName: e.target.value })}
                            >
                              {WEAPONS.map((w) => (
                                <option key={w.name} value={w.name}>
                                  {w.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label>Habilidade</label>
                            <select
                              className="input input-sm"
                              value={weapon.ability}
                              disabled={readOnly}
                              onChange={(e) => updateWeapon(index, { ability: e.target.value as "strength" | "dexterity" })}
                            >
                              <option value="strength">Força</option>
                              <option value="dexterity">Destreza</option>
                            </select>
                          </div>
                        </div>
                        <div className="row-between">
                          <label className="checkbox-row">
                            <input
                              type="checkbox"
                              checked={weapon.proficient}
                              disabled={readOnly}
                              onChange={(e) => updateWeapon(index, { proficient: e.target.checked })}
                            />
                            Proficiente
                          </label>
                          <div className="field" style={{ maxWidth: 110 }}>
                            <label>Bônus mágico</label>
                            <input
                              className="input input-sm"
                              type="number"
                              value={weapon.magicBonus}
                              disabled={readOnly}
                              onChange={(e) => updateWeapon(index, { magicBonus: Number(e.target.value) })}
                            />
                          </div>
                        </div>
                        <div className="row-between" style={{ marginTop: "0.5rem" }}>
                          <span className="muted">
                            Ataque {formatModifier(attackBonus)} · Dano {weaponDef?.damage} {formatModifier(damageMod)}{" "}
                            {weaponDef?.damageType}
                          </span>
                          {!readOnly && (
                            <div className="row">
                              <button
                                type="button"
                                className="button button-sm"
                                disabled={attackingIndex === index}
                                onClick={() => handleAttack(index)}
                              >
                                {attackingIndex === index ? "Atacando..." : "Atacar"}
                              </button>
                              <button
                                type="button"
                                className="button button-danger button-sm"
                                onClick={() => removeWeapon(index)}
                              >
                                ×
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {form.weapons.length === 0 && <p className="muted">Nenhuma arma registrada.</p>}
                </div>
                {attackResult && <p className="muted" style={{ marginTop: "0.5rem" }}>{attackResult}</p>}
              </div>

            </div>

            {/* Coluna: características e talentos */}
            <div className="stack">
              <div className="card" style={{ minHeight: 480 }}>
                <h3 style={{ marginBottom: "0.5rem" }}>Características & Talentos</h3>
                <textarea className="input" rows={22} value={form.featuresAndTraits ?? ""} disabled={readOnly} onChange={(e) => set("featuresAndTraits", e.target.value)} />
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "Inventário" && (
        <div className="stack">
          <div className="card">
            <div className="row-between" style={{ marginBottom: "0.5rem" }}>
              <h3 style={{ marginBottom: 0 }}>Inventário</h3>
              {!readOnly && (
                <button type="button" className="button button-secondary button-sm" onClick={addInventoryItem}>
                  + Item
                </button>
              )}
            </div>
            <table className="sheet-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qtd</th>
                  <th>Peso (kg)</th>
                  <th>Categoria</th>
                  <th>Equip.</th>
                  {!readOnly && <th />}
                </tr>
              </thead>
              <tbody>
                {form.inventory.map((item, index) => (
                  <tr key={index}>
                    <td>
                      <input className="input input-sm" value={item.name} disabled={readOnly} onChange={(e) => updateInventoryItem(index, { name: e.target.value })} />
                    </td>
                    <td>
                      <input className="input input-sm" type="number" min={0} style={{ width: 55 }} value={item.quantity} disabled={readOnly} onChange={(e) => updateInventoryItem(index, { quantity: Number(e.target.value) })} />
                    </td>
                    <td>
                      <input className="input input-sm" type="number" min={0} step={0.1} style={{ width: 65 }} value={item.weight} disabled={readOnly} onChange={(e) => updateInventoryItem(index, { weight: Number(e.target.value) })} />
                    </td>
                    <td>
                      <input className="input input-sm" value={item.category} disabled={readOnly} onChange={(e) => updateInventoryItem(index, { category: e.target.value })} />
                    </td>
                    <td>
                      <input type="checkbox" checked={item.equipped} disabled={readOnly} onChange={(e) => updateInventoryItem(index, { equipped: e.target.checked })} />
                    </td>
                    {!readOnly && (
                      <td>
                        <button type="button" className="button button-danger button-sm" onClick={() => removeInventoryItem(index)}>
                          ×
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {form.inventory.length === 0 && <p className="muted" style={{ marginTop: "0.5rem" }}>Nenhum item registrado.</p>}
            <p className="muted" style={{ marginTop: "0.5rem" }}>
              Peso total: {form.inventory.reduce((sum, item) => sum + item.quantity * item.weight, 0).toFixed(1)} kg
            </p>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: "0.5rem" }}>Equipamento</h3>
            <div className="grid-3" style={{ marginBottom: "0.6rem" }}>
              <div className="field">
                <label htmlFor="copperCoins">PC</label>
                <input className="input" id="copperCoins" type="number" min={0} value={form.copperCoins} disabled={readOnly} onChange={(e) => set("copperCoins", Number(e.target.value))} />
              </div>
              <div className="field">
                <label htmlFor="silverCoins">PP</label>
                <input className="input" id="silverCoins" type="number" min={0} value={form.silverCoins} disabled={readOnly} onChange={(e) => set("silverCoins", Number(e.target.value))} />
              </div>
              <div className="field">
                <label htmlFor="electrumCoins">PE</label>
                <input className="input" id="electrumCoins" type="number" min={0} value={form.electrumCoins} disabled={readOnly} onChange={(e) => set("electrumCoins", Number(e.target.value))} />
              </div>
              <div className="field">
                <label htmlFor="goldCoins">PO</label>
                <input className="input" id="goldCoins" type="number" min={0} value={form.goldCoins} disabled={readOnly} onChange={(e) => set("goldCoins", Number(e.target.value))} />
              </div>
              <div className="field">
                <label htmlFor="platinumCoins">PL</label>
                <input className="input" id="platinumCoins" type="number" min={0} value={form.platinumCoins} disabled={readOnly} onChange={(e) => set("platinumCoins", Number(e.target.value))} />
              </div>
            </div>
            <textarea className="input" rows={5} placeholder="Itens, armas, mochila..." value={form.equipment ?? ""} disabled={readOnly} onChange={(e) => set("equipment", e.target.value)} />
          </div>
        </div>
      )}

      {tab === "Personalidade" && (
        <div className="card">
          <div className="grid-2">
            <div className="field">
              <label htmlFor="personalityTraits">Traços de personalidade</label>
              <textarea className="input" id="personalityTraits" rows={5} value={form.personalityTraits ?? ""} disabled={readOnly} onChange={(e) => set("personalityTraits", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="ideals">Ideais</label>
              <textarea className="input" id="ideals" rows={5} value={form.ideals ?? ""} disabled={readOnly} onChange={(e) => set("ideals", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="bonds">Vínculos</label>
              <textarea className="input" id="bonds" rows={5} value={form.bonds ?? ""} disabled={readOnly} onChange={(e) => set("bonds", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="flaws">Fraquezas</label>
              <textarea className="input" id="flaws" rows={5} value={form.flaws ?? ""} disabled={readOnly} onChange={(e) => set("flaws", e.target.value)} />
            </div>
          </div>
          <div className="divider" />
          <div className="field">
            <label htmlFor="alliesOrganizations">Aliados & Organizações</label>
            <textarea className="input" id="alliesOrganizations" rows={4} value={form.alliesOrganizations ?? ""} disabled={readOnly} onChange={(e) => set("alliesOrganizations", e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: "0.85rem" }}>
            <label htmlFor="additionalFeaturesAndTraits">Características e talentos adicionais</label>
            <textarea className="input" id="additionalFeaturesAndTraits" rows={5} value={form.additionalFeaturesAndTraits ?? ""} disabled={readOnly} onChange={(e) => set("additionalFeaturesAndTraits", e.target.value)} />
          </div>
        </div>
      )}

      {tab === "Aparência & História" && (
        <div className="card">
          <div className="grid-3">
            <div className="field">
              <label htmlFor="age">Idade</label>
              <input className="input" id="age" value={form.age ?? ""} disabled={readOnly} onChange={(e) => set("age", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="height">Altura</label>
              <input className="input" id="height" value={form.height ?? ""} disabled={readOnly} onChange={(e) => set("height", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="weight">Peso</label>
              <input className="input" id="weight" value={form.weight ?? ""} disabled={readOnly} onChange={(e) => set("weight", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="eyeColor">Cor dos olhos</label>
              <input className="input" id="eyeColor" value={form.eyeColor ?? ""} disabled={readOnly} onChange={(e) => set("eyeColor", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="skinColor">Cor da pele</label>
              <input className="input" id="skinColor" value={form.skinColor ?? ""} disabled={readOnly} onChange={(e) => set("skinColor", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="hairColor">Cor do cabelo</label>
              <input className="input" id="hairColor" value={form.hairColor ?? ""} disabled={readOnly} onChange={(e) => set("hairColor", e.target.value)} />
            </div>
          </div>
          <div className="divider" />
          <div className="field">
            <label htmlFor="appearance">Aparência do personagem</label>
            <textarea className="input" id="appearance" rows={4} value={form.appearance ?? ""} disabled={readOnly} onChange={(e) => set("appearance", e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: "0.85rem" }}>
            <label htmlFor="backstory">História do personagem</label>
            <textarea className="input" id="backstory" rows={8} value={form.backstory ?? ""} disabled={readOnly} onChange={(e) => set("backstory", e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: "0.85rem" }}>
            <label htmlFor="treasure">Tesouros</label>
            <textarea className="input" id="treasure" rows={4} value={form.treasure ?? ""} disabled={readOnly} onChange={(e) => set("treasure", e.target.value)} />
          </div>
        </div>
      )}

      {tab === "Conjuração" && (
        <div className="stack">
          <div className="card">
            <div className="row-between" style={{ marginBottom: "0.5rem" }}>
              <h3 style={{ marginBottom: 0 }}>Conjuração de {form.class}</h3>
            </div>
            {spellcasting ? (
              <div className="grid-3">
                <div className="stat-box">
                  <span className="muted">Atributo de conjuração</span>
                  <span className="stat-value" style={{ fontSize: "1rem" }}>{spellcasting.abilityLabel}</span>
                </div>
                <div className="stat-box">
                  <span className="muted">CD para evitar suas magias</span>
                  <span className="stat-value">{spellcasting.saveDC}</span>
                </div>
                <div className="stat-box">
                  <span className="muted">Modificador de ataque mágico</span>
                  <span className="stat-value">{formatModifier(spellcasting.attackBonus)}</span>
                </div>
              </div>
            ) : (
              <p className="muted">
                {form.class} não é uma classe conjuradora na base (sem contar arquétipos/subclasses).
              </p>
            )}
          </div>

          <div className="card">
            <div className="row-between" style={{ marginBottom: "0.5rem" }}>
              <h3 style={{ marginBottom: 0 }}>Truques (círculo 0)</h3>
              {!readOnly && (
                <button type="button" className="button button-secondary button-sm" onClick={addCantrip}>
                  + Truque
                </button>
              )}
            </div>
            <div className="stack" style={{ gap: "0.4rem" }}>
              {form.cantrips.map((cantrip, index) => (
                <div key={index} className="row">
                  <select className="input input-sm" value={cantrip} disabled={readOnly} onChange={(e) => updateCantrip(index, e.target.value)}>
                    <option value="">— selecione —</option>
                    {(spellOptions[0] ?? []).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                    {cantrip && !(spellOptions[0] ?? []).includes(cantrip) && <option value={cantrip}>{cantrip}</option>}
                  </select>
                  {!readOnly && (
                    <>
                      <button
                        type="button"
                        className="button button-sm"
                        disabled={!cantrip.trim() || castingKey === `0-${index}`}
                        onClick={() => handleCast(0, index)}
                      >
                        {castingKey === `0-${index}` ? "..." : "Conjurar"}
                      </button>
                      <button type="button" className="button button-danger button-sm" onClick={() => removeCantrip(index)}>
                        ×
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
            {castResult && <p className="muted" style={{ marginTop: "0.5rem" }}>{castResult}</p>}
          </div>

          <div className="sheet-columns">
            {SPELL_LEVELS.map((level) => {
              const slot = slotFor(level);
              return (
                <div className="card" key={level}>
                  <div className="row-between" style={{ marginBottom: "0.5rem" }}>
                    <h3 style={{ marginBottom: 0 }}>Círculo {level}</h3>
                    {!readOnly && (
                      <button type="button" className="button button-secondary button-sm" onClick={() => addSpellEntry(level)}>
                        + Magia
                      </button>
                    )}
                  </div>
                  <div className="grid-2" style={{ marginBottom: "0.5rem" }}>
                    <div className="field">
                      <label>Espaços totais</label>
                      <input className="input input-sm" type="number" min={0} value={slot.total} disabled={readOnly} onChange={(e) => updateSlot(level, { total: Number(e.target.value) })} />
                    </div>
                    <div className="field">
                      <label>Usados</label>
                      <input className="input input-sm" type="number" min={0} value={slot.used} disabled={readOnly} onChange={(e) => updateSlot(level, { used: Number(e.target.value) })} />
                    </div>
                  </div>
                  <div className="stack" style={{ gap: "0.35rem" }}>
                    {slot.spells.map((spell, index) => {
                      const key = `${level}-${index}`;
                      const noSlotsLeft = slot.used >= slot.total;
                      return (
                        <div key={index} className="row">
                          <input
                            type="checkbox"
                            checked={spell.prepared}
                            disabled={readOnly}
                            onChange={(e) => updateSpellEntry(level, index, { prepared: e.target.checked })}
                          />
                          <select
                            className="input input-sm"
                            value={spell.name}
                            disabled={readOnly}
                            onChange={(e) => updateSpellEntry(level, index, { name: e.target.value })}
                          >
                            <option value="">— selecione —</option>
                            {(spellOptions[level] ?? []).map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                            {spell.name && !(spellOptions[level] ?? []).includes(spell.name) && (
                              <option value={spell.name}>{spell.name}</option>
                            )}
                          </select>
                          {!readOnly && (
                            <>
                              <button
                                type="button"
                                className="button button-sm"
                                disabled={!spell.name.trim() || noSlotsLeft || castingKey === key}
                                title={noSlotsLeft ? "Sem espaços disponíveis" : undefined}
                                onClick={() => handleCast(level, index)}
                              >
                                {castingKey === key ? "..." : "Conjurar"}
                              </button>
                              <button type="button" className="button button-danger button-sm" onClick={() => removeSpellEntry(level, index)}>
                                ×
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {error && <p className="error" style={{ marginTop: "1rem" }}>{error}</p>}
      {!readOnly && (
        <div className="row" style={{ marginTop: "1.25rem" }}>
          <button className="button" type="submit" disabled={saving}>
            {saving ? "Salvando..." : "Salvar ficha"}
          </button>
          {savedAt && <span className="muted">Salvo.</span>}
        </div>
      )}
    </form>
  );
}
