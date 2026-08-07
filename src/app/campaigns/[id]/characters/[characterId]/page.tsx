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
}: {
  params: Promise<{ id: string; characterId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const { id: campaignId, characterId } = await params;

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
      <h1>{character.name}</h1>
      <p className="muted" style={{ marginBottom: "1.5rem" }}>
        {character.class} — nível {character.level}
        {readOnly && " (somente leitura)"}
      </p>
      <CharacterSheetForm
        readOnly={readOnly}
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

          armorClass: character.armorClass,
          initiativeBonus: character.initiativeBonus,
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
          featuresAndTraits: character.featuresAndTraits,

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

          spellcastingClass: character.spellcastingClass,
          spellcastingAbility: character.spellcastingAbility,
          spellSaveDC: character.spellSaveDC,
          spellAttackBonus: character.spellAttackBonus,
          cantrips: (character.cantrips as string[]) ?? [],
          spellSlots: (character.spellSlots as SpellSlots) ?? {},
        }}
      />
    </main>
  );
}
