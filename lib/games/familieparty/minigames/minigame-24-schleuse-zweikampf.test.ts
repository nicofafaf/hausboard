import { describe, expect, it } from "vitest";
import { applyFamilyMinigameInput, evaluateFamilyMinigame, familyMinigamePhone, familyMinigameTv, startFamilyMinigameRun } from "./framework";
import type { FamilyMinigamePlayer } from "./types";
import {
  ZWEIKAMPF_SPERRE_MS,
  offenesSignal,
  zweikampfSiege,
  zweikampfSignale,
} from "./minigame-24-schleuse-zweikampf";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start() {
  return startFamilyMinigameRun("karte-24-schleuse-zweikampf", [A, B], T, () => 0.3, 1, {
    mode: "duel",
    teams: { [A.id]: "rot", [B.id]: "blau" },
  });
}

describe("Karte 24 – Schleuse: Zweikampf", () => {
  it("legt vier Tore in die acht Sekunden, jedes 400 ms offen", () => {
    const w = start();
    const signale = zweikampfSignale(w.run.state as never);
    expect(signale).toHaveLength(4);
    for (const signal of signale) {
      expect(signal.until - signal.at).toBe(400);
      expect(signal.until).toBeLessThan(w.endsAt);
    }
  });

  it("gibt das Signal der ersten Person, die im offenen Tor tippt", () => {
    const w = start();
    const signale = zweikampfSignale(w.run.state as never);
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "tap" }, signale[0].at + 40);
    run = applyFamilyMinigameInput(run, B.id, { kind: "tap" }, signale[0].at + 90);
    expect(zweikampfSiege(run.state as never)[A.id]).toBe(1);
    expect(zweikampfSiege(run.state as never)[B.id] ?? 0).toBe(0);
  });

  it("sperrt einen Tipp bei geschlossenem Tor für 300 ms", () => {
    const w = start();
    const signale = zweikampfSignale(w.run.state as never);
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "tap" }, signale[0].at - 200);
    expect(offenesSignal(run.state as never, signale[0].at - 200)).toBeNull();
    const phone = familyMinigamePhone(run, A.id, signale[0].at - 100)!;
    expect(phone.disabled).toBe(true);
    expect(phone.status).toContain("Gesperrt");
    // Nach der Sperre zählt das offene Tor wieder.
    run = applyFamilyMinigameInput(run, A.id, { kind: "tap" }, signale[0].at - 200 + ZWEIKAMPF_SPERRE_MS + 1);
    expect(zweikampfSiege(run.state as never)[A.id]).toBe(1);
  });

  it("wertet die gewonnenen Signale und zahlt die Duellregel", () => {
    const w = start();
    const signale = zweikampfSignale(w.run.state as never);
    let run = w.run;
    for (const signal of signale) {
      run = applyFamilyMinigameInput(run, B.id, { kind: "tap" }, signal.at + 50);
    }
    const evaluation = evaluateFamilyMinigame(run, w.endsAt);
    expect(evaluation.winnerIds).toEqual([B.id]);
    expect(evaluation.awards[B.id]).toBe(8);
    expect(evaluation.awards[A.id]).toBe(2);
    expect(evaluation.solution).toContain("4 von 4 Signalen");
  });

  it("zeigt das offene Tor am TV sichtbar – auch ohne Ton", () => {
    const w = start();
    const signale = zweikampfSignale(w.run.state as never);
    const tv = familyMinigameTv(w.run, signale[0].at + 100);
    expect(tv.cells.some((cell) => cell.label === "TOR OFFEN" && cell.tone === "good")).toBe(true);
    expect(tv.instruction).toContain("JETZT");
    const zu = familyMinigameTv(w.run, signale[0].at - 300);
    expect(zu.cells.some((cell) => cell.label === "TOR OFFEN")).toBe(false);
  });
});
