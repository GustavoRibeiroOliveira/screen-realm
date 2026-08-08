"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ABILITIES,
  ALIGNMENTS,
  LANGUAGES,
  SKILLS,
  SPELL_LEVELS,
  abilityModifier,
  formatModifier,
  proficiencyBonusForLevel,
  type Attributes,
  type CharacterWeapon,
  type InventoryItem,
  type SpellEntry,
  type SpellSlots,
} from "@/lib/dnd";
import { WEAPONS } from "@/data/dnd5e/weapons";
import { CLASSES, FIGHTING_STYLES } from "@/data/dnd5e/classes";
import { RACES } from "@/data/dnd5e/races";
import { BACKGROUNDS } from "@/data/dnd5e/backgrounds";
import { getSubclassByKey, getSubclassesForClass } from "@/data/dnd5e";
import { getSpellcastingInfo } from "@/lib/spellcasting";
import { computeArmorClass } from "@/lib/armorClass";
import { ARMORS, getArmorByName } from "@/data/dnd5e/armor";
import {
  allGrantedSpellsUpToLevel,
  buildFeaturesAndTraitsText,
  featuresGainedAtLevel,
  getCantripQuota,
  getKnownSpellQuota,
  hasArmorProficiencyPenalty,
  isProficientWithWeapon,
  needsAbilityScoreImprovement,
  needsExpertiseChoice,
  needsFightingStyleChoice,
  needsSubclassChoice,
  subclassFeaturesGainedAtLevel,
} from "@/lib/classProgression";
import { SpellHelp } from "@/components/SpellHelp";
import { COIN_VALUES_IN_COPPER } from "@/lib/currency";
import { ImageLightbox } from "@/components/ImageLightbox";

const AUTOSAVE_DELAY_MS = 900;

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
  languages: string[];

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

  equippedArmorName: string | null;
  hasShieldEquipped: boolean;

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
  fightingStyle: string | null;
  subclass: string | null;
  expertiseSkills: string[];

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
  isMaster,
  initialTab,
}: {
  character: CharacterData;
  readOnly: boolean;
  isMaster: boolean;
  initialTab?: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState(character);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(isTab(initialTab) ? initialTab : "Principal");
  const [spellOptions, setSpellOptions] = useState<Record<number, string[]>>({});
  const [spellOptionsClass, setSpellOptionsClass] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "pending" | "saving" | "saved" | "error">("idle");

  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const [levelUpFightingStyle, setLevelUpFightingStyle] = useState("");
  const [asiMode, setAsiMode] = useState<"single" | "double">("single");
  const [asiAbility1, setAsiAbility1] = useState<keyof Attributes>("strength");
  const [asiAbility2, setAsiAbility2] = useState<keyof Attributes>("dexterity");
  const [levelUpSubclass, setLevelUpSubclass] = useState("");
  const [levelUpExpertise, setLevelUpExpertise] = useState<string[]>([]);
  const [levelUpNewCantrips, setLevelUpNewCantrips] = useState<string[]>([]);
  const [levelUpNewSpells, setLevelUpNewSpells] = useState<string[]>([]);
  const [levelUpError, setLevelUpError] = useState<string | null>(null);
  const [levelUpSubmitting, setLevelUpSubmitting] = useState(false);

  // Campos de "build" (classe, raça, atributos, proficiências...) não mudam durante o jogo -
  // só o mestre pode corrigi-los depois de criados. O jogador edita só o que é dinâmico.
  const locked = readOnly || !isMaster;

  const classDefinition = CLASSES.find((c) => c.name === form.class);
  // Bônus de proficiência é sempre derivado do nível - nunca editável, nunca desincroniza.
  const proficiencyBonus = proficiencyBonusForLevel(form.level);
  const spellcasting = getSpellcastingInfo(form.class, form.attributes, proficiencyBonus);
  const race = RACES.find((r) => r.name === form.race);
  const background = BACKGROUNDS.find((b) => b.name === form.background);
  const initiativeBonus = abilityModifier(form.attributes.dexterity);
  const armorClass = computeArmorClass(form.attributes.dexterity, form.equippedArmorName, form.hasShieldEquipped);
  const equippedArmorDef = form.equippedArmorName ? getArmorByName(form.equippedArmorName) : undefined;
  const armorProficiencyPenalty = hasArmorProficiencyPenalty(
    classDefinition,
    equippedArmorDef?.category ?? null,
    form.hasShieldEquipped
  );
  const totalCopperValue = (
    ["copperCoins", "silverCoins", "electrumCoins", "goldCoins", "platinumCoins"] as const
  ).reduce((sum, key) => sum + form[key] * COIN_VALUES_IN_COPPER[key], 0);

  const subclass = form.subclass ? getSubclassByKey(form.subclass) : undefined;
  const grantedSpellNames = allGrantedSpellsUpToLevel(subclass, form.level).map((name) => name.toLowerCase());

  const preparedSpellQuota = getKnownSpellQuota(classDefinition, form.level, form.attributes);
  const preparedSpellCount = Object.values(form.spellSlots).reduce(
    (sum, slot) =>
      sum +
      (slot?.spells.filter((s) => s.prepared && s.name.trim() && !grantedSpellNames.includes(s.name.toLowerCase()))
        .length ?? 0),
    0
  );
  const expertiseSkillLabels = form.expertiseSkills.map((key) => SKILLS.find((s) => s.key === key)?.label ?? key);

  const featuresAndTraitsText = buildFeaturesAndTraitsText({
    classDefinition,
    level: form.level,
    race,
    background,
    fightingStyleName: form.fightingStyle
      ? FIGHTING_STYLES.find((s) => s.key === form.fightingStyle)?.name
      : undefined,
    subclass,
    expertiseSkillLabels,
  });

  const nextLevel = form.level + 1;
  const nextLevelFeatures = [
    ...featuresGainedAtLevel(classDefinition, nextLevel),
    ...subclassFeaturesGainedAtLevel(subclass, nextLevel),
  ];
  const levelUpNeedsFightingStyle = needsFightingStyleChoice(classDefinition, nextLevel) && !form.fightingStyle;
  const levelUpNeedsAsi = needsAbilityScoreImprovement(classDefinition, nextLevel);
  const levelUpNeedsSubclass = needsSubclassChoice(classDefinition, nextLevel) && !form.subclass;
  const levelUpNeedsExpertise = needsExpertiseChoice(classDefinition, nextLevel);
  const fightingStyleChoices = classDefinition?.fightingStyleOptions
    ? FIGHTING_STYLES.filter((s) => classDefinition.fightingStyleOptions!.includes(s.key))
    : [];
  const subclassChoices = classDefinition ? getSubclassesForClass(classDefinition.key) : [];
  const expertiseQuota = needsExpertiseChoice(classDefinition, nextLevel) ? 2 : 0;
  const expertiseChoiceOptions = form.skillProficiencies.filter((key) => !form.expertiseSkills.includes(key));

  const cantripQuotaDelta = getCantripQuota(classDefinition, nextLevel) - getCantripQuota(classDefinition, form.level);
  const spellQuotaDelta =
    getKnownSpellQuota(classDefinition, nextLevel, form.attributes) - getKnownSpellQuota(classDefinition, form.level, form.attributes);
  const levelUpNewSpellsReady =
    (cantripQuotaDelta <= 0 || levelUpNewCantrips.filter(Boolean).length === cantripQuotaDelta) &&
    (spellQuotaDelta <= 0 || levelUpNewSpells.filter(Boolean).length === spellQuotaDelta);

  async function handleLevelUp() {
    if (levelUpNeedsFightingStyle && !levelUpFightingStyle) {
      setLevelUpError("Escolha um Estilo de Luta.");
      return;
    }
    if (levelUpNeedsSubclass && !levelUpSubclass) {
      setLevelUpError("Escolha uma subclasse.");
      return;
    }
    if (levelUpNeedsExpertise && levelUpExpertise.filter(Boolean).length !== expertiseQuota) {
      setLevelUpError(`Escolha ${expertiseQuota} perícias para Especialização.`);
      return;
    }
    if (asiMode === "double" && asiAbility1 === asiAbility2) {
      setLevelUpError("Escolha dois atributos diferentes.");
      return;
    }
    if (!levelUpNewSpellsReady) {
      setLevelUpError("Escolha todas as novas magias/truques antes de confirmar.");
      return;
    }

    setLevelUpSubmitting(true);
    setLevelUpError(null);

    const abilityIncreases = levelUpNeedsAsi
      ? asiMode === "single"
        ? [{ ability: asiAbility1, amount: 2 }]
        : [{ ability: asiAbility1, amount: 1 }, { ability: asiAbility2, amount: 1 }]
      : undefined;

    try {
      const response = await fetch(`/api/characters/${character.id}/level-up`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fightingStyle: levelUpNeedsFightingStyle ? levelUpFightingStyle : undefined,
          abilityIncreases,
          subclass: levelUpNeedsSubclass ? levelUpSubclass : undefined,
          expertiseSkills: levelUpNeedsExpertise ? levelUpExpertise.filter(Boolean) : undefined,
          newCantrips: cantripQuotaDelta > 0 ? levelUpNewCantrips.filter(Boolean) : undefined,
          newSpells: spellQuotaDelta > 0 ? levelUpNewSpells.filter(Boolean) : undefined,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setLevelUpError(data?.error ?? "Não foi possível subir de nível.");
        setLevelUpSubmitting(false);
        return;
      }

      const { character: updated } = await response.json();
      setForm(updated);
      setSaveState("idle");
      setLevelUpOpen(false);
      setLevelUpSubclass("");
      setLevelUpExpertise([]);
      setLevelUpNewCantrips([]);
      setLevelUpNewSpells([]);
      setLevelUpFightingStyle("");
      setAsiMode("single");
      router.refresh();
    } catch {
      setLevelUpError("Não foi possível subir de nível.");
    } finally {
      setLevelUpSubmitting(false);
    }
  }

  useEffect(() => {
    if (tab !== "Conjuração" && !levelUpOpen) return;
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
  }, [tab, levelUpOpen, form.class, spellOptionsClass, classDefinition]);

  function set<K extends keyof CharacterData>(key: K, value: CharacterData[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaveState("pending");
  }

  function setAttribute(key: keyof Attributes, value: number) {
    setForm((prev) => ({ ...prev, attributes: { ...prev.attributes, [key]: value } }));
    setSaveState("pending");
  }

  const savingBonus = (ability: keyof Attributes) =>
    abilityModifier(form.attributes[ability]) + (form.savingThrowProficiencies.includes(ability) ? proficiencyBonus : 0);

  const skillBonus = (skillKey: string, ability: keyof Attributes) =>
    abilityModifier(form.attributes[ability]) + (form.skillProficiencies.includes(skillKey) ? proficiencyBonus : 0);

  const passivePerception = 10 + skillBonus("perception", "wisdom");

  function updateWeapon(index: number, patch: Partial<CharacterWeapon>) {
    setForm((prev) => ({
      ...prev,
      weapons: prev.weapons.map((weapon, i) => (i === index ? { ...weapon, ...patch } : weapon)),
    }));
    setSaveState("pending");
  }

  function addWeapon() {
    setForm((prev) => ({
      ...prev,
      weapons: [
        ...prev.weapons,
        { weaponName: WEAPONS[0].name, ability: "strength", magicBonus: 0 },
      ],
    }));
    setSaveState("pending");
  }

  function removeWeapon(index: number) {
    setForm((prev) => ({ ...prev, weapons: prev.weapons.filter((_, i) => i !== index) }));
    setSaveState("pending");
  }

  function updateInventoryItem(index: number, patch: Partial<InventoryItem>) {
    setForm((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
    setSaveState("pending");
  }

  function addInventoryItem() {
    setForm((prev) => ({
      ...prev,
      inventory: [...prev.inventory, { name: "", quantity: 1, weight: 0, category: "" }],
    }));
    setSaveState("pending");
  }

  function removeInventoryItem(index: number) {
    setForm((prev) => ({ ...prev, inventory: prev.inventory.filter((_, i) => i !== index) }));
    setSaveState("pending");
  }

  function updateCantrip(index: number, value: string) {
    setForm((prev) => ({
      ...prev,
      cantrips: prev.cantrips.map((c, i) => (i === index ? value : c)),
    }));
    setSaveState("pending");
  }

  function addCantrip() {
    setForm((prev) => ({ ...prev, cantrips: [...prev.cantrips, ""] }));
    setSaveState("pending");
  }

  function removeCantrip(index: number) {
    setForm((prev) => ({ ...prev, cantrips: prev.cantrips.filter((_, i) => i !== index) }));
    setSaveState("pending");
  }

  function updateLanguage(index: number, value: string) {
    setForm((prev) => ({ ...prev, languages: prev.languages.map((l, i) => (i === index ? value : l)) }));
    setSaveState("pending");
  }

  function addLanguage() {
    setForm((prev) => ({ ...prev, languages: [...prev.languages, ""] }));
    setSaveState("pending");
  }

  function removeLanguage(index: number) {
    setForm((prev) => ({ ...prev, languages: prev.languages.filter((_, i) => i !== index) }));
    setSaveState("pending");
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
    setSaveState("pending");
  }

  function updateSpellEntry(level: number, index: number, patch: Partial<SpellEntry>) {
    setForm((prev) => {
      const slot = slotFrom(prev, level);
      const spells = slot.spells.map((s, i) => (i === index ? { ...s, ...patch } : s));
      return { ...prev, spellSlots: { ...prev.spellSlots, [String(level)]: { ...slot, spells } } };
    });
    setSaveState("pending");
  }

  function addSpellEntry(level: number) {
    setForm((prev) => {
      const slot = slotFrom(prev, level);
      const spells = [...slot.spells, { name: "", prepared: false }];
      return { ...prev, spellSlots: { ...prev.spellSlots, [String(level)]: { ...slot, spells } } };
    });
    setSaveState("pending");
  }

  function removeSpellEntry(level: number, index: number) {
    setForm((prev) => {
      const slot = slotFrom(prev, level);
      const spells = slot.spells.filter((_, i) => i !== index);
      return { ...prev, spellSlots: { ...prev.spellSlots, [String(level)]: { ...slot, spells } } };
    });
    setSaveState("pending");
  }

  // Autosave: qualquer alteração marca o formulário como "pending" (ver os `setSaveState`
  // espalhados nos handlers acima) e este efeito salva sozinho, sem precisar de um botão.
  useEffect(() => {
    if (readOnly || saveState !== "pending") return;

    const timeout = setTimeout(async () => {
      setSaveState("saving");
      const { id, ...payload } = form;
      void id;
      payload.proficiencyBonus = proficiencyBonus;

      try {
        const response = await fetch(`/api/characters/${character.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        setSaveState(response.ok ? "saved" : "error");
      } catch {
        setSaveState("error");
      }
    }, AUTOSAVE_DELAY_MS);

    return () => clearTimeout(timeout);
  }, [form, saveState, readOnly, character.id, proficiencyBonus]);

  useEffect(() => {
    if (saveState !== "error") return;
    const retry = setTimeout(() => setSaveState("pending"), 4000);
    return () => clearTimeout(retry);
  }, [saveState]);

  return (
    <div>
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
                <select className="input" id="class" value={form.class} disabled={locked} onChange={(e) => set("class", e.target.value)} required>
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
                <div className="row" style={{ alignItems: "center", gap: "0.5rem" }}>
                  <input className="input" id="level" type="number" value={form.level} disabled readOnly />
                  {!locked && form.level < 20 && (
                    <button type="button" className="button button-secondary button-sm" onClick={() => setLevelUpOpen((v) => !v)}>
                      Subir de nível
                    </button>
                  )}
                </div>
              </div>
              <div className="field">
                <label htmlFor="race">Raça</label>
                <select className="input" id="race" value={form.race ?? ""} disabled={locked} onChange={(e) => set("race", e.target.value)}>
                  <option value="">-</option>
                  {race == null && form.race && <option value={form.race}>{form.race} (desconhecida)</option>}
                  {RACES.map((r) => (
                    <option key={r.key} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="background">Antecedente</label>
                <select
                  className="input"
                  id="background"
                  value={form.background ?? ""}
                  disabled={locked}
                  onChange={(e) => set("background", e.target.value)}
                >
                  <option value="">-</option>
                  {background == null && form.background && <option value={form.background}>{form.background} (desconhecido)</option>}
                  {BACKGROUNDS.map((b) => (
                    <option key={b.key} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="alignment">Alinhamento</label>
                <select className="input" id="alignment" value={form.alignment ?? ""} disabled={locked} onChange={(e) => set("alignment", e.target.value)}>
                  <option value="">-</option>
                  {ALIGNMENTS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="experiencePoints">Pontos de experiência</label>
                <input className="input" id="experiencePoints" type="number" min={0} value={form.experiencePoints} disabled={readOnly} onChange={(e) => set("experiencePoints", Number(e.target.value))} />
              </div>
            </div>
            {(race || background) && (
              <div className="panel" style={{ marginTop: "0.75rem", fontSize: "0.85rem" }}>
                {race && (
                  <div>
                    <strong>{race.name}</strong> - {race.size}, deslocamento {race.speed} m, {race.languages.join(", ")}
                    <br />
                    <span className="muted">
                      Bônus racial:{" "}
                      {Object.entries(race.abilityBonuses)
                        .map(([key, value]) => {
                          const ability = ABILITIES.find((a) => a.key === key);
                          return `${ability?.label ?? key} ${formatModifier(value)}`;
                        })
                        .join(", ")}
                      {" · "}Traços: {race.traits.map((t) => t.name).join(", ")}
                    </span>
                  </div>
                )}
                {background && (
                  <div style={{ marginTop: race ? "0.5rem" : 0 }}>
                    <strong>{background.name}</strong> - {background.summary}
                    <br />
                    <span className="muted">
                      Perícias: {background.skillProficiencies} · Característica: {background.featureName}
                    </span>
                  </div>
                )}
              </div>
            )}

            {levelUpOpen && (
              <div className="panel" style={{ marginTop: "0.75rem" }}>
                <h4 style={{ marginBottom: "0.4rem" }}>
                  Subir para o nível {nextLevel} ({classDefinition?.name})
                </h4>
                {nextLevelFeatures.length > 0 && (
                  <p className="muted" style={{ fontSize: "0.85rem" }}>
                    Novas características: {nextLevelFeatures.join(", ")}
                  </p>
                )}

                {levelUpNeedsFightingStyle && (
                  <div className="field" style={{ marginTop: "0.5rem" }}>
                    <label>Escolha um Estilo de Luta</label>
                    <select
                      className="input input-sm"
                      value={levelUpFightingStyle}
                      onChange={(e) => setLevelUpFightingStyle(e.target.value)}
                    >
                      <option value="">- selecione -</option>
                      {fightingStyleChoices.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    {levelUpFightingStyle && (
                      <p className="muted" style={{ fontSize: "0.8rem", marginTop: "0.3rem" }}>
                        {fightingStyleChoices.find((s) => s.key === levelUpFightingStyle)?.description}
                      </p>
                    )}
                  </div>
                )}

                {levelUpNeedsAsi && (
                  <div className="field" style={{ marginTop: "0.5rem" }}>
                    <label>Incremento no Valor de Habilidade</label>
                    <div className="row" style={{ gap: "0.5rem", marginBottom: "0.4rem" }}>
                      <label className="checkbox-row">
                        <input type="radio" checked={asiMode === "single"} onChange={() => setAsiMode("single")} />
                        +2 em um atributo
                      </label>
                      <label className="checkbox-row">
                        <input type="radio" checked={asiMode === "double"} onChange={() => setAsiMode("double")} />
                        +1 em dois atributos
                      </label>
                    </div>
                    <div className="row" style={{ gap: "0.5rem" }}>
                      <select className="input input-sm" value={asiAbility1} onChange={(e) => setAsiAbility1(e.target.value as keyof Attributes)}>
                        {ABILITIES.map((a) => (
                          <option key={a.key} value={a.key}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                      {asiMode === "double" && (
                        <select className="input input-sm" value={asiAbility2} onChange={(e) => setAsiAbility2(e.target.value as keyof Attributes)}>
                          {ABILITIES.map((a) => (
                            <option key={a.key} value={a.key}>
                              {a.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                )}

                {levelUpNeedsSubclass && (
                  <div className="field" style={{ marginTop: "0.5rem" }}>
                    <label>{classDefinition?.name === "Clérigo" ? "Escolha um Domínio Divino" : "Escolha uma Subclasse"}</label>
                    <select className="input input-sm" value={levelUpSubclass} onChange={(e) => setLevelUpSubclass(e.target.value)}>
                      <option value="">- selecione -</option>
                      {subclassChoices.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {levelUpNeedsExpertise && (
                  <div className="field" style={{ marginTop: "0.5rem" }}>
                    <label>Especialização (bônus de proficiência dobrado em {expertiseQuota} perícias)</label>
                    {expertiseChoiceOptions.length < expertiseQuota ? (
                      <p className="error">Sem perícias proficientes suficientes para escolher.</p>
                    ) : (
                      <div className="row" style={{ gap: "0.5rem" }}>
                        {Array.from({ length: expertiseQuota }, (_, index) => (
                          <select
                            key={index}
                            className="input input-sm"
                            value={levelUpExpertise[index] ?? ""}
                            onChange={(e) =>
                              setLevelUpExpertise((prev) => {
                                const next = [...prev];
                                next[index] = e.target.value;
                                return next;
                              })
                            }
                          >
                            <option value="">- selecione -</option>
                            {expertiseChoiceOptions
                              .filter((key) => !levelUpExpertise.includes(key) || levelUpExpertise[index] === key)
                              .map((key) => (
                                <option key={key} value={key}>
                                  {SKILLS.find((s) => s.key === key)?.label ?? key}
                                </option>
                              ))}
                          </select>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {cantripQuotaDelta > 0 && (
                  <div className="field" style={{ marginTop: "0.5rem" }}>
                    <label>Novos truques (escolha {cantripQuotaDelta})</label>
                    <div className="stack" style={{ gap: "0.4rem" }}>
                      {Array.from({ length: cantripQuotaDelta }, (_, index) => (
                        <select
                          key={index}
                          className="input input-sm"
                          value={levelUpNewCantrips[index] ?? ""}
                          onChange={(e) =>
                            setLevelUpNewCantrips((prev) => {
                              const next = [...prev];
                              next[index] = e.target.value;
                              return next;
                            })
                          }
                        >
                          <option value="">- selecione -</option>
                          {(spellOptions[0] ?? [])
                            .filter((name) => !form.cantrips.includes(name))
                            .filter((name) => !levelUpNewCantrips.includes(name) || levelUpNewCantrips[index] === name)
                            .map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                        </select>
                      ))}
                    </div>
                  </div>
                )}

                {spellQuotaDelta > 0 && (
                  <div className="field" style={{ marginTop: "0.5rem" }}>
                    <label>Novas magias (escolha {spellQuotaDelta}, de qualquer nível já conjurável)</label>
                    <div className="stack" style={{ gap: "0.4rem" }}>
                      {Array.from({ length: spellQuotaDelta }, (_, index) => {
                        const maxCastableLevel = classDefinition?.spellSlotProgression
                          ?.find((r) => r.level === nextLevel)
                          ?.slots.reduce((max, total, i) => (total > 0 ? i + 1 : max), 0) ?? 0;
                        const knownSpellNames = Object.values(form.spellSlots).flatMap((slot) => slot?.spells.map((s) => s.name) ?? []);
                        const options = Array.from({ length: maxCastableLevel }, (_, lvl) => spellOptions[lvl + 1] ?? []).flat();
                        return (
                          <select
                            key={index}
                            className="input input-sm"
                            value={levelUpNewSpells[index] ?? ""}
                            onChange={(e) =>
                              setLevelUpNewSpells((prev) => {
                                const next = [...prev];
                                next[index] = e.target.value;
                                return next;
                              })
                            }
                          >
                            <option value="">- selecione -</option>
                            {options
                              .filter((name) => !knownSpellNames.includes(name))
                              .filter((name) => !levelUpNewSpells.includes(name) || levelUpNewSpells[index] === name)
                              .map((name) => (
                                <option key={name} value={name}>
                                  {name}
                                </option>
                              ))}
                          </select>
                        );
                      })}
                    </div>
                  </div>
                )}

                {levelUpError && <p className="error" style={{ marginTop: "0.5rem" }}>{levelUpError}</p>}

                <div className="row" style={{ gap: "0.5rem", marginTop: "0.75rem" }}>
                  <button type="button" className="button button-sm" disabled={levelUpSubmitting} onClick={handleLevelUp}>
                    {levelUpSubmitting ? "Subindo..." : "Confirmar"}
                  </button>
                  <button type="button" className="button button-secondary button-sm" onClick={() => setLevelUpOpen(false)}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}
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
                  <div className="stat-box" style={{ maxWidth: 110 }}>
                    <span className="muted">Bônus de prof.</span>
                    <span className="stat-value">{formatModifier(proficiencyBonus)}</span>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="row-between" style={{ marginBottom: "0.75rem" }}>
                  <h3 style={{ marginBottom: 0 }}>Atributos</h3>
                </div>
                <div className="grid-3">
                  {ABILITIES.map(({ key, label }) => (
                    <div key={key} className="ability-box">
                      <span className="muted">{label}</span>
                      <span className="ability-mod">{formatModifier(abilityModifier(form.attributes[key]))}</span>
                      {locked ? (
                        <span className="stat-value">{form.attributes[key]}</span>
                      ) : (
                        <input
                          className="input ability-score-input"
                          type="number"
                          min={1}
                          max={30}
                          value={form.attributes[key]}
                          onChange={(e) => setAttribute(key, Number(e.target.value))}
                        />
                      )}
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
                        disabled={locked}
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
                        disabled={locked}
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
              </div>

              <div className="card">
                <h3 style={{ marginBottom: "0.5rem" }}>Proficiências e Idiomas</h3>
                {classDefinition && (
                  <p className="muted" style={{ fontSize: "0.85rem", marginBottom: "0.75rem" }}>
                    Armaduras e armas ({form.class}): {classDefinition.armorAndWeaponProficiencies}
                    {form.fightingStyle && (
                      <>
                        {" · "}Estilo de Luta: {FIGHTING_STYLES.find((s) => s.key === form.fightingStyle)?.name}
                      </>
                    )}
                  </p>
                )}
                <div className="field">
                  <label>Idiomas</label>
                  <div className="stack" style={{ gap: "0.4rem" }}>
                    {form.languages.map((lang, index) => (
                      <div key={index} className="row">
                        <select
                          className="input input-sm"
                          value={lang}
                          disabled={locked}
                          onChange={(e) => updateLanguage(index, e.target.value)}
                        >
                          <option value="">- selecione -</option>
                          {LANGUAGES.map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                        {!locked && (
                          <button type="button" className="button button-danger button-sm" onClick={() => removeLanguage(index)}>
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                    {form.languages.length === 0 && <p className="muted">Nenhum idioma registrado.</p>}
                    {!locked && (
                      <button type="button" className="button button-secondary button-sm" onClick={addLanguage}>
                        + Idioma
                      </button>
                    )}
                  </div>
                </div>
                <div className="field" style={{ marginTop: "0.75rem" }}>
                  <label htmlFor="otherProficienciesLanguages">Ferramentas e outras proficiências</label>
                  <textarea
                    className="input"
                    id="otherProficienciesLanguages"
                    rows={4}
                    value={form.otherProficienciesLanguages ?? ""}
                    disabled={locked}
                    onChange={(e) => set("otherProficienciesLanguages", e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Coluna: combate */}
            <div className="stack">
              <div className="card">
                <div className="grid-3">
                  <div className="stat-box">
                    <span className="muted">CA</span>
                    <span className="stat-value">{armorClass.total}</span>
                  </div>
                  <div className="stat-box">
                    <span className="muted">Iniciativa</span>
                    <span className="stat-value">{formatModifier(initiativeBonus)}</span>
                  </div>
                  <div className="stat-box">
                    <span className="muted">Deslocamento (m)</span>
                    <span className="stat-value">{race?.speed ?? form.speed}</span>
                  </div>
                </div>
                <p className="muted" style={{ fontSize: "0.75rem", marginTop: "0.5rem" }}>
                  CA = 10 + Destreza sem armadura, ou CA da armadura equipada na aba Inventário (
                  {armorClass.armorName ?? "nenhuma"}
                  {armorClass.hasShield ? " + escudo" : ""}). Iniciativa = modificador de Destreza. Deslocamento vem da
                  raça.
                </p>
                {armorProficiencyPenalty && (
                  <p className="error" style={{ fontSize: "0.8rem", marginTop: "0.4rem" }}>
                    Sem proficiência com essa armadura/escudo: desvantagem em testes, salvaguardas e ataques de Força
                    ou Destreza, e não pode conjurar magias.
                  </p>
                )}
              </div>

              <div className="card">
                <h3 style={{ marginBottom: "0.5rem" }}>Pontos de vida</h3>
                <div className="grid-3">
                  <div className="field">
                    <label htmlFor="hpMax">Máximo</label>
                    <input className="input" id="hpMax" type="number" min={1} value={form.hpMax} disabled={locked} onChange={(e) => set("hpMax", Number(e.target.value))} />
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
                          className="death-save-success"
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
                    const proficient = weaponDef ? isProficientWithWeapon(classDefinition, weaponDef, race) : false;
                    const mod = abilityModifier(form.attributes[weapon.ability]);
                    const attackBonus = mod + (proficient ? proficiencyBonus : 0) + weapon.magicBonus;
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
                          <span className="muted">{proficient ? "Proficiente" : "Sem proficiência"}</span>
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
                            <button
                              type="button"
                              className="button button-danger button-sm"
                              onClick={() => removeWeapon(index)}
                            >
                              ×
                            </button>
                          )}
                        </div>
                        {weaponDef && (
                          <p className="muted" style={{ marginTop: "0.3rem", fontSize: "0.75rem" }}>
                            {weaponDef.category.replace(/-/g, " ")} · custo {weaponDef.cost} · peso {weaponDef.weight}
                            {weaponDef.properties.length > 0 && <> · propriedades: {weaponDef.properties.join(", ")}</>}
                          </p>
                        )}
                      </div>
                    );
                  })}
                  {form.weapons.length === 0 && <p className="muted">Nenhuma arma registrada.</p>}
                </div>
              </div>

            </div>

            {/* Coluna: características e talentos */}
            <div className="stack">
              <div className="card" style={{ minHeight: 480 }}>
                <h3 style={{ marginBottom: "0.5rem" }}>Características & Talentos</h3>
                <p className="muted" style={{ fontSize: "0.75rem", marginBottom: "0.5rem" }}>
                  Preenchido automaticamente pela classe, nível, raça e antecedente.
                </p>
                <pre className="input" style={{ minHeight: 420, whiteSpace: "pre-wrap", fontFamily: "inherit" }}>
                  {featuresAndTraitsText || "Nenhuma característica encontrada."}
                </pre>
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
                  <th>Imagem</th>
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
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- app roda tudo local (public/uploads), sem CDN de otimização de imagem configurado
                        <img
                          src={item.imageUrl}
                          alt=""
                          className="inventory-item-thumb"
                          onClick={() => setLightboxUrl(item.imageUrl ?? null)}
                        />
                      ) : (
                        <span className="muted">-</span>
                      )}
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
            <ImageLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
            {form.inventory.length === 0 && <p className="muted" style={{ marginTop: "0.5rem" }}>Nenhum item registrado.</p>}
            <p className="muted" style={{ marginTop: "0.5rem" }}>
              Peso total: {form.inventory.reduce((sum, item) => sum + item.quantity * item.weight, 0).toFixed(1)} kg
            </p>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: "0.5rem" }}>Equipamento</h3>
            <div className="grid-2" style={{ marginBottom: "0.6rem" }}>
              <div className="field">
                <label htmlFor="equippedArmorName">Armadura equipada</label>
                <select
                  className="input"
                  id="equippedArmorName"
                  value={form.equippedArmorName ?? ""}
                  disabled={readOnly}
                  onChange={(e) => set("equippedArmorName", e.target.value || null)}
                >
                  <option value="">Nenhuma</option>
                  {ARMORS.filter((a) => a.category !== "escudo").map((a) => (
                    <option key={a.name} value={a.name}>
                      {a.name} (CA {a.baseAC})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="checkbox-row" style={{ marginTop: "1.6rem" }}>
                  <input
                    type="checkbox"
                    checked={form.hasShieldEquipped}
                    disabled={readOnly}
                    onChange={(e) => set("hasShieldEquipped", e.target.checked)}
                  />
                  Escudo equipado (+2 CA)
                </label>
              </div>
            </div>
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
            <div className="panel" style={{ fontSize: "0.8rem", marginBottom: "0.75rem" }}>
              <strong>Valor total: {(totalCopperValue / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} PO</strong>{" "}
              <span className="muted">({totalCopperValue.toLocaleString("pt-BR")} PC)</span>
              <br />
              <span className="muted">
                Conversão: 1 PL = 10 PO = 20 PE = 100 PP = 1000 PC · 1 PO = 2 PE = 10 PP = 100 PC · 1 PE = 5 PP = 50 PC · 1 PP = 10 PC
              </span>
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
              <label htmlFor="age">Idade (anos)</label>
              <input className="input" id="age" value={form.age ?? ""} disabled={readOnly} onChange={(e) => set("age", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="height">Altura (m)</label>
              <input className="input" id="height" placeholder="ex: 1,75" value={form.height ?? ""} disabled={readOnly} onChange={(e) => set("height", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="weight">Peso (kg)</label>
              <input className="input" id="weight" placeholder="ex: 70" value={form.weight ?? ""} disabled={readOnly} onChange={(e) => set("weight", e.target.value)} />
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
                {preparedSpellQuota > 0 && (
                  <div className="stat-box">
                    <span className="muted">Magias preparadas</span>
                    <span className="stat-value">
                      {preparedSpellCount}/{preparedSpellQuota}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="muted">
                {form.class} não é uma classe conjuradora na base (sem contar arquétipos/subclasses).
              </p>
            )}
          </div>

          <div className="card">
            <div className="row-between" style={{ marginBottom: "0.5rem" }}>
              <h3 style={{ marginBottom: 0 }}>Truques (nível 0)</h3>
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
                    <option value="">- selecione -</option>
                    {(spellOptions[0] ?? []).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                    {cantrip && !(spellOptions[0] ?? []).includes(cantrip) && <option value={cantrip}>{cantrip}</option>}
                  </select>
                  <SpellHelp name={cantrip} />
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
                    <h3 style={{ marginBottom: 0 }}>Nível {level}</h3>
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
                      return (
                        <div key={index} className="row">
                          <input
                            type="checkbox"
                            checked={spell.prepared}
                            disabled={readOnly || (!spell.prepared && preparedSpellQuota > 0 && preparedSpellCount >= preparedSpellQuota)}
                            title={
                              !spell.prepared && preparedSpellQuota > 0 && preparedSpellCount >= preparedSpellQuota
                                ? `Limite de ${preparedSpellQuota} magias preparadas atingido`
                                : undefined
                            }
                            onChange={(e) => updateSpellEntry(level, index, { prepared: e.target.checked })}
                          />
                          <select
                            className="input input-sm"
                            value={spell.name}
                            disabled={readOnly}
                            onChange={(e) => updateSpellEntry(level, index, { name: e.target.value })}
                          >
                            <option value="">- selecione -</option>
                            {(spellOptions[level] ?? []).map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                            {spell.name && !(spellOptions[level] ?? []).includes(spell.name) && (
                              <option value={spell.name}>{spell.name}</option>
                            )}
                          </select>
                          <SpellHelp name={spell.name} />
                          {!readOnly && (
                            <button type="button" className="button button-danger button-sm" onClick={() => removeSpellEntry(level, index)}>
                              ×
                            </button>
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

    </div>
  );
}
