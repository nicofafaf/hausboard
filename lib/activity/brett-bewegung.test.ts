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

  it("überspringt kein Feld und läuft am Ziel nicht weiter", () => {
    const lauf = move({ from: 30, die: 3, to: 1, endsAt: T0 + 3 * ACTIVITY_MOVE_STEP_MS });
    const gesehen: number[] = [];
    for (let t = T0; t <= lauf.endsAt + 100; t += 20) {
      const feld = activityMoveFeld(lauf, t);
      if (gesehen.at(-1) !== feld) gesehen.push(feld);
    }
    expect(gesehen).toEqual([30, 31, 0, 1]);
    expect(activityMoveFeld(lauf, lauf.endsAt + 5000)).toBe(1);
  });

  it("umläuft das Brett einmal bis zurück auf Start", () => {
    const s = ACTIVITY_MOVE_STEP_MS;
    const lauf = move({ from: 0, die: 6, to: 6, endsAt: T0 + 6 * s });
    expect(activityMoveFeld(lauf, T0 + s)).toBe(1);
    expect(activityMoveFeld(lauf, T0 + 6 * s)).toBe(6);
    const wrap = move({ from: 29, die: 5, to: 2, endsAt: T0 + 5 * s });
    expect(activityMoveFeld(wrap, T0)).toBe(29);
    expect(activityMoveFeld(wrap, T0 + s)).toBe(30);
    expect(activityMoveFeld(wrap, T0 + 2 * s)).toBe(31);
    expect(activityMoveFeld(wrap, T0 + 3 * s)).toBe(0);
    expect(activityMoveFeld(wrap, T0 + 5 * s)).toBe(2);
  });

  it("prüft Feldindizes", () => {
    expect(istBrettFeld(0)).toBe(true);
    expect(istBrettFeld(31)).toBe(true);
    expect(istBrettFeld(32)).toBe(false);
    expect(istBrettFeld(-1)).toBe(false);
    expect(istBrettFeld(1.5)).toBe(false);
  });
});
