import { NextResponse } from "next/server";
import { findSpellByName } from "@/data/dnd5e";

/**
 * Devolve os dados completos de UMA magia (por nome) — usado pelo painel de
 * ajuda ("?") da ficha e pelo resumo da tela de sessão. Evita importar o
 * catálogo completo de magias (~440 KB) no cliente.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const name = url.searchParams.get("name");

  if (!name) {
    return NextResponse.json({ error: "Parâmetro name é obrigatório" }, { status: 400 });
  }

  const spell = findSpellByName(name);
  if (!spell) {
    return NextResponse.json({ error: "Magia não encontrada" }, { status: 404 });
  }

  return NextResponse.json({ spell });
}
