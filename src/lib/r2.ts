import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

/**
 * Cliente do Cloudflare R2 via API compatível com S3 - só usado em produção (ver
 * src/lib/storage.ts). Criado sob demanda em vez de no topo do módulo pra não exigir as
 * credenciais configuradas em ambientes que nunca chegam a fazer upload (ex: dev local).
 */
function getClient(): S3Client {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Credenciais do R2 não configuradas (R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY)"
    );
  }

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export async function uploadToR2(body: Buffer, key: string, contentType: string): Promise<string> {
  const bucket = process.env.R2_BUCKET_NAME;
  const publicUrlBase = process.env.R2_PUBLIC_URL_BASE;
  if (!bucket || !publicUrlBase) {
    throw new Error("R2_BUCKET_NAME / R2_PUBLIC_URL_BASE não configurados");
  }

  const client = getClient();
  await client.send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType })
  );

  return `${publicUrlBase.replace(/\/+$/, "")}/${key}`;
}
