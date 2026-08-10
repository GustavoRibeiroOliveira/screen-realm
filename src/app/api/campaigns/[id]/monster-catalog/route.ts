import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { MONSTERS } from "@/data/dnd5e/monsters";

const MAX_RESULTS = 40;

/**
 * Busca no catálogo estático (Manual dos Monstros completo, ~400 criaturas) - devolve só um
 * resumo leve pra lista de busca, não o bloco de estatística inteiro (que só é necessário no
 * momento de instanciar a criatura, ver POST .../monster-catalog/spawn).
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id: campaignId } = await params;
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) {
    return NextResponse.json({ error: "Campanha não encontrada" }, { status: 404 });
  }
  if (campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode consultar o catálogo" }, { status: 403 });
  }

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();

  const filtered = q ? MONSTERS.filter((m) => m.name.toLowerCase().includes(q)) : MONSTERS;
  const results = filtered.slice(0, MAX_RESULTS).map((m) => ({
    key: m.key,
    name: m.name,
    size: m.size,
    type: m.type,
    challengeRating: m.challengeRating,
    xp: m.xp,
    armorClass: m.armorClass,
    hpMax: m.hpMax,
  }));

  return NextResponse.json({ results, total: filtered.length });
}
