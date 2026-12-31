/**
 * Welle F: gemeinsame TV-Regeln für Farbtasten und Übergänge.
 *
 * Rot, Grün, Gelb und Blau springen auf jeder TV-Stufe direkt zu vier
 * wichtigen Bereichen. Die Zuordnung ist rein (ohne DOM) und wird im Test
 * gegen die Leitprinzipien geprüft.
 */

export const TV_TRANSITION_MS = 380;

export const TV_FOCUS_COLOR = "#c9a227";
export const TV_FOCUS_WIDTH_PX = 3;

export type TvColorKey = "red" | "green" | "yellow" | "blue";

export interface TvColorTarget {
  key: TvColorKey;
  /** Kurzname in der sichtbaren Leiste. */
  label: string;
  /** Erster sichtbarer Treffer; Container werden bei Bedarf fokussierbar. */
  selector: string;
  /** Rückfall, wenn der Bereich auf der Stufe fehlt (z. B. Leerzustand). */
  fallback?: string;
}

export const TV_COLOR_KEY_ORDER: TvColorKey[] = ["red", "green", "yellow", "blue"];

export const TV_COLOR_KEY_LABEL: Record<TvColorKey, string> = {
  red: "Rot",
  green: "Grün",
  yellow: "Gelb",
  blue: "Blau",
};

/** Zuordnung je Stufe. Die Pfade sind ohne abschließenden Schrägstrich. */
export const TV_COLOR_TARGETS: Record<string, TvColorTarget[]> = {
  "/tv": [
    { key: "red", label: "Folie", selector: ".tvd__folie.is-active", fallback: ".tvd__buehne" },
    { key: "green", label: "Leiste", selector: ".tvd__leiste .tvd__ziel", fallback: ".tvd__leiste" },
    { key: "yellow", label: "Kopf", selector: ".tvd__kopf", fallback: ".tvd" },
    { key: "blue", label: "Uhr", selector: ".tvd__uhr", fallback: ".tvd__kopf" },
  ],
  "/tv/buehne": [
    { key: "red", label: "Inhalt", selector: ".tvb__main", fallback: ".tvb__view" },
    { key: "green", label: "Bereiche", selector: ".tvb__dock", fallback: ".tvb__view" },
    { key: "yellow", label: "Hinweis", selector: ".tvb__hint", fallback: ".tvb__view" },
    { key: "blue", label: "Koppeln", selector: ".tvb__docklink", fallback: ".tvb__dockitem" },
  ],
  "/tv/koppeln": [
    { key: "red", label: "Code", selector: ".tvpair__code", fallback: ".tvpair__panel" },
    { key: "green", label: "Hinweis", selector: ".tvpair__hint", fallback: ".tvpair__hero" },
    { key: "yellow", label: "Status", selector: ".tvpair__gueststate", fallback: ".tvpair__panel" },
    { key: "blue", label: "Kopf", selector: ".tvpair__head", fallback: ".tvpair" },
  ],
  "/tv/offen": [
    { key: "red", label: "Überfällig", selector: ".tvof__zahl--ueber, .tvof__zahl--ruhig", fallback: ".tvof__hero" },
    { key: "green", label: "Aufgaben", selector: ".tvof__liste", fallback: ".tvof__liste-wrap" },
    { key: "yellow", label: "Ansage", selector: ".tvof__ansage", fallback: ".tvof__hero" },
    { key: "blue", label: "Kopf", selector: ".tvof__head", fallback: ".tvof" },
  ],
  "/tv/zug": [
    { key: "red", label: "Ziehen", selector: ".tvzug__btn--primary", fallback: ".tvzug__btn" },
    { key: "green", label: "Personen", selector: ".tvzug__room", fallback: ".tvzug" },
    { key: "yellow", label: "Kopf", selector: ".tvzug__head", fallback: ".tvzug" },
    { key: "blue", label: "Ton", selector: ".tvzug__sound", fallback: ".tvzug__head" },
  ],
  "/tv/kisten": [
    { key: "red", label: "Karte", selector: ".tvks__card.is-active", fallback: ".tvks__row" },
    { key: "green", label: "Kisten", selector: ".tvks__row", fallback: ".tvks__item" },
    { key: "yellow", label: "Titel", selector: ".tvks__label", fallback: ".tvks__row" },
    { key: "blue", label: "Kopf", selector: ".tvka__hero", fallback: ".tvka" },
  ],
  "/tv/spiele": [
    { key: "red", label: "Karten", selector: ".tvs__row", fallback: ".tvs" },
    { key: "green", label: "Auswahl", selector: ".tvs__card.is-active", fallback: ".tvs__row" },
    { key: "yellow", label: "Text", selector: ".tvs__text", fallback: ".tvs__card" },
    { key: "blue", label: "Beitreten", selector: ".tvs__btn", fallback: ".tvs__card" },
  ],
  "/tv/essen/sammlung": [
    { key: "red", label: "Karten", selector: ".tvsam__grid", fallback: ".tvsam" },
    { key: "green", label: "Filter", selector: ".tvsam__filters", fallback: ".tvsam" },
    { key: "yellow", label: "Blättern", selector: ".tvsam__pager", fallback: ".tvsam__foot" },
    { key: "blue", label: "Kisten", selector: ".tvsam__back", fallback: ".tvsam__foot" },
  ],
  "/tv/essen/duell": [
    { key: "red", label: "Karte", selector: ".tvdu__dish", fallback: ".tvdu" },
    { key: "green", label: "Gericht", selector: ".tvdu__dishname", fallback: ".tvdu__dish" },
    { key: "yellow", label: "Seite", selector: ".tvdu__side", fallback: ".tvdu__dish" },
    { key: "blue", label: "Kopf", selector: ".tvka__hero", fallback: ".tvka" },
  ],
  "/tv/lobby": [
    { key: "red", label: "Auswahl", selector: ".lobbytv__kind, .lobbytv__stagebar .lobbytv__btn", fallback: ".lobbytv" },
    { key: "green", label: "Code", selector: ".lobbytv__code", fallback: ".lobbytv__join" },
    { key: "yellow", label: "Leute", selector: ".lobbytv__teams", fallback: ".lobbytv__grid" },
    { key: "blue", label: "Kopf", selector: ".lobbytv__head", fallback: ".lobbytv" },
  ],
  "/tv/schwarzmarkt": [
    { key: "red", label: "Code", selector: ".smtv__codepanel", fallback: ".smtv__lobbylinks" },
    { key: "green", label: "Spieler", selector: ".smtv__spielerbox", fallback: ".smtv__lobbyrechts" },
    { key: "yellow", label: "Start", selector: ".smtv__btn--gross", fallback: ".smtv__lobbyaktionen" },
    { key: "blue", label: "Kopf", selector: ".smtv__titelgross", fallback: ".smtv" },
  ],
  "/tv/kopfgeld": [
    { key: "red", label: "Code", selector: ".kftv__codepanel", fallback: ".kftv__lobbylinks" },
    { key: "green", label: "Spieler", selector: ".kftv__spielerbox", fallback: ".kftv__lobbyrechts" },
    { key: "yellow", label: "Start", selector: ".kftv__btn--gross", fallback: ".kftv__lobbyaktionen" },
    { key: "blue", label: "Kopf", selector: ".kftv__titelgross", fallback: ".kftv" },
  ],
  "/tv/nullstunde": [
    { key: "red", label: "Code", selector: ".nstv__codepanel", fallback: ".nstv__lobbylinks" },
    { key: "green", label: "Spieler", selector: ".nstv__spielerbox", fallback: ".nstv__lobbyrechts" },
    { key: "yellow", label: "Start", selector: ".nstv__btn--gross", fallback: ".nstv__lobbyaktionen" },
    { key: "blue", label: "Kopf", selector: ".nstv__titelgross", fallback: ".nstv" },
  ],
  "/tv/activity": [
    { key: "red", label: "Menü", selector: ".act-menu__nav, .act-lobby__join, .act-salon__join", fallback: ".act-menu, .act-lobby, .act-salon" },
    { key: "green", label: "Code", selector: ".act-lobby__codebox, .act-salon__join", fallback: ".act-lobby__join, .act-salon" },
    { key: "yellow", label: "Leute", selector: ".act-lobby__leute, .act-salon__teams", fallback: ".act-lobby, .act-salon" },
    { key: "blue", label: "Kopf", selector: ".act-lobby__head, .act-salon__head, .act-menu__panel", fallback: ".act-menu, .act-lobby, .act-salon" },
  ],
  "/tv/chronik": [
    { key: "red", label: "Neuester", selector: ".chrontv__hero", fallback: ".chrontv__empty" },
    { key: "green", label: "Liste", selector: ".chrontv__list", fallback: ".chrontv__empty" },
    { key: "yellow", label: "Kisten", selector: ".chrontv__back", fallback: ".chrontv__top" },
    { key: "blue", label: "Kopf", selector: ".chrontv__top", fallback: ".chrontv" },
  ],
  "/tv/budget": [
    { key: "red", label: "Budget", selector: ".budtv__panel--budget", fallback: ".budtv__grid" },
    { key: "green", label: "Rückblick", selector: ".budtv__panel--review", fallback: ".budtv__grid" },
    { key: "yellow", label: "Zurück", selector: ".budtv__back", fallback: ".budtv__top" },
    { key: "blue", label: "Kopf", selector: ".budtv__top", fallback: ".budtv" },
  ],
  "/tv/muell": [
    { key: "red", label: "Nächster", selector: ".mtv__next", fallback: ".mtv__empty" },
    { key: "green", label: "Weitere", selector: ".mtv__following", fallback: ".mtv__empty" },
    { key: "yellow", label: "Zurück", selector: ".mtv__back", fallback: ".mtv__top" },
    { key: "blue", label: "Kopf", selector: ".mtv__top", fallback: ".mtv" },
  ],
  "/tv/sonntag": [
    { key: "red", label: "Tafel", selector: ".stv__panel", fallback: ".stv__scene" },
    { key: "green", label: "Weiter", selector: ".stv__btn--main", fallback: ".stv__panel" },
    { key: "yellow", label: "Zurück", selector: ".stv__nav .stv__btn:not(.stv__btn--main):not([disabled])", fallback: ".stv__nav" },
    { key: "blue", label: "Schritte", selector: ".stv__dots", fallback: ".stv__top" },
  ],
  "/tv/haus": [
    { key: "red", label: "Etage", selector: ".tvhaus__main", fallback: ".tvb__main" },
    { key: "green", label: "Plan", selector: ".tvhaus .tvx-floor", fallback: ".tvb__view" },
    { key: "yellow", label: "Kopf", selector: ".tvb__kicker", fallback: ".tvb__view" },
    { key: "blue", label: "Hinweis", selector: ".tvb__hint", fallback: ".tvb__view" },
  ],
  "/tv/essen": [
    { key: "red", label: "Kisten", selector: ".etv__grid", fallback: ".etv__stage" },
    { key: "green", label: "Staffel", selector: ".etv__links a:nth-child(1)", fallback: ".etv__grid" },
    { key: "yellow", label: "Duell", selector: ".etv__links a:nth-child(2)", fallback: ".etv__grid" },
    { key: "blue", label: "Sammlung", selector: ".etv__links a:nth-child(3)", fallback: ".etv__grid" },
  ],
  "/tv/rueckblick": [
    { key: "red", label: "Karte", selector: ".tvrb__card.is-active", fallback: ".tvrb__row" },
    { key: "green", label: "Status", selector: ".tvrb__status", fallback: ".tvrb__hero" },
    { key: "yellow", label: "Kopf", selector: ".tvrb__head", fallback: ".tvrb" },
    { key: "blue", label: "Zahl", selector: ".tvrb__pill", fallback: ".tvrb__hero" },
  ],
  "/tv/pack": [
    { key: "red", label: "Karte", selector: ".tvpa__card.is-active", fallback: ".tvpa__row" },
    { key: "green", label: "Status", selector: ".tvpa__status", fallback: ".tvpa__hero" },
    { key: "yellow", label: "Kopf", selector: ".tvpa__head", fallback: ".tvpa" },
    { key: "blue", label: "Zahl", selector: ".tvpa__pill", fallback: ".tvpa__hero" },
  ],
  "/tv/erinnerung": [
    { key: "red", label: "Karte", selector: ".tver__card.is-active", fallback: ".tver__row" },
    { key: "green", label: "Status", selector: ".tver__status", fallback: ".tver__hero" },
    { key: "yellow", label: "Kopf", selector: ".tver__head", fallback: ".tver" },
    { key: "blue", label: "Zahl", selector: ".tver__pill", fallback: ".tver__hero" },
  ],
  "/tv/erinnerung/abend": [
    { key: "red", label: "Müll", selector: ".waste-remind", fallback: ".tvw__body" },
    { key: "green", label: "Woche", selector: ".tvw__body", fallback: ".tvw" },
    { key: "yellow", label: "Kopf", selector: ".tvw__head", fallback: ".tvw" },
    { key: "blue", label: "Fuß", selector: ".tvw__foot", fallback: ".tvw__head" },
  ],
  "/tv/familieparty": [
    { key: "red", label: "Bühne", selector: ".tvgate__body", fallback: ".tvgate" },
    { key: "green", label: "Titel", selector: ".tvgate__title", fallback: ".tvgate__body" },
    { key: "yellow", label: "Hinweis", selector: ".tvgate__text", fallback: ".tvgate__body" },
    { key: "blue", label: "Start", selector: ".tvgate__action", fallback: ".tvgate__body" },
  ],
  "/tv/uebersicht": [
    { key: "red", label: "Heute", selector: ".tvu__heute", fallback: ".tvu" },
    { key: "green", label: "Kacheln", selector: ".tvu__kacheln", fallback: ".tvu" },
    { key: "yellow", label: "Uhr", selector: ".tvu__kachel--uhr", fallback: ".tvu" },
    { key: "blue", label: "Jetzt", selector: ".tvu", fallback: ".tvu__heute" },
  ],
};

/** Pfad normalisieren: ohne Schrägstrich am Ende, ohne Suchteil. */
export function normalizeTvPath(pathname: string): string {
  const path = (pathname.split(/[?#]/)[0] ?? "").trim();
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path || "/tv";
}

export function colorTargetsForPath(pathname: string): TvColorTarget[] {
  return TV_COLOR_TARGETS[normalizeTvPath(pathname)] ?? TV_COLOR_TARGETS["/tv"];
}

/**
 * Tastennormalisierung für die Fernbedienung und den Browser:
 * r/g/y/b, F1–F4 und die TV-Codes (ColorF0Red … ColorF3Blue).
 */
export function colorKeyFromEvent(input: {
  key?: string;
  code?: string;
  keyCode?: number;
}): TvColorKey | null {
  const key = (input.key ?? "").trim();
  const lower = key.toLowerCase();
  if (lower === "r" || lower === "f1") return "red";
  if (lower === "g" || lower === "f2") return "green";
  if (lower === "y" || lower === "f3") return "yellow";
  if (lower === "b" || lower === "f4") return "blue";
  if (lower === "colorf0red") return "red";
  if (lower === "colorf1green") return "green";
  if (lower === "colorf2yellow") return "yellow";
  if (lower === "colorf3blue") return "blue";
  const code = (input.code ?? "").trim();
  if (code === "KeyR") return "red";
  if (code === "KeyG") return "green";
  if (code === "KeyY") return "yellow";
  if (code === "KeyB") return "blue";
  if (input.keyCode === 403) return "red";
  if (input.keyCode === 404) return "green";
  if (input.keyCode === 405) return "yellow";
  if (input.keyCode === 406) return "blue";
  return null;
}

/** Ganze Sätze für leere Flächen: was ist los, was ist der nächste Schritt. */
export const TV_EMPTY = {
  weekbar: "Diese Woche steht nichts an. Neue Aufgaben trägst du am Handy ein.",
  ambient: "Alles erledigt für heute. Neue Aufgaben trägst du am Handy ein.",
  buehneEssen:
    "Noch kein Gericht aufgedeckt. Öffne am Handy unter Essen ein Wochenpack und zieh eine Karte.",
  buehneSpiele:
    "Keine Partie läuft. Starte am Handy unter Spiele eine neue Runde, wenn gespielt wird.",
  buehneMuell:
    "Kein Mülltermin eingetragen. Pflege den Abholplan am Handy unter Müll.",
  buehneHaus:
    "Noch keine Räume angelegt. Lege die Räume am Handy unter Verwalten an.",
  haus:
    "Noch keine Etagen angelegt. Lege die Räume am Handy unter Verwalten an.",
  budgetEntries:
    "Noch keine Ausgabe eingetragen. Trage die erste Ausgabe oben ein, dann rechnet die Karte.",
  uebersichtAufgaben:
    "Alles erledigt. Neue Aufgaben trägst du am Handy unter Aufgaben ein.",
  uebersichtEssen:
    "Noch kein Gericht aufgedeckt. Öffne am Handy unter Essen ein Wochenpack.",
  uebersichtMuell:
    "Keine Abholung geplant. Trage den Müllplan am Handy unter Müll ein.",
  uebersichtSpiele:
    "Noch keine Partie gespielt. Starte am Handy unter Spiele eine Runde.",
  sonntagBudget:
    "Noch kein Budget gesetzt. Setze es am Handy unter Essen → Budget.",
  sonntagMuell:
    "Keine Termine für die neue Woche. Trage sie am Handy unter Müll ein.",
  erinnerungLeer:
    "Heute steht nichts an. Der Bildschirm kehrt in Kürze zum Haus zurück.",
} as const;
