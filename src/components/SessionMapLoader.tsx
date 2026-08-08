"use client";

import dynamic from "next/dynamic";
import type { MapImageData, TokenData } from "@/components/SessionMap";

// Konva toca `window` na montagem - `ssr:false` só é permitido a partir de um Client Component,
// nunca direto no Server Component da página de sessão (regra do Next.js 16, ver
// node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md).
const SessionMap = dynamic(() => import("@/components/SessionMap").then((mod) => mod.SessionMap), {
  ssr: false,
});

export function SessionMapLoader(props: {
  campaignId: string;
  activeMap: MapImageData;
  tokens: TokenData[];
  myCharacterIds: string[];
  isMaster: boolean;
  activeTokenId?: string | null;
}) {
  return <SessionMap {...props} />;
}
