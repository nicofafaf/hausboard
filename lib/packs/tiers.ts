/**
 * Vier Pack-Tiere. Jedes Tier ist auch ohne Farbe zu erkennen: eine eigene
 * Marke (I–IV), ein eigenes Muster und eine eigene Veredelung.
 *
 * Die Tiere bestimmen, aus welchen Rezeptstufen die Serie kommt. So bleibt
 * die bestehende Einordnung der Gerichte gültig.
 */
import type { StageId } from "@/lib/wochenpack/stages";

export type PackTier = "bronze" | "silber" | "gold" | "prisma";

export interface PackTierDef {
  id: PackTier;
  name: string;
  /** Römische Marke – lesbar ohne Farbe. */
  mark: string;
  /** Muster auf der Folie. */
  pattern: "streifen" | "rauten" | "sterne" | "facetten";
  patternWord: string;
  /** Veredelung: Papier, Folie, Prägung, Hologramm. */
  finishWord: string;
  /** Zwei Stufen, aus denen die Serie stammt. */
  stages: readonly StageId[];
  /** Messington, der einzige Akzent im Haus. */
  tone: string;
  /** Kurztext für die Karte. */
  line: string;
}

export const PACK_SERIES_SIZE = 7;

export const PACK_TIERS: PackTierDef[] = [
  {
    id: "bronze",
    name: "Bronze",
    mark: "I",
    pattern: "streifen",
    patternWord: "Streifen",
    finishWord: "Papier",
    stages: ["alltag"],
    tone: "#9a6b3f",
    line: "Alltag und Lieblingsgerichte",
  },
  {
    id: "silber",
    name: "Silber",
    mark: "II",
    pattern: "rauten",
    patternWord: "Rauten",
    finishWord: "Folie",
    stages: ["beliebt"],
    tone: "#9aa3ad",
    line: "Beliebtes und Besonderes",
  },
  {
    id: "gold",
    name: "Gold",
    mark: "III",
    pattern: "sterne",
    patternWord: "Sterne",
    finishWord: "Prägung",
    stages: ["besonders"],
    tone: "#c9a227",
    line: "Besonderes und Festessen",
  },
  {
    id: "prisma",
    name: "Prisma",
    mark: "IV",
    pattern: "facetten",
    patternWord: "Facetten",
    finishWord: "Hologramm",
    stages: ["festessen", "gold"],
    tone: "#b9c3cf",
    line: "Festessen und Goldstücke",
  },
];

export const PACK_TIER_BY_ID: Record<PackTier, PackTierDef> = Object.fromEntries(
  PACK_TIERS.map((tier) => [tier.id, tier]),
) as Record<PackTier, PackTierDef>;

export function isPackTier(value: string): value is PackTier {
  return PACK_TIERS.some((tier) => tier.id === value);
}

const TIER_PREFIX: Record<PackTier, string> = {
  bronze: "BRZ",
  silber: "SLB",
  gold: "GLD",
  prisma: "PRS",
};

/** Seriennummer: Tier, Jahr und Kalenderwoche. */
export function packSerial(tier: PackTier, weekKey: string): string {
  const [year, rawWeek = ""] = weekKey.split("-");
  // weekKey kommt als „2026-W50“ oder „2026-50“.
  const weekPart = String(Number(rawWeek.replace(/^W/i, "")) || 0).padStart(2, "0");
  return `${TIER_PREFIX[tier]}-${year ?? "0000"}-KW${weekPart}`;
}

/** „5 von 7 geöffnet“ – gezählt werden verschiedene Gerichte der Serie. */
export function packProgressText(owned: number): string {
  const safe = Math.max(0, Math.min(PACK_SERIES_SIZE, Math.round(owned)));
  return `${safe} von ${PACK_SERIES_SIZE} geöffnet`;
}

/** Datum als TT.MM.JJJJ für die Pack-Karte. */
export function packDateLabel(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return iso;
  return `${day}.${month}.${year}`;
}
