import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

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
    },
  });

  const isMember = campaign?.members.some((member) => member.userId === session.user.id);
  if (!campaign || !isMember) {
    notFound();
  }

  const isMaster = campaign.masterId === session.user.id;

  return (
    <main className="page">
      <h1>{campaign.name}</h1>
      {campaign.description && <p className="muted">{campaign.description}</p>}

      {isMaster && (
        <p className="muted" style={{ marginTop: "0.5rem" }}>
          Código de convite: <code>{campaign.inviteCode}</code>
        </p>
      )}

      <section className="card" style={{ marginTop: "1.5rem" }}>
        <h2>Membros</h2>
        <ul className="list" style={{ listStyle: "none", marginTop: "0.75rem" }}>
          {campaign.members.map((member) => (
            <li key={member.id} className="muted">
              {member.user.name} — {member.role === "MASTER" ? "Mestre" : "Jogador"}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2>Personagens</h2>
          <Link className="button button-secondary" href={`/campaigns/${campaign.id}/characters/new`}>
            Novo personagem
          </Link>
        </div>
        {campaign.characters.length === 0 ? (
          <p className="muted" style={{ marginTop: "0.75rem" }}>
            Nenhum personagem criado ainda.
          </p>
        ) : (
          <ul className="list" style={{ listStyle: "none", marginTop: "0.75rem" }}>
            {campaign.characters.map((character) => (
              <li key={character.id} className="list-item">
                <div>
                  <strong>{character.name}</strong>
                  <div className="muted">
                    {character.class} — nível {character.level} ({character.owner.name})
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
    </main>
  );
}
