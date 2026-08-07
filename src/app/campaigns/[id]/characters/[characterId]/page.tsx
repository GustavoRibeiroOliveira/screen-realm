import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CharacterSheetForm } from "@/components/CharacterSheetForm";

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
    <main className="page">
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
          hpCurrent: character.hpCurrent,
          hpMax: character.hpMax,
          armorClass: character.armorClass,
          speed: character.speed,
          proficiencyBonus: character.proficiencyBonus,
          notes: character.notes,
          attributes: character.attributes as {
            strength: number;
            dexterity: number;
            constitution: number;
            intelligence: number;
            wisdom: number;
            charisma: number;
          },
        }}
      />
    </main>
  );
}
