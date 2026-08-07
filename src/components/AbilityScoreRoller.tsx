"use client";

import { useState } from "react";
import { ABILITIES, type AbilityKey, type Attributes } from "@/lib/dnd";

type Method = "4d6" | "standard" | "pointbuy";

const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
const POINT_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const DEFAULT_POINT_BUY: Attributes = {
  strength: 8,
  dexterity: 8,
  constitution: 8,
  intelligence: 8,
  wisdom: 8,
  charisma: 8,
};

function rollAbilityScore(): number {
  const rolls = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6));
  rolls.sort((a, b) => b - a);
  return rolls[0] + rolls[1] + rolls[2];
}

export function AbilityScoreRoller({
  onApply,
  onClose,
}: {
  onApply: (attributes: Attributes) => void;
  onClose: () => void;
}) {
  const [method, setMethod] = useState<Method | null>(null);
  const [pool, setPool] = useState<number[] | null>(null);
  const [assignment, setAssignment] = useState<Partial<Record<AbilityKey, number | null>>>({});
  const [pointBuy, setPointBuy] = useState<Attributes>(DEFAULT_POINT_BUY);

  function chooseMethod(m: Method) {
    setMethod(m);
    setAssignment({});
    if (m === "4d6") {
      setPool(Array.from({ length: 6 }, rollAbilityScore).sort((a, b) => b - a));
    } else if (m === "standard") {
      setPool([...STANDARD_ARRAY]);
    } else {
      setPool(null);
    }
  }

  const usedValues = Object.values(assignment).filter((v): v is number => v !== null && v !== undefined);

  function availableFor(ability: AbilityKey): number[] {
    if (!pool) return [];
    const current = assignment[ability];
    const counts = new Map<number, number>();
    for (const v of pool) counts.set(v, (counts.get(v) ?? 0) + 1);
    for (const v of usedValues) {
      if (v !== current) counts.set(v, (counts.get(v) ?? 0) - 1);
    }
    const available: number[] = [];
    for (const [v, c] of counts) {
      if (c > 0) available.push(v);
    }
    if (current != null && !available.includes(current)) available.push(current);
    return available.sort((a, b) => b - a);
  }

  const pointBuyTotal = ABILITIES.reduce((sum, { key }) => sum + (POINT_COST[pointBuy[key]] ?? 0), 0);
  const pointsRemaining = 27 - pointBuyTotal;
  const allAssigned = method === "pointbuy" ? true : ABILITIES.every(({ key }) => assignment[key] != null);

  function handleApply() {
    if (method === "pointbuy") {
      onApply(pointBuy);
      return;
    }
    if (!pool) return;
    const attrs = {} as Attributes;
    for (const { key } of ABILITIES) {
      const v = assignment[key];
      if (!v) return;
      attrs[key] = v;
    }
    onApply(attrs);
  }

  return (
    <div className="card" style={{ marginBottom: "1rem" }}>
      <div className="row-between" style={{ marginBottom: "0.5rem" }}>
        <h3 style={{ marginBottom: 0 }}>🎲 Gerar atributos</h3>
        <button type="button" className="button button-secondary button-sm" onClick={onClose}>
          Fechar
        </button>
      </div>
      <p className="muted" style={{ marginBottom: "0.75rem" }}>
        Escolha um dos três métodos oficiais do Livro do Jogador.
      </p>
      <div className="row" style={{ marginBottom: "0.75rem", flexWrap: "wrap" }}>
        <button
          type="button"
          className={method === "4d6" ? "button button-sm" : "button button-secondary button-sm"}
          onClick={() => chooseMethod("4d6")}
        >
          Rolar 4d6 (soma os 3 maiores)
        </button>
        <button
          type="button"
          className={method === "standard" ? "button button-sm" : "button button-secondary button-sm"}
          onClick={() => chooseMethod("standard")}
        >
          Conjunto padrão (15,14,13,12,10,8)
        </button>
        <button
          type="button"
          className={method === "pointbuy" ? "button button-sm" : "button button-secondary button-sm"}
          onClick={() => chooseMethod("pointbuy")}
        >
          Compra por pontos (27 pontos)
        </button>
      </div>

      {method === "4d6" && pool && (
        <div className="row-between" style={{ marginBottom: "0.5rem" }}>
          <span className="muted">Valores rolados: {pool.join(", ")}</span>
        </div>
      )}

      {(method === "4d6" || method === "standard") && pool && (
        <div className="grid-3">
          {ABILITIES.map(({ key, label }) => (
            <div className="field" key={key}>
              <label>{label}</label>
              <select
                className="input input-sm"
                value={assignment[key] ?? ""}
                onChange={(e) =>
                  setAssignment((prev) => ({ ...prev, [key]: e.target.value ? Number(e.target.value) : null }))
                }
              >
                <option value="">-</option>
                {availableFor(key).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {method === "pointbuy" && (
        <>
          <p className="muted" style={{ marginBottom: "0.5rem" }}>
            Pontos restantes:{" "}
            <strong style={{ color: pointsRemaining < 0 ? "var(--danger)" : undefined }}>{pointsRemaining}</strong>{" "}
            de 27 (cada valor pode ir de 8 a 15 antes dos bônus raciais)
          </p>
          <div className="grid-3">
            {ABILITIES.map(({ key, label }) => (
              <div className="field" key={key}>
                <label>{label}</label>
                <div className="row">
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    disabled={pointBuy[key] <= 8}
                    onClick={() => setPointBuy((p) => ({ ...p, [key]: p[key] - 1 }))}
                  >
                    −
                  </button>
                  <span className="stat-value" style={{ minWidth: "1.8rem", textAlign: "center" }}>
                    {pointBuy[key]}
                  </span>
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    disabled={pointBuy[key] >= 15}
                    onClick={() => setPointBuy((p) => ({ ...p, [key]: p[key] + 1 }))}
                  >
                    +
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {method && (
        <button
          type="button"
          className="button"
          style={{ marginTop: "0.75rem" }}
          disabled={!allAssigned || (method === "pointbuy" && pointsRemaining < 0)}
          onClick={handleApply}
        >
          Aplicar atributos
        </button>
      )}
    </div>
  );
}
