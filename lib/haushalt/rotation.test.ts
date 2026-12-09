import { describe, expect, it } from "vitest";
import { assigneeForWeek, isPausedOn, nominalIndexForWeek, rotationCandidates, rotationState } from "./rotation";
import type { PauseRecord, PersonRecord } from "../types";

const people: PersonRecord[] = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
];

// Montage 2026: KW1 beginnt am 29.12.2025 (ISO-Jahr 2026).
const W1 = "2025-12-29";
const W2 = "2026-01-05";
const W3 = "2026-01-12";
const W4 = "2026-01-19";
const W5 = "2026-01-26";

const pause = (
  personId: string,
  startsOn: string,
  endsOn: string | null = null,
): PauseRecord => ({ id: `${personId}-${startsOn}`, personId, startsOn, endsOn });

const name = (dayKey: string, pauses: PauseRecord[] = []) =>
  assigneeForWeek(dayKey, people, pauses)?.name ?? null;

describe("Rotation nach Kalenderwoche", () => {
  it("beginnt in KW 1 mit Nico und folgt nico → selina → lukas", () => {
    expect(nominalIndexForWeek(W1, 3)).toBe(0);
    expect(name(W1)).toBe("Nico");
    expect(name(W2)).toBe("Selina");
    expect(name(W3)).toBe("Lukas");
    expect(name(W4)).toBe("Nico");
    expect(name(W5)).toBe("Selina");
  });

  it("wertet die ISO-Woche am Jahreswechsel korrekt", () => {
    // 31.12.2025 und 01.01.2026 liegen in derselben ISO-Woche (2026-W01).
    expect(name("2025-12-31")).toBe("Nico");
    expect(name("2026-01-01")).toBe("Nico");
  });

  it("überspringt eine pausierte Person, ohne die Basis zu verschieben", () => {
    const pauses = [pause("selina", W2, "2026-01-11")]; // genau eine Woche Urlaub
    expect(name(W1, pauses)).toBe("Nico");
    expect(name(W2, pauses)).toBe("Lukas"); // Selina pausiert → Lukas springt ein
    expect(name(W3, pauses)).toBe("Lukas"); // Basis unverändert
    expect(name(W4, pauses)).toBe("Nico");
    expect(name(W5, pauses)).toBe("Selina"); // nach der Pause wieder nach Kalender
  });

  it("lässt eine offene Pause bestehen, bis sie beendet wird", () => {
    const pauses = [pause("selina", W2)];
    expect(name(W5, pauses)).toBe("Lukas"); // Selina bleibt pausiert
  });

  it("überspringt auch mehrere pausierte Personen", () => {
    const pauses = [pause("selina", W2), pause("lukas", W2)];
    expect(name(W2, pauses)).toBe("Nico");
  });

  it("meldet niemanden, wenn alle pausiert sind", () => {
    const pauses = [pause("nico", W2), pause("selina", W2), pause("lukas", W2)];
    expect(name(W2, pauses)).toBeNull();
    expect(rotationState(W2, people, pauses).assignee).toBeNull();
  });

  it("ignoriert beendete Pausen und Pausen außerhalb des Tages", () => {
    const ended = [pause("selina", "2025-12-29", "2026-01-04")];
    expect(isPausedOn("selina", ended, "2026-01-04")).toBe(true);
    expect(isPausedOn("selina", ended, "2026-01-05")).toBe(false);
    expect(name(W2, ended)).toBe("Selina");

    const future = [pause("selina", "2026-03-01")];
    expect(name(W2, future)).toBe("Selina");
  });

  it("nimmt nur aktive Personen mit Rotationsreihenfolge auf", () => {
    const withoutLukas = people.map((person) =>
      person.id === "lukas" ? { ...person, active: false } : person,
    );
    expect(rotationCandidates(withoutLukas).map((person) => person.id)).toEqual([
      "nico",
      "selina",
    ]);
    expect(assigneeForWeek(W3, withoutLukas, [])?.name).toBe("Nico");
  });
});
