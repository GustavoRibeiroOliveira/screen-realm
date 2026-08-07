import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CampaignMasterPanel } from "@/components/CampaignMasterPanel";

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const { id } = await params;

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: {
      members: { include: { user: true } },
      characters: { include: { owner: true } },
      images: { orderBy: { createdAt: "desc" } },
    },
  });

  const isMember = campaign?.members.some((member) => member.userId === session.user.id);
  if (!campaign || !isMember) {
    notFound();
  }

  const isMaster = campaign.masterId === session.user.id;

  return (
    <main className="page">
      <div className="row-between">
        <h1>{campaign.name}</h1>
        <Link className="button" href={`/campaigns/${campaign.id}/session`}>
          Entrar na sessão
        </Link>
      </div>
      {campaign.description && <p className="muted">{campaign.description}</p>}

      {isMaster && (
        <p className="muted" style={{ marginTop: "0.5rem" }}>
          Código de convite: <code>{campaign.inviteCode}</code>
        </p>
      )}

      <section className="card" style={{ marginTop: "1.5rem" }}>
        <h2>Membros</h2>
        <ul className="list" style={{ marginTop: "0.75rem" }}>
          {campaign.members.map((member) => (
            <li key={member.id} className="row">
              <span>{member.user.name}</span>
              <span className={member.role === "MASTER" ? "badge badge-accent" : "badge"}>
                {member.role === "MASTER" ? "Mestre" : "Jogador"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <div className="row-between">
          <h2>Personagens</h2>
          <Link className="button button-secondary button-sm" href={`/campaigns/${campaign.id}/characters/new`}>
            Novo personagem
          </Link>
        </div>
        {campaign.characters.length === 0 ? (
          <p className="muted" style={{ marginTop: "0.75rem" }}>
            Nenhum personagem criado ainda.
          </p>
        ) : (
          <ul className="list" style={{ marginTop: "0.75rem" }}>
            {campaign.characters.map((character) => (
              <li key={character.id} className="list-item">
                <div>
                  <strong>{character.name}</strong>
                  <div className="muted">
                    {character.class} - nível {character.level} ({character.owner.name})
                  </div>
                </div>
                <Link
                  className="button button-secondary"
                  href={`/campaigns/${campaign.id}/characters/${character.id}`}
                >
                  Ver ficha
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isMaster && (
        <CampaignMasterPanel campaignId={campaign.id} initialStory={campaign.story} images={campaign.images} />
      )}
    </main>
  );
}
