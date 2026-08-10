import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { rollDie, rollDamage, formatSignedNumber } from "@/lib/dice";
import { logChatMessage } from "@/lib/chat";
import type { MonsterAttack } from "@/lib/dnd";

const attackRequestSchema = z.object({
  attackIndex: z.number().int().min(0),
  advantage: z.boolean().default(false),
  targetTokenId: z.string().optional(),
});

/**
 * Rola um ataque de uma criatura da biblioteca (token com `monsterId`) - só o mestre controla
 * NPC/monstro, então não existe checagem de dono como nas rotas de personagem. Só rola e loga no
 * chat (mesmo padrão de ataque/conjuração de personagem - não aplica dano automaticamente em
 * nada, o ajuste de vida do alvo continua manual).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const token = await prisma.token.findUnique({ where: { id }, include: { monster: true, campaign: true } });
  if (!token || !token.monster) {
    return NextResponse.json({ error: "Token de criatura não encontrado" }, { status: 404 });
  }
  if (token.campaign.masterId !== session.user.id) {
    return NextResponse.json({ error: "Só o mestre pode agir com criaturas" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = attackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const attacks = (token.monster.attacks as unknown as MonsterAttack[]) ?? [];
  const attack = attacks[parsed.data.attackIndex];
  if (!attack) {
    return NextResponse.json({ error: "Ataque não encontrado nessa criatura" }, { status: 404 });
  }

  let targetName: string | null = null;
  if (parsed.data.targetTokenId) {
    const targetToken = await prisma.token.findUnique({
      where: { id: parsed.data.targetTokenId },
      include: { character: { select: { name: true } } },
    });
    if (!targetToken || targetToken.campaignId !== token.campaignId) {
      return NextResponse.json({ error: "Alvo inválido" }, { status: 400 });
    }
    targetName = targetToken.character?.name ?? targetToken.label;
  }

  const hasAdvantage = parsed.data.advantage;
  const rolls = hasAdvantage ? [rollDie(20), rollDie(20)] : [rollDie(20)];
  const attackDie = hasAdvantage ? Math.max(...rolls) : rolls[0];
  const attackTotal = attackDie + attack.toHit;

  const damage = rollDamage(attack.damageDice, attack.damageBonus);

  const attackPart = `d20: [${rolls.join(", ")}]${hasAdvantage ? " (vantagem)" : ""} ${formatSignedNumber(attack.toHit)} = ${attackTotal}`;
  const damagePart =
    damage.rolls.length > 0
      ? ` · dano: [${damage.rolls.join(", ")}] ${formatSignedNumber(attack.damageBonus)} = ${damage.total} ${attack.damageType}`
      : ` · dano: ${damage.flatDamage} ${formatSignedNumber(attack.damageBonus)} = ${damage.total} ${attack.damageType}`;
  const targetPart = targetName ? ` em ${targetName}` : "";
  const creatureName = token.label ?? token.monster.name;
  const content = `${creatureName} atacou${targetPart} com ${attack.name} - ${attackPart}${damagePart}`;

  const message = await logChatMessage({
    campaignId: token.campaignId,
    authorId: session.user.id,
    type: "SYSTEM",
    content,
    metadata: {
      kind: "attack",
      characterName: creatureName,
      weaponName: attack.name,
      targetName,
      attackRoll: { die: attackDie, rolls, advantage: hasAdvantage, disadvantage: false, modifier: attack.toHit, total: attackTotal },
      damageRoll: {
        expression: attack.damageDice,
        rolls: damage.rolls,
        modifier: attack.damageBonus,
        total: damage.total,
        damageType: attack.damageType,
      },
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
