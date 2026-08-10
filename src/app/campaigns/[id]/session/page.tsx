import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ChatBox } from "@/components/ChatBox";
import { SessionCharacterActions } from "@/components/SessionCharacterActions";
import { SessionRealtime } from "@/components/SessionRealtime";
import { SessionMapControls } from "@/components/SessionMapControls";
import { SessionMapLoader } from "@/components/SessionMapLoader";
import { SessionTurnTracker, type CombatState } from "@/components/SessionTurnTracker";
import { SessionGiftControls } from "@/components/SessionGiftControls";
import { SessionTargetingProvider } from "@/components/SessionTargetingContext";
import { DEFAULT_ATTRIBUTES, type Attributes, type CharacterWeapon, type InventoryItem, type MonsterAttack, type SpellSlots } from "@/lib/dnd";
import { CHAT_HISTORY_LIMIT } from "@/lib/chat";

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
      images: { orderBy: { createdAt: "desc" } },
      activeMapImage: true,
      activeDisplayImage: true,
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

  const isMaster = campaign.masterId === session.user.id;
  const myCharacters = campaign.characters.filter((character) => character.ownerId === session.user.id);

  const tokens = campaign.activeMapImage
    ? await prisma.token.findMany({
        where: { campaignId: campaign.id, mapImageId: campaign.activeMapImage.id },
        include: { character: { select: { name: true } }, monster: true },
        orderBy: { createdAt: "asc" },
      })
    : [];
  const tokenData = tokens.map((token) => ({
    id: token.id,
    characterId: token.characterId,
    label: token.label,
    color: token.color,
    characterName: token.character?.name ?? null,
    gridX: token.gridX,
    gridY: token.gridY,
    monsterId: token.monsterId,
    hpCurrent: token.hpCurrent,
    monsterHpMax: token.monster?.hpMax ?? null,
    monsterArmorClass: token.monster?.armorClass ?? null,
    monsterAttacks: token.monster ? ((token.monster.attacks as unknown as MonsterAttack[]) ?? []) : null,
    monsterSize: token.monster?.size ?? null,
  }));

  const monsters = isMaster
    ? await prisma.monster.findMany({ where: { campaignId: campaign.id }, orderBy: { name: "asc" } })
    : [];
  const monsterOptions = monsters.map((m) => ({ id: m.id, name: m.name, hpMax: m.hpMax, armorClass: m.armorClass }));

  const combatState = campaign.combatState as CombatState | null;
  const activeTokenId = combatState ? combatState.order[combatState.currentIndex]?.tokenId ?? null : null;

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
    <SessionTargetingProvider>
    <main className="session-page">
      <div className="session-toolbar">
        <div>
          <h1 style={{ fontSize: "1.2rem", marginBottom: 0 }}>{campaign.name}</h1>
          <Link href={`/campaigns/${campaign.id}`} className="muted">
            ← Voltar para a campanha
          </Link>
          <SessionRealtime campaignId={campaign.id} />
        </div>
        <div className="session-toolbar-links">
          {isMaster && (
            <SessionMapControls
              campaignId={campaign.id}
              mode={campaign.mode}
              battleGridImages={campaign.images
                .filter((img) => img.type === "BATTLE_GRID")
                .map((img) => ({ id: img.id, name: img.name }))}
              displayImages={campaign.images
                .filter((img) => img.type === "DISPLAY")
                .map((img) => ({ id: img.id, name: img.name }))}
              activeMapImageId={campaign.activeMapImage?.id ?? null}
              activeDisplayImageId={campaign.activeDisplayImage?.id ?? null}
              campaignCharacters={campaign.characters.map((c) => ({ id: c.id, name: c.name }))}
              tokens={tokenData}
              combatState={combatState}
              monsters={monsterOptions}
            />
          )}
          {isMaster && (
            <SessionGiftControls
              campaignId={campaign.id}
              campaignCharacters={campaign.characters.map((c) => ({ id: c.id, name: c.name }))}
            />
          )}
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
                      skillProficiencies: (character.skillProficiencies as string[]) ?? [],
                      savingThrowProficiencies: (character.savingThrowProficiencies as string[]) ?? [],
                      weapons: (character.weapons as CharacterWeapon[]) ?? [],
                      cantrips: (character.cantrips as string[]) ?? [],
                      spellSlots: (character.spellSlots as SpellSlots) ?? {},
                      hpCurrent: character.hpCurrent,
                      hpMax: character.hpMax,
                      hitDiceTotal: character.hitDiceTotal,
                      hitDiceUsed: character.hitDiceUsed,
                      deathSaveSuccesses: character.deathSaveSuccesses,
                      deathSaveFailures: character.deathSaveFailures,
                      shortRestAvailable: character.shortRestAvailable,
                      subclass: character.subclass,
                      inventory: (character.inventory as InventoryItem[]) ?? [],
                      equippedArmorName: character.equippedArmorName,
                      hasShieldEquipped: character.hasShieldEquipped,
                      copperCoins: character.copperCoins,
                      silverCoins: character.silverCoins,
                      electrumCoins: character.electrumCoins,
                      goldCoins: character.goldCoins,
                      platinumCoins: character.platinumCoins,
                      sheetUrl: base,
                    }}
                    mapTokens={campaign.mode === "BATTLE" ? tokenData : []}
                    combatState={campaign.mode === "BATTLE" ? combatState : null}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="session-layout">
        <div className="session-map-column">
          {campaign.mode === "BATTLE" && <SessionTurnTracker combatState={combatState} />}

          {campaign.mode === "BATTLE" ? (
            campaign.activeMapImage ? (
              <div className="session-map-container">
                <SessionMapLoader
                  campaignId={campaign.id}
                  activeMap={{
                    id: campaign.activeMapImage.id,
                    url: campaign.activeMapImage.url,
                    gridColumns: campaign.activeMapImage.gridColumns,
                    gridRows: campaign.activeMapImage.gridRows,
                  }}
                  tokens={tokenData}
                  myCharacterIds={myCharacters.map((c) => c.id)}
                  isMaster={isMaster}
                  activeTokenId={activeTokenId}
                />
              </div>
            ) : (
              <div className="session-grid-placeholder">
                <div className="session-grid-placeholder-inner">
                  <strong>Nenhum mapa ativo</strong>
                  <p className="muted" style={{ marginTop: "0.4rem" }}>
                    {isMaster
                      ? "Envie uma imagem de Grid de Batalha na Área do Mestre e escolha-a no ícone de mapa acima."
                      : "O mestre ainda não escolheu um mapa pra essa sessão."}
                  </p>
                </div>
              </div>
            )
          ) : campaign.activeDisplayImage ? (
            <div className="session-display-image">
              {/* eslint-disable-next-line @next/next/no-img-element -- app roda tudo local (public/uploads), sem CDN de otimização de imagem configurado */}
              <img src={campaign.activeDisplayImage.url} alt="" className="session-display-image-backdrop" />
              {/* eslint-disable-next-line @next/next/no-img-element -- app roda tudo local (public/uploads), sem CDN de otimização de imagem configurado */}
              <img src={campaign.activeDisplayImage.url} alt="" className="session-display-image-foreground" />
            </div>
          ) : (
            <div className="session-grid-placeholder">
              <div className="session-grid-placeholder-inner">
                <strong>Nenhuma imagem sendo exibida</strong>
                <p className="muted" style={{ marginTop: "0.4rem" }}>
                  {isMaster
                    ? "Envie uma imagem de Visualização na Área do Mestre e escolha-a no ícone de cena acima."
                    : "O mestre ainda não escolheu uma imagem pra essa cena."}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="session-chat-panel">
          <ChatBox campaignId={campaign.id} messages={chatMessages} variant="fill" />
        </div>
      </div>
    </main>
    </SessionTargetingProvider>
  );
}
