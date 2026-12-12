import { describe, expect, it } from "vitest";
import {
  accessSentence,
  canOpenManage,
  managePeople,
  manageRooms,
  roomDeleteBlocked,
} from "./model";

const admin = {
  kind: "family" as const,
  personId: "nico",
  name: "Nico",
  role: "ADMIN" as const,
  adult: true,
  canConfirm: true,
  earnsPoints: true,
  getsReminders: true,
  expiresAt: null,
};

describe("Verwalten öffnet nur der Admin", () => {
  it("Admin ja", () => {
    expect(canOpenManage(admin)).toBe(true);
  });

  it("Familie, Freund, Gast und TV nein", () => {
    expect(canOpenManage({ ...admin, role: "FAMILY" })).toBe(false);
    expect(canOpenManage({ ...admin, role: "FRIEND" })).toBe(false);
    expect(canOpenManage({ ...admin, role: "GUEST" })).toBe(false);
    expect(canOpenManage({ ...admin, role: "TV" })).toBe(false);
    expect(canOpenManage(null)).toBe(false);
  });
});

describe("Block Personen", () => {
  it("trägt Punkte und Erwartung aus der Wochenrechnung", () => {
    const rows = managePeople(
      [
        { id: "selina", name: "Selina", role: "FAMILY", photo: null },
        { id: "nico", name: "Nico", role: "ADMIN", photo: "data:image/png;base64,AA" },
      ],
      { people: [{ personId: "selina", points: 7, expectation: 25 }] },
    );
    expect(rows[0]?.id).toBe("nico");
    expect(rows[0]?.points).toBe(0);
    expect(rows[1]).toMatchObject({ points: 7, expectation: 25 });
  });
});

describe("Block Räume", () => {
  it("zählt die Aufgaben je Raum", () => {
    const rows = manageRooms(
      [
        { id: "kueche", name: "Küche", floor: "1", type: "SHARED", ownerIds: [] },
        { id: "bad", name: "Bad", floor: "2", type: "SHARED", ownerIds: [] },
      ],
      [{ areaId: "kueche" }, { areaId: "kueche" }, { areaId: "kueche" }],
    );
    expect(rows.map((row) => row.taskCount)).toEqual([3, 0]);
  });

  it("löscht einen Raum nur ohne Aufgaben", () => {
    expect(roomDeleteBlocked(0)).toBeNull();
    expect(roomDeleteBlocked(1)).toContain("noch eine Aufgabe");
    expect(roomDeleteBlocked(3)).toContain("3 Aufgaben");
  });
});

describe("Block Zugang", () => {
  it("nennt die Namen mit Code, nie eine Ziffer", () => {
    const sentence = accessSentence([
      { name: "Nico", hasCode: true },
      { name: "Selina", hasCode: true },
      { name: "Lukas", hasCode: true },
    ]);
    expect(sentence).toBe("Nico, Selina, Lukas haben einen Code.");
    expect(sentence).not.toMatch(/\d/);
  });

  it("sagt auch, wer noch keinen Code hat", () => {
    expect(
      accessSentence([
        { name: "Nico", hasCode: true },
        { name: "Lukas", hasCode: false },
      ]),
    ).toBe("Nico hat einen Code. Lukas hat noch keinen.");
  });

  it("bleibt ruhig, wenn niemand einen Code hat", () => {
    expect(accessSentence([{ name: "Nico", hasCode: false }])).toBe(
      "Noch hat niemand einen Code.",
    );
  });
});
