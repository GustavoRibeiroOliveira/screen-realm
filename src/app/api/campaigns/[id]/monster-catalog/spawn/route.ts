import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { broadcastCampaignUpdate } from "@/lib/socketServer";
import { getMonsterByKey } from "@/data/dnd5e/monsters";
import type { MonsterAttack } from "@/lib/dnd";

const spawnSchema = z.object({
  catalogKey: z.string(),
  mapImageId: z.string(),
  quantity: z.number().int().min(1).max(20).default(1),
  gridX: z.number().int().min(0).max(200).default(0),
  gridY: z.number().int().min(0).max(200).default(0),
});

/** Monta um resumo legível dos campos do catálogo que não têm campo próprio no banco (a criatura
 * completa fica só no catálogo estático, ver comentário de `Monster.catalogKey` no schema). */
function buildNotes(def: NonNullable<ReturnType<typeof getMonsterByKey>>): string {
  const lines: string[] = [`${def.type} ${def.size}${def.subtype ? ` (${def.subtype})` : ""}, ${def.alignment}`];
  if (def.savingThrows) lines.push(`Testes de Resistência: ${def.savingThrows}`);
  if (def.skills) lines.push(`Perícias: ${def.skills}`);
  if (def.vulnerabilities) lines.push(`Vulnerabilidade a Dano: ${def.vulnerabilities}`);
  if (def.resistances) lines.push(`Resistência a Dano: ${def.resistances}`);
  if (def.immunities) lines.push(`Imunidade a Dano: ${def.immunities}`);
  if (def.conditionImmunities) lines.push(`Imunidade a Condição: ${def.conditionImmunities}`);
  if (def.senses) lines.push(`Sentidos: ${def.senses}`);
  if (def.languages) lines.push(`Idiomas: ${def.languages}`);
  if (def.traits) lines.push(`Traços: ${def.traits}`);
  if (def.bonusActions) lines.push(`Ações Bônus: ${def.bonusActions}`);
  if (def.reactions) lines.push(`Reações: ${def.reactions}`);
  if (def.legendaryActions) lines.push(`Ações Lendárias: ${def.legendaryActions}`);
  if (def.lairActions) lines.push(`Ações de Covil: ${def.lairActions}`);
  if (def.regionalEffects) lines.push(`Efeitos Regionais: ${def.regionalEffects}`);
  return lines.join("\n");
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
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
    return NextResponse.json({ error: "Só o mestre pode adicionar criaturas" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = spawnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { catalogKey, mapImageId, quantity, gridX, gridY } = parsed.data;

  const mapImage = await prisma.campaignImage.findUnique({ where: { id: mapImageId } });
  if (!mapImage || mapImage.campaignId !== campaignId || mapImage.type !== "BATTLE_GRID") {
    return NextResponse.json({ error: "Mapa inválido" }, { status: 400 });
  }

  const def = getMonsterByKey(catalogKey);
  if (!def) {
    return NextResponse.json({ error: "Criatura não encontrada no catálogo" }, { status: 404 });
  }

  // Reaproveita o modelo já clonado nessa campanha (se o mestre já pegou esse mesmo monstro
  // antes), em vez de criar uma cópia nova a cada vez - cada TOKEN continua com vida própria de
  // qualquer forma, então reaproveitar o modelo não afeta a independência entre instâncias.
  let monster = await prisma.monster.findFirst({ where: { campaignId, catalogKey } });
  if (!monster) {
    const attacks: MonsterAttack[] = def.attacks.map((a) => ({
      name: a.name,
      toHit: a.toHit ?? 0,
      damageDice: a.damageDice ?? "1d4",
      damageBonus: a.damageBonus ?? 0,
      damageType: a.damageType ?? "-",
    }));
    monster = await prisma.monster.create({
      data: {
        campaignId,
        catalogKey,
        name: def.name,
        armorClass: def.armorClass,
        hpMax: def.hpMax,
        speed: def.speed.walk,
        attacks,
        notes: buildNotes(def),
        xp: def.xp,
        size: def.size,
      },
    });
  }

  const tokens = await prisma.$transaction(
    Array.from({ length: quantity }, (_, i) =>
      prisma.token.create({
        data: {
          campaignId,
          mapImageId,
          monsterId: monster!.id,
          hpCurrent: monster!.hpMax,
          label: quantity > 1 ? `${def.name} ${i + 1}` : def.name,
          gridX: Math.min(200, gridX + i),
          gridY,
        },
      })
    )
  );

  await broadcastCampaignUpdate(campaignId);

  return NextResponse.json({ monster, tokens }, { status: 201 });
}
