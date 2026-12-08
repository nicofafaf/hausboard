import { describe, expect, it } from "vitest";
import { applyFamilyMinigameInput, evaluateFamilyMinigame, familyMinigamePhone, familyMinigameTv, startFamilyMinigameRun } from "./framework";
import type { FamilyMinigamePlayer } from "./types";
import {
  BREZEL_AUSSER_ZIEL,
  BREZEL_FELDER,
  BREZEL_RUNDEN,
  BREZEL_RUNDEN_MS,
  BREZEL_ZIEL_RADIUS,
  brezelAbweichung,
} from "./minigame-27-altstadt-brezelduell";

const T = 1_800_000_000_000;
const A: FamilyMinigamePlayer = { id: "p:anna", name: "Anna" };
const B: FamilyMinigamePlayer = { id: "p:bert", name: "Bert" };

function start() {
  return startFamilyMinigameRun("karte-27-altstadt-brezelduell", [A, B], T, () => 0.3, 1, {
    mode: "duel",
    teams: { [A.id]: "rot", [B.id]: "blau" },
  });
}

type BrezelState = { playAt: number };

describe("Karte 27 – Altstadt: Brezelduell", () => {
  it("lässt das Ziel von Runde zu Runde schrumpfen", () => {
    expect(BREZEL_ZIEL_RADIUS).toHaveLength(BREZEL_RUNDEN);
    expect([...BREZEL_ZIEL_RADIUS]).toEqual([...BREZEL_ZIEL_RADIUS].sort((a, b) => b - a));
    expect(BREZEL_FELDER).toHaveLength(9);
    expect(brezelAbweichung(4, 0)).toBe(0);
    expect(brezelAbweichung(1, 2)).toBe(1);
    expect(brezelAbweichung(0, 2)).toBe(2);
    // Außerhalb des geschrumpften Ziels kostet jeder Wurf zwei Schritte extra.
    expect(brezelAbweichung(0, 0)).toBe(2 + BREZEL_AUSSER_ZIEL);
    expect(brezelAbweichung(1, 0)).toBe(1 + BREZEL_AUSSER_ZIEL);
  });

  it("wertet die Summe der Abweichungen; die kleinste gewinnt", () => {
    const w = start();
    const state = w.run.state as BrezelState;

    // Beide treffen dreimal die Mitte: Gleichstand, 5/5.
    let gleichLauf = w.run;
    for (let runde = 0; runde < BREZEL_RUNDEN; runde += 1) {
      const at = state.playAt + runde * BREZEL_RUNDEN_MS + 100;
      gleichLauf = applyFamilyMinigameInput(gleichLauf, A.id, { kind: "choice", value: 4 }, at);
      gleichLauf = applyFamilyMinigameInput(gleichLauf, B.id, { kind: "choice", value: 4 }, at + 20);
    }
    const gleich = evaluateFamilyMinigame(gleichLauf, w.endsAt);
    expect(gleich.tiedTop).toBe(true);
    expect(Object.values(gleich.awards)).toEqual([5, 5]);

    // Jetzt wirft Anna in der letzten Runde daneben, Bert bleibt in der Mitte.
    let zweiter = w.run;
    for (let runde = 0; runde < BREZEL_RUNDEN; runde += 1) {
      const at = state.playAt + runde * BREZEL_RUNDEN_MS + 100;
      const feld = runde === BREZEL_RUNDEN - 1 ? 0 : 4;
      zweiter = applyFamilyMinigameInput(zweiter, A.id, { kind: "choice", value: feld }, at);
      zweiter = applyFamilyMinigameInput(zweiter, B.id, { kind: "choice", value: 4 }, at + 20);
    }
    const evaluation = evaluateFamilyMinigame(zweiter, w.endsAt);
    expect(evaluation.winnerIds).toEqual([B.id]);
    expect(evaluation.awards[B.id]).toBe(8);
    expect(evaluation.awards[A.id]).toBe(2);
    expect(evaluation.rows.find((row) => row.playerId === B.id)?.label).toContain("0 Schritte");
  });

  it("nimmt nur einen Wurf je Runde und Person", () => {
    const w = start();
    const state = w.run.state as BrezelState;
    let run = applyFamilyMinigameInput(w.run, A.id, { kind: "choice", value: 4 }, state.playAt + 100);
    run = applyFamilyMinigameInput(run, A.id, { kind: "choice", value: 0 }, state.playAt + 200);
    expect((run.state as { wuerfe: unknown[] }).wuerfe).toHaveLength(1);
  });

  it("zeigt die schrumpfende Mitte am TV und neun Flächen am Handy", () => {
    const w = start();
    const state = w.run.state as BrezelState;
    const tv = familyMinigameTv(w.run, state.playAt + 100);
    expect(tv.cells).toHaveLength(9);
    expect(tv.cells.some((cell) => cell.label === "◉")).toBe(true);
    expect(tv.detail).toContain("ganze Brett");

    const phone = familyMinigamePhone(
      w.run,
      A.id,
      state.playAt + BREZEL_RUNDEN_MS * 2 + 100,
    )!;
    expect(phone.options).toHaveLength(9);
    expect(phone.detail).toContain("Runde 3");
  });
});
