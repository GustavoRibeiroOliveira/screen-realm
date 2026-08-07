import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { abilityModifier, type Attributes, type CharacterWeapon } from "@/lib/dnd";
import { getWeaponByName } from "@/data/dnd5e";
import { rollDie, rollDamage, formatSignedNumber } from "@/lib/dice";

const attackRequestSchema = z.object({
  weaponIndex: z.number().int().min(0),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { id } = await params;

  const character = await prisma.character.findUnique({
    where: { id },
    include: { campaign: true },
  });
  if (!character) {
    return NextResponse.json({ error: "Personagem não encontrado" }, { status: 404 });
  }

  const canAct = character.ownerId === session.user.id || character.campaign.masterId === session.user.id;
  if (!canAct) {
    return NextResponse.json({ error: "Sem permissão para agir com esse personagem" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = attackRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const weapons = (character.weapons as CharacterWeapon[]) ?? [];
  const entry = weapons[parsed.data.weaponIndex];
  if (!entry) {
    return NextResponse.json({ error: "Arma não encontrada na ficha" }, { status: 404 });
  }

  const weaponDef = getWeaponByName(entry.weaponName);
  if (!weaponDef) {
    return NextResponse.json({ error: "Arma desconhecida no catálogo" }, { status: 400 });
  }

  const attributes = character.attributes as Attributes;
  const abilityMod = abilityModifier(attributes[entry.ability]);
  const attackBonus = abilityMod + (entry.proficient ? character.proficiencyBonus : 0) + entry.magicBonus;

  const attackDie = rollDie(20);
  const attackTotal = attackDie + attackBonus;

  const damageModifier = abilityMod + entry.magicBonus;
  const damage = rollDamage(weaponDef.damage, damageModifier);
  const hasDamage = weaponDef.damage.trim() !== "–";

  const attackPart = `d20: [${attackDie}] ${formatSignedNumber(attackBonus)} = ${attackTotal}`;
  const damagePart = hasDamage
    ? damage.rolls.length > 0
      ? ` · dano: [${damage.rolls.join(", ")}] ${formatSignedNumber(damageModifier)} = ${damage.total} ${weaponDef.damageType}`
      : ` · dano: ${damage.flatDamage} ${formatSignedNumber(damageModifier)} = ${damage.total} ${weaponDef.damageType}`
    : "";
  const content = `${character.name} atacou com ${weaponDef.name} - ${attackPart}${damagePart}`;

  const message = await prisma.chatMessage.create({
    data: {
      campaignId: character.campaignId,
      authorId: session.user.id,
      type: "SYSTEM",
      content,
      metadata: {
        kind: "attack",
        characterName: character.name,
        weaponName: weaponDef.name,
        attackRoll: { die: attackDie, modifier: attackBonus, total: attackTotal },
        damageRoll: hasDamage
          ? {
              expression: weaponDef.damage,
              rolls: damage.rolls,
              modifier: damageModifier,
              total: damage.total,
              damageType: weaponDef.damageType,
            }
          : null,
      },
    },
  });

  return NextResponse.json({ message }, { status: 201 });
}
