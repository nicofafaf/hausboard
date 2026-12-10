import type { ReactNode } from "react";

/**
 * Die Symbole der Bereichsleiste. Bühne und Detailseiten nutzen dieselbe
 * Zuordnung, damit die Leiste überall gleich aussieht.
 */
const ICONS: Record<string, ReactNode> = {
  "/": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 3.6 4.6 9.4V20h4.6v-5.6h5.6V20h4.6V9.4L12 3.6Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  ),
  "/haus": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M12 3 3.5 7.6 12 12.2l8.5-4.6L12 3Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M3.5 12.4 12 17l8.5-4.6M3.5 16.9 12 21.5l8.5-4.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" opacity="0.75" />
    </svg>
  ),
  "/woche": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="3.8" y="5.2" width="16.4" height="15" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 3.4v3.4M16 3.4v3.4M4 10h16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/verlauf": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 7.6V12l3.1 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/bereich/spiele": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <rect x="4" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="16.5" cy="16.5" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  ),
  "/einkauf": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M4.5 8h15l-1.2 11.2a2 2 0 0 1-2 1.8H7.7a2 2 0 0 1-2-1.8L4.5 8Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9 8V6.4a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/muell": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <path d="M5 7h14l-1 12.2a2 2 0 0 1-2 1.8H8a2 2 0 0 1-2-1.8L5 7Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M4 7h16M9.5 4h5M10 11v6M14 11v6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  "/verwaltung": (
    <svg viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
};

/** Bühnen-Ziele mit eigenem Pfad nutzen das Symbol ihres Bereichs. */
const ICON_ALIAS: Record<string, string> = {
  "/bereich/muell": "/muell",
  "/bereich/einkauf": "/einkauf",
  "/bereich/haushalt": "/woche",
  "/bereich/verwaltung": "/verwaltung",
};

export function stageIcon(href: string): ReactNode {
  return ICONS[ICON_ALIAS[href] ?? href] ?? null;
}
