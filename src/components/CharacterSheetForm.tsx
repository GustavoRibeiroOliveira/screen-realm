"use client";

import { useState, type FormEvent } from "react";
import {
  ABILITIES,
  SKILLS,
  SPELL_LEVELS,
  abilityModifier,
  formatModifier,
  type Attack,
  type Attributes,
  type SpellEntry,
  type SpellSlots,
} from "@/lib/dnd";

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

  attacks: Attack[];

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

  spellcastingClass: string | null;
  spellcastingAbility: string | null;
  spellSaveDC: number | null;
  spellAttackBonus: number | null;
  cantrips: string[];
  spellSlots: SpellSlots;
};

const TABS = ["Principal", "Personalidade", "Aparência & História", "Conjuração"] as const;
type Tab = (typeof TABS)[number];

function toggleInArray(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function CharacterSheetForm({
  character,
  readOnly,
}: {
  character: CharacterData;
  readOnly: boolean;
}) {
  const [form, setForm] = useState(character);
  const [tab, setTab] = useState<Tab>("Principal");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  function updateAttack(index: number, patch: Partial<Attack>) {
    setForm((prev) => ({
      ...prev,
      attacks: prev.attacks.map((attack, i) => (i === index ? { ...attack, ...patch } : attack)),
    }));
    setSavedAt(null);
  }

  function addAttack() {
    setForm((prev) => ({
      ...prev,
      attacks: [...prev.attacks, { name: "", attackBonus: "", damage: "" }],
    }));
  }

  function removeAttack(index: number) {
    setForm((prev) => ({ ...prev, attacks: prev.attacks.filter((_, i) => i !== index) }));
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const { id, ...payload } = form;
    void id;

    const response = await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setSaving(false);

    if (!response.ok) {
      setError("Não foi possível salvar a ficha.");
      return;
    }

    setSavedAt(Date.now());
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
                <input className="input" id="class" value={form.class} disabled={readOnly} onChange={(e) => set("class", e.target.value)} required />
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
              </div>

              <div className="card">
                <div className="row-between" style={{ marginBottom: "0.5rem" }}>
                  <h3 style={{ marginBottom: 0 }}>Ataques</h3>
                  {!readOnly && (
                    <button type="button" className="button button-secondary button-sm" onClick={addAttack}>
                      + Ataque
                    </button>
                  )}
                </div>
                <table className="sheet-table">
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th>Bônus</th>
                      <th>Dano/Tipo</th>
                      {!readOnly && <th />}
                    </tr>
                  </thead>
                  <tbody>
                    {form.attacks.map((attack, index) => (
                      <tr key={index}>
                        <td>
                          <input className="input input-sm" value={attack.name} disabled={readOnly} onChange={(e) => updateAttack(index, { name: e.target.value })} />
                        </td>
                        <td>
                          <input className="input input-sm" value={attack.attackBonus} disabled={readOnly} onChange={(e) => updateAttack(index, { attackBonus: e.target.value })} />
                        </td>
                        <td>
                          <input className="input input-sm" value={attack.damage} disabled={readOnly} onChange={(e) => updateAttack(index, { damage: e.target.value })} />
                        </td>
                        {!readOnly && (
                          <td>
                            <button type="button" className="button button-danger button-sm" onClick={() => removeAttack(index)}>
                              ×
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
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
            <div className="grid-2">
              <div className="field">
                <label htmlFor="spellcastingClass">Classe conjuradora</label>
                <input className="input" id="spellcastingClass" value={form.spellcastingClass ?? ""} disabled={readOnly} onChange={(e) => set("spellcastingClass", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="spellcastingAbility">Atributo de conjuração</label>
                <select className="input" id="spellcastingAbility" value={form.spellcastingAbility ?? ""} disabled={readOnly} onChange={(e) => set("spellcastingAbility", e.target.value)}>
                  <option value="">—</option>
                  {ABILITIES.map(({ key, label }) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="spellSaveDC">CD para evitar suas magias</label>
                <input className="input" id="spellSaveDC" type="number" value={form.spellSaveDC ?? ""} disabled={readOnly} onChange={(e) => set("spellSaveDC", e.target.value ? Number(e.target.value) : null)} />
              </div>
              <div className="field">
                <label htmlFor="spellAttackBonus">Modificador de ataque mágico</label>
                <input className="input" id="spellAttackBonus" type="number" value={form.spellAttackBonus ?? ""} disabled={readOnly} onChange={(e) => set("spellAttackBonus", e.target.value ? Number(e.target.value) : null)} />
              </div>
            </div>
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
                  <input className="input input-sm" value={cantrip} disabled={readOnly} onChange={(e) => updateCantrip(index, e.target.value)} />
                  {!readOnly && (
                    <button type="button" className="button button-danger button-sm" onClick={() => removeCantrip(index)}>
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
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
                    {slot.spells.map((spell, index) => (
                      <div key={index} className="row">
                        <input
                          type="checkbox"
                          checked={spell.prepared}
                          disabled={readOnly}
                          onChange={(e) => updateSpellEntry(level, index, { prepared: e.target.checked })}
                        />
                        <input
                          className="input input-sm"
                          value={spell.name}
                          disabled={readOnly}
                          onChange={(e) => updateSpellEntry(level, index, { name: e.target.value })}
                        />
                        {!readOnly && (
                          <button type="button" className="button button-danger button-sm" onClick={() => removeSpellEntry(level, index)}>
                            ×
                          </button>
                        )}
                      </div>
                    ))}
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
