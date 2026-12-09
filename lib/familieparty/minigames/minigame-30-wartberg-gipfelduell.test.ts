import { describe, expect, it } from "vitest";
import { applyFamilyMinigameInput, evaluateFamilyMinigame, familyMinigamePhone, familyMinigameTv, startFamilyMinigameRun } from "./framework";
import type { FamilyMinigamePlayer } from "./types";
import {
  GIPFEL_FENSTER_MS,
  GIPFEL_GRIFF_MS,
  GIPFEL_GRIFF_SCHNELL_MS,
  GIPFEL_STRAFE,
  GIPFEL_TEMPOWECHSEL,
  gipfelStand,
  offenerGipfelgriff,
} from "./minigame-30-wartberg-gipfelduell";
import { TURM_FENSTER_MS, TURM_GRIFF_MS } from "./minigame-26-neckarturm-turmduell";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start() {
  return startFamilyMinigameRun("karte-30-wartberg-gipfelduell", [A, B], T, () => 0.3, 1, {
    mode: "duel",
    teams: { [A.id]: "rot", [B.id]: "blau" },
  });
}

type GipfelState = { playAt: number; griffe: { at: number; bis: number; seite: "links" | "rechts" }[] };

describe("Karte 30 – Wartberg: Gipfelduell", () => {
  it("ist spürbar schneller und härter als der Turm aus Karte 26", () => {
    expect(GIPFEL_GRIFF_MS).toBeLessThan(TURM_GRIFF_MS);
    expect(GIPFEL_FENSTER_MS).toBeLessThan(TURM_FENSTER_MS);
    expect(GIPFEL_STRAFE).toBe(2);
    expect(GIPFEL_GRIFF_SCHNELL_MS).toBeLessThan(GIPFEL_GRIFF_MS);
    // Sicher spielbar: auch der schnelle Takt lässt 420 ms Reaktionszeit.
    expect(GIPFEL_FENSTER_MS).toBeGreaterThanOrEqual(400);
  });

  it("baut achtzehn Griffe und beschleunigt ab dem zwölften", () => {
    const w = start();
    const state = w.run.state as GipfelState;
    expect(state.griffe).toHaveLength(18);
    expect(state.griffe[1].at - state.griffe[0].at).toBe(GIPFEL_GRIFF_MS);
    expect(state.griffe[GIPFEL_TEMPOWECHSEL].at - state.griffe[GIPFEL_TEMPOWECHSEL - 1].at).toBe(
      GIPFEL_GRIFF_SCHNELL_MS,
    );
    expect(state.griffe.every((griff, index) => griff.seite === (index % 2 === 0 ? "links" : "rechts"))).toBe(true);
  });

  it("zählt die Höhe und kostet bei einem Fehlgriff zwei Sprossen", () => {
    const w = start();
    const state = w.run.state as GipfelState;
    let run = w.run;
    for (const griff of state.griffe.slice(0, 4)) {
      run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: griff.seite }, griff.at + 30);
    }
    expect(gipfelStand(run.state as never, A.id, state.griffe[3].bis).hoehe).toBe(4);

    // Fünfter Griff absichtlich falsch: −2 statt −1.
    const fuenfter = state.griffe[4];
    const falsch = fuenfter.seite === "links" ? "rechts" : "links";
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: falsch }, fuenfter.at + 30);
    expect(gipfelStand(run.state as never, A.id, fuenfter.bis).hoehe).toBe(2);
  });

  it("wertet die Höhe und zahlt die Duellregel", () => {
    const w = start();
    const state = w.run.state as GipfelState;
    let run = w.run;
    for (const griff of state.griffe) {
      run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: griff.seite }, griff.at + 20);
    }
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(gipfelStand(run.state as never, A.id).hoehe).toBe(18);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.solution).toContain("650 ms");
  });

  it("lässt den nächsten Griff am TV aufleuchten und beide Seiten am Handy", () => {
    const w = start();
    const state = w.run.state as GipfelState;
    expect(offenerGipfelgriff(state, state.griffe[0].at + 10)).toBe(0);
    expect(offenerGipfelgriff(state, state.griffe[0].bis + 10)).toBeNull();
    const tv = familyMinigameTv(w.run, state.griffe[0].at + 10);
    expect(tv.cells[0].tone).toBe("active");
    expect(tv.detail).toContain("Fehlgriff");
    const phone = familyMinigamePhone(w.run, A.id, state.griffe[0].at + 10)!;
    expect(phone.options?.map((option) => option.id)).toEqual(["links", "rechts"]);
    expect(phone.status).toContain("650 ms");
  });
});
