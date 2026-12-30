/**
 * Die TV-Bühne: ein Zustand je Haushalt. Das Handy schreibt, der TV liest.
 *
 * Der Stand liegt in der Datenbank (Tabelle TvStage), damit er einen Neustart
 * übersteht. Nach 30 Minuten ohne Wechsel gilt er als alt; die Bühne zeigt
 * dann wieder „Heute“.
 */
import { prisma } from "../db";
import { publishBuehne } from "@/lib/events";

export const TV_STAGES = [
  "uebersicht",
  "heute",
  "essen",
  "haushalt",
  "haus3d",
  "spiele",
  "pause",
  "haus",
  "muell",
  "zug",
  "kisten",
  "chronik",
  "budget",
  "tvmuell",
  "tvsonntag",
] as const;
export type TvStage = (typeof TV_STAGES)[number];

/** Nach dieser Ruhezeit ist ein Zustand verfallen. */
export const TV_STAGE_TTL_MS = 30 * 60 * 1000;

/** Eine Zeile je Haushalt. */
export const TV_STAGE_ID = "haushalt";

export const TV_STAGE_LABEL: Record<TvStage, string> = {
  uebersicht: "Übersicht",
  heute: "Heute",
  essen: "Essen",
  haushalt: "Haushalt",
  haus3d: "Haus 3D",
  spiele: "Spiele",
  pause: "Pause",
  haus: "Haus",
  muell: "Müll",
  zug: "Wochenzug",
  kisten: "Kisten",
  chronik: "Chronik",
  budget: "Budget",
  tvmuell: "Müllkarte",
  tvsonntag: "Sonntag",
};

/** Eigene TV-Seite je Bereich; alle übrigen laufen auf der Bühne. */
export function tvStagePath(stage: TvStage): string {
  switch (stage) {
    case "uebersicht":
      return "/tv/uebersicht";
    case "zug":
      return "/tv/zug";
    case "kisten":
      return "/tv/kisten";
    case "chronik":
      return "/tv/chronik";
    case "budget":
      return "/tv/budget";
    case "tvmuell":
      return "/tv/muell";
    case "tvsonntag":
      return "/tv/sonntag";
    default:
      return "/tv/buehne";
  }
}

/** Welcher Bereich gehört zu dieser TV-Seite? Sonst null. */
export function tvStageForPath(pathname: string): TvStage | null {
  switch (pathname) {
    case "/tv/uebersicht":
      return "uebersicht";
    case "/tv/zug":
      return "zug";
    case "/tv/kisten":
      return "kisten";
    case "/tv/chronik":
      return "chronik";
    case "/tv/budget":
      return "budget";
    case "/tv/muell":
      return "tvmuell";
    case "/tv/sonntag":
      return "tvsonntag";
    default:
      return null;
  }
}

export function isTvStage(value: unknown): value is TvStage {
  return typeof value === "string" && (TV_STAGES as readonly string[]).includes(value);
}

export function tvStageFresh(updatedAt: Date | number, now = Date.now()): boolean {
  const stamp = updatedAt instanceof Date ? updatedAt.getTime() : updatedAt;
  return now - stamp < TV_STAGE_TTL_MS;
}

export interface TvStageCounts {
  open: number;
  mustToday: number;
}

export interface TvStageState {
  stage: TvStage;
  /** Zeitpunkt der letzten Änderung in ms; 0, wenn es noch keine Zeile gibt. */
  updatedAt: number;
  /** false: kein Eintrag oder älter als 30 Minuten. */
  fresh: boolean;
  /** Zählung, die das Handy mitgeschickt hat; null ohne Angabe. */
  counts: TvStageCounts | null;
}

/** Eine mitgesendete Zählung: zwei ganze Zahlen ab 0. */
export function isTvCounts(value: unknown): value is TvStageCounts {
  if (!value || typeof value !== "object") return false;
  const counts = value as { open?: unknown; mustToday?: unknown };
  return (
    Number.isInteger(counts.open) &&
    Number.isInteger(counts.mustToday) &&
    (counts.open as number) >= 0 &&
    (counts.mustToday as number) >= 0
  );
}

/** Ein Datensatz aus der Tabelle, so wie Prisma ihn liefert. */
export interface TvStageRow {
  stage: string;
  updatedAt: Date;
  openCount?: number | null;
  mustCount?: number | null;
}

function countsOf(row: TvStageRow | null): TvStageCounts | null {
  if (!row || row.openCount == null || row.mustCount == null) return null;
  return { open: row.openCount, mustToday: row.mustCount };
}

/** Ohne Zeile oder nach 30 Minuten zeigt die Bühne „Heute“. */
export function tvStageState(row: TvStageRow | null, now = Date.now()): TvStageState {
  if (!row) return { stage: "heute", updatedAt: 0, fresh: false, counts: null };
  const fresh = tvStageFresh(row.updatedAt, now);
  return {
    stage: fresh && isTvStage(row.stage) ? row.stage : "heute",
    updatedAt: row.updatedAt.getTime(),
    fresh,
    counts: countsOf(row),
  };
}

export async function readTvStage(now = Date.now()): Promise<TvStageState> {
  const row = await prisma.tvStage.findUnique({ where: { id: TV_STAGE_ID } });
  return tvStageState(row, now);
}

export async function setTvStage(
  stage: TvStage,
  setBy: string | null = null,
  counts: TvStageCounts | null = null,
): Promise<TvStageState> {
  const row = await prisma.tvStage.upsert({
    where: { id: TV_STAGE_ID },
    create: {
      id: TV_STAGE_ID,
      stage,
      setBy,
      openCount: counts?.open ?? null,
      mustCount: counts?.mustToday ?? null,
    },
    update: {
      stage,
      setBy,
      openCount: counts?.open ?? null,
      mustCount: counts?.mustToday ?? null,
    },
  });
  // Signal an die TV-Seiten: Bühne hat sich geändert (statt 150-ms-Abfragen).
  publishBuehne();
  return tvStageState(row);
}
