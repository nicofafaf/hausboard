import { describe, expect, it } from "vitest";
import { adminStageCards, type AdminStagePerson } from "./adminStage";

const PEOPLE: AdminStagePerson[] = [
  {
    id: "p1",
    name: "Nico",
    role: "ADMIN",
    active: true,
    codeSetAt: "2026-12-07T10:00:00.000Z",
    avatarSeed: null,
  },
  {
    id: "p2",
    name: "Selina",
    role: "FAMILY",
    active: true,
    codeSetAt: "2026-12-08T10:00:00.000Z",
    avatarSeed: null,
  },
  {
    id: "p3",
    name: "Lukas",
    role: "FAMILY",
    active: true,
    codeSetAt: null,
    avatarSeed: null,
  },
];

describe("Einrichten-Bühne", () => {
  it("zeigt den aktiven Gast-Code als wichtigste Sache", () => {
    const cards = adminStageCards({
      people: PEOPLE,
      guest: { expiresAt: "2026-12-10T18:00:00.000Z" },
      guestSessions: 2,
      admin: true,
    });
    expect(cards[0].title).toBe("Gast-Code aktiv");
    expect(cards[0].cta).toBe("Code zeigen");
    expect(cards[0].status).toBe("Aktiv");
    expect(cards[0].tagline).toContain("2 Geräte");
  });

  it("nennt eine Person ohne Code, wenn keiner offen ist", () => {
    const cards = adminStageCards({ people: PEOPLE, guest: null, guestSessions: 0, admin: true });
    expect(cards[0].title).toBe("Code für Lukas fehlt");
    expect(cards[0].cta).toBe("Code setzen");
  });

  it("zeigt sonst die letzte Änderung", () => {
    const cards = adminStageCards({
      people: PEOPLE.map((person) => ({ ...person, codeSetAt: person.codeSetAt ?? "2026-12-09T10:00:00.000Z" })),
      guest: null,
      guestSessions: 0,
      admin: true,
    });
    expect(cards[0].title).toBe("Zuletzt geändert");
    expect(cards[0].tagline).toBe("Code für Lukas");
  });

  it("zeigt ohne Admin-Rechte keinen Gast-Code", () => {
    const cards = adminStageCards({
      people: PEOPLE,
      guest: { expiresAt: "2026-12-10T18:00:00.000Z" },
      guestSessions: 2,
      admin: false,
    });
    expect(cards[0].title).not.toBe("Gast-Code aktiv");
  });

  it("führt Familie, Spiele, Geräte und Einstellungen als eigene Karten", () => {
    const cards = adminStageCards({ people: PEOPLE, guest: null, guestSessions: 0, admin: true });
    expect(cards.map((card) => card.title)).toEqual([
      "Code für Lukas fehlt",
      "Familie",
      "Geräte und TV",
      "Einstellungen",
      "Spiele",
    ]);
    expect(cards.find((card) => card.id === "admin-games")?.href).toBe("/spiele/beitreten");
    expect(cards.find((card) => card.id === "admin-settings")?.href).toBe("/einstellungen");
  });

  it("zeigt in den Karten keine Zahlencodes", () => {
    const cards = adminStageCards({
      people: PEOPLE,
      guest: { expiresAt: "2026-12-10T18:00:00.000Z" },
      guestSessions: 1,
      admin: true,
    });
    const text = cards.map((card) => `${card.title} ${card.tagline} ${card.meta}`).join(" ");
    expect(text).not.toMatch(/\b\d{5,6}\b/);
  });
});
