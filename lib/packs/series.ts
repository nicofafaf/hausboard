/**
 * Eine Pack-Serie: sieben Gerichte je Tier für eine Kalenderwoche. Die Serie
 * ist innerhalb der Woche stabil und wechselt mit der Woche. Jedes Gericht
 * gehört über seine Stufe zu genau einem Tier.
 */
import type { StageId } from "@/lib/wochenpack/stages";
import { PACK_TIERS, PACK_SERIES_SIZE, type PackTier } from "./tiers";

export interface CatalogEntry {
  id: string;
  name: string;
  stage: StageId;
  timeMinutes: number | null;
}

/** Jede Stufe gehört zu genau einem Tier. */
export const TIER_FOR_STAGE: Record<StageId, PackTier> = {
  alltag: "bronze",
  beliebt: "silber",
  besonders: "gold",
  festessen: "prisma",
  gold: "prisma",
};

export function tierForStage(stage: StageId): PackTier {
  return TIER_FOR_STAGE[stage] ?? "bronze";
}

function stageIndex(tier: PackTier, stage: StageId): number {
  return PACK_TIERS.find((entry) => entry.id === tier)?.stages.indexOf(stage) ?? 0;
}

function weekNumber(weekKey: string): number {
  const value = Number((weekKey.split("-")[1] ?? "").replace(/^W/i, ""));
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/**
 * Wählt sieben Gerichte. Zuerst die Gerichte des Tiers, dann – nur wenn das
 * Tier zu klein ist – Gerichte der Nachbarstufe. Der Startpunkt dreht sich
 * mit der Woche, damit nicht immer dieselben sieben Karten kommen.
 */
export function seriesForTier(
  catalog: readonly CatalogEntry[],
  tier: PackTier,
  weekKey: string,
): CatalogEntry[] {
  const definition = PACK_TIERS.find((entry) => entry.id === tier) ?? PACK_TIERS[0];
  const own = catalog
    .filter((entry) => definition.stages.includes(entry.stage))
    .sort(
      (left, right) =>
        stageIndex(tier, left.stage) - stageIndex(tier, right.stage) ||
        left.name.localeCompare(right.name, "de"),
    );

  const start = own.length > 0 ? (weekNumber(weekKey) * 3 + PACK_TIERS.indexOf(definition) * 2) % own.length : 0;
  const ordered = [...own.slice(start), ...own.slice(0, start)];

  if (ordered.length >= PACK_SERIES_SIZE) return ordered.slice(0, PACK_SERIES_SIZE);

  const seen = new Set(ordered.map((entry) => entry.id));
  const extra = catalog
    .filter((entry) => !seen.has(entry.id))
    .sort((left, right) => left.name.localeCompare(right.name, "de"));
  return [...ordered, ...extra].slice(0, Math.min(PACK_SERIES_SIZE, catalog.length));
}

/** Packt eine Serie in die Form, die der TV braucht. */
export function seriesNames(entries: readonly CatalogEntry[]): string[] {
  return entries.map((entry) => entry.name);
}
