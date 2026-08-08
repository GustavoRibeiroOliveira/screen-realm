/**
 * Ícones monocromáticos (herdam a cor do texto via currentColor) pra tela
 * de sessão — substituem os emojis coloridos, que destoavam do tema
 * pergaminho/tinta do resto do site.
 */

const SHARED_PROPS = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function ScrollIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true">
      <rect x="5" y="6" width="14" height="12" rx="1.5" />
      <circle cx="5" cy="12" r="2" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="2" fill="currentColor" stroke="none" />
      <line x1="8" y1="10" x2="16" y2="10" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="16" x2="13" y2="16" />
    </svg>
  );
}

export function BagIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true">
      <path d="M7 9 9 4h6l2 5" />
      <rect x="5" y="9" width="14" height="11" rx="2" />
      <line x1="9" y1="13" x2="15" y2="13" />
    </svg>
  );
}

export function SwordIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true">
      <g transform="rotate(45 12 12)">
        <line x1="12" y1="3" x2="12" y2="15" />
        <polygon points="12,2 9.5,5.5 14.5,5.5" fill="currentColor" stroke="none" />
        <line x1="8.5" y1="15" x2="15.5" y2="15" />
        <line x1="12" y1="15" x2="12" y2="20" />
        <line x1="10" y1="20.5" x2="14" y2="20.5" />
      </g>
    </svg>
  );
}

export function SparkleIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true" fill="currentColor" stroke="none">
      <path d="M12 2 L13.6 10 L21.5 12 L13.6 14 L12 22 L10.4 14 L2.5 12 L10.4 10 Z" />
    </svg>
  );
}

export function DieIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true">
      <polygon points="12,3 19,7.5 19,16.5 12,21 5,16.5 5,7.5" />
      <line x1="12" y1="3" x2="12" y2="12" />
      <line x1="19" y1="7.5" x2="12" y2="12" />
      <line x1="19" y1="16.5" x2="12" y2="12" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="5" y1="16.5" x2="12" y2="12" />
      <line x1="5" y1="7.5" x2="12" y2="12" />
    </svg>
  );
}

export function LevelUpIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true">
      <path d="M6 12 12 6 18 12" />
      <path d="M6 18 12 12 18 18" />
    </svg>
  );
}

export function InfoIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true">
      <circle cx="12" cy="12" r="7" />
      <line x1="12" y1="11" x2="12" y2="16" />
      <circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function MapIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true">
      <polygon points="9,4 9,18 4,20 4,6" />
      <polygon points="15,6 15,20 9,18 9,4" />
      <polygon points="20,4 20,18 15,20 15,6" />
      <line x1="9" y1="4" x2="15" y2="6" />
      <line x1="9" y1="18" x2="15" y2="20" />
    </svg>
  );
}

export function GiftIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true">
      <rect x="4" y="10" width="16" height="10" rx="1" />
      <line x1="4" y1="14" x2="20" y2="14" />
      <line x1="12" y1="10" x2="12" y2="20" />
      <path d="M12 10c-1.2-3-3-4.5-4.5-4.5A2 2 0 0 0 5.5 7.5c0 1.4 2.4 2.5 6.5 2.5Z" />
      <path d="M12 10c1.2-3 3-4.5 4.5-4.5A2 2 0 0 1 18.5 7.5c0 1.4-2.4 2.5-6.5 2.5Z" />
    </svg>
  );
}

export function MoonIcon() {
  return (
    <svg {...SHARED_PROPS} aria-hidden="true" fill="currentColor" stroke="none">
      {/* O caminho da lua não nasce centrado no viewBox 24x24 (bbox original y: 3-17,
          x: 4.5-18) - translate recentra em (12,12), igual aos outros ícones da linha. */}
      <path d="M18 12.7A7 7 0 1 1 11.4 3 5.6 5.6 0 0 0 18 12.7Z" transform="translate(0.73, 2)" />
    </svg>
  );
}
