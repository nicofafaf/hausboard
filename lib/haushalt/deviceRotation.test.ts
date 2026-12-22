import { describe, expect, it } from "vitest";
import catalogJson from "../../data/tasks.json";
import type { Catalog } from "../catalog";
import {
  deviceRotationConfig,
  deviceRotationForWeek,
  type DeviceRotationWeek,
} from "./deviceRotation";

// Montage 2026: drei aufeinander folgende Wochen (KW 1, 2, 3).
const WEEKS = ["2025-12-29", "2026-01-05", "2026-01-12", "2026-01-19"] as const;
const RESIDENTS = ["nico", "selina", "lukas"];
const catalog = catalogJson as unknown as Catalog;

function roleOf(week: DeviceRotationWeek, personId: string): "spuelmaschine" | "waschmaschine" | "frei" {
  const entry = week.entries.find((item) => item.personId === personId);
  if (entry) return entry.dutyId as "spuelmaschine" | "waschmaschine";
  if (week.free.personId === personId) return "frei";
  throw new Error(`${personId} fehlt in der Woche`);
}

describe("Feste Geräte-Rotation", () => {
  it("steht in den Daten: genau drei Personen, zwei Geräte, 3-Wochen-Takt", () => {
    const config = deviceRotationConfig();
    expect(config.people).toEqual(RESIDENTS);
    expect(config.cycleWeeks).toBe(3);
    expect(config.duties.map((duty) => duty.id)).toEqual(["spuelmaschine", "waschmaschine"]);
    expect(catalog.deviceRotation).toEqual(config);
  });

  it("weist jede Woche genau eine Person pro Gerät und genau eine freie Person zu", () => {
    for (const dayKey of WEEKS) {
      const week = deviceRotationForWeek(dayKey);
      const assigned = [...week.entries.map((entry) => entry.personId), week.free.personId];
      expect(new Set(assigned).size).toBe(3);
      expect(assigned.sort()).toEqual([...RESIDENTS].sort());
      // Keine Doppelbelegung: niemand hat beide Geräte oder ist gleichzeitig frei.
      expect(week.entries).toHaveLength(2);
      expect(week.entries.every((entry) => entry.personId !== week.free.personId)).toBe(true);
      expect(new Set(week.entries.map((entry) => entry.personId)).size).toBe(2);
    }
  });

  it("rechnet drei Wochen durch: jede Person einmal Spülen, einmal Wäsche, einmal frei", () => {
    for (const personId of RESIDENTS) {
      const roles = WEEKS.slice(0, 3).map((dayKey) => roleOf(deviceRotationForWeek(dayKey), personId));
      expect(roles.sort()).toEqual(["frei", "spuelmaschine", "waschmaschine"]);
    }
  });

  it("wiederholt sich im 3-Wochen-Takt", () => {
    const first = deviceRotationForWeek(WEEKS[0]);
    const fourth = deviceRotationForWeek(WEEKS[3]);
    expect(fourth.entries).toEqual(first.entries);
    expect(fourth.free).toEqual(first.free);
    expect(fourth.cycleIndex).toBe(first.cycleIndex);
  });

  it("nennt nur Bewohner Nico, Selina und Lukas", () => {
    for (const dayKey of WEEKS) {
      const week = deviceRotationForWeek(dayKey);
      const ids = [...week.entries.map((entry) => entry.personId), week.free.personId];
      for (const id of ids) expect(RESIDENTS).toContain(id);
    }
  });
});
