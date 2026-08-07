import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    return null;
  }

  const memberships = await prisma.campaignMember.findMany({
    where: { userId: session.user.id },
    include: { campaign: true },
    orderBy: { joinedAt: "desc" },
  });

  return (
    <main className="page">
      <h1>Suas campanhas</h1>

      <div className="grid-2" style={{ margin: "1.25rem 0" }}>
        <Link className="button" href="/campaigns/new">
          Criar campanha
        </Link>
        <Link className="button button-secondary" href="/campaigns/join">
          Entrar com código de convite
        </Link>
      </div>

      {memberships.length === 0 ? (
        <p className="muted">Você ainda não faz parte de nenhuma campanha.</p>
      ) : (
        <ul className="list" style={{ listStyle: "none" }}>
          {memberships.map((membership) => (
            <li key={membership.id} className="list-item">
              <div>
                <strong>{membership.campaign.name}</strong>
                <div className="muted">
                  {membership.role === "MASTER" ? "Mestre" : "Jogador"}
                </div>
              </div>
              <Link className="button button-secondary" href={`/campaigns/${membership.campaign.id}`}>
                Abrir
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
