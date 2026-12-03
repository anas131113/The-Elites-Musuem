// Small inline SVG icons for the navigation bar (match the 3D icons).
const common = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false };

export const ICONS = {
  chevron: (
    <svg {...common}>
      <path d="M6 15l6-6 6 6" />
    </svg>
  ),
  center: (
    <svg {...common}>
      <ellipse cx="12" cy="15" rx="8" ry="3" />
      <path d="M12 12V5" />
      <path d="M9 8l3-3 3 3" />
    </svg>
  ),
  analyste: (
    <svg {...common}>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
    </svg>
  ),
  correcteur: (
    <svg {...common}>
      <path d="M4 20l1.2-4.6L16 4.6a2 2 0 012.8 0l.6.6a2 2 0 010 2.8L8.6 18.8z" />
    </svg>
  ),
  verificateur: (
    <svg {...common}>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l6 6" />
    </svg>
  ),
  organisateur: (
    <svg {...common}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
    </svg>
  ),
  redacteur: (
    <svg {...common}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 10h10M7 14h6" />
    </svg>
  ),
  arrowUp: (
    <svg {...common} strokeWidth={2.6}>
      <path d="M12 20V5M5 12l7-7 7 7" />
    </svg>
  ),
};
