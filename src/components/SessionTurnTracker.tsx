// initiative: null = personagem que ainda não rolou a própria iniciativa (ver botão "Rolar
// iniciativa" em SessionCharacterActions.tsx) - fica no fim da ordem até rolar.
export type CombatOrderEntry = { tokenId: string; name: string; initiative: number | null };
export type CombatState = { round: number; currentIndex: number; order: CombatOrderEntry[] };

export function SessionTurnTracker({ combatState }: { combatState: CombatState | null }) {
  if (!combatState || combatState.order.length === 0) return null;

  return (
    <div className="session-turn-tracker">
      <span className="session-turn-tracker-round">Rodada {combatState.round}</span>
      <div className="session-turn-tracker-order">
        {combatState.order.map((entry, index) => (
          <span
            key={entry.tokenId}
            className={
              index === combatState.currentIndex
                ? "session-turn-pill session-turn-pill-active"
                : "session-turn-pill"
            }
          >
            {entry.name} <span className="muted">{entry.initiative ?? "?"}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
