import { NextResponse } from "next/server";
import { getSpellsForClass } from "@/data/dnd5e";

/**
 * Devolve só os nomes das magias de uma classe num círculo específico —
 * nunca o catálogo completo, pra não obrigar o cliente a carregar as 361
 * magias (~440 KB) só pra popular um <select>.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const classKey = url.searchParams.get("classKey");
  const levelParam = url.searchParams.get("level");
  const level = levelParam !== null ? Number(levelParam) : NaN;

  if (!classKey || Number.isNaN(level) || level < 0 || level > 9) {
    return NextResponse.json({ error: "Parâmetros classKey e level (0-9) são obrigatórios" }, { status: 400 });
  }

  const names = getSpellsForClass(classKey)
    .filter((spell) => spell.level === level)
    .map((spell) => spell.name)
    .sort((a, b) => a.localeCompare(b, "pt-BR"));

  return NextResponse.json({ names });
}
