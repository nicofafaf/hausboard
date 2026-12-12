import { describe, expect, it } from "vitest";
import type { StageId } from "@/lib/wochenpack/stages";
import { seriesForTier, tierForStage, type CatalogEntry } from "./series";
import { PACK_SERIES_SIZE, packProgressText, packSerial } from "./tiers";

function catalog(count: number, stage: StageId): CatalogEntry[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${stage}-${String(index).padStart(2, "0")}`,
    name: `Gericht ${index}`,
    stage,
    timeMinutes: 30,
  }));
}

describe("Pack-Serien", () => {
  it("gibt sieben verschiedene Gerichte", () => {
    const series = seriesForTier(catalog(20, "alltag"), "bronze", "2026-50");
    expect(series).toHaveLength(PACK_SERIES_SIZE);
    expect(new Set(series.map((entry) => entry.id)).size).toBe(PACK_SERIES_SIZE);
    expect(series.every((entry) => entry.stage === "alltag")).toBe(true);
  });

  it("bleibt in derselben Woche gleich und wechselt mit der Woche", () => {
    const pool = catalog(30, "alltag");
    const first = seriesForTier(pool, "bronze", "2026-50").map((entry) => entry.id);
    const again = seriesForTier(pool, "bronze", "2026-50").map((entry) => entry.id);
    const next = seriesForTier(pool, "bronze", "2026-51").map((entry) => entry.id);
    expect(again).toEqual(first);
    expect(next).not.toEqual(first);
  });

  it("füllt ein kleines Tier mit Nachbargerichten auf", () => {
    const pool = [...catalog(2, "gold"), ...catalog(10, "alltag")];
    const series = seriesForTier(pool, "prisma", "2026-50");
    expect(series).toHaveLength(PACK_SERIES_SIZE);
    expect(new Set(series.map((entry) => entry.id)).size).toBe(PACK_SERIES_SIZE);
  });

  it("ordnet jede Stufe genau einem Tier zu", () => {
    expect(tierForStage("alltag")).toBe("bronze");
    expect(tierForStage("beliebt")).toBe("silber");
    expect(tierForStage("besonders")).toBe("gold");
    expect(tierForStage("festessen")).toBe("prisma");
    expect(tierForStage("gold")).toBe("prisma");
  });

  it("schreibt Seriennummer und Fortschritt", () => {
    expect(packSerial("bronze", "2026-50")).toBe("BRZ-2026-KW50");
    expect(packSerial("bronze", "2026-W50")).toBe("BRZ-2026-KW50");
    expect(packSerial("prisma", "2026-03")).toBe("PRS-2026-KW03");
    expect(packProgressText(5)).toBe("5 von 7 geöffnet");
    expect(packProgressText(99)).toBe("7 von 7 geöffnet");
  });
});
