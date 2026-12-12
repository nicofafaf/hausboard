/**
 * Die TV-Bühne: ein Zustand je Haushalt. Das Handy schreibt, der TV liest.
 *
 * Der Stand liegt in der Datenbank (Tabelle TvStage), damit er einen Neustart
 * übersteht. Nach 30 Minuten ohne Wechsel gilt er als alt; die Bühne zeigt
 * dann wieder „Heute“.
 */
import { prisma } from "../db";

export const TV_STAGES = ["heute", "essen", "haushalt", "spiele", "pause"] as const;
export type TvStage = (typeof TV_STAGES)[number];

/** Nach dieser Ruhezeit ist ein Zustand verfallen. */
export const TV_STAGE_TTL_MS = 30 * 60 * 1000;

/** Eine Zeile je Haushalt. */
export const TV_STAGE_ID = "haushalt";

export const TV_STAGE_LABEL: Record<TvStage, string> = {
  heute: "Heute",
  essen: "Essen",
  haushalt: "Haushalt",
  spiele: "Spiele",
  pause: "Pause",
};

export function isTvStage(value: unknown): value is TvStage {
  return typeof value === "string" && (TV_STAGES as readonly string[]).includes(value);
}

export function tvStageFresh(updatedAt: Date | number, now = Date.now()): boolean {
  const stamp = updatedAt instanceof Date ? updatedAt.getTime() : updatedAt;
  return now - stamp < TV_STAGE_TTL_MS;
}

export interface TvStageState {
  stage: TvStage;
  /** Zeitpunkt der letzten Änderung in ms; 0, wenn es noch keine Zeile gibt. */
  updatedAt: number;
  /** false: kein Eintrag oder älter als 30 Minuten. */
  fresh: boolean;
}

/** Ein Datensatz aus der Tabelle, so wie Prisma ihn liefert. */
export interface TvStageRow {
  stage: string;
  updatedAt: Date;
}

/** Ohne Zeile oder nach 30 Minuten zeigt die Bühne „Heute“. */
export function tvStageState(row: TvStageRow | null, now = Date.now()): TvStageState {
  if (!row) return { stage: "heute", updatedAt: 0, fresh: false };
  const fresh = tvStageFresh(row.updatedAt, now);
  return {
    stage: fresh && isTvStage(row.stage) ? row.stage : "heute",
    updatedAt: row.updatedAt.getTime(),
    fresh,
  };
}

export async function readTvStage(now = Date.now()): Promise<TvStageState> {
  const row = await prisma.tvStage.findUnique({ where: { id: TV_STAGE_ID } });
  return tvStageState(row, now);
}

export async function setTvStage(stage: TvStage, setBy: string | null = null): Promise<TvStageState> {
  const row = await prisma.tvStage.upsert({
    where: { id: TV_STAGE_ID },
    create: { id: TV_STAGE_ID, stage, setBy },
    update: { stage, setBy },
  });
  return tvStageState(row);
}
