import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";
import { rollDie } from "@/lib/dice";
import { computeAndAwardBattleXp } from "@/lib/battleXp";
import { Prisma } from "@/generated/prisma/client";

const combatActionSchema = z.object({
  action: z.enum(["start", "next", "end"]),
});

// `initiative: null` = token de personagem que ainda não rolou a própria iniciativa (ver POST
// /api/characters/[id]/roll-initiative) - fica no fim da ordem (ver `sortOrder` abaixo) até rolar.
type CombatOrderEntry = { tokenId: string; name: string; initiative: number | null };
type CombatState = { round: number; currentIndex: number; order: CombatOrderEntry[] };

/** Ordena por iniciativa decrescente, com pendente (`null`) sempre por último - `Array.sort` é
 * estável, então iniciativas empatadas mantêm a ordem relativa anterior. */
function sortOrder(order: CombatOrderEntry[]): CombatOrderEntry[] {
  return [...order].sort((a, b) => (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity));
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) {
    return NextResponse.json({ error: "Campanha não encontrada" }, { status: 404 });
  }
  if (campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode controlar o combate" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = combatActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.action === "start") {
    if (campaign.mode !== "BATTLE" || !campaign.activeMapImageId) {
      return NextResponse.json({ error: "Escolha um mapa de batalha ativo antes de iniciar a batalha" }, { status: 400 });
    }

    const tokens = await prisma.token.findMany({
      where: { campaignId: id, mapImageId: campaign.activeMapImageId },
      include: { character: { select: { name: true } } },
    });

    if (tokens.length === 0) {
      return NextResponse.json({ error: "Nenhum token no mapa pra entrar em combate" }, { status: 400 });
    }

    // Criatura/NPC rola sozinha (mestre não precisa fazer nada); personagem de jogador fica
    // pendente (initiative: null) até o próprio jogador rolar a iniciativa dele - ver POST
    // /api/characters/[id]/roll-initiative. É isso que torna a etapa interativa pro jogador em
    // vez de o mestre rolar por todo mundo de uma vez.
    const order: CombatOrderEntry[] = sortOrder(
      tokens.map((token) => {
        const name = token.character?.name ?? token.label ?? "?";
        if (token.characterId) {
          return { tokenId: token.id, name, initiative: null };
        }
        return { tokenId: token.id, name, initiative: rollDie(20) };
      })
    );

    const combatState: CombatState = { round: 1, currentIndex: 0, order };
    await prisma.campaign.update({ where: { id }, data: { combatState } });
    await broadcastCampaignUpdate(id);
    return NextResponse.json({ combatState });
  }

  const current = campaign.combatState as CombatState | null;
  if (!current) {
    return NextResponse.json({ error: "Nenhum combate ativo" }, { status: 400 });
  }

  if (parsed.data.action === "next") {
    let { round, currentIndex } = current;
    currentIndex += 1;
    if (currentIndex >= current.order.length) {
      currentIndex = 0;
      round += 1;
    }
    const combatState: CombatState = { round, currentIndex, order: current.order };
    await prisma.campaign.update({ where: { id }, data: { combatState } });
    await broadcastCampaignUpdate(id);
    return NextResponse.json({ combatState });
  }

  // action === "end" - distribui XP da batalha automaticamente (silencioso se não houver criatura
  // com XP ou personagem no mapa, encerrar combate nunca deve falhar por causa disso) e limpa só
  // os tokens de criatura do mapa ativo (token de personagem/NPC livre continua no lugar).
  const xpResult = await computeAndAwardBattleXp(id, campaign.activeMapImageId, session.user.id);

  if (campaign.activeMapImageId) {
    await prisma.token.deleteMany({
      where: { campaignId: id, mapImageId: campaign.activeMapImageId, monsterId: { not: null } },
    });
  }

  await prisma.campaign.update({ where: { id }, data: { combatState: Prisma.DbNull } });
  await broadcastCampaignUpdate(id);
  return NextResponse.json({ combatState: null, xp: xpResult.ok ? xpResult : null });
}
