import { describe, expect, it } from "vitest";
import {
  ACTIVITY_FIELD_HOLD_MS,
  ACTIVITY_MOVE_STEP_MS,
  activityMoveFeld,
  activityMoveSchritte,
  istBrettFeld,
  type ActivityMove,
} from "./brett-bewegung";

const T0 = 1_700_000_000_000;

function move(overrides: Partial<ActivityMove> = {}): ActivityMove {
  return {
    playerId: "p:nico",
    from: 0,
    to: 4,
    die: 4,
    startedAt: T0,
    endsAt: T0 + 4 * ACTIVITY_MOVE_STEP_MS,
    ...overrides,
  };
}

describe("Activity: Brettbewegung nach Serverzeit", () => {
  it("läuft genau ein Feld je Schrittzeit und endet auf dem Zielfeld", () => {
    const lauf = move();
    const s = ACTIVITY_MOVE_STEP_MS;
    expect(s).toBe(360);
    expect(ACTIVITY_FIELD_HOLD_MS).toBeGreaterThan(s);

    expect(activityMoveSchritte(lauf, T0 - 100)).toBe(0);
    expect(activityMoveFeld(lauf, T0)).toBe(0);
    expect(activityMoveFeld(lauf, T0 + s - 1)).toBe(0);
    expect(activityMoveFeld(lauf, T0 + s)).toBe(1);
    expect(activityMoveFeld(lauf, T0 + 2 * s - 1)).toBe(1);
    expect(activityMoveFeld(lauf, T0 + 2 * s)).toBe(2);
    expect(activityMoveFeld(lauf, T0 + 3 * s)).toBe(3);
    expect(activityMoveFeld(lauf, T0 + 4 * s - 1)).toBe(3);
    expect(activityMoveFeld(lauf, T0 + 4 * s)).toBe(4);
    expect(activityMoveFeld(lauf, T0 + 9999)).toBe(4);
    expect(activityMoveSchritte(lauf, T0 + 9999)).toBe(4);
  });

  it("überspringt kein Feld und hält am Ziel an, ohne zurückzuzählen", () => {
    const lauf = move({ from: 28, die: 5, to: 31, endsAt: T0 + 3 * ACTIVITY_MOVE_STEP_MS });
    const gesehen: number[] = [];
    for (let t = T0; t <= lauf.endsAt + 100; t += 20) {
      const feld = activityMoveFeld(lauf, t);
      if (gesehen.at(-1) !== feld) gesehen.push(feld);
    }
    expect(gesehen).toEqual([28, 29, 30, 31]);
    expect(activityMoveFeld(lauf, lauf.endsAt)).toBe(31);
    expect(activityMoveFeld(lauf, lauf.endsAt + 5000)).toBe(31);
    expect(activityMoveSchritte(lauf, lauf.endsAt + 5000)).toBe(3);
    expect(activityMoveFeld(lauf, T0 + 4 * ACTIVITY_MOVE_STEP_MS)).toBe(31);
  });

  it("läuft nie über das Ziel hinaus und nie zurück auf Start", () => {
    const s = ACTIVITY_MOVE_STEP_MS;
    const lauf = move({ from: 0, die: 6, to: 6, endsAt: T0 + 6 * s });
    expect(activityMoveFeld(lauf, T0 + s)).toBe(1);
    expect(activityMoveFeld(lauf, T0 + 6 * s)).toBe(6);
    const knapp = move({ from: 30, die: 4, to: 31, endsAt: T0 + s });
    expect(activityMoveFeld(knapp, T0)).toBe(30);
    expect(activityMoveFeld(knapp, T0 + s)).toBe(31);
    expect(activityMoveFeld(knapp, T0 + 5 * s)).toBe(31);
    expect(activityMoveSchritte(knapp, T0 + 5 * s)).toBe(1);
  });

  it("prüft Feldindizes", () => {
    expect(istBrettFeld(0)).toBe(true);
    expect(istBrettFeld(31)).toBe(true);
    expect(istBrettFeld(32)).toBe(false);
    expect(istBrettFeld(-1)).toBe(false);
    expect(istBrettFeld(1.5)).toBe(false);
  });
});
