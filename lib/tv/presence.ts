/**
 * TV-Präsenz fürs Handy: Läuft der TV, erscheint oben „TV läuft“ mit der
 * nächsten Aktion. Alles reine Regeln; die Anzeige kommt aus dem, was der TV
 * ohnehin über /api/tv/remote/report meldet.
 */
import { TV_REMOTE_AREAS, type TvRemoteArea } from "./remote";

export interface TvPresence {
  active: boolean;
  stage: string;
  title: string;
  hint: string;
  paused: boolean;
  screenOn: boolean;
  area: TvRemoteArea | null;
}

export interface TvNextAction {
  key: "weiter" | "zug" | "an" | "steuern";
  label: string;
  hint: string;
  href: string;
}

const AREA_IDS = new Set<string>(TV_REMOTE_AREAS.map((area) => area.id));

/** Alte Bühnenstufen gehören zu genau einem der fünf echten Bereiche. */
const STAGE_AREA: Record<string, TvRemoteArea> = {
  heute: "heute",
  alltag: "alltag",
  kueche: "kueche",
  spiele: "spiele",
  haus: "haus",
  muell: "alltag",
  tvmuell: "alltag",
  haushalt: "alltag",
  zug: "alltag",
  sonntag: "alltag",
  tvsonntag: "alltag",
  erinnerung: "alltag",
  essen: "kueche",
  budget: "kueche",
  kisten: "kueche",
  pack: "kueche",
  familieparty: "spiele",
  activity: "spiele",
  lobby: "spiele",
  haus3d: "haus",
  uebersicht: "haus",
  chronik: "haus",
  rueckblick: "haus",
};

export function areaForStage(stage: string | null | undefined): TvRemoteArea | null {
  if (!stage) return null;
  const mapped = STAGE_AREA[stage];
  if (mapped) return mapped;
  return AREA_IDS.has(stage) ? (stage as TvRemoteArea) : null;
}

/** Welche eine Sache das Handy als Nächstes anbietet. */
export function tvNextAction(view: {
  active: boolean;
  stage: string;
  paused: boolean;
  screenOn: boolean;
}): TvNextAction | null {
  if (!view.active) return null;
  const href = "/fernbedienung";
  if (!view.screenOn) {
    return { key: "an", label: "TV an", hint: "Bildschirm wecken", href };
  }
  if (view.paused) {
    return { key: "weiter", label: "Weiter schauen", hint: "Pause beenden", href };
  }
  if (view.stage === "zug") {
    return { key: "zug", label: "Wochenzug", hint: "Zug am TV ansehen oder starten", href };
  }
  return { key: "steuern", label: "TV steuern", hint: "Pfeile, OK und Bereiche am Handy", href };
}

export const TV_AUTO_OPEN_KEY = "hausboard.tv.autoOpen";

/** Schalter merkt sich nur „an“ oder „aus“; alles andere ist aus. */
export function readAutoOpen(raw: string | null | undefined): boolean {
  return raw === "1";
}

export function writeAutoOpenValue(enabled: boolean): string {
  return enabled ? "1" : "0";
}

/**
 * Öffnet sich die Fernbedienung beim Öffnen der App von selbst?
 * Nur wenn der TV läuft, der Wunsch an ist, wir nicht schon dort sind und
 * in dieser Sitzung noch nicht automatisch geöffnet wurde.
 */
export function shouldAutoOpen(input: {
  active: boolean;
  enabled: boolean;
  pathname: string;
  alreadyOpened: boolean;
}): boolean {
  if (!input.active || !input.enabled || input.alreadyOpened) return false;
  return input.pathname !== "/fernbedienung";
}

export const TV_AUTO_OPEN_SESSION_KEY = "hausboard.tv.autoOpenDone";

/**
 * TV-Präsenz: Der Fernseher meldet sich alle 20 Sekunden bei der App. Gilt der
 * letzte Kontakt länger als eine Minute her, steht der TV auf „aus“. Reine
 * Regel, ohne Datenbank – die Abfrage liegt in presenceStore.ts.
 */
export const TV_ONLINE_MS = 60_000;

export function tvOnline(lastUsedAt: Date | number | null | undefined, now: number = Date.now()): boolean {
  if (lastUsedAt === null || lastUsedAt === undefined) return false;
  const stamp = lastUsedAt instanceof Date ? lastUsedAt.getTime() : lastUsedAt;
  if (!Number.isFinite(stamp)) return false;
  const age = now - stamp;
  return age >= 0 && age < TV_ONLINE_MS;
}
