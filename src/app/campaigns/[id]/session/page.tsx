import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ChatBox } from "@/components/ChatBox";
import { SessionCharacterActions } from "@/components/SessionCharacterActions";
import { DEFAULT_ATTRIBUTES, type Attributes, type CharacterWeapon, type InventoryItem, type SpellSlots } from "@/lib/dnd";

const CHAT_HISTORY_LIMIT = 50;

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const { id } = await params;

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      characters: { include: { owner: true } },
    },
  });

  const membership = campaign
    ? await prisma.campaignMember.findUnique({
        where: { campaignId_userId: { campaignId: campaign.id, userId: session.user.id } },
      })
    : null;

  if (!campaign || !membership) {
    notFound();
  }

  const myCharacters = campaign.characters.filter((character) => character.ownerId === session.user.id);

  const recentMessages = await prisma.chatMessage.findMany({
    where: { campaignId: campaign.id },
    include: { author: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: CHAT_HISTORY_LIMIT,
  });
  const chatMessages = recentMessages
    .slice()
    .reverse()
    .map((message) => ({
      id: message.id,
      content: message.content,
      createdAt: message.createdAt.toISOString(),
      authorName: message.author.name,
      type: message.type,
      metadata: message.metadata as { kind?: string } | null,
    }));

  return (
    <main className="session-page">
      <div className="session-toolbar">
        <div>
          <h1 style={{ fontSize: "1.2rem", marginBottom: 0 }}>{campaign.name}</h1>
          <Link href={`/campaigns/${campaign.id}`} className="muted">
            ← Voltar para a campanha
          </Link>
        </div>
        <div className="session-toolbar-links">
          {myCharacters.length === 0 ? (
            <Link className="button button-secondary button-sm" href={`/campaigns/${campaign.id}/characters/new`}>
              Criar personagem
            </Link>
          ) : (
            myCharacters.map((character) => {
              const base = `/campaigns/${campaign.id}/characters/${character.id}`;
              return (
                <div key={character.id} className="session-character-group">
                  <span className="muted" style={{ fontSize: "0.72rem" }}>
                    {character.name}
                  </span>
                  <SessionCharacterActions
                    character={{
                      id: character.id,
                      name: character.name,
                      class: character.class,
                      level: character.level,
                      race: character.race,
                      background: character.background,
                      alignment: character.alignment,
                      attributes: (character.attributes as Attributes) ?? DEFAULT_ATTRIBUTES,
                      proficiencyBonus: character.proficiencyBonus,
                      weapons: (character.weapons as CharacterWeapon[]) ?? [],
                      cantrips: (character.cantrips as string[]) ?? [],
                      spellSlots: (character.spellSlots as SpellSlots) ?? {},
                      hpCurrent: character.hpCurrent,
                      hpMax: character.hpMax,
                      hitDiceTotal: character.hitDiceTotal,
                      hitDiceUsed: character.hitDiceUsed,
                      inventory: (character.inventory as InventoryItem[]) ?? [],
                      equippedArmorName: character.equippedArmorName,
                      hasShieldEquipped: character.hasShieldEquipped,
                      copperCoins: character.copperCoins,
                      silverCoins: character.silverCoins,
                      electrumCoins: character.electrumCoins,
                      goldCoins: character.goldCoins,
                      platinumCoins: character.platinumCoins,
                      sheetUrl: `${base}?tab=Principal`,
                    }}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="session-layout">
        <div className="session-grid-placeholder">
          <div className="session-grid-placeholder-inner">
            <strong>Grid do mapa</strong>
            <p className="muted" style={{ marginTop: "0.4rem" }}>
              O tabuleiro interativo (mapa, tokens, movimentação em tempo real) chega na Fase 3. Por enquanto
              esse é só um espaço reservado.
            </p>
          </div>
        </div>

        <div className="session-chat-panel">
          <ChatBox campaignId={campaign.id} messages={chatMessages} variant="fill" />
        </div>
      </div>
    </main>
  );
}
