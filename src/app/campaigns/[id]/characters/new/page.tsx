"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  ABILITIES,
  ALIGNMENTS,
  LANGUAGES,
  abilityModifier,
  formatModifier,
  getBackgroundLanguageChoices,
  getRaceLanguageGrant,
  matchSkillKeysFromText,
  type Attributes,
  type SpellSlots,
} from "@/lib/dnd";
import { CLASSES } from "@/data/dnd5e/classes";
import { RACES } from "@/data/dnd5e/races";
import { BACKGROUNDS } from "@/data/dnd5e/backgrounds";
import type { ClassDefinition } from "@/data/dnd5e/types";
import { computeArmorClass } from "@/lib/armorClass";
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!finalAttributes || hpMax == null || armorClass == null || !allLanguageChoicesMade) return;
    setError(null);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const skillProficiencies = matchSkillKeysFromText(background.skillProficiencies);
    const inventory = background.equipmentItems.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      weight: 0,
      category: "Antecedente",
      equipped: false,
    }));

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
        spellSlots: buildInitialSpellSlots(classDefinition),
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
                <select className="input" id="class" value={className} onChange={(e) => setClassName(e.target.value)}>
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

            {error && <p className="error">{error}</p>}
            <button className="button" type="submit" disabled={loading || !finalAttributes || !allLanguageChoicesMade}>
              {loading ? "Criando..." : "Criar personagem"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
