import type { ReactNode, SVGProps } from "react";

/**
 * HausBoard Symbolfamilie (Welle P).
 *
 * Alle 60 Symbole sind eigene Zeichnungen im 24er-Raster: 1,75 px Strich, runde
 * Enden, keine Flächen, Farbe erbt über currentColor, Messing nur als Akzent.
 * Varianten: line (Standard), filled (Kompatibilität, zeichnet als Linie), small.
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
      <path d="M4 8h16v10a3 3 0 01-3 3H7a3 3 0 01-3-3z" />
      <path d="M3 4h18v4H3zM10 12h4" />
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
  task: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  family: (
    <>
      <circle cx="9" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M3 20c0-3 2.5-5 6-5s6 2 6 5M14 15.5c2.8-.4 6 1 6 4.5" />
    </>
  ),
  guest: (
    <>
      <circle cx="10" cy="8" r="4" />
      <path d="M3 21c0-4 3-6.5 7-6.5s7 2.5 7 6.5M19 6v6M16 9h6" />
    </>
  ),
  weather: (
    <>
      <path d="M7 18h10a4 4 0 000-8 5.5 5.5 0 00-10.5-1A4.5 4.5 0 007 18z" />
      <path d="M8 21h8" />
    </>
  ),
  recycle: (
    <>
      <path d="M7 9l2.5-4 3 5M9.5 5v6M17 9l2.5 4-5 1M19.5 13l-4 3M7 16l-2 3 4 1M5 19l3-5" />
    </>
  ),
  bottle: (
    <>
      <path d="M10 3h4v3l2 3v10a2 2 0 01-2 2h-4a2 2 0 01-2-2V9l2-3z" />
      <path d="M8 12h8M8 16h8" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="12" r="3" />
      <path d="M11 12h9M17 12v3M20 12v2" />
    </>
  ),
  points: (
    <>
      <circle cx="12" cy="7" r="3.5" />
      <path d="M5 14h14M7 17h10M9 20h6" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 018 0v3M12 14v2" />
    </>
  ),
  open: (
    <>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 017-2M12 14v2" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  filter: <path d="M3 5h18l-7 8v6l-4 2v-8z" />,
  sort: <path d="M6 5v14M3 8l3-3 3 3M18 19V5M15 16l3 3 3-3" />,
  copy: (
    <>
      <rect x="8" y="8" width="11" height="11" rx="2" />
      <path d="M5 16V5a2 2 0 012-2h11" />
    </>
  ),
  share: (
    <>
      <circle cx="6" cy="12" r="2" />
      <circle cx="17" cy="6" r="2" />
      <circle cx="17" cy="18" r="2" />
      <path d="M8 11l7-4M8 13l7 4" />
    </>
  ),
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  download: <path d="M12 4v12M7 11l5 5 5-5M4 20h16" />,
  question: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 115 0c0 2-2.5 2-2.5 4M12 17h.01" />
    </>
  ),
  door: (
    <>
      <path d="M6 3h12v18H6zM6 21h12" />
      <path d="M15 12h.01" />
    </>
  ),
  plant: (
    <>
      <path d="M12 21v-7M12 14c-4 0-6-3-6-6 3 0 6 2 6 6zM12 14c4 0 6-3 6-6-3 0-6 2-6 6zM7 21h10l-1-4H8z" />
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
  "task",
  "family",
  "guest",
  "weather",
  "recycle",
  "bottle",
  "key",
  "points",
  "lock",
  "open",
  "minus",
  "filter",
  "sort",
  "copy",
  "share",
  "upload",
  "download",
  "question",
  "door",
  "plant",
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
  task: "Aufgabe",
  family: "Familie",
  guest: "Gast",
  weather: "Wetter",
  recycle: "Wertstoff",
  bottle: "Flasche",
  key: "Schlüssel",
  points: "Punkte",
  lock: "Schloss",
  open: "Offen",
  minus: "Minus",
  filter: "Filter",
  sort: "Sortieren",
  copy: "Kopieren",
  share: "Teilen",
  upload: "Hochladen",
  download: "Herunterladen",
  question: "Frage",
  door: "Tür",
  plant: "Pflanze",
};

export type IconProps = Omit<SVGProps<SVGSVGElement>, "name" | "children"> & {
  name: IconName;
  variant?: IconVariant;
  /** Optional; small ist ohne Angabe 20 px, line/filled 28 px. */
  size?: number;
  /** Screenreader-Titel; ohne Angabe aus ICON_LABELS. */
  title?: string;
};

export function Icon({ name, variant = "line", size, className, title, "aria-label": ariaLabel, ...rest }: IconProps) {
  const resolvedSize = size ?? (variant === "small" ? 20 : 28);
  const label = ariaLabel ?? title ?? ICON_LABELS[name];
  const classes = ["hb-icon", `hb-icon--${variant}`, className].filter(Boolean).join(" ");
  return (
    <svg
      viewBox="0 0 24 24"
      width={resolvedSize}
      height={resolvedSize}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={label}
      focusable="false"
      className={classes}
      data-icon={name}
      data-variant={variant}
      {...rest}
    >
      <title>{label}</title>
      {LINE[name]}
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
