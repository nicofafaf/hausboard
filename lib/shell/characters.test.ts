import { describe, expect, it } from "vitest";
import type { PersonScore } from "../haushalt/scores";
import type { PauseRecord, PersonRecord } from "../types";
import { characterCards, characterLines, isPausedOn, roleLabel } from "./characters";

const DAY = "2026-12-10";

const person = (overrides: Partial<PersonRecord> = {}): PersonRecord => ({
  id: "p1",
  name: "Nico",
  role: "ADMIN",
  rotationOrder: 1,
  active: true,
  avatarSeed: "seed-1",
  ...overrides,
});

const score = (overrides: Partial<PersonScore> = {}): PersonScore => ({
  personId: "p1",
  name: "Nico",
  week: 7,
  total: 40,
  today: 2,
  ...overrides,
});

describe("Charaktere", () => {
  it("benennt die Rollen aus dem Datenmodell", () => {
    expect(roleLabel("ADMIN")).toBe("Verwaltung");
    expect(roleLabel("FAMILY")).toBe("Familie");
    expect(roleLabel("GUEST")).toBe("Gast");
  });

  it("erkennt eine Pause am Stichtag, auch mit offenem Ende", () => {
    const pauses: PauseRecord[] = [
      { id: "a", personId: "p1", startsOn: "2026-12-01", endsOn: null },
      { id: "b", personId: "p2", startsOn: "2026-12-01", endsOn: "2026-12-09" },
    ];
    expect(isPausedOn(pauses, "p1", DAY)).toBe(true);
    expect(isPausedOn(pauses, "p2", DAY)).toBe(false);
    expect(isPausedOn([], "p1", DAY)).toBe(false);
  });

  it("zeigt je Person Figur, Punkte und die eigene Markierung", () => {
    const people = [
      person(),
      person({ id: "p2", name: "Selina", role: "ADMIN", avatarSeed: null }),
      person({ id: "p3", name: "Alt", active: false }),
    ];
    const lines = characterLines(people, [], [score(), score({ personId: "p2", week: 3 })], "p2", DAY);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({
      name: "Nico",
      inactive: false,
      hasFigure: true,
      figureSeed: "seed-1",
      weekPoints: 7,
      isViewer: false,
    });
    expect(lines[1]).toMatchObject({
      name: "Selina",
      hasFigure: false,
      figureSeed: null,
      weekPoints: 3,
      isViewer: true,
    });
  });

  it("zeigt auch mit includeInactive nur Bewohner, nie Gäste", () => {
    const people = [
      person(),
      person({ id: "p2", name: "Selina", role: "ADMIN", active: false }),
      person({ id: "p3", name: "Biggi", role: "FAMILY", active: true }),
    ];
    const lines = characterLines(people, [], [], "p1", DAY, true);
    expect(lines.map((line) => line.name)).toEqual(["Nico"]);
  });

  it("zählt Personen, Figuren und Wochenpunkte aus den Daten", () => {
    const people = [person(), person({ id: "p2", avatarSeed: null })];
    const cards = characterCards(people, [score(), score({ personId: "p2", week: 3 })], ["Nico", "Selina"]);
    expect(cards).toHaveLength(3);
    expect(cards[0]).toMatchObject({ id: "personen", value: "2", unit: "aktiv" });
    expect(cards[1]).toMatchObject({ id: "figuren", value: "1", unit: "von 2" });
    expect(cards[2]).toMatchObject({ id: "punkte", value: "10", unit: "Punkte" });
    for (const card of cards) expect(card.href.startsWith("/")).toBe(true);
  });

  it("macht aus einer fehlenden Figur keine Zahl", () => {
    const cards = characterCards([person({ avatarSeed: null })], [], []);
    expect(cards[1].value).toBe("0");
    expect(cards[2].value).toBe("0");
  });
});
