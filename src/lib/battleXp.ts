import { prisma } from "@/lib/prisma";
import { logChatMessage } from "@/lib/chat";

/**
 * Tabela de multiplicador de encontro da DMG (regra padrão, não vem do Manual dos Monstros) -
 * ajustada pelo tamanho do grupo. Linhas = quantidade de monstros (1 / 2 / 3-6 / 7-10 / 11-14 /
 * 15+), colunas = tamanho do grupo (até 2 / 3 a 5 / 6+).
 */
const ENCOUNTER_MULTIPLIER_TABLE = [
  [1.5, 1, 0.5],
  [2, 1.5, 1],
  [2.5, 2, 1.5],
  [3, 2.5, 2],
  [4, 3, 2.5],
  [5, 4, 3],
];

function monsterCountBracket(count: number): number {
  if (count <= 1) return 0;
  if (count === 2) return 1;
  if (count <= 6) return 2;
  if (count <= 10) return 3;
  if (count <= 14) return 4;
  return 5;
}

function partySizeBracket(size: number): number {
  if (size <= 2) return 0;
  if (size <= 5) return 1;
  return 2;
}

function encounterMultiplier(monsterCount: number, partySize: number): number {
  return ENCOUNTER_MULTIPLIER_TABLE[monsterCountBracket(monsterCount)][partySizeBracket(partySize)];
}

export type BattleXpResult =
  | {
      ok: true;
      monsterCount: number;
      totalBaseXp: number;
      multiplier: number;
      adjustedXp: number;
      perCharacterXp: number;
      characters: { id: string; name: string }[];
    }
  | { ok: false; reason: "no-map" | "no-monsters" | "no-characters" };

/**
 * Calcula e distribui o XP da batalha atual - considera as criaturas (tokens com `monsterId`) e
 * os personagens (tokens com `characterId`) presentes no mapa de batalha ativo agora. Usado tanto
 * pelo botão manual "Distribuir XP da batalha" quanto pelo encerramento automático de combate
 * (ver POST .../combat, action "end") - nesse segundo caso os casos `ok: false` são só ignorados
 * silenciosamente (encerrar combate não deve falhar por não ter o que distribuir).
 */
export async function computeAndAwardBattleXp(
  campaignId: string,
  activeMapImageId: string | null,
  authorId: string
): Promise<BattleXpResult> {
  if (!activeMapImageId) return { ok: false, reason: "no-map" };

  const tokens = await prisma.token.findMany({
    where: { campaignId, mapImageId: activeMapImageId },
    include: { monster: true, character: { select: { id: true, name: true, experiencePoints: true } } },
  });

  const monsterTokens = tokens.filter((t) => t.monster);
  if (monsterTokens.length === 0) return { ok: false, reason: "no-monsters" };

  const characterById = new Map(tokens.filter((t) => t.character).map((t) => [t.character!.id, t.character!]));
  const characters = [...characterById.values()];
  if (characters.length === 0) return { ok: false, reason: "no-characters" };

  const totalBaseXp = monsterTokens.reduce((sum, t) => sum + (t.monster!.xp ?? 0), 0);
  const multiplier = encounterMultiplier(monsterTokens.length, characters.length);
  const adjustedXp = Math.round(totalBaseXp * multiplier);
  const perCharacterXp = Math.floor(adjustedXp / characters.length);

  if (perCharacterXp > 0) {
    await prisma.$transaction(
      characters.map((c) =>
        prisma.character.update({
          where: { id: c.id },
          data: { experiencePoints: { increment: perCharacterXp } },
        })
      )
    );
  }

  const monsterNames = [...new Set(monsterTokens.map((t) => t.monster!.name))].join(", ");
  const content =
    perCharacterXp > 0
      ? `XP de batalha calculado: ${monsterNames} (${monsterTokens.length} criatura(s), ${totalBaseXp} XP base × ${multiplier}) = ${adjustedXp} XP, ${perCharacterXp} XP pra cada um dos ${characters.length} personagens.`
      : `XP de batalha calculado: ${monsterNames}, mas nenhuma criatura envolvida tem XP cadastrado - nada foi distribuído.`;

  await logChatMessage({
    campaignId,
    authorId,
    type: "SYSTEM",
    content,
    metadata: {
      kind: "xp-award",
      monsterCount: monsterTokens.length,
      totalBaseXp,
      multiplier,
      adjustedXp,
      perCharacterXp,
      characterNames: characters.map((c) => c.name),
    },
  });

  return {
    ok: true,
    monsterCount: monsterTokens.length,
    totalBaseXp,
    multiplier,
    adjustedXp,
    perCharacterXp,
    characters: characters.map((c) => ({ id: c.id, name: c.name })),
  };
}
