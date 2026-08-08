"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Stage, Layer, Image as KonvaImage, Line, Circle, Text } from "react-konva";
import { getSocket } from "@/lib/socketClient";

export type MapImageData = {
  id: string;
  url: string;
  gridColumns: number;
  gridRows: number;
};

export type TokenData = {
  id: string;
  characterId: string | null;
  label: string | null;
  color: string | null;
  characterName: string | null;
  gridX: number;
  gridY: number;
};

type PixelPosition = { x: number; y: number };

function tokenLabel(token: TokenData): string {
  const name = token.characterName ?? token.label ?? "?";
  return name.trim().charAt(0).toUpperCase() || "?";
}

function tokenColor(token: TokenData): string {
  if (token.color) return token.color;
  return token.characterId ? "#3f6f9c" : "#9c3f3f";
}

export function SessionMap({
  campaignId,
  activeMap,
  tokens,
  myCharacterIds,
  isMaster,
  activeTokenId,
}: {
  campaignId: string;
  activeMap: MapImageData;
  tokens: TokenData[];
  myCharacterIds: string[];
  isMaster: boolean;
  activeTokenId?: string | null;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [positions, setPositions] = useState<Record<string, PixelPosition>>({});
  const draggingIdRef = useRef<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setContainerSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const img = new window.Image();
    img.src = activeMap.url;
    img.onload = () => setImage(img);
    return () => {
      img.onload = null;
    };
  }, [activeMap.url]);

  const cellWidth = image ? image.naturalWidth / activeMap.gridColumns : 0;
  const cellHeight = image ? image.naturalHeight / activeMap.gridRows : 0;

  // Posição em pixel (espaço natural da imagem) inicial de cada token, vinda da célula de grid
  // persistida - reconstruída sempre que a lista de tokens do servidor muda (drag-end de
  // qualquer jogador dispara um refresh que traz a lista atualizada).
  useEffect(() => {
    if (!cellWidth || !cellHeight) return;
    setPositions((prev) => {
      const next = { ...prev };
      for (const token of tokens) {
        if (draggingIdRef.current === token.id) continue;
        next[token.id] = {
          x: token.gridX * cellWidth + cellWidth / 2,
          y: token.gridY * cellHeight + cellHeight / 2,
        };
      }
      return next;
    });
  }, [tokens, cellWidth, cellHeight]);

  useEffect(() => {
    const socket = getSocket();
    function handleRemoteMove(payload: { tokenId: string; x: number; y: number }) {
      if (draggingIdRef.current === payload.tokenId) return;
      setPositions((prev) => ({ ...prev, [payload.tokenId]: { x: payload.x, y: payload.y } }));
    }
    socket.on("token:move", handleRemoteMove);
    return () => {
      socket.off("token:move", handleRemoteMove);
    };
  }, []);

  if (!image || !cellWidth || !cellHeight) {
    return (
      <div ref={containerRef} className="session-grid-placeholder" style={{ minHeight: 0, height: "100%" }}>
        <div className="session-grid-placeholder-inner">
          <strong>Carregando mapa...</strong>
        </div>
      </div>
    );
  }

  const scale = Math.min(containerSize.width / image.naturalWidth, containerSize.height / image.naturalHeight, 1);

  const canMoveToken = (token: TokenData) =>
    isMaster || (token.characterId !== null && myCharacterIds.includes(token.characterId));

  async function persistPosition(tokenId: string, x: number, y: number) {
    const gridX = Math.min(activeMap.gridColumns - 1, Math.max(0, Math.round(x / cellWidth - 0.5)));
    const gridY = Math.min(activeMap.gridRows - 1, Math.max(0, Math.round(y / cellHeight - 0.5)));
    const snapped = { x: gridX * cellWidth + cellWidth / 2, y: gridY * cellHeight + cellHeight / 2 };
    setPositions((prev) => ({ ...prev, [tokenId]: snapped }));
    getSocket().emit("token:move", { campaignId, tokenId, ...snapped });
    await fetch(`/api/tokens/${tokenId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gridX, gridY }),
    });
    router.refresh();
  }

  const columnLines = Array.from({ length: activeMap.gridColumns + 1 }, (_, i) => i * cellWidth);
  const rowLines = Array.from({ length: activeMap.gridRows + 1 }, (_, i) => i * cellHeight);

  return (
    <div ref={containerRef} style={{ width: "100%", height: "100%", overflow: "hidden" }}>
      <Stage width={containerSize.width} height={containerSize.height} scaleX={scale} scaleY={scale}>
        <Layer>
          <KonvaImage image={image} width={image.naturalWidth} height={image.naturalHeight} />
          {columnLines.map((x, i) => (
            <Line key={`col-${i}`} points={[x, 0, x, image.naturalHeight]} stroke="rgba(0,0,0,0.35)" strokeWidth={1} />
          ))}
          {rowLines.map((y, i) => (
            <Line key={`row-${i}`} points={[0, y, image.naturalWidth, y]} stroke="rgba(0,0,0,0.35)" strokeWidth={1} />
          ))}
        </Layer>
        <Layer>
          {tokens.map((token) => {
            const pos = positions[token.id];
            if (!pos) return null;
            const radius = Math.min(cellWidth, cellHeight) * 0.4;
            const draggable = canMoveToken(token);
            const isActiveTurn = token.id === activeTokenId;
            return (
              <Circle
                key={token.id}
                x={pos.x}
                y={pos.y}
                radius={isActiveTurn ? radius * 1.18 : radius}
                fill={tokenColor(token)}
                stroke={isActiveTurn ? "#f2c14e" : "#ffffff"}
                strokeWidth={isActiveTurn ? 4 : 2}
                draggable={draggable}
                onDragStart={() => {
                  draggingIdRef.current = token.id;
                }}
                onDragMove={(e) => {
                  const { x, y } = e.target.position();
                  setPositions((prev) => ({ ...prev, [token.id]: { x, y } }));
                  getSocket().emit("token:move", { campaignId, tokenId: token.id, x, y });
                }}
                onDragEnd={(e) => {
                  draggingIdRef.current = null;
                  const { x, y } = e.target.position();
                  void persistPosition(token.id, x, y);
                }}
              />
            );
          })}
          {tokens.map((token) => {
            const pos = positions[token.id];
            if (!pos) return null;
            return (
              <Text
                key={`${token.id}-label`}
                x={pos.x}
                y={pos.y}
                text={tokenLabel(token)}
                fontSize={Math.min(cellWidth, cellHeight) * 0.4}
                fill="#ffffff"
                listening={false}
                offsetX={Math.min(cellWidth, cellHeight) * 0.12}
                offsetY={Math.min(cellWidth, cellHeight) * 0.16}
              />
            );
          })}
        </Layer>
      </Stage>
    </div>
  );
}
