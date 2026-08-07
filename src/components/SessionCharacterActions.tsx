"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  abilityModifier,
  formatModifier,
  formatSpellName,
  type Attributes,
  type CharacterWeapon,
  type InventoryItem,
  type SpellSlots,
} from "@/lib/dnd";
import { WEAPONS } from "@/data/dnd5e/weapons";
import { computeArmorClass } from "@/lib/armorClass";
import { FloatingPanel } from "@/components/FloatingPanel";
import { ScrollIcon, BagIcon, SwordIcon, SparkleIcon, MoonIcon } from "@/components/SessionIcons";
import type { SpellDefinition } from "@/data/dnd5e";

export type SessionCharacter = {
  id: string;
  name: string;
  class: string;
  level: number;
  race: string | null;
  background: string | null;
  alignment: string | null;
  attributes: Attributes;
  proficiencyBonus: number;
  weapons: CharacterWeapon[];
  cantrips: string[];
  spellSlots: SpellSlots;
  hpCurrent: number;
  hpMax: number;
  hitDiceTotal: string | null;
  hitDiceUsed: number;
  inventory: InventoryItem[];
  equippedArmorName: string | null;
  hasShieldEquipped: boolean;
  copperCoins: number;
  silverCoins: number;
  electrumCoins: number;
  goldCoins: number;
  platinumCoins: number;
  sheetUrl: string;
};

type PanelType = "sheet" | "inventory" | "attack" | "cast" | "rest";

const COIN_VALUES_IN_COPPER = { copperCoins: 1, silverCoins: 10, electrumCoins: 50, goldCoins: 100, platinumCoins: 1000 } as const;

function summarizeSpell(spell: SpellDefinition): string {
  return [
    spell.level === 0 ? "truque" : `círculo ${spell.level}`,
    spell.school,
    `alcance ${spell.range}`,
    `duração ${spell.duration}${spell.concentration ? " (conc.)" : ""}`,
  ].join(" · ");
}

export function SessionCharacterActions({ character }: { character: SessionCharacter }) {
  const router = useRouter();
  const [openPanels, setOpenPanels] = useState<Partial<Record<PanelType, { x: number; y: number }>>>({});
  const [busy, setBusy] = useState(false);
  const [hitDiceToSpend, setHitDiceToSpend] = useState(1);
  const [spellDetails, setSpellDetails] = useState<Record<string, SpellDefinition | null>>({});

  function togglePanel(type: PanelType) {
    setOpenPanels((prev) => {
      if (prev[type]) {
        const next = { ...prev };
        delete next[type];
        return next;
      }
      if (type === "cast") loadSpellDetails();
      const openCount = Object.keys(prev).length;
      const stagger = openCount * 24;
      const x = Math.max(0, window.innerWidth / 2 - 160 + stagger);
      const y = Math.max(0, window.innerHeight / 2 - 150 + stagger);
      return { ...prev, [type]: { x, y } };
    });
  }

  function closePanel(type: PanelType) {
    setOpenPanels((prev) => {
      const next = { ...prev };
      delete next[type];
      return next;
    });
  }

  async function loadSpellDetails() {
    const names = new Set<string>();
    for (const name of character.cantrips) if (name.trim()) names.add(name);
    for (const slot of Object.values(character.spellSlots)) {
      for (const entry of slot?.spells ?? []) {
        if (entry.name.trim()) names.add(entry.name);
      }
    }
    const missing = [...names].filter((name) => !(name in spellDetails));
    if (missing.length === 0) return;
    const entries = await Promise.all(
      missing.map(async (name) => {
        try {
          const res = await fetch(`/api/spells/detail?name=${encodeURIComponent(name)}`);
          if (!res.ok) return [name, null] as const;
          const data = await res.json();
          return [name, data.spell as SpellDefinition] as const;
        } catch {
          return [name, null] as const;
        }
      })
    );
    setSpellDetails((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
  }

  async function handleAttack(weaponIndex: number) {
    setBusy(true);
    await fetch(`/api/characters/${character.id}/attack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ weaponIndex }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleCast(level: number, index: number) {
    setBusy(true);
    await fetch(`/api/characters/${character.id}/cast`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level, index }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleRest(kind: "short" | "long") {
    setBusy(true);
    await fetch(`/api/characters/${character.id}/rest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, hitDiceSpent: kind === "short" ? hitDiceToSpend : undefined }),
    });
    setBusy(false);
    router.refresh();
  }

  const availableHitDice = character.hitDiceTotal
    ? Math.max(0, Number(character.hitDiceTotal.split("d")[0] || 0) - character.hitDiceUsed)
    : 0;
  const armorClass = computeArmorClass(character.attributes.dexterity, character.equippedArmorName, character.hasShieldEquipped);
  const initiativeBonus = abilityModifier(character.attributes.dexterity);
  const totalCopperValue = (Object.keys(COIN_VALUES_IN_COPPER) as (keyof typeof COIN_VALUES_IN_COPPER)[]).reduce(
    (sum, key) => sum + character[key] * COIN_VALUES_IN_COPPER[key],
    0
  );

  return (
    <div className="row" style={{ gap: "0.35rem" }}>
      <button className="icon-btn" title={`Ficha de ${character.name}`} onClick={() => togglePanel("sheet")}>
        <ScrollIcon />
      </button>
      <button className="icon-btn" title={`Inventário de ${character.name}`} onClick={() => togglePanel("inventory")}>
        <BagIcon />
      </button>
      <button className="icon-btn" title={`Atacar com ${character.name}`} onClick={() => togglePanel("attack")}>
        <SwordIcon />
      </button>
      <button className="icon-btn" title={`Conjurar com ${character.name}`} onClick={() => togglePanel("cast")}>
        <SparkleIcon />
      </button>
      <button className="icon-btn" title={`Descansar com ${character.name}`} onClick={() => togglePanel("rest")}>
        <MoonIcon />
      </button>

      {openPanels.sheet && (
        <FloatingPanel title={`Ficha - ${character.name}`} initialPosition={openPanels.sheet} onClose={() => closePanel("sheet")}>
          <p className="muted">
            {character.class} - nível {character.level}
            {character.race ? ` · ${character.race}` : ""}
            {character.background ? ` · ${character.background}` : ""}
          </p>
          {character.alignment && <p className="muted">{character.alignment}</p>}
          <div className="grid-3" style={{ marginTop: "0.5rem", gap: "0.4rem" }}>
            <div className="stat-box">
              <span className="muted">CA</span>
              <span className="stat-value">{armorClass.total}</span>
            </div>
            <div className="stat-box">
              <span className="muted">Iniciativa</span>
              <span className="stat-value">{formatModifier(initiativeBonus)}</span>
            </div>
            <div className="stat-box">
              <span className="muted">PV</span>
              <span className="stat-value">
                {character.hpCurrent}/{character.hpMax}
              </span>
            </div>
          </div>
          <a href={character.sheetUrl} target="_blank" rel="noopener noreferrer" style={{ display: "block", marginTop: "0.6rem" }}>
            Abrir ficha completa ↗
          </a>
        </FloatingPanel>
      )}

      {openPanels.inventory && (
        <FloatingPanel
          title={`Inventário - ${character.name}`}
          initialPosition={openPanels.inventory}
          onClose={() => closePanel("inventory")}
        >
          <p className="muted">
            Total: {(totalCopperValue / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} PO (
            {totalCopperValue.toLocaleString("pt-BR")} PC)
          </p>
          <div className="stack" style={{ gap: "0.3rem", marginTop: "0.5rem" }}>
            {character.inventory.length === 0 && <p className="muted">Nenhum item registrado.</p>}
            {character.inventory.map((item, index) => (
              <div key={index} className="row-between">
                <span>{item.name || "(sem nome)"}</span>
                <span className="muted">
                  x{item.quantity}
                  {item.equipped ? " · equipado" : ""}
                </span>
              </div>
            ))}
          </div>
          <a
            href={`${character.sheetUrl}?tab=Inventário`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: "block", marginTop: "0.6rem" }}
          >
            Abrir inventário completo ↗
          </a>
        </FloatingPanel>
      )}

      {openPanels.attack && (
        <FloatingPanel title={`Ataque - ${character.name}`} initialPosition={openPanels.attack} onClose={() => closePanel("attack")}>
          <div className="stack" style={{ gap: "0.5rem" }}>
            {character.weapons.length === 0 && <p className="muted">Nenhuma arma na ficha.</p>}
            {character.weapons.map((weapon, index) => {
              const weaponDef = WEAPONS.find((w) => w.name === weapon.weaponName);
              const mod = abilityModifier(character.attributes[weapon.ability]);
              const attackBonus = mod + (weapon.proficient ? character.proficiencyBonus : 0) + weapon.magicBonus;
              const damageMod = mod + weapon.magicBonus;
              return (
                <div key={index} className="row-between">
                  <span className="muted">
                    {weapon.weaponName} - {formatModifier(attackBonus)} · {weaponDef?.damage}
                    {formatModifier(damageMod)} {weaponDef?.damageType}
                  </span>
                  <button className="button button-sm" disabled={busy} onClick={() => handleAttack(index)}>
                    Atacar
                  </button>
                </div>
              );
            })}
          </div>
        </FloatingPanel>
      )}

      {openPanels.cast && (
        <FloatingPanel title={`Magias - ${character.name}`} initialPosition={openPanels.cast} onClose={() => closePanel("cast")}>
          <div className="stack" style={{ gap: "0.5rem" }}>
            {character.cantrips.filter((c) => c.trim()).length === 0 &&
              Object.values(character.spellSlots).every((slot) => (slot?.spells.filter((s) => s.name.trim()).length ?? 0) === 0) && (
                <p className="muted">Nenhuma magia na ficha.</p>
              )}
            {character.cantrips.map((name, index) => {
              if (!name.trim()) return null;
              const detail = spellDetails[name];
              return (
                <div key={`c-${index}`} className="row-between">
                  <span className="muted">
                    {formatSpellName(name)}
                    {detail && <> - {summarizeSpell(detail)}</>}
                  </span>
                  <button className="button button-sm" disabled={busy} onClick={() => handleCast(0, index)}>
                    Conjurar
                  </button>
                </div>
              );
            })}
            {Object.entries(character.spellSlots)
              .filter(([, slot]) => (slot?.total ?? 0) > 0)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([level, slot]) => (
                <div key={level} className="stack" style={{ gap: "0.35rem" }}>
                  <strong style={{ fontSize: "0.8rem" }}>
                    Círculo {level}: {(slot?.total ?? 0) - (slot?.used ?? 0)}/{slot?.total} espaços restantes
                  </strong>
                  {(slot?.spells ?? []).map((entry, index) => {
                    if (!entry.name.trim()) return null;
                    const detail = spellDetails[entry.name];
                    const noSlotsLeft = (slot?.used ?? 0) >= (slot?.total ?? 0);
                    return (
                      <div key={`${level}-${index}`} className="row-between">
                        <span className="muted">
                          {formatSpellName(entry.name)}
                          {detail && <> - {summarizeSpell(detail)}</>}
                        </span>
                        <button
                          className="button button-sm"
                          disabled={busy || noSlotsLeft}
                          title={noSlotsLeft ? "Sem espaços disponíveis" : undefined}
                          onClick={() => handleCast(Number(level), index)}
                        >
                          Conjurar
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>
        </FloatingPanel>
      )}

      {openPanels.rest && (
        <FloatingPanel title={`Descanso - ${character.name}`} initialPosition={openPanels.rest} onClose={() => closePanel("rest")}>
          <div className="stack" style={{ gap: "0.5rem" }}>
            <span className="muted">
              PV {character.hpCurrent}/{character.hpMax} · dados de vida disponíveis: {availableHitDice}
            </span>
            <div className="row">
              <span className="muted">Gastar</span>
              <input
                className="input input-sm"
                type="number"
                min={0}
                max={availableHitDice}
                style={{ width: 60 }}
                value={hitDiceToSpend}
                onChange={(e) => setHitDiceToSpend(Number(e.target.value))}
              />
              <span className="muted">dado(s) de vida</span>
            </div>
            <div className="row">
              <button className="button button-secondary button-sm" disabled={busy} onClick={() => handleRest("short")}>
                Descanso Curto
              </button>
              <button className="button button-secondary button-sm" disabled={busy} onClick={() => handleRest("long")}>
                Descanso Longo
              </button>
            </div>
          </div>
        </FloatingPanel>
      )}
    </div>
  );
}
