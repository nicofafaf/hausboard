import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KLANG_ARTEN } from "./klang";
import {
  AUDIO_CLIPS,
  AUDIO_MATRIX,
  DUELL_VIBRATION,
  TROST_SCHRITTE,
  klangDatei,
  type AudioClipId,
} from "./audio-matrix";

const ROOT = process.cwd();
const AUDIO_DIR = path.join(ROOT, "public", "assets", "familieparty", "audio");
const MAX_BYTES = 50 * 1024;

interface MessEintrag {
  art: string;
  files: Record<
    "ogg" | "mp3",
    {
      file: string;
      bytes: number;
      duration: number;
      lufs: number | null;
      rmsDb?: number | null;
      truePeakDb: number | null;
      measure: string;
    }
  >;
}

const messung = JSON.parse(readFileSync(path.join(AUDIO_DIR, "messung.json"), "utf8")) as {
  clips: Record<string, MessEintrag>;
};

describe("FamilieParty – Audio-Matrix Welle L", () => {
  it("deckt alle zwölf Matrix-Zeilen A-01 bis A-12 mit Clips ab", () => {
    expect(AUDIO_MATRIX).toHaveLength(12);
    expect(AUDIO_MATRIX.map((zeile) => zeile.id)).toEqual([
      "A-01",
      "A-02",
      "A-03",
      "A-04",
      "A-05",
      "A-06",
      "A-07",
      "A-08",
      "A-09",
      "A-10",
      "A-11",
      "A-12",
    ]);
    for (const zeile of AUDIO_MATRIX) {
      expect(zeile.clips.length).toBeGreaterThan(0);
      for (const clipId of zeile.clips) {
        expect(AUDIO_CLIPS[clipId]).toBeDefined();
        // Die Fanfare gehört zu A-08 und A-10; jede Clip-ID hat eine Hauptzeile.
        const zeilen = AUDIO_MATRIX.filter((eintrag) => eintrag.clips.includes(clipId)).map(
          (eintrag) => eintrag.id,
        );
        expect(zeilen).toContain(AUDIO_CLIPS[clipId].matrix);
        expect(zeilen).toContain(zeile.id);
      }
    }
    expect(Object.keys(AUDIO_CLIPS).length).toBeGreaterThanOrEqual(12);
  });

  it("hält alle 12 Klangarten auf echten Clips", () => {
    for (const art of KLANG_ARTEN) {
      for (const stufe of [0, 1, 2, 3, 4]) {
        const clipId = klangDatei(art, stufe);
        expect(AUDIO_CLIPS[clipId], `${art}/${stufe}`).toBeDefined();
      }
    }
    expect(klangDatei("wurf")).toBe("wuerfel-01");
    expect(klangDatei("schritt", 0)).toBe("schritt-01");
    expect(klangDatei("schritt", 1)).toBe("schritt-02");
    expect(klangDatei("schluessel", 0)).toBe("schluessel-01");
    expect(klangDatei("schluessel", 1)).toBe("schluessel-02");
    expect(klangDatei("schluessel", 2)).toBe("schluessel-03");
    expect(klangDatei("schleuse", 3)).toBe("sieges-fanfare-01");
    expect(klangDatei("duell")).toBe("duell-alarm-01");
    expect(klangDatei("karte")).toBe("karte-01");
    expect(klangDatei("handkarte")).toBe("karte-01");
  });

  it("liefert für jeden Clip OGG und MP3, je ≤ 50 KB und mit gültigem Header", () => {
    for (const clip of Object.values(AUDIO_CLIPS)) {
      for (const ext of ["ogg", "mp3"] as const) {
        const filePath = path.join(AUDIO_DIR, `${clip.id}.${ext}`);
        expect(existsSync(filePath), `${clip.id}.${ext}`).toBe(true);
        const bytes = statSync(filePath).size;
        expect(bytes, `${clip.id}.${ext}`).toBeGreaterThan(0);
        expect(bytes, `${clip.id}.${ext}`).toBeLessThanOrEqual(MAX_BYTES);
        const buf = readFileSync(filePath).subarray(0, 4);
        if (ext === "ogg") {
          expect(buf.toString("ascii", 0, 4), `${clip.id}.ogg`).toBe("OggS");
        } else {
          const id3 = buf.toString("ascii", 0, 3) === "ID3";
          const frame = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
          expect(id3 || frame, `${clip.id}.mp3`).toBe(true);
        }
        expect(buf.length).toBeGreaterThan(0);
      }
    }
  });

  it("weist im Messbericht Dauer, Größe und Lautheit für jede Datei nach", () => {
    for (const clipId of Object.keys(AUDIO_CLIPS) as AudioClipId[]) {
      const eintrag = messung.clips[clipId];
      expect(eintrag, clipId).toBeDefined();
      expect(eintrag.art).toBe(AUDIO_CLIPS[clipId].matrix);
      for (const ext of ["ogg", "mp3"] as const) {
        const datei = eintrag.files[ext];
        expect(datei, `${clipId}.${ext}`).toBeDefined();
        expect(datei.file).toBe(`${clipId}.${ext}`);
        expect(datei.duration).toBeGreaterThan(0);
        expect(datei.bytes).toBe(statSync(path.join(AUDIO_DIR, datei.file)).size);
        const gemessen =
          (typeof datei.lufs === "number" && Number.isFinite(datei.lufs)) ||
          (typeof datei.rmsDb === "number" && Number.isFinite(datei.rmsDb));
        expect(gemessen, `${clipId}.${ext} ohne Messwert`).toBe(true);
      }
    }
    // Soll-Dauern der Matrix (OGG, kleine Toleranz).
    const soll: [AudioClipId, number][] = [
      ["wuerfel-01", 0.9],
      ["schritt-01", 0.15],
      ["schritt-02", 0.15],
      ["taler-01", 0.6],
      ["schluessel-01", 1.0],
      ["schluessel-02", 1.0],
      ["schluessel-03", 1.0],
      ["karte-01", 0.25],
      ["duell-alarm-01", 0.8],
      ["shop-kauf-01", 0.5],
      ["ui-klick-01", 0.08],
      ["ui-klick-02", 0.08],
      ["sieges-fanfare-01", 2.5],
      ["rhythmus-loop-01", 10.0],
    ];
    for (const [clipId, dauer] of soll) {
      const ist = messung.clips[clipId].files.ogg.duration;
      expect(Math.abs(ist - dauer), `${clipId}: ${ist} statt ${dauer}`).toBeLessThan(0.15);
    }
  });

  it("nennt in AUDIO_CREDITS.md jeden Clip mit Lizenz und Quell-URL", () => {
    const credits = readFileSync(path.join(ROOT, "AUDIO_CREDITS.md"), "utf8");
    expect(credits).toContain("CC0 1.0");
    expect(credits).toMatch(/https:\/\/kenney\.nl\/assets\//);
    expect(credits).toMatch(/https:\/\/opengameart\.org\/content\//);
    for (const zeile of AUDIO_MATRIX) expect(credits).toContain(zeile.id);
    for (const clipId of Object.keys(AUDIO_CLIPS)) {
      expect(credits, clipId).toContain(`\`${clipId}\``);
    }
    // Nur bekannte freie Lizenzen: kein NC, kein „unbekannt“.
    expect(credits).not.toMatch(/\bCC-BY-NC\b|\bNC\b|unbekannte Lizenz/i);
  });

  it("hat Vibrationsmuster und Trost-Folge passend zur Matrix", () => {
    const summe = DUELL_VIBRATION.reduce((a, b) => a + b, 0);
    expect(summe).toBeGreaterThanOrEqual(760);
    expect(summe).toBeLessThanOrEqual(840);
    expect(TROST_SCHRITTE).toHaveLength(2);
    expect(TROST_SCHRITTE.flat()).toHaveLength(6);
    expect(new Set(TROST_SCHRITTE.flat()).size).toBe(6);
    for (const clipId of TROST_SCHRITTE.flat()) {
      expect(AUDIO_CLIPS[clipId].matrix).toBe("A-11");
    }
  });
});
