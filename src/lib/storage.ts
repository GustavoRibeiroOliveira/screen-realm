import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;

export type ImageValidationResult = { ok: true; extension: string } | { ok: false; error: string };

export function validateImageFile(file: File): ImageValidationResult {
  const extension = ALLOWED_IMAGE_TYPES[file.type];
  if (!extension) {
    return { ok: false, error: "Formato de imagem não suportado (use PNG, JPEG, WEBP ou GIF)" };
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return { ok: false, error: "Imagem muito grande (máximo 10MB)" };
  }
  return { ok: true, extension };
}

/**
 * Salva um arquivo de imagem já validado (ver `validateImageFile`) e devolve a URL pública.
 *
 * Em dev, grava direto em `public/uploads/<subdir>/` (servido de graça pelo Next.js - ver
 * .gitignore). Em produção, sobe pro Cloudflare R2 em vez de disco: o filesystem da Vercel é
 * efêmero (não sobrevive entre deploys/cold starts), então gravar lá perderia o arquivo. Nome do
 * arquivo nunca vem do original (evita path traversal) - sempre um UUID novo.
 */
export async function saveUploadedImage(file: File, extension: string, subdir: string): Promise<string> {
  const filename = `${randomUUID()}.${extension}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  if (process.env.NODE_ENV !== "production") {
    const uploadsDir = path.join(process.cwd(), "public", "uploads", subdir);
    await mkdir(uploadsDir, { recursive: true });
    await writeFile(path.join(uploadsDir, filename), bytes);
    return `/uploads/${subdir}/${filename}`;
  }

  const { uploadToR2 } = await import("./r2");
  return uploadToR2(bytes, `${subdir}/${filename}`, file.type);
}
