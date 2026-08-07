"use client";

import { useSession, signOut } from "next-auth/react";
import Link from "next/link";

export function NavBar() {
  const { data: session } = useSession();

  return (
    <header className="nav">
      <Link href="/" className="brand">
        Screen Realm
      </Link>
      <div className="nav-links">
        {session?.user && <span className="muted">{session.user.name}</span>}
        {session?.user && (
          <button className="button button-secondary button-sm" onClick={() => signOut({ callbackUrl: "/login" })}>
            Sair
          </button>
        )}
      </div>
    </header>
  );
}
