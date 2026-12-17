import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  evaluateFamilyMinigame,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import type { FamilyMinigameId, FamilyMinigamePlayer } from "./types";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

const DUELL_IDS: { id: FamilyMinigameId; nummer: number }[] = [
  { id: "karte-23-marktplatz-duell-tipp", nummer: 23 },
  { id: "karte-24-schleuse-zweikampf", nummer: 24 },
  { id: "karte-25-deutschhof-reizbild", nummer: 25 },
  { id: "karte-26-neckarturm-turmduell", nummer: 26 },
  { id: "karte-27-altstadt-brezelduell", nummer: 27 },
  { id: "karte-28-bukowski-nachtduell", nummer: 28 },
  { id: "karte-29-neckarsteg-pegelduell", nummer: 29 },
  { id: "karte-30-wartberg-gipfelduell", nummer: 30 },
];

describe("Welle J – acht Duell-Bühnen mit eigenem Motiv", () => {
  it("zeigt an jeder der acht Bühnen ein eigenes Kartenmotiv aus dem Repo", () => {
    const quellen = new Set<string>();
    for (const { id, nummer } of DUELL_IDS) {
      const w = startFamilyMinigameRun(id, [A, B], T, () => 0.3, 1, {
        mode: "duel",
        teams: { [A.id]: "rot", [B.id]: "blau" },
      });
      const tv = familyMinigameTv(w.run, w.countdownEndsAt + 100);
      const erwartet = `/assets/icons/karten/karte-${String(nummer).padStart(2, "0")}.svg`;
      expect(tv.image, id).toBeTruthy();
      expect(tv.image?.src, id).toBe(erwartet);
      expect(tv.image?.alt.length, id).toBeGreaterThan(10);
      expect(tv.image?.motif, id).toBe(true);
      expect(tv.image?.credit, id).toContain("Eigenes Motiv");
      const datei = path.join(process.cwd(), "public", erwartet);
      expect(existsSync(datei), `${erwartet} fehlt`).toBe(true);
      quellen.add(erwartet);

      // Auch in der Auflösung bleibt das Motiv stehen.
      const evaluation = evaluateFamilyMinigame(w.run, w.endsAt);
      const resultTv = familyMinigameTv(w.run, w.endsAt, evaluation);
      expect(resultTv.phase).toBe("result");
      expect(resultTv.image?.src, id).toBe(erwartet);
    }
    expect(quellen.size).toBe(8);
  });
});
