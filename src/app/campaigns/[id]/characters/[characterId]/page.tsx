import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CharacterSheetForm } from "@/components/CharacterSheetForm";
import {
  DEFAULT_ATTRIBUTES,
  type Attributes,
  type CharacterWeapon,
  type InventoryItem,
  type SpellSlots,
} from "@/lib/dnd";

export default async function CharacterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; characterId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const { id: campaignId, characterId } = await params;
  const { tab } = await searchParams;

  const character = await prisma.character.findUnique({
    where: { id: characterId },
    include: { campaign: { include: { members: true } } },
  });

  const isMember = character?.campaign.members.some((member) => member.userId === session.user.id);
  if (!character || character.campaignId !== campaignId || !isMember) {
    notFound();
  }

  const isMaster = character.campaign.masterId === session.user.id;
  const isOwner = character.ownerId === session.user.id;
  const readOnly = !isMaster && !isOwner;

  return (
    <main className="page page-wide">
      <Link href={`/campaigns/${campaignId}`} className="muted">
        ← Voltar para a campanha
      </Link>
      <h1 style={{ marginTop: "0.5rem" }}>{character.name}</h1>
      <p className="muted" style={{ marginBottom: "1.5rem" }}>
        {character.class} - nível {character.level}
        {readOnly && " (somente leitura)"}
      </p>
      <CharacterSheetForm
        readOnly={readOnly}
        isMaster={isMaster}
        initialTab={tab}
        character={{
          id: character.id,
          name: character.name,
          class: character.class,
          race: character.race,
          level: character.level,
          background: character.background,
          alignment: character.alignment,
          experiencePoints: character.experiencePoints,

          attributes: (character.attributes as Attributes) ?? DEFAULT_ATTRIBUTES,
          inspiration: character.inspiration,
          proficiencyBonus: character.proficiencyBonus,

          savingThrowProficiencies: (character.savingThrowProficiencies as string[]) ?? [],
          skillProficiencies: (character.skillProficiencies as string[]) ?? [],
          languages: (character.languages as string[]) ?? [],

          speed: character.speed,
          hpCurrent: character.hpCurrent,
          hpMax: character.hpMax,
          hpTemp: character.hpTemp,
          hitDiceTotal: character.hitDiceTotal,
          hitDiceUsed: character.hitDiceUsed,
          deathSaveSuccesses: character.deathSaveSuccesses,
          deathSaveFailures: character.deathSaveFailures,

          weapons: (character.weapons as CharacterWeapon[]) ?? [],
          inventory: (character.inventory as InventoryItem[]) ?? [],

          equippedArmorName: character.equippedArmorName,
          hasShieldEquipped: character.hasShieldEquipped,

          equipment: character.equipment,
          copperCoins: character.copperCoins,
          silverCoins: character.silverCoins,
          electrumCoins: character.electrumCoins,
          goldCoins: character.goldCoins,
          platinumCoins: character.platinumCoins,

          otherProficienciesLanguages: character.otherProficienciesLanguages,

          personalityTraits: character.personalityTraits,
          ideals: character.ideals,
          bonds: character.bonds,
          flaws: character.flaws,
          fightingStyle: character.fightingStyle,
          subclass: character.subclass,
          expertiseSkills: (character.expertiseSkills as string[]) ?? [],

          age: character.age,
          height: character.height,
          weight: character.weight,
          eyeColor: character.eyeColor,
          skinColor: character.skinColor,
          hairColor: character.hairColor,
          appearance: character.appearance,
          alliesOrganizations: character.alliesOrganizations,
          additionalFeaturesAndTraits: character.additionalFeaturesAndTraits,
          backstory: character.backstory,
          treasure: character.treasure,

          cantrips: (character.cantrips as string[]) ?? [],
          spellSlots: (character.spellSlots as SpellSlots) ?? {},
        }}
      />
    </main>
  );
}
