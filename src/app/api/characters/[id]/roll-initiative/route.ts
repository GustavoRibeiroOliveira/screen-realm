import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { abilityModifier, type Attributes } from "@/lib/dnd";
import { rollDie, formatSignedNumber } from "@/lib/dice";
import { logChatMessage } from "@/lib/chat";

type CombatOrderEntry = { tokenId: string; name: string; initiative: number | null };
type CombatState = { round: number; currentIndex: number; order: CombatOrderEntry[] };

/**
 * O próprio jogador rola a iniciativa do personagem dele (etapa deixada pendente por
 * POST /api/campaigns/[id]/combat, action "start", pra ficar interativo em vez do mestre rolar
 * por todo mundo de uma vez). Reordena o combate pela nova iniciativa, preservando de qual token
 * é a vez atual mesmo que a posição dele na lista mude com o reordenamento.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const character = await prisma.character.findUnique({ where: { id }, include: { campaign: true } });
  if (!character) {
    return NextResponse.json({ error: "Personagem não encontrado" }, { status: 404 });
  }

  const canAct = character.ownerId === session.user.id || character.campaign.masterId === session.user.id;
  if (!canAct) {
    return NextResponse.json({ error: "Sem permissão para agir com esse personagem" }, { status: 403 });
  }

  const combatState = character.campaign.combatState as CombatState | null;
  if (!combatState) {
    return NextResponse.json({ error: "Nenhum combate ativo" }, { status: 400 });
  }

  const token = await prisma.token.findFirst({ where: { characterId: character.id, campaignId: character.campaignId } });
  const entry = token ? combatState.order.find((e) => e.tokenId === token.id) : undefined;
  if (!token || !entry) {
    return NextResponse.json({ error: "Personagem não está no combate" }, { status: 400 });
  }
  if (entry.initiative !== null) {
    return NextResponse.json({ error: "Iniciativa já rolada" }, { status: 400 });
  }

  const dexMod = abilityModifier((character.attributes as Attributes).dexterity);
  const die = rollDie(20);
  const total = die + dexMod;

  const currentTokenId = combatState.order[combatState.currentIndex]?.tokenId;
  const updatedOrder = combatState.order.map((e) => (e.tokenId === token.id ? { ...e, initiative: total } : e));
  const sortedOrder = [...updatedOrder].sort((a, b) => (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity));
  const newIndex = Math.max(
    0,
    sortedOrder.findIndex((e) => e.tokenId === currentTokenId)
  );

  const newCombatState: CombatState = { round: combatState.round, currentIndex: newIndex, order: sortedOrder };
  await prisma.campaign.update({ where: { id: character.campaignId }, data: { combatState: newCombatState } });

  const content = `${character.name} rolou iniciativa: d20 [${die}] ${formatSignedNumber(dexMod)} = ${total}`;
  await logChatMessage({
    campaignId: character.campaignId,
    authorId: session.user.id,
    type: "SYSTEM",
    content,
    metadata: { kind: "check", characterName: character.name, checkType: "initiative", rolls: [die], modifier: dexMod, total },
  });

  return NextResponse.json({ combatState: newCombatState });
}
