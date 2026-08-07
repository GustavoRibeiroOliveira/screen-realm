"use client";

import { useSession, signOut } from "next-auth/react";
import Link from "next/link";

export function NavBar() {
  const { data: session } = useSession();

  return (
    <header className="nav">
      <Link href="/">
        <strong>Screen Realm</strong>
      </Link>
      <div className="nav-links">
        {session?.user && <span className="muted">{session.user.name}</span>}
        {session?.user && (
          <button className="button button-secondary" onClick={() => signOut({ callbackUrl: "/login" })}>
            Sair
          </button>
        )}
      </div>
    </header>
  );
}
