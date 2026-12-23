import type { ReactNode, SVGProps } from "react";

/**
 * HausBoard Symbolfamilie (Welle P).
 *
 * Alle 40 Symbole sind eigene Zeichnungen im 24er-Raster: 2 px Strich, runde
 * Enden, currentColor, keine Fremdquellen, keine Emojis, keine KI-Bilder.
 * Varianten: line (Standard), filled (aktiv/Fokus am TV), small (14 px im Text).
 */

export type IconVariant = "line" | "filled" | "small";

const LINE: Record<string, ReactNode> = {
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12l4 4L19 6" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  "chevron-left": <path d="M15 5l-7 7 7 7" />,
  "chevron-right": <path d="M9 5l7 7-7 7" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v6M14 11v6" />
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16v4z" />
      <path d="M13.5 6.5l4 4" />
    </>
  ),
  home: <path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6" />,
  list: <path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01" />,
  play: <path d="M8 5l11 7-11 7z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  warn: <path d="M12 4l9 16H3zM12 10v4M12 17h.01" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
    </>
  ),
  refresh: <path d="M20 11a8 8 0 10-2.3 5.7M20 5v6h-6" />,
  calendar: <path d="M3 5h18v16H3zM3 10h18M8 3v4M16 3v4" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </>
  ),
  star: <path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.9z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
    </>
  ),
  week: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4M8 14h2M12 14h2M16 14h.01M8 18h2M12 18h2" />
    </>
  ),
  plate: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <path d="M2 4v5c0 1 1 2 2 2s2-1 2-2V4M4 11v9M22 4v16M19 4c0 4 1 6 3 8" />
    </>
  ),
  house3d: (
    <>
      <path d="M12 3l9 5v8l-9 5-9-5V8z" />
      <path d="M3 8l9 5 9-5M12 13v8M7 11v4M17 11v4" />
    </>
  ),
  tv: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </>
  ),
  gamepad: (
    <>
      <rect x="2.5" y="7" width="19" height="11" rx="4" />
      <path d="M7 10v4M5 12h4M16 11h.01M18.5 14h.01" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </>
  ),
  chest: (
    <>
      <path d="M3 10h18v10H3zM3 10c0-4 3-6 5-6h8c2 0 5 2 5 6" />
      <path d="M3 13h18M10 13h4v4h-4z" />
    </>
  ),
  coin: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9h6M12 9v8M9 14h5" />
    </>
  ),
  book: (
    <>
      <path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1z" />
      <path d="M12 6v14M6 9h3M6 12h3M15 9h3M15 12h3" />
    </>
  ),
  budget: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 019.5 4a7 7 0 109.5 10.5z" />,
  crown: <path d="M3 7l4 4 5-7 5 7 4-4-2 12H5zM7 16h10" />,
  box: (
    <>
      <path d="M12 3l9 5v8l-9 5-9-5V8z" />
      <path d="M3 8l9 5 9-5M12 13v8M7.5 5.5l9 5" />
    </>
  ),
  bell: (
    <>
      <path d="M6 17V11a6 6 0 0112 0v6l2 2H4z" />
      <path d="M10 21h4M12 3V2" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1.5 1.5" />
      <path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1.5-1.5" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  broom: (
    <>
      <path d="M19 3l-7 9M4 21l4-8 8 3-4 5z" />
      <path d="M8 13l8 3M6 17l6 2" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v6a4 4 0 01-8 0z" />
      <path d="M8 6H4v2a4 4 0 004 4M16 6h4v2a4 4 0 01-4 4M12 14v4M8 21h8M9 18h6" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
};

/** Feste Reihenfolge und einzige Namenquelle für Typprüfung und Styleguide. */
export const ICON_NAMES = [
  "plus",
  "check",
  "close",
  "chevron-left",
  "chevron-right",
  "clock",
  "trash",
  "edit",
  "home",
  "list",
  "play",
  "pause",
  "warn",
  "info",
  "user",
  "settings",
  "refresh",
  "calendar",
  "search",
  "star",
  "sun",
  "week",
  "plate",
  "house3d",
  "tv",
  "gamepad",
  "globe",
  "chest",
  "coin",
  "book",
  "budget",
  "moon",
  "crown",
  "box",
  "bell",
  "link",
  "grid",
  "broom",
  "trophy",
  "compass",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export const ICON_LABELS: Record<IconName, string> = {
  plus: "Hinzufügen",
  check: "Erledigt / Erfolg",
  close: "Schließen / Abbrechen",
  "chevron-left": "Zurück",
  "chevron-right": "Weiter",
  clock: "Zeit / offen",
  trash: "Löschen / Müll",
  edit: "Bearbeiten",
  home: "Zuhause",
  list: "Liste / Einkauf",
  play: "Start / Abspielen",
  pause: "Anhalten / Pause",
  warn: "Warnung / Fehler",
  info: "Hinweis",
  user: "Person",
  settings: "Einstellungen",
  refresh: "Aktualisieren",
  calendar: "Kalender / Tag",
  search: "Suchen",
  star: "Favorit / Belohnung",
  sun: "Heute / Tag",
  week: "Woche / Wochenzug",
  plate: "Essen",
  house3d: "Haus / Haus 3D",
  tv: "TV / Fernbedienung",
  gamepad: "Spiele",
  globe: "Welt / Weltkarte",
  chest: "Kisten",
  coin: "Taler",
  book: "Chronik / Rückblick",
  budget: "Budget",
  moon: "Abend",
  crown: "Mythic / Erfolg",
  box: "Pack / Box",
  bell: "Erinnerung",
  link: "Koppeln",
  grid: "Übersicht",
  broom: "Haushalt / Pflegen",
  trophy: "Punkte / Spielstand",
  compass: "Übersicht / Orientierung",
};

/** Gefüllte Flächen für die aktive/Fokussierte Variante am TV. */
const FILLED: Record<IconName, ReactNode> = {
  plus: <path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z" />,
  check: <path d="M4 12l5 5L20 5l1.5 1.5L9 20l-6.5-6.5z" />,
  close: <path d="M6 4.6L12 10.6l6-6L19.4 6l-6 6 6 6-1.4 1.4-6-6-6 6L4.6 18l6-6-6-6z" />,
  "chevron-left": <path d="M15 4l-8 8 8 8 1.5-1.5L10 12l6.5-6.5z" />,
  "chevron-right": <path d="M9 4l8 8-8 8-1.5-1.5L14 12 7.5 5.5z" />,
  clock: <circle cx="12" cy="12" r="9" />,
  trash: <path d="M4 7h16v2H4zM9 4h6v3H9zM6 9h12l-1 12H7z" />,
  edit: <path d="M3 21h5L21 8l-5-5L3 16z" />,
  home: <path d="M12 3l10 8h-2v10h-6v-6h-4v6H4V11H2z" />,
  list: <path d="M7 5h14v2H7zM7 11h14v2H7zM7 17h14v2H7zM3 5h2v2H3zM3 11h2v2H3zM3 17h2v2H3z" />,
  play: <path d="M7 4l14 8-14 8z" />,
  pause: <path d="M7 4h3v16H7zM14 4h3v16h-3z" />,
  warn: <path d="M12 3l10 18H2z" />,
  info: <circle cx="12" cy="12" r="10" />,
  user: <path d="M12 3a5 5 0 015 5 5 5 0 01-5 5 5 5 0 01-5-5 5 5 0 015-5zM3 21c0-5 4-7 9-7s9 2 9 7z" />,
  settings: <path d="M10 3h4l1 3 3 1 3-1 1 4-2 2 2 2-1 4-3-1-3 1-1 3h-4l-1-3-3-1-3 1-1-4 2-2-2-2 1-4 3 1 3-1z" />,
  refresh: <path d="M20 4v7h-7l3-3a7 7 0 10 2 7h2a9 9 0 11-3-11z" />,
  calendar: <path d="M6 3h2v2h8V3h2v2h4v17H2V5h4z" />,
  search: <path d="M10 3a7 7 0 015.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1110 3z" />,
  star: <path d="M12 2.5l3 6.2 6.8 1-4.9 4.8 1.2 6.8L12 18l-6.1 3.3 1.2-6.8L2.2 9.7l6.8-1z" />,
  sun: <circle cx="12" cy="12" r="5" />,
  week: <rect x="2" y="4" width="20" height="18" rx="3" />,
  plate: <path d="M12 2a10 10 0 100 20 10 10 0 000-20zm0 4a6 6 0 110 12 6 6 0 010-12z" fillRule="evenodd" />,
  house3d: <path d="M12 2l10 5.5v9L12 22 2 16.5v-9z" />,
  tv: <path d="M2 3h20v15H2zM10 18h4v3h-4z" />,
  gamepad: <path d="M7 6h10a5 5 0 015 5l-1 5a3 3 0 01-5 1l-1-2H9l-1 2a3 3 0 01-5-1L2 11a5 5 0 015-5z" />,
  globe: <circle cx="12" cy="12" r="10" />,
  chest: <path d="M2 10h20v11H2zM5 10c0-5 3-7 7-7s7 2 7 7z" />,
  coin: <circle cx="12" cy="12" r="10" />,
  book: <path d="M12 5C9 3 5 3 2 4v16c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1z" />,
  budget: <path d="M3 20V9h4v11zM9 20V3h4v17zM15 20v-8h4v8zM1 21h22v1H1z" />,
  moon: <path d="M21 14.5A9.5 9.5 0 019.5 3 8 8 0 1021 14.5z" />,
  crown: <path d="M2 6l5 5 5-8 5 8 5-5-2 14H4z" />,
  box: <path d="M12 2l10 5.5v9L12 22 2 16.5v-9z" />,
  bell: <path d="M12 2a7 7 0 017 7v7l2 2H3l2-2V9a7 7 0 017-7zM10 21h4v1h-4z" />,
  link: <path d="M9 7h4v2h-3a3 3 0 000 6h3v2H9a5 5 0 010-10zM11 11h2v2h-2zM11 7h4a5 5 0 010 10h-4v-2h3a3 3 0 000-6h-3z" />,
  grid: <path d="M2 2h9v9H2zM13 2h9v9h-9zM2 13h9v9H2zM13 13h9v9h-9z" />,
  broom: <path d="M19 2l2 2-7 8-2-2zM5 12l7 3-5 8-7-3z" />,
  trophy: <path d="M7 3h10v7a5 5 0 01-10 0zM12 15h2v4h3v2H7v-2h3v-4z" />,
  compass: <circle cx="12" cy="12" r="10" />,
};

/** Dunkle Aussparungen für gefüllte Symbole, damit die Form lesbar bleibt. */
const FILLED_CUT: Partial<Record<IconName, ReactNode>> = {
  clock: <path d="M12 7v5l3 2" />,
  info: <path d="M12 11v5M12 8h.01" />,
  sun: <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />,
  week: <path d="M3 10h18M8 3v4M16 3v4" />,
  plate: <circle cx="12" cy="12" r="4" />,
  house3d: <path d="M12 13v8M3 8l9 5 9-5" />,
  tv: <rect x="5" y="6" width="14" height="9" rx="1" />,
  gamepad: <path d="M7 10v4M5 12h4M16 11h.01M18.5 14h.01" />,
  globe: <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />,
  chest: <path d="M3 13h18M10 13h4v4h-4z" />,
  coin: <path d="M9 9h6M12 9v8M9 14h5" />,
  book: <path d="M12 6v14M6 9h3M6 12h3M15 9h3M15 12h3" />,
  moon: <path d="M20 14.5A8.5 8.5 0 019.5 4" />,
  crown: <path d="M5 16h14" />,
  box: <path d="M3 8l9 5 9-5M12 13v8" />,
  bell: <path d="M12 2v2" />,
  trophy: <path d="M8 6H4v2a4 4 0 004 4M16 6h4v2a4 4 0 01-4 4" />,
  compass: <path d="M15.5 8.5l-2 5-5 2 2-5z" />,
};

export type IconProps = Omit<SVGProps<SVGSVGElement>, "name" | "children"> & {
  name: IconName;
  variant?: IconVariant;
  /** Optional; small ist ohne Angabe 14 px, line/filled 24 px. */
  size?: number;
};

export function Icon({ name, variant = "line", size, className, ...rest }: IconProps) {
  const resolvedSize = size ?? (variant === "small" ? 14 : 24);
  const classes = ["hb-icon", `hb-icon--${variant}`, className].filter(Boolean).join(" ");
  return (
    <svg
      viewBox="0 0 24 24"
      width={resolvedSize}
      height={resolvedSize}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={classes}
      data-icon={name}
      data-variant={variant}
      {...rest}
    >
      {variant === "filled" ? (
        <>
          <g fill="currentColor" stroke="none">
            {FILLED[name]}
          </g>
          {FILLED_CUT[name] ? (
            <g fill="none" stroke="var(--ds-color-bg)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              {FILLED_CUT[name]}
            </g>
          ) : null}
        </>
      ) : (
        LINE[name]
      )}
    </svg>
  );
}

/** Kompatibler Name aus Runde 21; neue Flächen nutzen `Icon`. */
export const Symbol = Icon;
export const SYMBOL_NAMES = [...ICON_NAMES];
export type SymbolName = IconName;

const TV_TOPIC_ICONS: Record<string, IconName> = {
  heute: "sun",
  buehne: "tv",
  haushalt: "broom",
  haus: "home",
  haus3d: "house3d",
  muell: "trash",
  essen: "plate",
  spiele: "gamepad",
  zug: "week",
  kisten: "chest",
  chronik: "book",
  budget: "budget",
  sonntag: "sun",
  koppeln: "link",
  pause: "pause",
  uebersicht: "compass",
};

/** Symbol für eine TV-Bühne oder ein TV-Thema. */
export function iconForTvTopic(topic: string): IconName {
  const key = topic.trim().toLowerCase();
  const aliases: Record<string, IconName> = {
    müll: "trash",
    "haus 3d": "house3d",
    haus3d: "house3d",
    haushalt: "broom",
    übersicht: "compass",
    aufgabe: "check",
    wochenpack: "box",
    erinnerung: "bell",
    rueckblick: "book",
    rückblick: "book",
    familieparty: "trophy",
    dienstplan: "calendar",
    kochduell: "plate",
    sammlung: "chest",
  };
  return TV_TOPIC_ICONS[key] ?? aliases[key] ?? "grid";
}

/** Symbol für einen Navigationsweg der Konsole. */
export function iconForHref(href: string): IconName {
  if (href === "/") return "sun";
  if (href === "/heute") return "sun";
  if (href === "/tage" || href === "/kalender") return "calendar";
  if (href === "/woche" || href === "/woche/zug") return "week";
  if (href === "/essen" || href.startsWith("/essen/")) return "plate";
  if (href === "/haus" || href.startsWith("/haus/")) return "home";
  if (href === "/haushalt") return "broom";
  if (href === "/bereich/spiele" || href.startsWith("/spiele")) return "gamepad";
  if (href === "/weltkarte" || href === "/wo-liegt-was" || href === "/spiele/welt") return "globe";
  if (href === "/muell" || href === "/bereich/muell") return "trash";
  if (href === "/einkauf" || href === "/bereich/einkauf") return "list";
  if (href === "/fernbedienung") return "tv";
  if (href === "/einstellungen" || href === "/bereich/einstellungen") return "settings";
  if (href === "/personen" || href === "/verwaltung" || href === "/verwalten") return "user";
  if (href === "/verlauf" || href === "/rueckblick" || href === "/chronik" || href === "/mein-verlauf") return "book";
  if (href === "/figur" || href === "/bereich/charaktere") return "user";
  if (href === "/packs") return "box";
  if (href === "/gast-info") return "info";
  if (href === "/mehr") return "grid";
  if (href === "/dev/styleguide") return "grid";
  return "list";
}
