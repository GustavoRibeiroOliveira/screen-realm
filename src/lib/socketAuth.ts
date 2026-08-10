import { SignJWT, jwtVerify } from "jose";

/**
 * Token curto assinado que autentica a conexão de socket sem depender de cookie - necessário
 * porque em produção o servidor de socket roda num domínio diferente do app (ver
 * src/app/api/socket-token/route.ts), então o cookie de sessão do NextAuth nunca chegaria lá.
 * Mesmo fluxo em dev e produção, só muda pra onde o cliente conecta o socket.
 */

const ALG = "HS256";

export type SocketTokenPayload = {
  userId: string;
  name: string;
  campaignId: string;
};

function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET não configurado");
  }
  return new TextEncoder().encode(secret);
}

export async function signSocketToken(payload: SocketTokenPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: ALG })
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(getSecret());
}

export async function verifySocketToken(token: string): Promise<SocketTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.campaignId !== "string"
    ) {
      return null;
    }
    return { userId: payload.userId, name: payload.name, campaignId: payload.campaignId };
  } catch {
    return null;
  }
}
