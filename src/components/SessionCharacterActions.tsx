"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ABILITIES,
  SKILLS,
  abilityModifier,
  formatModifier,
  formatSpellName,
  type Attributes,
  type CharacterWeapon,
  type InventoryItem,
  type SpellSlots,
} from "@/lib/dnd";
import { WEAPONS } from "@/data/dnd5e/weapons";
import { CLASSES } from "@/data/dnd5e/classes";
import { RACES } from "@/data/dnd5e/races";
import { allGrantedSpellsUpToLevel, getKnownSpellQuota, isProficientWithWeapon } from "@/lib/classProgression";
import { computeArmorClass } from "@/lib/armorClass";
import { COIN_LABELS, COIN_VALUES_IN_COPPER, receiveCurrency, spendCurrency, totalCopperValue, type CoinKey } from "@/lib/currency";
import { FloatingPanel } from "@/components/FloatingPanel";
import { ImageLightbox } from "@/components/ImageLightbox";
import { ScrollIcon, BagIcon, SwordIcon, SparkleIcon, MoonIcon, DieIcon } from "@/components/SessionIcons";
import { getSubclassByKey, type SpellDefinition } from "@/data/dnd5e";
import { getSpellMechanics } from "@/data/dnd5e/spellMechanics";
import { gridDistanceMeters } from "@/lib/gridDistance";
import type { TokenData } from "@/components/SessionMap";
import type { CombatState } from "@/components/SessionTurnTracker";
import { useSessionTargeting } from "@/components/SessionTargetingContext";

/** Alvo único, área sem direção (esfera/cubo/cilindro) ou área direcional com origem no próprio
 * conjurador (cone/linha, só quando `rangeType` é "pessoal" - a origem já é conhecida, só falta
 * escolher a direção) - todas essas dá pra mirar no mapa. Cone/linha com alcance à distância
 * (`BARREIRA DE LÂMINAS`, `TSUNAMI`) ainda não têm um jeito de escolher a origem no mapa, então
 * continuam pelo fluxo antigo, junto com magia de múltiplos alvos e magia sem alvo (lista de
 * checkbox do painel). */
function isMapTargetableSpell(name: string): boolean {
  const mechanics = getSpellMechanics(name);
  if (!mechanics) return false;
  if (
    mechanics.targetType === "single-creature" ||
    mechanics.targetType === "single-object" ||
    mechanics.targetType === "single-creature-or-object"
  ) {
    return true;
  }
  if (mechanics.targetType !== "area" || !mechanics.area) return false;
  const shape = mechanics.area.shape;
  if (shape === "esfera" || shape === "cubo" || shape === "cilindro") return true;
  return (shape === "cone" || shape === "linha") && mechanics.rangeType === "pessoal";
}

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
  skillProficiencies: string[];
  savingThrowProficiencies: string[];
  weapons: CharacterWeapon[];
  cantrips: string[];
  spellSlots: SpellSlots;
  hpCurrent: number;
  hpMax: number;
  hitDiceTotal: string | null;
  hitDiceUsed: number;
  deathSaveSuccesses: number;
  deathSaveFailures: number;
  shortRestAvailable: boolean;
  subclass: string | null;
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

type PanelType = "sheet" | "inventory" | "attack" | "cast" | "rest" | "roll";

/** Palavras que o regex de dano abaixo pega por engano como se fossem tipo de dano (conectivos
 * comuns logo depois de "de dano", tipo "de dano extra" ou "de dano se falhar"). */
const SPELL_DAMAGE_TYPE_DENYLIST = new Set([
  "extra", "adicional", "adicionais", "total", "que", "por", "cada", "vez", "menos", "mais",
  "se", "ou", "e", "a", "à", "as", "os", "um", "uma", "do", "da", "no", "na", "ao", "com", "para",
]);

/** Extrai um resumo curto de dano (ex: "8d6 fogo", "2d8 fogo + 2d8 frio") direto da descrição já
 * extraída do livro, pra ajudar o jogador a escolher entre magias sem precisar ler o texto
 * inteiro. Puramente informativo (nunca usado pra rolar nada) - o padrão "NdM de dano [de] tipo"
 * é como o livro descreve dano em praticamente todo caso, mas a extração é best-effort: alguma
 * magia pode ficar sem tipo capturado ou (raramente) capturar uma palavra errada, sem
 * consequência além do texto de ajuda ficar um pouco impreciso. */
function extractSpellDamage(description: string): string | null {
  const re = /(\d+d\d+(?:\s*\+\s*\d+)?)\s+(?:pontos?\s+de\s+dano|de\s+dano)(?:\s+de)?\s*([a-zà-ú]+)?/gi;
  const seen = new Set<string>();
  const parts: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(description)) !== null) {
    const dice = match[1].replace(/\s+/g, "");
    let type: string | undefined = match[2]?.toLowerCase();
    if (type && SPELL_DAMAGE_TYPE_DENYLIST.has(type)) type = undefined;
    const key = `${dice}-${type ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(type ? `${dice} ${type}` : dice);
    if (parts.length >= 3) break;
  }
  return parts.length > 0 ? parts.join(" + ") : null;
}

function summarizeSpell(spell: SpellDefinition): string {
  const damage = extractSpellDamage(spell.description);
  return [
    spell.level === 0 ? "truque" : `nível ${spell.level}`,
    spell.school,
    `alcance ${spell.range}`,
    `duração ${spell.duration}${spell.concentration ? " (conc.)" : ""}`,
    damage ? `dano ${damage}` : null,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}

export function SessionCharacterActions({
  character,
  mapTokens = [],
  combatState = null,
}: {
  character: SessionCharacter;
  mapTokens?: TokenData[];
  combatState?: CombatState | null;
}) {
  const router = useRouter();
  const { startAttackTargeting, startCastTargeting } = useSessionTargeting();
  const [openPanels, setOpenPanels] = useState<Partial<Record<PanelType, { x: number; y: number }>>>({});
  const [busy, setBusy] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [spellDetails, setSpellDetails] = useState<Record<string, SpellDefinition | null>>({});
  const [spellLevelFilter, setSpellLevelFilter] = useState<string>("all");
  const [newItemName, setNewItemName] = useState("");
  const [newItemQuantity, setNewItemQuantity] = useState(1);
  const [moneyCurrency, setMoneyCurrency] = useState<CoinKey>("goldCoins");
  const [moneyAmount, setMoneyAmount] = useState(0);
  const [moneyError, setMoneyError] = useState<string | null>(null);
  const [checkType, setCheckType] = useState<"ability" | "skill" | "save">("ability");
  const [checkKey, setCheckKey] = useState<string>(ABILITIES[0].key);
  const [advantage, setAdvantage] = useState<"normal" | "advantage" | "disadvantage">("normal");
  const [rawExpression, setRawExpression] = useState("1d20");
  const [attackAdvantage, setAttackAdvantage] = useState(false);
  const [castAdvantage, setCastAdvantage] = useState(false);
  const [castAtLevelMap, setCastAtLevelMap] = useState<Record<string, number>>({});
  const [attackThrown, setAttackThrown] = useState<Record<number, boolean>>({});
  const [castTargetIds, setCastTargetIds] = useState<string[]>([]);

  const classDefinition = CLASSES.find((c) => c.name === character.class);
  const raceDefinition = RACES.find((r) => r.name === character.race);

  // Token do próprio personagem no mapa de batalha ativo (se houver) - base pra calcular distância
  // até os outros tokens na hora de escolher um alvo pra atacar/conjurar.
  const myToken = mapTokens.find((t) => t.characterId === character.id);
  const targetableTokens = myToken ? mapTokens.filter((t) => t.id !== myToken.id) : [];

  // Combate em andamento e o próprio personagem ainda não rolou iniciativa (ver POST
  // /api/characters/[id]/roll-initiative) - mostra o botão de rolar até isso acontecer.
  const myCombatEntry = myToken ? combatState?.order.find((e) => e.tokenId === myToken.id) : undefined;
  const needsInitiativeRoll = Boolean(myCombatEntry && myCombatEntry.initiative === null);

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
      body: JSON.stringify({
        weaponIndex,
        advantage: attackAdvantage,
        thrown: attackThrown[weaponIndex] ?? false,
      }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleCast(level: number, index: number, castAtLevel?: number) {
    setBusy(true);
    await fetch(`/api/characters/${character.id}/cast`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        level,
        index,
        castAtLevel,
        advantage: castAdvantage,
        targetTokenIds: castTargetIds.length > 0 ? castTargetIds : undefined,
      }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleAddItem() {
    if (!newItemName.trim()) return;
    setBusy(true);
    const inventory = [
      ...character.inventory,
      { name: newItemName.trim(), quantity: newItemQuantity, weight: 0, category: "" },
    ];
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inventory }),
    });
    setBusy(false);
    setNewItemName("");
    setNewItemQuantity(1);
    router.refresh();
  }

  async function handleRemoveItem(index: number) {
    setBusy(true);
    const inventory = character.inventory.filter((_, i) => i !== index);
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inventory }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleAdjustHp(delta: number) {
    setBusy(true);
    const hpCurrent = Math.max(0, Math.min(character.hpMax, character.hpCurrent + delta));
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hpCurrent }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleSetDeathSave(field: "deathSaveSuccesses" | "deathSaveFailures", current: number, n: number) {
    setBusy(true);
    const value = current >= n ? n - 1 : n;
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
    setBusy(false);
    router.refresh();
  }

  const purse = {
    copperCoins: character.copperCoins,
    silverCoins: character.silverCoins,
    electrumCoins: character.electrumCoins,
    goldCoins: character.goldCoins,
    platinumCoins: character.platinumCoins,
  };

  async function handleSpendMoney() {
    if (moneyAmount <= 0) return;
    const result = spendCurrency(purse, moneyCurrency, moneyAmount);
    if (!result.ok) {
      setMoneyError(result.error);
      return;
    }
    setMoneyError(null);
    setBusy(true);
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(result.coins),
    });
    setBusy(false);
    setMoneyAmount(0);
    router.refresh();
  }

  async function handleReceiveMoney() {
    if (moneyAmount <= 0) return;
    setMoneyError(null);
    setBusy(true);
    const coins = receiveCurrency(purse, moneyCurrency, moneyAmount);
    await fetch(`/api/characters/${character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(coins),
    });
    setBusy(false);
    setMoneyAmount(0);
    router.refresh();
  }

  async function handleCheckRoll() {
    setBusy(true);
    await fetch(`/api/characters/${character.id}/roll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "check", checkType, key: checkKey, advantage }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleRawRoll() {
    setBusy(true);
    await fetch(`/api/characters/${character.id}/roll`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "raw", expression: rawExpression }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleRest(kind: "short" | "long") {
    setBusy(true);
    await fetch(`/api/characters/${character.id}/rest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind }),
    });
    setBusy(false);
    router.refresh();
  }

  async function handleRollInitiative() {
    setBusy(true);
    await fetch(`/api/characters/${character.id}/roll-initiative`, { method: "POST" });
    setBusy(false);
    router.refresh();
  }

  const levelsWithSlots = Object.entries(character.spellSlots)
    .filter(([, slot]) => (slot?.total ?? 0) > 0)
    .sort(([a], [b]) => Number(a) - Number(b));
  const armorClass = computeArmorClass(character.attributes.dexterity, character.equippedArmorName, character.hasShieldEquipped);
  const initiativeBonus = abilityModifier(character.attributes.dexterity);
  const totalPurseValue = totalCopperValue(purse);
  const subclass = character.subclass ? getSubclassByKey(character.subclass) : undefined;
  const grantedSpellNames = allGrantedSpellsUpToLevel(subclass, character.level).map((name) => name.toLowerCase());
  const preparedSpellQuota = getKnownSpellQuota(classDefinition, character.level, character.attributes);
  const preparedSpellCount = Object.values(character.spellSlots).reduce(
    (sum, slot) =>
      sum +
      (slot?.spells.filter((s) => s.prepared && s.name.trim() && !grantedSpellNames.includes(s.name.toLowerCase()))
        .length ?? 0),
    0
  );

  return (
    <div className="row" style={{ gap: "0.35rem" }}>
      {needsInitiativeRoll && (
        <button
          className="button button-sm"
          disabled={busy}
          onClick={handleRollInitiative}
          title={`Iniciativa: d20 ${formatModifier(initiativeBonus)}`}
        >
          Rolar iniciativa
        </button>
      )}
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
      <button className="icon-btn" title={`Rolar dados para ${character.name}`} onClick={() => togglePanel("roll")}>
        <DieIcon />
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
          <div className="row" style={{ marginTop: "0.5rem", justifyContent: "center" }}>
            <button
              className="button button-secondary button-sm"
              disabled={busy || character.hpCurrent <= 0}
              onClick={() => handleAdjustHp(-1)}
            >
              - PV
            </button>
            <button
              className="button button-secondary button-sm"
              disabled={busy || character.hpCurrent >= character.hpMax}
              onClick={() => handleAdjustHp(1)}
            >
              + PV
            </button>
          </div>
          {character.hpCurrent <= 0 && (
            <div style={{ marginTop: "0.6rem" }}>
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
                      checked={character.deathSaveSuccesses >= n}
                      disabled={busy}
                      onChange={() => handleSetDeathSave("deathSaveSuccesses", character.deathSaveSuccesses, n)}
                    />
                  ))}
                </div>
                <div className="death-save">
                  <span className="muted">Falhas</span>
                  {[1, 2, 3].map((n) => (
                    <input
                      key={n}
                      type="checkbox"
                      checked={character.deathSaveFailures >= n}
                      disabled={busy}
                      onChange={() => handleSetDeathSave("deathSaveFailures", character.deathSaveFailures, n)}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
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
            Total: {(totalPurseValue / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} PO (
            {totalPurseValue.toLocaleString("pt-BR")} PC)
          </p>
          <div className="stack" style={{ gap: "0.3rem", marginTop: "0.5rem" }}>
            {character.inventory.length === 0 && <p className="muted">Nenhum item registrado.</p>}
            {character.inventory.map((item, index) => (
              <div key={index} className="row-between">
                <div className="row" style={{ gap: "0.4rem", alignItems: "center" }}>
                  {item.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- app roda tudo local (public/uploads), sem CDN de otimização de imagem configurado
                    <img
                      src={item.imageUrl}
                      alt=""
                      className="inventory-item-thumb"
                      onClick={() => setLightboxUrl(item.imageUrl ?? null)}
                    />
                  )}
                  <span>{item.name || "(sem nome)"}</span>
                </div>
                <div className="row" style={{ gap: "0.4rem" }}>
                  <span className="muted">x{item.quantity}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: "1.6rem", height: "1.6rem", fontSize: "0.85rem" }}
                    title={`Remover ${item.name || "item"}`}
                    disabled={busy}
                    onClick={() => handleRemoveItem(index)}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="divider" />
          <div className="row" style={{ gap: "0.35rem" }}>
            <input
              className="input input-sm"
              placeholder="Novo item"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              style={{ flex: 1 }}
            />
            <input
              className="input input-sm"
              type="number"
              min={1}
              value={newItemQuantity}
              onChange={(e) => setNewItemQuantity(Number(e.target.value))}
              style={{ width: 55 }}
            />
            <button type="button" className="button button-secondary button-sm" disabled={busy} onClick={handleAddItem}>
              + Item
            </button>
          </div>

          <div className="row" style={{ gap: "0.35rem", marginTop: "0.5rem" }}>
            <select
              className="input input-sm"
              value={moneyCurrency}
              onChange={(e) => setMoneyCurrency(e.target.value as CoinKey)}
            >
              {(Object.keys(COIN_VALUES_IN_COPPER) as CoinKey[]).map((key) => (
                <option key={key} value={key}>
                  {COIN_LABELS[key]}
                </option>
              ))}
            </select>
            <input
              className="input input-sm"
              type="number"
              min={0}
              value={moneyAmount}
              onChange={(e) => setMoneyAmount(Number(e.target.value))}
              style={{ width: 70 }}
            />
            <button type="button" className="button button-secondary button-sm" disabled={busy} onClick={handleSpendMoney}>
              Gastar
            </button>
            <button type="button" className="button button-secondary button-sm" disabled={busy} onClick={handleReceiveMoney}>
              Receber
            </button>
          </div>
          {moneyError && <p className="error">{moneyError}</p>}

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
      <ImageLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />

      {openPanels.attack && (
        <FloatingPanel title={`Ataque - ${character.name}`} initialPosition={openPanels.attack} onClose={() => closePanel("attack")}>
          <div className="stack" style={{ gap: "0.5rem" }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={attackAdvantage}
                onChange={(e) => setAttackAdvantage(e.target.checked)}
              />
              Atacar com vantagem
            </label>
            {myToken && (
              <p className="muted" style={{ fontSize: "0.8rem" }}>
                Clique em &quot;Atacar&quot; e depois no inimigo no mapa pra mirar.
              </p>
            )}
            {character.weapons.length === 0 && <p className="muted">Nenhuma arma na ficha.</p>}
            {character.weapons.map((weapon, index) => {
              const weaponDef = WEAPONS.find((w) => w.name === weapon.weaponName);
              const proficient = weaponDef ? isProficientWithWeapon(classDefinition, weaponDef, raceDefinition) : false;
              const mod = abilityModifier(character.attributes[weapon.ability]);
              const attackBonus = mod + (proficient ? character.proficiencyBonus : 0) + weapon.magicBonus;
              const damageMod = mod + weapon.magicBonus;
              const thrown = attackThrown[index] ?? false;
              return (
                <div key={index} className="row-between">
                  <span className="muted">
                    {weapon.weaponName} - {formatModifier(attackBonus)} · {weaponDef?.damage}
                    {formatModifier(damageMod)} {weaponDef?.damageType}
                  </span>
                  <div className="row" style={{ gap: "0.4rem", alignItems: "center" }}>
                    {weaponDef?.thrownRange && (
                      <label className="checkbox-row" style={{ fontSize: "0.75rem" }}>
                        <input
                          type="checkbox"
                          checked={thrown}
                          onChange={(e) => setAttackThrown((prev) => ({ ...prev, [index]: e.target.checked }))}
                        />
                        Arremessar
                      </label>
                    )}
                    <button
                      className="button button-sm"
                      disabled={busy}
                      title={myToken ? "Mirar no mapa" : undefined}
                      onClick={() => {
                        if (myToken) {
                          startAttackTargeting({
                            characterId: character.id,
                            weaponIndex: index,
                            weaponName: weapon.weaponName,
                            thrown,
                            advantage: attackAdvantage,
                          });
                          closePanel("attack");
                        } else {
                          handleAttack(index);
                        }
                      }}
                    >
                      Atacar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </FloatingPanel>
      )}

      {openPanels.cast && (
        <FloatingPanel title={`Magias - ${character.name}`} initialPosition={openPanels.cast} onClose={() => closePanel("cast")}>
          <div className="stack" style={{ gap: "0.6rem" }}>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={castAdvantage}
                onChange={(e) => setCastAdvantage(e.target.checked)}
              />
              Conjurar com vantagem
            </label>
            {targetableTokens.length > 0 && (
              <div className="field">
                <label>
                  Alvos pra magia de múltiplos alvos (alvo único e área já miram direto no mapa ao
                  clicar em &quot;Conjurar&quot;)
                </label>
                <div className="stack" style={{ gap: "0.2rem" }}>
                  {targetableTokens.map((t) => (
                    <label key={t.id} className="checkbox-row" style={{ fontSize: "0.8rem" }}>
                      <input
                        type="checkbox"
                        checked={castTargetIds.includes(t.id)}
                        onChange={(e) =>
                          setCastTargetIds((prev) =>
                            e.target.checked ? [...prev, t.id] : prev.filter((id) => id !== t.id)
                          )
                        }
                      />
                      {t.characterName ?? t.label ?? "?"} ({gridDistanceMeters(myToken!, t)}m)
                    </label>
                  ))}
                </div>
              </div>
            )}
            {levelsWithSlots.length > 0 && (
              <div className="row" style={{ gap: "0.35rem", flexWrap: "wrap" }}>
                {levelsWithSlots.map(([level, slot]) => (
                  <span key={level} className="badge">
                    N{level} - {String((slot?.total ?? 0) - (slot?.used ?? 0)).padStart(2, "0")}/
                    {String(slot?.total ?? 0).padStart(2, "0")}
                  </span>
                ))}
                {preparedSpellQuota > 0 && (
                  <span className="badge badge-accent">
                    Preparadas: {preparedSpellCount}/{preparedSpellQuota}
                  </span>
                )}
              </div>
            )}

            <div className="field">
              <label>Filtrar por nível</label>
              <select
                className="input input-sm"
                value={spellLevelFilter}
                onChange={(e) => setSpellLevelFilter(e.target.value)}
              >
                <option value="all">Todos os níveis</option>
                <option value="0">Truques (nível 0)</option>
                {levelsWithSlots.map(([level]) => (
                  <option key={level} value={level}>
                    Nível {level}
                  </option>
                ))}
              </select>
            </div>

            {character.cantrips.filter((c) => c.trim()).length === 0 &&
              Object.values(character.spellSlots).every((slot) => (slot?.spells.filter((s) => s.name.trim()).length ?? 0) === 0) && (
                <p className="muted">Nenhuma magia na ficha.</p>
              )}
            {(spellLevelFilter === "all" || spellLevelFilter === "0") &&
              character.cantrips.map((name, index) => {
                if (!name.trim()) return null;
                const detail = spellDetails[name];
                return (
                  <div key={`c-${index}`} className="row-between">
                    <span className="muted">
                      {formatSpellName(name)}
                      {detail && <> - {summarizeSpell(detail)}</>}
                    </span>
                    <button
                      className="button button-sm"
                      disabled={busy}
                      title={myToken && isMapTargetableSpell(name) ? "Mirar no mapa" : undefined}
                      onClick={() => {
                        if (myToken && isMapTargetableSpell(name)) {
                          startCastTargeting({ characterId: character.id, level: 0, index, spellName: name, advantage: castAdvantage });
                          closePanel("cast");
                        } else {
                          handleCast(0, index);
                        }
                      }}
                    >
                      Conjurar
                    </button>
                  </div>
                );
              })}
            {levelsWithSlots
              .filter(([level]) => spellLevelFilter === "all" || spellLevelFilter === level)
              .map(([level, slot]) => (
                <div key={level} className="stack" style={{ gap: "0.35rem" }}>
                  {(slot?.spells ?? []).length > 0 &&
                    (slot?.spells ?? []).every((entry) => !entry.prepared || !entry.name.trim()) && (
                      <p className="muted" style={{ fontSize: "0.8rem" }}>
                        Nenhuma magia preparada de nível {level} (marque &quot;Preparada&quot; na ficha).
                      </p>
                    )}
                  {(slot?.spells ?? []).map((entry, index) => {
                    if (!entry.name.trim() || !entry.prepared) return null;
                    const detail = spellDetails[entry.name];
                    const baseLevel = Number(level);
                    const upcastLevels = levelsWithSlots.filter(([lvl]) => Number(lvl) >= baseLevel);
                    const mapKey = `${level}-${index}`;
                    const castAtLevel = castAtLevelMap[mapKey] ?? baseLevel;
                    const castSlot = character.spellSlots[String(castAtLevel)];
                    const noSlotsLeft = !castSlot || castSlot.used >= castSlot.total;
                    return (
                      <div key={mapKey} className="stack" style={{ gap: "0.15rem" }}>
                        <div className="row-between">
                          <span className="muted">
                            {formatSpellName(entry.name)}
                            {detail && <> - {summarizeSpell(detail)}</>}
                          </span>
                          <div className="row" style={{ gap: "0.35rem" }}>
                            {upcastLevels.length > 1 && (
                              <select
                                className="input input-sm"
                                style={{ width: 52, textAlign: "center" }}
                                title="Nível do espaço de magia usado"
                                value={castAtLevel}
                                onChange={(e) => setCastAtLevelMap((prev) => ({ ...prev, [mapKey]: Number(e.target.value) }))}
                              >
                                {upcastLevels.map(([lvl]) => (
                                  <option key={lvl} value={lvl}>
                                    N{lvl}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button
                              className="button button-sm"
                              disabled={busy || noSlotsLeft}
                              title={
                                noSlotsLeft
                                  ? "Sem espaços disponíveis nesse nível"
                                  : myToken && isMapTargetableSpell(entry.name)
                                    ? "Mirar no mapa"
                                    : undefined
                              }
                              onClick={() => {
                                if (myToken && isMapTargetableSpell(entry.name)) {
                                  startCastTargeting({
                                    characterId: character.id,
                                    level: baseLevel,
                                    index,
                                    castAtLevel,
                                    spellName: entry.name,
                                    advantage: castAdvantage,
                                  });
                                  closePanel("cast");
                                } else {
                                  handleCast(baseLevel, index, castAtLevel);
                                }
                              }}
                            >
                              Conjurar
                            </button>
                          </div>
                        </div>
                        {upcastLevels.length > 1 && detail?.higherLevels && (
                          <p className="muted" style={{ fontSize: "0.72rem" }}>
                            {detail.higherLevels}
                          </p>
                        )}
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
              PV {character.hpCurrent}/{character.hpMax}
            </span>
            <p className="muted" style={{ fontSize: "0.8rem" }}>
              Descanso curto recupera metade do PV máximo e só pode ser usado uma vez até o próximo descanso
              longo. Descanso longo restaura todo o PV e libera o descanso curto de novo.
            </p>
            <div className="row">
              <button
                className="button button-secondary button-sm"
                disabled={busy || !character.shortRestAvailable}
                title={!character.shortRestAvailable ? "Só disponível depois de um descanso longo" : undefined}
                onClick={() => handleRest("short")}
              >
                Descanso Curto
              </button>
              <button className="button button-secondary button-sm" disabled={busy} onClick={() => handleRest("long")}>
                Descanso Longo
              </button>
            </div>
          </div>
        </FloatingPanel>
      )}

      {openPanels.roll && (
        <FloatingPanel title={`Rolar dados - ${character.name}`} initialPosition={openPanels.roll} onClose={() => closePanel("roll")}>
          <div className="stack" style={{ gap: "0.6rem" }}>
            <div>
              <strong style={{ fontSize: "0.85rem" }}>Atributo, perícia ou salvaguarda</strong>
              <div className="row" style={{ marginTop: "0.35rem", flexWrap: "wrap" }}>
                <select
                  className="input input-sm"
                  value={checkType}
                  onChange={(e) => {
                    const next = e.target.value as "ability" | "skill" | "save";
                    setCheckType(next);
                    setCheckKey(next === "skill" ? SKILLS[0].key : ABILITIES[0].key);
                  }}
                >
                  <option value="ability">Atributo</option>
                  <option value="skill">Perícia</option>
                  <option value="save">Salvaguarda</option>
                </select>
                <select className="input input-sm" value={checkKey} onChange={(e) => setCheckKey(e.target.value)}>
                  {checkType === "skill"
                    ? SKILLS.map((s) => {
                        const abbr = ABILITIES.find((a) => a.key === s.ability)?.abbr ?? "";
                        const proficient = character.skillProficiencies.includes(s.key);
                        const mod =
                          abilityModifier(character.attributes[s.ability]) +
                          (proficient ? character.proficiencyBonus : 0);
                        return (
                          <option key={s.key} value={s.key}>
                            {s.label} ({abbr} | {formatModifier(mod)})
                          </option>
                        );
                      })
                    : ABILITIES.map((a) => {
                        const proficient = checkType === "save" && character.savingThrowProficiencies.includes(a.key);
                        const mod =
                          abilityModifier(character.attributes[a.key]) + (proficient ? character.proficiencyBonus : 0);
                        return (
                          <option key={a.key} value={a.key}>
                            {a.label} ({formatModifier(mod)})
                          </option>
                        );
                      })}
                </select>
              </div>
              <div className="row" style={{ marginTop: "0.35rem" }}>
                <select
                  className="input input-sm"
                  value={advantage}
                  onChange={(e) => setAdvantage(e.target.value as "normal" | "advantage" | "disadvantage")}
                >
                  <option value="normal">Normal</option>
                  <option value="advantage">Vantagem</option>
                  <option value="disadvantage">Desvantagem</option>
                </select>
                <button className="button button-sm" disabled={busy} onClick={handleCheckRoll}>
                  Rolar
                </button>
              </div>
            </div>

            <div className="divider" />

            <div>
              <strong style={{ fontSize: "0.85rem" }}>Dado livre (sem modificador)</strong>
              <div className="row" style={{ marginTop: "0.35rem" }}>
                <input
                  className="input input-sm"
                  placeholder="ex: 2d4, 1d8"
                  value={rawExpression}
                  onChange={(e) => setRawExpression(e.target.value)}
                  style={{ width: 100 }}
                />
                <button className="button button-sm" disabled={busy} onClick={handleRawRoll}>
                  Rolar
                </button>
              </div>
            </div>
          </div>
        </FloatingPanel>
      )}
    </div>
  );
}
