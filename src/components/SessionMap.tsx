"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Stage, Layer, Image as KonvaImage, Line, Circle, Rect, Wedge, Text } from "react-konva";
import { getSocket } from "@/lib/socketClient";
import { useSessionTargeting } from "@/components/SessionTargetingContext";
import { getWeaponByName } from "@/data/dnd5e";
import { getSpellMechanics } from "@/data/dnd5e/spellMechanics";
import { gridDistanceMeters, isPointInCone, isPointInLine, METERS_PER_SQUARE } from "@/lib/gridDistance";
import { gridSpanForMonsterSize, type MonsterAttack } from "@/lib/dnd";
import { SwordIcon, SparkleIcon } from "@/components/SessionIcons";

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
  // Presentes só em token de criatura da biblioteca (ver Monster no schema) - vida atual/máxima e
  // classe de armadura, pra mostrar/editar no painel de "Cena" (SessionMapControls.tsx). O mapa em
  // si (este componente) não desenha nada com isso ainda, só encaminha.
  monsterId?: string | null;
  hpCurrent?: number | null;
  monsterHpMax?: number | null;
  monsterArmorClass?: number | null;
  monsterAttacks?: MonsterAttack[] | null;
  // Categoria de tamanho da criatura (Miúdo/Pequeno/.../Imenso) - só presente em token de
  // criatura da biblioteca, usada pra desenhar o token do tamanho certo (ver `tokenSpan` abaixo).
  monsterSize?: string | null;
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

/** Lado (em células) do quadrado que o token ocupa - 1 pra personagem/NPC comum ou criatura
 * Miúda/Pequena/Média, 2/3/4 pra Grande/Enorme/Imenso (ver gridSpanForMonsterSize). */
function tokenSpan(token: TokenData): number {
  return gridSpanForMonsterSize(token.monsterSize);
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
  const { targetingMode, cancelTargeting, confirmTarget, confirmDirectionalCast } = useSessionTargeting();
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [positions, setPositions] = useState<Record<string, PixelPosition>>({});
  const [hoveredTokenId, setHoveredTokenId] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  // Ângulo de mira (graus, mesma convenção de `Math.atan2(dy, dx)` de src/lib/gridDistance.ts) -
  // só usado por magia de área direcional (cone/linha), atualizado a cada movimento do mouse.
  const [aimAngle, setAimAngle] = useState<number | null>(null);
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

  // Célula sempre quadrada de verdade (mesmo tamanho de lado), mesmo que a imagem enviada não
  // tenha exatamente a proporção de colunas×linhas configurada - usa o menor dos dois fatores de
  // escala pra nunca esticar o grid além da imagem (pode sobrar uma margem fina de um lado).
  const cellSize = image
    ? Math.min(image.naturalWidth / activeMap.gridColumns, image.naturalHeight / activeMap.gridRows)
    : 0;

  // Posição em pixel (espaço natural da imagem) inicial de cada token, vinda da célula de grid
  // persistida - reconstruída sempre que a lista de tokens do servidor muda (drag-end de
  // qualquer jogador dispara um refresh que traz a lista atualizada). `gridX`/`gridY` marcam
  // sempre o canto superior-esquerdo do quadrado NxN que o token ocupa (N = tokenSpan), então o
  // centro fica deslocado meio quadrado NxN a partir daí - reduz exatamente ao cálculo antigo
  // (+cellSize/2) quando N=1.
  useEffect(() => {
    if (!cellSize) return;
    setPositions((prev) => {
      const next = { ...prev };
      for (const token of tokens) {
        if (draggingIdRef.current === token.id) continue;
        const span = tokenSpan(token);
        next[token.id] = {
          x: token.gridX * cellSize + (span * cellSize) / 2,
          y: token.gridY * cellSize + (span * cellSize) / 2,
        };
      }
      return next;
    });
  }, [tokens, cellSize]);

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

  // A mira só aparece pra quem está mirando de verdade (o personagem em `targetingMode` é meu) -
  // é estado só do navegador de quem mirou, não sincroniza por socket (ver SessionTargetingContext).
  const isTargetingMine = targetingMode !== null && myCharacterIds.includes(targetingMode.characterId);
  const actingToken = targetingMode ? tokens.find((t) => t.characterId === targetingMode.characterId) : undefined;

  useEffect(() => {
    if (!isTargetingMine) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") cancelTargeting();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTargetingMine, cancelTargeting]);

  // Alcance (e, pra magia de área, a forma/tamanho) da ação em mira - calculado uma vez por
  // renderização, reaproveitado tanto pro feedback visual (contorno verde/vermelho, prévia da
  // área) quanto implicitamente confirmado de novo no servidor quando o alvo é confirmado.
  // `areaOriginMode` distingue: área que precisa de um token escolhido como centro ("hover", ex:
  // Bola de Fogo, rangeType "distancia"); área que já nasce no próprio conjurador ("self", ex:
  // Onda Trovejante, rangeType "pessoal" - não precisa escolher nada, qualquer clique confirma);
  // e área direcional, que também nasce no conjurador mas precisa de uma direção escolhida com o
  // mouse ("directional", cone/linha - ex: Mãos Flamejantes). Cone/linha com alcance à distância
  // (`BARREIRA DE LÂMINAS`, `TSUNAMI`) ainda não têm como escolher a origem no mapa, então caem no
  // `else if (mechanics)` genérico só pra checagem de alcance, sem mira visual (mesma limitação já
  // documentada em `isMapTargetableSpell`, em SessionCharacterActions.tsx).
  let maxRange: number | null = null;
  let areaInfo: { shape: "esfera" | "cubo" | "cilindro" | "cone" | "linha"; size: number; size2: number | null } | null = null;
  let areaOriginMode: "hover" | "self" | "directional" | null = null;
  if (isTargetingMine && targetingMode?.kind === "attack") {
    const weaponDef = getWeaponByName(targetingMode.weaponName);
    const activeRange = targetingMode.thrown && weaponDef?.thrownRange ? weaponDef.thrownRange : weaponDef?.range;
    maxRange = activeRange ? activeRange.long ?? activeRange.normal : null;
  } else if (isTargetingMine && targetingMode?.kind === "cast") {
    const mechanics = getSpellMechanics(targetingMode.spellName);
    const shape = mechanics?.area?.shape;
    const isCircularShape = shape === "esfera" || shape === "cubo" || shape === "cilindro";
    const isDirectionalShape = shape === "cone" || shape === "linha";
    if (mechanics?.targetType === "area" && mechanics.area && isCircularShape && shape) {
      areaInfo = { shape, size: mechanics.area.size, size2: mechanics.area.size2 };
      if (mechanics.rangeType === "distancia") {
        areaOriginMode = "hover";
        maxRange = mechanics.rangeMeters;
      } else if (mechanics.rangeType === "pessoal") {
        areaOriginMode = "self";
      }
    } else if (
      mechanics?.targetType === "area" &&
      mechanics.area &&
      isDirectionalShape &&
      shape &&
      mechanics.rangeType === "pessoal"
    ) {
      areaInfo = { shape, size: mechanics.area.size, size2: mechanics.area.size2 };
      areaOriginMode = "directional";
    } else if (mechanics) {
      maxRange = mechanics.rangeType === "distancia" ? mechanics.rangeMeters : mechanics.rangeType === "toque" ? 1.5 : null;
    }
  }

  const hoveredToken = hoveredTokenId ? tokens.find((t) => t.id === hoveredTokenId) : undefined;
  const hoveredDistance = actingToken && hoveredToken ? gridDistanceMeters(actingToken, hoveredToken) : null;
  // maxRange null = magia sem checagem de distância (alcance pessoal/visão/ilimitado/especial) -
  // mesma regra de "não valida nada" que as rotas de ataque/conjuração já seguem.
  const hoveredInRange = hoveredToken !== undefined && (maxRange === null || (hoveredDistance !== null && hoveredDistance <= maxRange));

  const areaOriginToken =
    areaOriginMode === "self" ? actingToken : areaOriginMode === "hover" && hoveredInRange ? hoveredToken : undefined;

  const areaAffectedIds = new Set<string>();
  if (areaInfo && areaOriginMode === "directional" && actingToken && aimAngle !== null) {
    for (const t of tokens) {
      const inside =
        areaInfo.shape === "cone"
          ? isPointInCone(actingToken, t, aimAngle, areaInfo.size)
          : areaInfo.shape === "linha"
            ? isPointInLine(actingToken, t, aimAngle, areaInfo.size, areaInfo.size2 ?? 1.5)
            : false;
      if (inside) areaAffectedIds.add(t.id);
    }
  } else if (areaInfo && areaOriginToken) {
    const radius = areaInfo.shape === "cubo" ? areaInfo.size / 2 : areaInfo.size;
    for (const t of tokens) {
      if (gridDistanceMeters(areaOriginToken, t) <= radius) areaAffectedIds.add(t.id);
    }
  }

  function tokenHighlight(token: TokenData): "green" | "red" | null {
    if (!isTargetingMine || !actingToken) return null;
    if (areaInfo) {
      if (areaAffectedIds.has(token.id)) return "green";
      if (areaOriginMode === "hover" && token.id === hoveredTokenId && !hoveredInRange) return "red";
      return null;
    }
    if (token.id === actingToken.id || token.id !== hoveredTokenId) return null;
    return hoveredInRange ? "green" : "red";
  }

  if (!image || !cellSize) {
    return (
      <div ref={containerRef} className="session-grid-placeholder" style={{ minHeight: 0, height: "100%" }}>
        <div className="session-grid-placeholder-inner">
          <strong>Carregando mapa...</strong>
        </div>
      </div>
    );
  }

  const scale = Math.min(containerSize.width / image.naturalWidth, containerSize.height / image.naturalHeight, 1);
  const stageWidth = image.naturalWidth * scale;
  const stageHeight = image.naturalHeight * scale;
  // Centraliza o conteúdo escalado dentro da caixa disponível quando ele não preenche tudo (imagem
  // menor que a caixa, ou com proporção diferente do grid). O deslocamento é aplicado só na posição
  // CSS do wrapper `<div>` do Stage (via `left`/`top`), nunca nas props `x`/`y` do próprio `Stage`
  // do Konva - passar `x`/`y` pro Stage deixa o canvas de detecção de clique/hover (hit canvas)
  // dessincronizado do canvas visível (bug confirmado: `stage.getIntersection()` erra o alvo
  // exatamente pela distância do deslocamento, mesmo a forma confirmando via `shape.intersects()`
  // que o ponto está dentro dela). Com o Stage sempre nascendo em (0,0) e só o `<div>` pai movendo
  // via CSS, a posição de clique do navegador já cai automaticamente alinhada com o desenho.
  const stageX = (containerSize.width - stageWidth) / 2;
  const stageY = (containerSize.height - stageHeight) / 2;

  const canMoveToken = (token: TokenData) =>
    !isTargetingMine && (isMaster || (token.characterId !== null && myCharacterIds.includes(token.characterId)));

  async function persistPosition(token: TokenData, x: number, y: number) {
    const tokenId = token.id;
    const span = tokenSpan(token);
    const half = span / 2;
    const maxGridX = Math.max(0, activeMap.gridColumns - span);
    const maxGridY = Math.max(0, activeMap.gridRows - span);
    const gridX = Math.min(maxGridX, Math.max(0, Math.round(x / cellSize - half)));
    const gridY = Math.min(maxGridY, Math.max(0, Math.round(y / cellSize - half)));
    const snapped = { x: gridX * cellSize + (span * cellSize) / 2, y: gridY * cellSize + (span * cellSize) / 2 };
    setPositions((prev) => ({ ...prev, [tokenId]: snapped }));
    getSocket().emit("token:move", { campaignId, tokenId, ...snapped });
    await fetch(`/api/tokens/${tokenId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gridX, gridY }),
    });
    router.refresh();
  }

  // Acha o token mais próximo de um ponto (espaço natural da imagem, mesmo espaço de `positions`)
  // dentro do raio de clique - substitui o hover/clique por-forma do Konva (`onMouseEnter`/
  // `onClick` em cada `<Circle>`), que se mostrou nada confiável pra apontar o token certo depois
  // de qualquer redesenho do canvas (o "hit canvas" interno do Konva - usado só pra decidir qual
  // forma está sob o mouse - não fica sincronizado com o que é desenhado depois da primeira
  // renderização, causando exatamente o sintoma relatado: preciso passar o mouse num lugar
  // diferente de onde o inimigo aparece). Calculando a distância na mão, a partir da mesma posição
  // que os círculos usam pra desenhar, o hover/clique fica sempre exatamente onde o token aparece.
  function findTokenNear(localX: number, localY: number): TokenData | undefined {
    let closest: TokenData | undefined;
    let closestDist = Infinity;
    for (const token of tokens) {
      const pos = positions[token.id];
      if (!pos) continue;
      const hitRadius = cellSize * tokenSpan(token) * 0.5;
      const dist = Math.hypot(pos.x - localX, pos.y - localY);
      if (dist <= hitRadius && dist < closestDist) {
        closest = token;
        closestDist = dist;
      }
    }
    return closest;
  }

  function handleStageClick() {
    if (!isTargetingMine || !actingToken) return;
    if (areaOriginMode === "self") {
      confirmTarget(actingToken.id);
      return;
    }
    if (areaOriginMode === "directional") {
      if (aimAngle !== null) confirmDirectionalCast(aimAngle);
      return;
    }
    if (hoveredTokenId && hoveredTokenId !== actingToken.id && hoveredInRange) {
      confirmTarget(hoveredTokenId);
      setHoveredTokenId(null);
    }
  }

  function handleStageContextMenu(e: { evt: MouseEvent }) {
    if (!isTargetingMine) return;
    e.evt.preventDefault();
    cancelTargeting();
  }

  const gridWidth = activeMap.gridColumns * cellSize;
  const gridHeight = activeMap.gridRows * cellSize;
  const columnLines = Array.from({ length: activeMap.gridColumns + 1 }, (_, i) => i * cellSize);
  const rowLines = Array.from({ length: activeMap.gridRows + 1 }, (_, i) => i * cellSize);

  const areaPreviewPos = areaOriginToken ? positions[areaOriginToken.id] : undefined;
  const areaPreviewPixelSize = areaInfo ? (areaInfo.size / METERS_PER_SQUARE) * cellSize : 0;

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%", overflow: "hidden", position: "relative", cursor: isTargetingMine ? "none" : undefined }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- fundo desfocado só de preenchimento visual, não precisa de otimização */}
      <img src={activeMap.url} alt="" className="session-map-backdrop" />
      <div style={{ position: "absolute", left: stageX, top: stageY, width: stageWidth, height: stageHeight }}>
        <Stage
          width={stageWidth}
          height={stageHeight}
          scaleX={scale}
          scaleY={scale}
          onMouseMove={(e) => {
            if (!isTargetingMine) return;
            setCursorPos({ x: e.evt.clientX, y: e.evt.clientY });
            const pointer = e.target.getStage()?.getPointerPosition();
            if (!pointer) return;
            const localX = pointer.x / scale;
            const localY = pointer.y / scale;
            if (areaOriginMode === "directional") {
              const originPos = actingToken ? positions[actingToken.id] : undefined;
              if (originPos) {
                setAimAngle(Math.atan2(localY - originPos.y, localX - originPos.x) * (180 / Math.PI));
              }
              setHoveredTokenId(null);
              return;
            }
            const found = findTokenNear(localX, localY);
            setHoveredTokenId(found ? found.id : null);
          }}
          onMouseLeave={() => {
            setCursorPos(null);
            setHoveredTokenId(null);
          }}
          onClick={handleStageClick}
          onTap={handleStageClick}
          onContextMenu={handleStageContextMenu}
        >
        <Layer>
          <KonvaImage image={image} width={image.naturalWidth} height={image.naturalHeight} />
          {columnLines.map((x, i) => (
            <Line key={`col-${i}`} points={[x, 0, x, gridHeight]} stroke="rgba(0,0,0,0.35)" strokeWidth={1} />
          ))}
          {rowLines.map((y, i) => (
            <Line key={`row-${i}`} points={[0, y, gridWidth, y]} stroke="rgba(0,0,0,0.35)" strokeWidth={1} />
          ))}
        </Layer>
        <Layer>
          {areaPreviewPos &&
            (areaInfo?.shape === "cubo" ? (
              <Rect
                x={areaPreviewPos.x - areaPreviewPixelSize / 2}
                y={areaPreviewPos.y - areaPreviewPixelSize / 2}
                width={areaPreviewPixelSize}
                height={areaPreviewPixelSize}
                fill="rgba(74, 222, 128, 0.25)"
                stroke="rgba(74, 222, 128, 0.85)"
                strokeWidth={2}
                listening={false}
              />
            ) : (
              <Circle
                x={areaPreviewPos.x}
                y={areaPreviewPos.y}
                radius={areaPreviewPixelSize}
                fill="rgba(74, 222, 128, 0.25)"
                stroke="rgba(74, 222, 128, 0.85)"
                strokeWidth={2}
                listening={false}
              />
            ))}
          {areaOriginMode === "directional" &&
            areaInfo &&
            actingToken &&
            aimAngle !== null &&
            positions[actingToken.id] &&
            (() => {
              const origin = positions[actingToken.id];
              const lengthPx = (areaInfo.size / METERS_PER_SQUARE) * cellSize;
              if (areaInfo.shape === "cone") {
                return (
                  <Wedge
                    x={origin.x}
                    y={origin.y}
                    radius={lengthPx}
                    angle={53.13}
                    rotation={aimAngle - 26.565}
                    fill="rgba(74, 222, 128, 0.25)"
                    stroke="rgba(74, 222, 128, 0.85)"
                    strokeWidth={2}
                    listening={false}
                  />
                );
              }
              const widthPx = ((areaInfo.size2 ?? 1.5) / METERS_PER_SQUARE) * cellSize;
              const rad = (aimAngle * Math.PI) / 180;
              return (
                <Line
                  points={[origin.x, origin.y, origin.x + Math.cos(rad) * lengthPx, origin.y + Math.sin(rad) * lengthPx]}
                  stroke="rgba(74, 222, 128, 0.45)"
                  strokeWidth={widthPx}
                  lineCap="butt"
                  listening={false}
                />
              );
            })()}
          {tokens.map((token) => {
            const pos = positions[token.id];
            if (!pos) return null;
            const radius = cellSize * tokenSpan(token) * 0.4;
            const draggable = canMoveToken(token);
            const isActiveTurn = token.id === activeTokenId;
            const highlight = tokenHighlight(token);
            const stroke = highlight === "green" ? "#4ade80" : highlight === "red" ? "#f87171" : isActiveTurn ? "#f2c14e" : "#ffffff";
            return (
              <Circle
                key={token.id}
                x={pos.x}
                y={pos.y}
                radius={isActiveTurn ? radius * 1.18 : radius}
                fill={tokenColor(token)}
                stroke={stroke}
                strokeWidth={highlight || isActiveTurn ? 4 : 2}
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
                  void persistPosition(token, x, y);
                }}
              />
            );
          })}
          {tokens.map((token) => {
            const pos = positions[token.id];
            if (!pos) return null;
            // Mesma razão fontSize/offset que o token de 1 célula sempre usou (fontSize = raio,
            // offsets a 0.3/0.4 do fontSize) - só generalizado pra escalar junto com o raio maior
            // de criatura Grande+.
            const fontSize = cellSize * tokenSpan(token) * 0.4;
            return (
              <Text
                key={`${token.id}-label`}
                x={pos.x}
                y={pos.y}
                text={tokenLabel(token)}
                fontSize={fontSize}
                fill="#ffffff"
                listening={false}
                offsetX={fontSize * 0.3}
                offsetY={fontSize * 0.4}
              />
            );
          })}
        </Layer>
        </Stage>
      </div>

      {isTargetingMine && cursorPos && (
        <div className="session-target-cursor" style={{ left: cursorPos.x, top: cursorPos.y }}>
          <div
            className={
              "session-target-cursor-icon" +
              (areaOriginMode === "self" || areaOriginMode === "directional" || (hoveredTokenId && hoveredInRange)
                ? " session-target-cursor-icon-green"
                : hoveredTokenId
                  ? " session-target-cursor-icon-red"
                  : "")
            }
          >
            {targetingMode?.kind === "attack" ? <SwordIcon /> : <SparkleIcon />}
          </div>
          <div className="session-target-cursor-label">
            {areaOriginMode === "self" || areaOriginMode === "directional"
              ? "Clique pra conjurar (botão direito cancela)"
              : !hoveredTokenId
                ? "Escolha um alvo (botão direito cancela)"
                : hoveredInRange
                  ? areaInfo
                    ? "Conjurar aqui"
                    : targetingMode?.kind === "attack"
                      ? "Atacar"
                      : "Conjurar"
                  : "Fora de alcance"}
          </div>
        </div>
      )}
    </div>
  );
}
