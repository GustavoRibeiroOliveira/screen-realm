"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  ABILITIES,
  ALIGNMENTS,
  LANGUAGES,
  SKILLS,
  abilityModifier,
  formatModifier,
  getBackgroundLanguageChoices,
  getRaceLanguageGrant,
  matchSkillKeysFromText,
  type Attributes,
  type SpellSlots,
} from "@/lib/dnd";
import { CLASSES, FIGHTING_STYLES } from "@/data/dnd5e/classes";
import { RACES } from "@/data/dnd5e/races";
import { BACKGROUNDS } from "@/data/dnd5e/backgrounds";
import { getSubclassesForClass } from "@/data/dnd5e";
import type { ClassDefinition } from "@/data/dnd5e/types";
import { computeArmorClass } from "@/lib/armorClass";
import {
  allGrantedSpellsUpToLevel,
  getCantripQuota,
  getKnownSpellQuota,
  needsExpertiseChoice,
} from "@/lib/classProgression";
import { AbilityScoreRoller } from "@/components/AbilityScoreRoller";

function hitDieMax(hitDie: string): number {
  return Number(hitDie.replace(/\D/g, "")) || 8;
}

/** Espaços de magia do 1º nível, direto da tabela de progressão da classe (Livro do Jogador, cap. 10). */
function buildInitialSpellSlots(classDefinition: ClassDefinition): SpellSlots {
  const row = classDefinition.spellSlotProgression?.find((r) => r.level === 1);
  if (!row) return {};
  const slots: SpellSlots = {};
  row.slots.forEach((total, index) => {
    if (total > 0) {
      slots[String(index + 1)] = { total, used: 0, spells: [] };
    }
  });
  return slots;
}

function addRacialBonus(base: Attributes, bonuses: Record<string, number>): Attributes {
  const result = { ...base };
  for (const [key, value] of Object.entries(bonuses)) {
    if (key in result) {
      result[key as keyof Attributes] += value;
    }
  }
  return result;
}

export default function NewCharacterPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [className, setClassName] = useState(CLASSES[0].name);
  const [baseAttributes, setBaseAttributes] = useState<Attributes | null>(null);
  const [showRoller, setShowRoller] = useState(true);
  const [raceKey, setRaceKey] = useState(RACES[0].key);
  const [backgroundKey, setBackgroundKey] = useState(BACKGROUNDS[0].key);

  const race = useMemo(() => RACES.find((r) => r.key === raceKey) ?? RACES[0], [raceKey]);
  const background = useMemo(
    () => BACKGROUNDS.find((b) => b.key === backgroundKey) ?? BACKGROUNDS[0],
    [backgroundKey]
  );
  const classDefinition = useMemo(() => CLASSES.find((c) => c.name === className) ?? CLASSES[0], [className]);

  const finalAttributes = useMemo(
    () => (baseAttributes ? addRacialBonus(baseAttributes, race.abilityBonuses) : null),
    [baseAttributes, race]
  );

  const hpMax = finalAttributes
    ? Math.max(1, hitDieMax(classDefinition.hitDie) + abilityModifier(finalAttributes.constitution))
    : null;
  const armorClass = finalAttributes ? computeArmorClass(finalAttributes.dexterity, null, false).total : null;

  const raceLanguageGrant = useMemo(() => getRaceLanguageGrant(race.languages), [race]);
  const backgroundLanguageChoices = useMemo(
    () => getBackgroundLanguageChoices(background.languages),
    [background]
  );
  const totalLanguageChoices = raceLanguageGrant.choices + backgroundLanguageChoices;
  const [chosenLanguageMap, setChosenLanguageMap] = useState<Record<number, string>>({});
  const chosenLanguages = Array.from({ length: totalLanguageChoices }, (_, i) => chosenLanguageMap[i] ?? "");

  function setChosenLanguageAt(index: number, value: string) {
    setChosenLanguageMap((prev) => ({ ...prev, [index]: value }));
  }

  function availableLanguagesFor(slotIndex: number): string[] {
    const usedElsewhere = chosenLanguages.filter((_, i) => i !== slotIndex);
    return LANGUAGES.filter(
      (l) => !raceLanguageGrant.fixed.includes(l) && !usedElsewhere.includes(l)
    );
  }

  const allLanguageChoicesMade = chosenLanguages.every((l) => l.trim() !== "");

  // Só Guerreiro escolhe Estilo de Luta já no 1° nível - as demais classes que
  // ganham essa escolha (Paladino, Patrulheiro) só a recebem depois, via level up.
  const needsFightingStyleAtCreation = classDefinition.fightingStyleLevel === 1;
  const fightingStyleChoices = classDefinition.fightingStyleOptions
    ? FIGHTING_STYLES.filter((s) => classDefinition.fightingStyleOptions!.includes(s.key))
    : [];
  const [fightingStyle, setFightingStyle] = useState("");
  const fightingStyleReady = !needsFightingStyleAtCreation || fightingStyle !== "";

  // Só classes que escolhem subclasse já no 1° nível (Bruxo, Clérigo, Feiticeiro) fazem essa
  // escolha na criação - as demais recebem a escolha depois, via level up.
  const needsSubclassAtCreation = classDefinition.subclassChoiceLevel === 1;
  const subclassChoices = useMemo(() => getSubclassesForClass(classDefinition.key), [classDefinition]);
  const [subclassKey, setSubclassKey] = useState("");
  const subclass = subclassChoices.find((s) => s.key === subclassKey);
  const subclassReady = !needsSubclassAtCreation || subclassKey !== "";
  const domainGrantedSpells = subclass ? allGrantedSpellsUpToLevel(subclass, 1) : [];

  const skillProficiencies = useMemo(
    () =>
      Array.from(new Set([...matchSkillKeysFromText(background.skillProficiencies), ...(race.skillProficiencies ?? [])])),
    [background, race]
  );

  // Especialização (Expertise) do Ladino: escolhe 2 perícias já proficientes já no 1° nível.
  const needsExpertiseAtCreation = needsExpertiseChoice(classDefinition, 1);
  const [expertiseSkills, setExpertiseSkills] = useState<string[]>(["", ""]);
  const expertiseReady = !needsExpertiseAtCreation || expertiseSkills.every((s) => s !== "");

  const cantripQuota = getCantripQuota(classDefinition, 1);
  const spellQuota = finalAttributes ? getKnownSpellQuota(classDefinition, 1, finalAttributes) : 0;
  const [spellOptions, setSpellOptions] = useState<{ cantrips: string[]; levelOne: string[] }>({
    cantrips: [],
    levelOne: [],
  });
  const [chosenCantripMap, setChosenCantripMap] = useState<Record<number, string>>({});
  const [chosenSpellMap, setChosenSpellMap] = useState<Record<number, string>>({});
  const chosenCantrips = Array.from({ length: cantripQuota }, (_, i) => chosenCantripMap[i] ?? "");
  const chosenSpells = Array.from({ length: spellQuota }, (_, i) => chosenSpellMap[i] ?? "");

  useEffect(() => {
    if (cantripQuota === 0 && spellQuota === 0) return;
    let cancelled = false;
    Promise.all([
      fetch(`/api/spells?classKey=${classDefinition.key}&level=0`).then((r) => (r.ok ? r.json() : { names: [] })),
      fetch(`/api/spells?classKey=${classDefinition.key}&level=1`).then((r) => (r.ok ? r.json() : { names: [] })),
    ]).then(([cantripsRes, levelOneRes]) => {
      if (cancelled) return;
      setSpellOptions({ cantrips: cantripsRes.names ?? [], levelOne: levelOneRes.names ?? [] });
    });
    return () => {
      cancelled = true;
    };
  }, [classDefinition, cantripQuota, spellQuota]);

  const cantripsReady = cantripQuota === 0 || chosenCantrips.filter((c) => c).length === cantripQuota;
  const spellsReady = spellQuota === 0 || chosenSpells.filter((s) => s).length === spellQuota;

  function setChosenCantripAt(index: number, value: string) {
    setChosenCantripMap((prev) => ({ ...prev, [index]: value }));
  }

  function setChosenSpellAt(index: number, value: string) {
    setChosenSpellMap((prev) => ({ ...prev, [index]: value }));
  }

  function setExpertiseSkillAt(index: number, value: string) {
    setExpertiseSkills((prev) => prev.map((s, i) => (i === index ? value : s)));
  }

  function handleClassChange(name: string) {
    setClassName(name);
    setFightingStyle("");
    setSubclassKey("");
    setExpertiseSkills(["", ""]);
    setChosenCantripMap({});
    setChosenSpellMap({});
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !finalAttributes ||
      hpMax == null ||
      armorClass == null ||
      !allLanguageChoicesMade ||
      !fightingStyleReady ||
      !subclassReady ||
      !expertiseReady ||
      !cantripsReady ||
      !spellsReady
    )
      return;
    setError(null);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const inventory = background.equipmentItems.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      weight: 0,
      category: "Antecedente",
    }));

    const spellSlots = buildInitialSpellSlots(classDefinition);
    if (spellSlots["1"]) {
      const domainSpells = subclass ? allGrantedSpellsUpToLevel(subclass, 1) : [];
      spellSlots["1"] = {
        ...spellSlots["1"],
        spells: [
          ...chosenSpells.filter((s) => s).map((name) => ({ name, prepared: true })),
          ...domainSpells.map((name) => ({ name, prepared: true })),
        ],
      };
    }

    const response = await fetch(`/api/campaigns/${params.id}/characters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        class: className,
        race: race.name,
        background: background.name,
        alignment: formData.get("alignment") || undefined,
        level: 1,
        hpMax,
        speed: race.speed,
        attributes: finalAttributes,
        savingThrowProficiencies: classDefinition.savingThrowProficiencies,
        skillProficiencies,
        languages: [...raceLanguageGrant.fixed, ...chosenLanguages.filter((l) => l.trim() !== "")],
        inventory,
        goldCoins: background.startingGold,
        cantrips: chosenCantrips.filter((c) => c),
        spellSlots,
        fightingStyle: needsFightingStyleAtCreation ? fightingStyle : undefined,
        subclass: needsSubclassAtCreation ? subclassKey : undefined,
        expertiseSkills: needsExpertiseAtCreation ? expertiseSkills : undefined,
      }),
    });

    setLoading(false);

    if (!response.ok) {
      setError("Não foi possível criar o personagem. Verifique os dados.");
      return;
    }

    const { character } = await response.json();
    router.push(`/campaigns/${params.id}/characters/${character.id}`);
  }

  return (
    <main className="page" style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ width: "100%", maxWidth: 560 }}>
        <h1>Novo personagem</h1>
        <p className="muted" style={{ marginBottom: "1.5rem" }}>
          Comece com o essencial - o resto da ficha (personalidade, equipamento, conjuração...) você
          preenche depois, na ficha completa.
        </p>
        <div className="card">
          <form className="form" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="name">Nome do personagem</label>
              <input className="input" id="name" name="name" type="text" required />
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="class">Classe</label>
                <select className="input" id="class" value={className} onChange={(e) => handleClassChange(e.target.value)}>
                  {CLASSES.map((c) => (
                    <option key={c.key} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="race">Raça</label>
                <select className="input" id="race" value={raceKey} onChange={(e) => setRaceKey(e.target.value)}>
                  {RACES.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="panel" style={{ fontSize: "0.85rem" }}>
              <strong>{race.name}</strong> - {race.size}, deslocamento {race.speed} m
              <br />
              Bônus racial:{" "}
              {Object.entries(race.abilityBonuses)
                .map(([key, value]) => {
                  const ability = ABILITIES.find((a) => a.key === key);
                  return `${ability?.label ?? key} ${formatModifier(value)}`;
                })
                .join(", ")}
              <br />
              <span className="muted">Traços: {race.traits.map((t) => t.name).join(", ")}</span>
              {race.subraces && (
                <>
                  <br />
                  <span className="muted">
                    Sub-raças disponíveis: {race.subraces.map((s) => s.name).join(", ")} (ajuste na ficha depois de criar)
                  </span>
                </>
              )}
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="background">Antecedente</label>
                <select
                  className="input"
                  id="background"
                  value={backgroundKey}
                  onChange={(e) => setBackgroundKey(e.target.value)}
                >
                  {BACKGROUNDS.map((b) => (
                    <option key={b.key} value={b.key}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="alignment">Alinhamento</label>
                <select className="input" id="alignment" name="alignment" defaultValue="">
                  <option value="">-</option>
                  {ALIGNMENTS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="panel" style={{ fontSize: "0.85rem" }}>
              <strong>{background.name}</strong> - {background.summary}
              <br />
              <span className="muted">Perícias: {background.skillProficiencies}</span>
              <br />
              <span className="muted">Equipamento inicial (já no inventário): {background.equipment}</span>
              <br />
              <span className="muted">
                Característica: <strong>{background.featureName}</strong>
              </span>
            </div>

            <div className="grid-3">
              <div className="stat-box">
                <span className="muted">Nível</span>
                <span className="stat-value">1</span>
              </div>
              <div className="stat-box">
                <span className="muted">PV máximo</span>
                <span className="stat-value">{hpMax ?? "-"}</span>
              </div>
              <div className="stat-box">
                <span className="muted">CA</span>
                <span className="stat-value">{armorClass ?? "-"}</span>
              </div>
            </div>
            <p className="muted" style={{ fontSize: "0.78rem" }}>
              Nível sempre começa em 1. PV máximo = dado de vida da classe ({classDefinition.hitDie}) + modificador de
              Constituição. CA = 10 + modificador de Destreza (sem armadura equipada ainda) - muda depois, na ficha,
              conforme a armadura que você equipar. Deslocamento: {race.speed} m (definido pela raça).
            </p>

            <div className="row-between" style={{ marginTop: "0.5rem" }}>
              <h3 style={{ marginBottom: 0 }}>Atributos</h3>
              {baseAttributes && (
                <button type="button" className="button button-secondary button-sm" onClick={() => setShowRoller((v) => !v)}>
                  🎲 {showRoller ? "Ocultar" : "Refazer"}
                </button>
              )}
            </div>

            {!baseAttributes && !showRoller && (
              <p className="error">É preciso gerar os atributos pra criar o personagem.</p>
            )}

            {showRoller && (
              <AbilityScoreRoller
                onApply={(attrs) => {
                  setBaseAttributes(attrs);
                  setShowRoller(false);
                }}
                onClose={() => setShowRoller(false)}
              />
            )}

            {finalAttributes && (
              <div className="grid-3">
                {ABILITIES.map(({ key, label }) => (
                  <div className="stat-box" key={key}>
                    <span className="muted">{label}</span>
                    <span className="stat-value">{finalAttributes[key]}</span>
                    <span className="muted" style={{ fontSize: "0.72rem" }}>
                      {formatModifier(abilityModifier(finalAttributes[key]))}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: "0.5rem" }}>
              <h3 style={{ marginBottom: "0.5rem" }}>Proficiências e Idiomas</h3>
              <p className="muted" style={{ fontSize: "0.8rem", marginBottom: "0.5rem" }}>
                Idiomas fixos: {raceLanguageGrant.fixed.join(", ") || "nenhum"}. Ferramentas do antecedente:{" "}
                {background.toolProficiencies ?? "nenhuma"}.
              </p>
              {chosenLanguages.map((value, index) => (
                <div className="field" key={index} style={{ marginBottom: "0.5rem" }}>
                  <label>Idioma à escolha #{index + 1}</label>
                  <select
                    className="input"
                    value={value}
                    onChange={(e) => setChosenLanguageAt(index, e.target.value)}
                  >
                    <option value="">- selecione -</option>
                    {availableLanguagesFor(index).map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              {totalLanguageChoices === 0 && <p className="muted">Nenhuma escolha de idioma disponível.</p>}
              {totalLanguageChoices > 0 && !allLanguageChoicesMade && (
                <p className="error">Escolha todos os idiomas antes de criar o personagem.</p>
              )}
            </div>

            {needsFightingStyleAtCreation && (
              <div className="field">
                <label htmlFor="fightingStyle">Estilo de Luta</label>
                <select id="fightingStyle" className="input" value={fightingStyle} onChange={(e) => setFightingStyle(e.target.value)}>
                  <option value="">- selecione -</option>
                  {fightingStyleChoices.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {fightingStyle && (
                  <p className="muted" style={{ fontSize: "0.8rem", marginTop: "0.3rem" }}>
                    {fightingStyleChoices.find((s) => s.key === fightingStyle)?.description}
                  </p>
                )}
              </div>
            )}

            {needsSubclassAtCreation && (
              <div className="field">
                <label htmlFor="subclass">{classDefinition.name === "Clérigo" ? "Domínio Divino" : "Subclasse"}</label>
                <select id="subclass" className="input" value={subclassKey} onChange={(e) => setSubclassKey(e.target.value)}>
                  <option value="">- selecione -</option>
                  {subclassChoices.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {needsExpertiseAtCreation && (
              <div className="field">
                <label>Especialização (2 perícias já proficientes, bônus de proficiência dobrado)</label>
                {skillProficiencies.length < 2 ? (
                  <p className="error">Escolha um antecedente com pelo menos 2 perícias antes.</p>
                ) : (
                  <div className="grid-2">
                    {expertiseSkills.map((value, index) => (
                      <select
                        key={index}
                        className="input"
                        value={value}
                        onChange={(e) => setExpertiseSkillAt(index, e.target.value)}
                      >
                        <option value="">- selecione -</option>
                        {skillProficiencies.map((key) => (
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

            {cantripQuota > 0 && (
              <div className="field">
                <label>Truques (escolha {cantripQuota})</label>
                <div className="stack" style={{ gap: "0.4rem" }}>
                  {chosenCantrips.map((value, index) => (
                    <select
                      key={index}
                      className="input"
                      value={value}
                      onChange={(e) => setChosenCantripAt(index, e.target.value)}
                    >
                      <option value="">- selecione -</option>
                      {spellOptions.cantrips
                        .filter((name) => !chosenCantrips.includes(name) || value === name)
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

            {spellQuota > 0 && (
              <div className="field">
                <label>Magias de nível 1 (escolha {spellQuota})</label>
                <div className="stack" style={{ gap: "0.4rem" }}>
                  {chosenSpells.map((value, index) => (
                    <select
                      key={index}
                      className="input"
                      value={value}
                      onChange={(e) => setChosenSpellAt(index, e.target.value)}
                    >
                      <option value="">- selecione -</option>
                      {spellOptions.levelOne
                        .filter((name) => !domainGrantedSpells.some((g) => g.toLowerCase() === name.toLowerCase()))
                        .filter((name) => !chosenSpells.includes(name) || value === name)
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

            {error && <p className="error">{error}</p>}
            <button
              className="button"
              type="submit"
              disabled={
                loading ||
                !finalAttributes ||
                !allLanguageChoicesMade ||
                !fightingStyleReady ||
                !subclassReady ||
                !expertiseReady ||
                !cantripsReady ||
                !spellsReady
              }
            >
              {loading ? "Criando..." : "Criar personagem"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
