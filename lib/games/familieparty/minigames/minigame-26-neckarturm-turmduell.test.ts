import { describe, expect, it } from "vitest";
import { applyFamilyMinigameInput, evaluateFamilyMinigame, familyMinigamePhone, familyMinigameTv, startFamilyMinigameRun } from "./framework";
import type { FamilyMinigamePlayer } from "./types";
import { TURM_GRIFFE, TURM_GRIFF_MS, offenerGriff, turmStand } from "./minigame-26-neckarturm-turmduell";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start() {
  return startFamilyMinigameRun("karte-26-neckarturm-turmduell", [A, B], T, () => 0.3, 1, {
    mode: "duel",
    teams: { [A.id]: "rot", [B.id]: "blau" },
  });
}

type TurmState = {
  playAt: number;
  griffe: { at: number; bis: number; seite: "links" | "rechts" }[];
};

describe("Karte 26 – Neckarturm: Turmduell", () => {
  it("setzt zwölf Griffe im Wechsel links und rechts", () => {
    const w = start();
    const state = w.run.state as TurmState;
    expect(state.griffe).toHaveLength(TURM_GRIFFE);
    expect(state.griffe.every((griff, index) => griff.seite === (index % 2 === 0 ? "links" : "rechts"))).toBe(true);
    // Jeder Griff leuchtet 700 ms und hat 900 ms Abstand.
    expect(state.griffe[1].at - state.griffe[0].at).toBe(TURM_GRIFF_MS);
    expect(state.griffe[0].bis - state.griffe[0].at).toBe(700);
  });

  it("lässt klettern, wer die richtige Seite im Fenster tippt", () => {
    const w = start();
    const state = w.run.state as TurmState;
    let run = w.run;
    for (const griff of state.griffe.slice(0, 3)) {
      run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: griff.seite }, griff.at + 50);
    }
    // Nur die drei schon gespielten Griffe zählen, nicht die restlichen neun.
    expect(turmStand(run.state as never, A.id, state.griffe[2].bis)).toEqual({
      hoehe: 3,
      griffe: 3,
      gerutscht: 0,
    });
  });

  it("lässt rutschen, wer den Griff verpasst oder die falsche Seite tippt", () => {
    const w = start();
    const state = w.run.state as TurmState;
    let run = w.run;
    const erster = state.griffe[0];
    const zweiter = state.griffe[1];
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: "links" }, erster.at + 50);
    // Zweiter Griff ist rechts, getippt wird links: eine Sprosse zurück.
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: "links" }, zweiter.at + 50);
    expect(turmStand(run.state as never, A.id, state.griffe[1].bis)).toEqual({
      hoehe: 0,
      griffe: 1,
      gerutscht: 1,
    });
    // Wer gar nicht tippt, rutscht ebenfalls – und bleibt unten.
    expect(turmStand(run.state as never, B.id, state.griffe[1].bis)).toEqual({
      hoehe: 0,
      griffe: 0,
      gerutscht: 2,
    });
  });

  it("wertet die Höhe und zahlt die Duellregel", () => {
    const w = start();
    const state = w.run.state as TurmState;
    let run = w.run;
    for (const griff of state.griffe) {
      run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: griff.seite }, griff.at + 30);
    }
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.winnerIds).toEqual([A.id]);
    expect(evaluation.awards[A.id]).toBe(8);
    expect(evaluation.awards[B.id]).toBe(2);
    expect(evaluation.solution).toContain("12 von 12");
  });

  it("lässt den nächsten Griff am TV aufleuchten", () => {
    const w = start();
    const state = w.run.state as TurmState;
    expect(offenerGriff(state, state.griffe[0].at + 10)).toBe(0);
    expect(offenerGriff(state, state.griffe[0].bis + 10)).toBeNull();
    const tv = familyMinigameTv(w.run, state.griffe[0].at + 10);
    expect(tv.cells[0].tone).toBe("active");
    expect(tv.instruction).toContain("links");
    const phone = familyMinigamePhone(w.run, A.id, state.griffe[0].at + 10)!;
    expect(phone.options?.map((option) => option.id)).toEqual(["links", "rechts"]);
  });
});
