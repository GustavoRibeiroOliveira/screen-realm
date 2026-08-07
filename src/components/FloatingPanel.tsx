"use client";

import { useRef, useState, type ReactNode } from "react";

/**
 * Janela flutuante arrastável (pelo cabeçalho) e redimensionável (`resize:
 * both` nativo do navegador, o jogador escolhe o tamanho). Usada pelos
 * ícones da sessão pra não empurrar conteúdo pra baixo do ícone nem navegar
 * de página — o jogador decide se deixa aberta durante a sessão inteira.
 */
export function FloatingPanel({
  title,
  onClose,
  initialPosition,
  children,
}: {
  title: string;
  onClose: () => void;
  initialPosition: { x: number; y: number };
  children: ReactNode;
}) {
  const [position, setPosition] = useState(initialPosition);
  const dragState = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);

  function onMouseMove(e: MouseEvent) {
    if (!dragState.current) return;
    const dx = e.clientX - dragState.current.startX;
    const dy = e.clientY - dragState.current.startY;
    setPosition({
      x: Math.max(0, dragState.current.originX + dx),
      y: Math.max(0, dragState.current.originY + dy),
    });
  }

  function onMouseUp() {
    dragState.current = null;
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("mouseup", onMouseUp);
  }

  function onHeaderMouseDown(e: React.MouseEvent) {
    dragState.current = { startX: e.clientX, startY: e.clientY, originX: position.x, originY: position.y };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }

  return (
    <div className="floating-panel" style={{ left: position.x, top: position.y }}>
      <div className="floating-panel-header" onMouseDown={onHeaderMouseDown}>
        <span>{title}</span>
        <button type="button" className="floating-panel-close" onClick={onClose} title="Fechar">
          ×
        </button>
      </div>
      <div className="floating-panel-body">{children}</div>
    </div>
  );
}
