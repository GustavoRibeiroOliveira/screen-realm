"use client";

export function ImageLightbox({ url, onClose }: { url: string | null; onClose: () => void }) {
  if (!url) return null;

  return (
    <div className="image-lightbox" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element -- app roda tudo local (public/uploads), sem CDN de otimização de imagem configurado */}
      <img src={url} alt="" />
    </div>
  );
}
