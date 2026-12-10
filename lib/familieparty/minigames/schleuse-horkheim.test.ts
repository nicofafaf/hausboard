import { describe, expect, it } from "vitest";
import {
  SCHLEUSE_DURATION_MS,
  SCHLEUSE_MARK_CM,
  SCHLEUSE_SCALE_CM,
} from "./schleuse-horkheim";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./framework";
import type { FamilyMinigamePlayer, FamilyMinigameRun } from "./types";

const T = 1_800_000_000_000;
const PLAYERS: FamilyMinigamePlayer[] = [
  { id: "p:anna", name: "Anna" },
  { id: "p:bert", name: "Bert" },
  { id: "p:cleo", name: "Cleo" },
  { id: "p:dino", name: "Dino" },
];

function start(players = PLAYERS): FamilyMinigameRun {
  return startFamilyMinigameRun("schleuse-horkheim", players, T, () => 0.31, 1).run;
}

function send(run: FamilyMinigameRun, playerId: string, kind: "hold" | "release", at: number) {
  return applyFamilyMinigameInput(run, playerId, { kind }, at);
}

/** Hält so lange, bis der eigene Pegel das Ziel erreicht, und lässt dann los. */
function fillTo(run: FamilyMinigameRun, playerId: string, target: number): { run: FamilyMinigameRun; at: number } {
  const playAt = run.countdownEndsAt;
  let next = send(run, playerId, "hold", playAt);
  let at = playAt;
  for (let step = 0; step < 900; step += 1) {
    at = playAt + step * 25;
    const view = familyMinigameTv(next, at);
    const chamber = view.sluice?.chambers.find((entry) => entry.playerId === playerId);
    if (chamber && chamber.fill >= target) break;
  }
  return { run: send(next, playerId, "release", at), at };
}

describe("Schleusen-Wärter (Schleuse Horkheim)", () => {
  it("läuft 45 Sekunden und hat eine öffentliche Marke", () => {
    const run = start();
    expect(run.endsAt - run.countdownEndsAt).toBe(SCHLEUSE_DURATION_MS);
    const view = familyMinigameTv(run, run.countdownEndsAt);
    expect(view.sluice?.mark).toBe(SCHLEUSE_MARK_CM);
    expect(view.sluice?.scale).toBe(SCHLEUSE_SCALE_CM);
    expect(view.cells).toEqual([]);
  });

  it("nimmt erst nach dem Countdown und nicht nach der Zeit Eingaben an", () => {
    const run = start();
    expect(() => send(run, "p:anna", "hold", run.countdownEndsAt - 1)).toThrow();
    expect(() => send(run, "p:anna", "hold", run.endsAt + 1)).toThrow();
  });

  it("füllt nur die eigene Kammer und nur während des Haltens", () => {
    const run = start();
    const held = send(run, "p:anna", "hold", run.countdownEndsAt);
    const later = familyMinigameTv(held, run.countdownEndsAt + 2_000);
    const anna = later.sluice?.chambers.find((entry) => entry.playerId === "p:anna");
    const bert = later.sluice?.chambers.find((entry) => entry.playerId === "p:bert");
    expect(anna?.fill).toBeGreaterThan(30);
    expect(anna?.holding).toBe(true);
    expect(bert?.fill).toBe(0);

    const released = send(held, "p:anna", "release", run.countdownEndsAt + 2_000);
    const still = familyMinigameTv(released, run.countdownEndsAt + 6_000);
    const after = still.sluice?.chambers.find((entry) => entry.playerId === "p:anna");
    expect(after?.fill).toBeCloseTo(anna?.fill ?? 0, 0);
  });

  it("wertet die kleinste Abweichung als Sieg und gibt dem Letzten Trostpunkte", () => {
    let run = start();
    for (const [id, target] of [
      ["p:anna", 63.5],
      ["p:bert", 66],
      ["p:cleo", 40],
      ["p:dino", 100],
    ] as const) {
      const result = fillTo(run, id, target);
      run = result.run;
    }
    const evaluation = evaluateFamilyMinigame(run, run.endsAt + 1);
    expect(evaluation.winnerIds).toEqual(["p:anna"]);
    expect(evaluation.awards["p:anna"]).toBe(8);
    expect(evaluation.awards["p:dino"]).toBe(2);
    expect(evaluation.tiedTop).toBe(false);
    expect(evaluation.solution).toContain("Anna");
  });

  it("gibt bei gleicher Abweichung einen Gleichstand", () => {
    let run = start();
    for (const id of ["p:anna", "p:bert"]) {
      const result = fillTo(run, id, 64);
      run = result.run;
    }
    const evaluation = evaluateFamilyMinigame(run, run.endsAt + 1);
    expect(evaluation.tiedTop).toBe(true);
    expect(evaluation.winnerIds.length).toBeGreaterThanOrEqual(2);
  });

  it("stoppt eine übergelaufene Kammer und meldet das am Handy", () => {
    const run = start();
    const held = send(run, "p:anna", "hold", run.countdownEndsAt);
    const full = familyMinigameTv(held, run.countdownEndsAt + 9_000);
    const anna = full.sluice?.chambers.find((entry) => entry.playerId === "p:anna");
    expect(anna?.spilled).toBe(true);
    expect(anna?.fill).toBe(SCHLEUSE_SCALE_CM);
    const again = send(held, "p:anna", "hold", run.countdownEndsAt + 9_000);
    const stillFull = familyMinigameTv(again, run.countdownEndsAt + 12_000);
    expect(stillFull.sluice?.chambers.find((entry) => entry.playerId === "p:anna")?.fill).toBe(SCHLEUSE_SCALE_CM);
    const phone = familyMinigamePhone(again, "p:anna", run.countdownEndsAt + 9_000);
    expect(phone?.sluice?.spilled).toBe(true);
    expect(phone?.status).toContain("übergelaufen");
  });

  it("gibt dem Handy nur die eigene Kammer, nie fremde Pegel", () => {
    let run = start();
    run = send(run, "p:bert", "hold", run.countdownEndsAt);
    run = fillTo(run, "p:anna", 50).run;
    const phone = familyMinigamePhone(run, "p:anna", run.countdownEndsAt + 4_000);
    expect(phone).not.toBeNull();
    const text = JSON.stringify(phone);
    expect(text).not.toContain("Bert");
    expect(text).not.toContain("p:bert");
    expect(text).not.toContain("Lösung");
    expect(phone?.sluice?.fill).toBeGreaterThan(0);
    expect(phone?.sluice?.fill).toBeLessThan(SCHLEUSE_SCALE_CM);
  });
});
