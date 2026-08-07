"use client";

import { useState } from "react";
import type { SpellDefinition } from "@/data/dnd5e";

/**
 * Botão "?" que busca e mostra a descrição completa de uma magia sob
 * demanda - evita importar o catálogo de magias (~440 KB) no cliente só
 * pra mostrar o texto de uma magia por vez.
 */
export function SpellHelp({ name }: { name: string }) {
  const [spell, setSpell] = useState<SpellDefinition | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);

  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (!spell && !loading) {
      setLoading(true);
      setError(false);
      try {
        const res = await fetch(`/api/spells/detail?name=${encodeURIComponent(name)}`);
        if (res.ok) {
          const data = await res.json();
          setSpell(data.spell);
        } else {
          setError(true);
        }
      } catch {
        setError(true);
      }
      setLoading(false);
    }
  }

  if (!name.trim()) return null;

  return (
    <span style={{ position: "relative", display: "inline-block" }}>
      <button
        type="button"
        className="icon-btn"
        title={`O que é ${name}?`}
        onClick={toggle}
        style={{ width: "1.6rem", height: "1.6rem" }}
      >
        ?
      </button>
      {open && (
        <div
          className="panel"
          style={{
            position: "absolute",
            zIndex: 20,
            top: "1.9rem",
            right: 0,
            width: 300,
            fontSize: "0.8rem",
            boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
          }}
        >
          {loading && <p className="muted">Carregando...</p>}
          {error && <p className="muted">Não foi possível carregar essa magia.</p>}
          {spell && (
            <>
              <strong>{spell.name}</strong>{" "}
              <span className="muted">
                - {spell.level === 0 ? "truque" : `círculo ${spell.level}`} · {spell.school}
                {spell.ritual ? " (ritual)" : ""}
              </span>
              <br />
              <span className="muted">
                Tempo de conjuração: {spell.castingTime} · Alcance: {spell.range}
              </span>
              <br />
              <span className="muted">
                Duração: {spell.duration}
                {spell.concentration ? " (concentração)" : ""} · Componentes: {spell.components}
              </span>
              <p style={{ marginTop: "0.5rem" }}>{spell.description}</p>
              {spell.higherLevels && (
                <p className="muted" style={{ marginTop: "0.35rem" }}>
                  Em círculos mais altos: {spell.higherLevels}
                </p>
              )}
            </>
          )}
        </div>
      )}
    </span>
  );
}
