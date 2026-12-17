import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BRETT_BUDGETS } from "./brett-budget";
import { BRETT_ASSETS, brettAssetPath, brettAssetVariant } from "./brett-assets";

const ROOT = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
const PUBLIC = path.join(ROOT, "public");

/** Die Assets, die die Bühne in jedem Fall zeigt (siehe BRETT_KERN_ASSETS). */
const KERN = [
  "fluss",
  "ufer",
  "weg",
  "bruecke-neckarsteg",
  "bruecke-wartberg",
  "schild-neckarsteg",
  "schild-wartberg",
  "finale-schleuse-horkheim",
  "sockel-01",
  "sockel-02",
  "sockel-03",
  "sockel-04",
  "sockel-05",
  "sockel-06",
  "sockel-07",
  "sockel-08",
  "kulisse-01",
  "kulisse-02",
  "kulisse-03",
  "kulisse-04",
  "kulisse-05",
  "kulisse-06",
  "kulisse-07",
  "kulisse-08",
  "kulisse-09",
  "kulisse-10",
] as const;

interface Glb {
  json: {
    images?: Array<{ bufferView?: number; mimeType?: string }>;
    bufferViews?: Array<{ byteOffset?: number; byteLength: number }>;
    buffers?: Array<{ byteLength: number }>;
  };
  bin: Buffer;
}

function parseGlb(file: string): Glb {
  const buf = readFileSync(file);
  if (buf.toString("ascii", 0, 4) !== "glTF") throw new Error(`${file}: kein glTF`);
  let offset = 12;
  let json: Glb["json"] | null = null;
  let bin = Buffer.alloc(0);
  while (offset + 8 <= buf.length) {
    const length = buf.readUInt32LE(offset);
    const type = buf.toString("ascii", offset + 4, offset + 8);
    const start = offset + 8;
    if (type === "JSON") json = JSON.parse(buf.toString("utf8", start, start + length));
    else if (type === "BIN\0") bin = buf.subarray(start, start + length);
    offset = start + length;
  }
  if (!json) throw new Error(`${file}: kein JSON`);
  return { json, bin };
}

function bildGroesse(buf: Buffer): [number, number] {
  if (buf[0] === 0x89 && buf[1] === 0x50) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const art = buf.toString("ascii", 12, 16);
    if (art === "VP8X") {
      return [
        1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16)),
        1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16)),
      ];
    }
    if (art === "VP8 ") return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
    if (art === "VP8L") {
      const bits = buf.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    }
  }
  return [0, 0];
}

function datei(id: string, variant: "tv" | "lod"): string {
  return path.join(PUBLIC, brettAssetPath(id as never, variant).replace(/^\//, ""));
}

function groessteTextur(file: string): number {
  const { json, bin } = parseGlb(file);
  let groesste = 0;
  for (const bild of json.images ?? []) {
    if (bild.bufferView === undefined) continue;
    const view = json.bufferViews?.[bild.bufferView];
    if (!view) continue;
    const start = view.byteOffset ?? 0;
    const [w, h] = bildGroesse(bin.subarray(start, start + view.byteLength));
    groesste = Math.max(groesste, w, h);
  }
  return groesste;
}

describe("brett-lod", () => {
  it("wählt die Fassung nur nach dem Profil: TV voll, Handy LOD", () => {
    expect(brettAssetVariant("tv")).toBe("tv");
    expect(brettAssetVariant("phone")).toBe("lod");
    expect(brettAssetPath("finale-schleuse-horkheim", brettAssetVariant("tv"))).toBe(
      "/assets/familieparty3d/finale-schleuse-horkheim.glb",
    );
    expect(brettAssetPath("finale-schleuse-horkheim", brettAssetVariant("phone"))).toBe(
      "/assets/familieparty3d/finale-schleuse-horkheim-lod.glb",
    );
  });

  it("hält alle Texturen in vollen und LOD-Dateien bei höchstens 256 px", () => {
    const dateien = BRETT_ASSETS.flatMap((asset) => [
      brettAssetPath(asset.id, "tv"),
      brettAssetPath(asset.id, "lod"),
    ]);
    for (const pfad of dateien) {
      const file = path.join(PUBLIC, pfad.replace(/^\//, ""));
      expect(existsSync(file), `${pfad} fehlt`).toBe(true);
      expect(groessteTextur(file), pfad).toBeLessThanOrEqual(BRETT_BUDGETS.tv.maxTexturePx);
    }
  });

  it("bleibt mit vollen TV-Modellen unter 10 MB Ladegewicht", () => {
    let bytes = 0;
    for (const id of KERN) bytes += statSync(datei(id, "tv")).size;
    expect(bytes).toBeLessThan(BRETT_BUDGETS.tv.maxLoadBytes);

    let lodBytes = 0;
    for (const id of KERN) lodBytes += statSync(datei(id, "lod")).size;
    expect(lodBytes).toBeLessThan(bytes);
    expect(lodBytes).toBeLessThan(2_000_000);
  });

  it("nutzt für zusammengelegte Sockel und Kulissen je eine gemeinsame Textur", () => {
    const hashes = (ids: string[]) =>
      new Set(
        ids.map((id) => {
          const { json, bin } = parseGlb(datei(id, "tv"));
          const bild = json.images?.[0];
          const view = bild?.bufferView !== undefined ? json.bufferViews?.[bild.bufferView] : null;
          if (!view) return "";
          const start = view.byteOffset ?? 0;
          return createHash("sha1").update(bin.subarray(start, start + view.byteLength)).digest("hex");
        }),
      );
    expect(hashes(["sockel-01", "sockel-02", "sockel-03", "sockel-04", "sockel-05", "sockel-06", "sockel-07", "sockel-08"]).size).toBe(1);
    expect(hashes(["kulisse-01", "kulisse-02", "kulisse-03", "kulisse-04", "kulisse-05", "kulisse-06", "kulisse-07", "kulisse-08", "kulisse-09", "kulisse-10"]).size).toBe(1);
  });
});
