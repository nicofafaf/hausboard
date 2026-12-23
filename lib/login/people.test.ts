import { describe, expect, it } from "vitest";
import { loginPersonFromRow, needsOnboarding } from "./people";

const NOW = Date.UTC(2026, 11, 23, 12, 0, 0);

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: "nico",
    name: "Nico",
    role: "ADMIN",
    active: true,
    deletedAt: null,
    codeHash: "hash",
    photo: null,
    avatarSeed: "a0000000000000",
    expiresAt: null,
    profileDoneAt: null,
    ...overrides,
  };
}

describe("Anmeldung: Personenauswahl", () => {
  it("zeigt aktive Personen mit Code als Fläche mit Figur", () => {
    const people = [
      loginPersonFromRow(row(), NOW),
      loginPersonFromRow(row({ id: "selina", name: "Selina", role: "FAMILY" }), NOW),
    ].filter(Boolean);
    expect(people.map((person) => person?.name)).toEqual(["Nico", "Selina"]);
    expect(people[0]?.avatarSeed).toBe("a0000000000000");
  });

  it("lässt inaktive, gelöschte, TV- und Personen ohne Code weg", () => {
    expect(loginPersonFromRow(row({ active: false }), NOW)).toBeNull();
    expect(loginPersonFromRow(row({ deletedAt: new Date(NOW) }), NOW)).toBeNull();
    expect(loginPersonFromRow(row({ role: "TV" }), NOW)).toBeNull();
    expect(loginPersonFromRow(row({ codeHash: null }), NOW)).toBeNull();
  });

  it("lässt abgelaufene Gäste weg", () => {
    expect(
      loginPersonFromRow(row({ role: "GUEST", expiresAt: new Date(NOW - 1) }), NOW),
    ).toBeNull();
    expect(
      loginPersonFromRow(row({ role: "GUEST", expiresAt: new Date(NOW + 60_000) }), NOW),
    ).not.toBeNull();
  });

  it("braucht das erste Profil nur für neue Haushalts- und Familienrollen", () => {
    expect(needsOnboarding("ADMIN", null)).toBe(true);
    expect(needsOnboarding("FAMILY", null)).toBe(true);
    expect(needsOnboarding("FRIEND", null)).toBe(true);
    expect(needsOnboarding("ADMIN", new Date(NOW))).toBe(false);
    expect(needsOnboarding("GUEST", null)).toBe(false);
    expect(needsOnboarding("TV", null)).toBe(false);
  });
});
