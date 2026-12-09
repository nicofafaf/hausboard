import { describe, expect, it } from "vitest";
import {
  BRETT_ASSETS,
  BRETT_MODEL_SCALE,
  BRETT_TOLERANCE,
  brettAsset,
  brettAssetFallback,
  brettAssetPath,
  measureBrettAsset,
} from "./brett-assets";

describe("brett-assets", () => {
  it("führt jede id genau einmal und mit 0,01 skaliert", () => {
    const ids = BRETT_ASSETS.map((asset) => asset.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(BRETT_ASSETS.every((asset) => asset.scale === BRETT_MODEL_SCALE)).toBe(true);
  });

  it("nennt die Sollmaße aus dem Auftrag", () => {
    expect(brettAsset("tile-normal").width).toBe(0.042);
    expect(brettAsset("shop-tresen").width).toBe(0.042);
    expect(brettAsset("figuren-sockel").height).toBe(0.015);
    expect(brettAsset("schild-neckarsteg").height).toBe(0.03);
    expect(brettAsset("finale-schleuse-horkheim").height).toBe(0.06);
    expect(brettAsset("finale-schleuse-horkheim").width).toBe(0.06);
    expect(BRETT_TOLERANCE).toBe(0.05);
  });

  it("baut Pfade für TV und LOD", () => {
    expect(brettAssetPath("taler")).toBe("/assets/familieparty3d/taler.glb");
    expect(brettAssetPath("taler", "lod")).toBe("/assets/familieparty3d/taler-lod.glb");
  });

  it("akzeptiert die gemessene Box bei genauer Größe", () => {
    const asset = brettAsset("taler");
    const measurement = measureBrettAsset(asset, {
      width: 0.0337,
      height: 0.0028,
      depth: 0.0337,
    });
    expect(measurement.ok).toBe(true);
    expect(measurement.warning).toBeNull();
    expect(measurement.factor).toBeCloseTo(1, 3);
  });

  it("meldet 6 % Abweichung und liefert kein stilles Skalieren", () => {
    const asset = brettAsset("wuerfel");
    const measurement = measureBrettAsset(asset, {
      width: 0.0104 * 1.06,
      height: 0.0104,
      depth: 0.0104,
    });
    expect(measurement.ok).toBe(false);
    expect(measurement.worstDeviation).toBeGreaterThan(0.05);
    expect(measurement.warning).toContain("Abweichung");
    expect(measurement.warning).toContain("Silhouette");
  });

  it("richtet Kacheln an der Grundfläche aus, Finale an der Höhe", () => {
    const tile = measureBrettAsset(brettAsset("tile-normal"), {
      width: 0.042,
      height: 0.0076,
      depth: 0.042,
    });
    expect(tile.ok).toBe(true);
    expect(tile.factor).toBeCloseTo(1, 3);

    const finale = measureBrettAsset(brettAsset("finale-schleuse-horkheim"), {
      width: 0.06,
      height: 0.0456,
      depth: 0.044,
    });
    expect(finale.ok).toBe(true);
    expect(finale.factor).toBeCloseTo(0.06 / 0.0456, 3);
  });

  it("prüft geschätzte Modelle nur an der Grundfläche", () => {
    const tile = brettAsset("tile-heilbronn");
    expect(tile.estimated).toBe(true);
    const measurement = measureBrettAsset(tile, { width: 0.042, height: 0.02, depth: 0.042 });
    expect(measurement.ok).toBe(true);
  });

  it("fällt bei fehlender Viertel-Kachel auf die neutrale Kachel zurück", () => {
    expect(brettAssetFallback("tile-horkheim")).toBe("tile-normal");
    expect(brettAssetFallback("tile-normal")).toBeNull();
    expect(brettAssetFallback("shop-tresen")).toBeNull();
  });

  it("kennt die neuen Dateien schon vor dem Push", () => {
    expect(BRETT_ASSETS.some((asset) => asset.id === "tile-boeckingen")).toBe(true);
    expect(BRETT_ASSETS.some((asset) => asset.id === "shop-tresen")).toBe(true);
  });
});
