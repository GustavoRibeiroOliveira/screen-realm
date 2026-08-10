"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";

export type TargetingMode =
  | {
      kind: "attack";
      characterId: string;
      weaponIndex: number;
      /** Nome da arma (catálogo) - só pra `SessionMap` calcular alcance, não vai na requisição. */
      weaponName: string;
      thrown: boolean;
      advantage: boolean;
    }
  | {
      kind: "cast";
      characterId: string;
      level: number;
      index: number;
      castAtLevel?: number;
      /** Nome da magia (catálogo) - só pra `SessionMap` calcular alcance/área, não vai na requisição. */
      spellName: string;
      advantage: boolean;
    };

type SessionTargetingValue = {
  targetingMode: TargetingMode | null;
  startAttackTargeting: (args: {
    characterId: string;
    weaponIndex: number;
    weaponName: string;
    thrown: boolean;
    advantage: boolean;
  }) => void;
  startCastTargeting: (args: {
    characterId: string;
    level: number;
    index: number;
    castAtLevel?: number;
    spellName: string;
    advantage: boolean;
  }) => void;
  cancelTargeting: () => void;
  confirmTarget: (tokenId: string) => void;
  /** Confirma magia de área direcional (cone/linha, sempre com origem no próprio conjurador) -
   * não tem um token-alvo, só o ângulo de mira em graus (`Math.atan2(dy, dx)`, mesma convenção de
   * `src/lib/gridDistance.ts`). */
  confirmDirectionalCast: (aimAngleDeg: number) => void;
};

const SessionTargetingContext = createContext<SessionTargetingValue | null>(null);

/**
 * Estado de "mirando" (qual ataque/magia o jogador está prestes a usar, esperando escolher o
 * alvo no mapa) - compartilhado entre `SessionCharacterActions` (dispara a mira) e `SessionMap`
 * (mostra o feedback visual e confirma o alvo), que hoje são componentes irmãos sem estado em
 * comum. É só estado local do navegador de quem está mirando - não sincroniza por socket, só o
 * resultado final (o ataque/a magia em si) precisa aparecer pra todo mundo, e isso já acontece
 * pelo `broadcastCampaignUpdate` que as rotas de ataque/conjuração disparam.
 */
export function SessionTargetingProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [targetingMode, setTargetingMode] = useState<TargetingMode | null>(null);

  const startAttackTargeting = useCallback<SessionTargetingValue["startAttackTargeting"]>((args) => {
    setTargetingMode({ kind: "attack", ...args });
  }, []);

  const startCastTargeting = useCallback<SessionTargetingValue["startCastTargeting"]>((args) => {
    setTargetingMode({ kind: "cast", ...args });
  }, []);

  const cancelTargeting = useCallback(() => setTargetingMode(null), []);

  const confirmTarget = useCallback(
    async (tokenId: string) => {
      const mode = targetingMode;
      if (!mode) return;
      setTargetingMode(null);

      if (mode.kind === "attack") {
        const res = await fetch(`/api/characters/${mode.characterId}/attack`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            weaponIndex: mode.weaponIndex,
            advantage: mode.advantage,
            thrown: mode.thrown,
            targetTokenId: tokenId,
          }),
        });
        if (res.ok) router.refresh();
      } else {
        const res = await fetch(`/api/characters/${mode.characterId}/cast`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            level: mode.level,
            index: mode.index,
            castAtLevel: mode.castAtLevel,
            advantage: mode.advantage,
            targetTokenIds: [tokenId],
          }),
        });
        if (res.ok) router.refresh();
      }
    },
    [targetingMode, router]
  );

  const confirmDirectionalCast = useCallback(
    async (aimAngleDeg: number) => {
      const mode = targetingMode;
      if (!mode || mode.kind !== "cast") return;
      setTargetingMode(null);

      const res = await fetch(`/api/characters/${mode.characterId}/cast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level: mode.level,
          index: mode.index,
          castAtLevel: mode.castAtLevel,
          advantage: mode.advantage,
          aimAngleDeg,
        }),
      });
      if (res.ok) router.refresh();
    },
    [targetingMode, router]
  );

  const value = useMemo(
    () => ({ targetingMode, startAttackTargeting, startCastTargeting, cancelTargeting, confirmTarget, confirmDirectionalCast }),
    [targetingMode, startAttackTargeting, startCastTargeting, cancelTargeting, confirmTarget, confirmDirectionalCast]
  );

  return <SessionTargetingContext.Provider value={value}>{children}</SessionTargetingContext.Provider>;
}

export function useSessionTargeting(): SessionTargetingValue {
  const ctx = useContext(SessionTargetingContext);
  if (!ctx) {
    throw new Error("useSessionTargeting precisa estar dentro de <SessionTargetingProvider>");
  }
  return ctx;
}
