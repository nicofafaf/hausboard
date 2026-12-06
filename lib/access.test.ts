import { describe, expect, it } from "vitest";
import {
  ATTEMPT_WINDOW_MS,
  LOCK_MS,
  MAX_CODE_ATTEMPTS,
  canCompleteTask,
  canEdit,
  canSeeArea,
  canSeeEveningGames,
  canSeeGames,
  canSeeTask,
  emptyAttemptState,
  guestSessionEnd,
  isAdmin,
  isExpired,
  isLocked,
  registerFailure,
  type FamilyViewer,
  type GuestViewer,
  type Viewer,
} from "./access";

const nico: FamilyViewer = {
  kind: "family",
  personId: "nico",
  name: "Nico",
  role: "ADMIN",
  adult: true,
};
const lukas: FamilyViewer = {
  kind: "family",
  personId: "lukas",
  name: "Lukas",
  role: "FAMILY",
  adult: false,
};
const selina: FamilyViewer = {
  kind: "family",
  personId: "selina",
  name: "Selina",
  role: "FAMILY",
  adult: true,
};
const guest: GuestViewer = {
  kind: "guest",
  role: "GUEST",
  expiresAt: Date.now() + 1000,
  sessionId: "test-session",
};

const lukasZimmer = { type: "PRIVATE", ownerIds: ["lukas"] };
const sharedArea = { type: "SHARED", ownerIds: [] as string[] };
const lukasPrivateTask = { scope: "PRIVATE", ownerIds: ["lukas"] };
const sharedTask = { scope: "SHARED", ownerIds: [] as string[] };

describe("Rollen", () => {
  it("nur Familienmitglieder dürfen schreiben, Gäste nie", () => {
    expect(canEdit(nico)).toBe(true);
    expect(canEdit(lukas)).toBe(true);
    expect(canEdit(guest)).toBe(false);
    expect(canEdit(null)).toBe(false);
  });

  it("Admin ist nur Nico", () => {
    expect(isAdmin(nico)).toBe(true);
    expect(isAdmin(lukas)).toBe(false);
    expect(isAdmin(guest)).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it("Spiele sehen nur Angemeldete", () => {
    expect(canSeeGames(nico)).toBe(true);
    expect(canSeeGames(guest)).toBe(true);
    expect(canSeeGames(null)).toBe(false);
  });

  it("Abendspiele nur für freigegebene Familie, nie für Gäste", () => {
    expect(canSeeEveningGames(nico)).toBe(true);
    expect(canSeeEveningGames(selina)).toBe(true);
    expect(canSeeEveningGames(lukas)).toBe(false);
    expect(canSeeEveningGames(guest)).toBe(false);
    expect(canSeeEveningGames(null)).toBe(false);
  });
});

describe("Privat-Maskierung", () => {
  it("private Bereiche sieht nur die zugeordnete Person – auch der Admin nicht", () => {
    expect(canSeeArea(lukasZimmer, "lukas")).toBe(true);
    expect(canSeeArea(lukasZimmer, "nico")).toBe(false);
    expect(canSeeArea(lukasZimmer, "selina")).toBe(false);
    expect(canSeeArea(lukasZimmer, null)).toBe(false);
    expect(canSeeArea(sharedArea, null)).toBe(true);
  });

  it("private Aufgaben ebenso, gemeinsame für alle", () => {
    expect(canSeeTask(lukasPrivateTask, "lukas")).toBe(true);
    expect(canSeeTask(lukasPrivateTask, "nico")).toBe(false);
    expect(canSeeTask(sharedTask, "nico")).toBe(true);
    expect(canSeeTask(sharedTask, null)).toBe(true);
  });

  it("erledigen darf nur, wer die Aufgabe sieht", () => {
    expect(canCompleteTask(lukasPrivateTask, lukas)).toBe(true);
    expect(canCompleteTask(lukasPrivateTask, nico)).toBe(false);
    expect(canCompleteTask(sharedTask, lukas)).toBe(true);
    expect(canCompleteTask(sharedTask, guest)).toBe(false);
    expect(canCompleteTask(sharedTask, null)).toBe(false);
  });
});

describe("Ablauf", () => {
  it("erkennt abgelaufene Zeitpunkte", () => {
    expect(isExpired(new Date(1_000), 1_000)).toBe(true);
    expect(isExpired(new Date(2_000), 1_000)).toBe(false);
  });

  it("Gast-Sitzung endet spätestens mit dem Code", () => {
    const now = 1_000_000;
    const codeEndsSoon = now + 60_000;
    expect(guestSessionEnd(codeEndsSoon, now)).toBe(codeEndsSoon);
    expect(guestSessionEnd(now + 7 * 60 * 60 * 1000, now)).toBe(now + 6 * 60 * 60 * 1000);
  });
});

describe("Bremse gegen Durchprobieren", () => {
  it("sperrt nach drei Fehlversuchen für eine Minute", () => {
    const now = 5_000_000;
    let state = emptyAttemptState();
    expect(isLocked(state, now)).toBe(false);
    state = registerFailure(state, now);
    state = registerFailure(state, now + 1000);
    expect(isLocked(state, now + 1000)).toBe(false);
    state = registerFailure(state, now + 2000);
    expect(state.fails).toBe(MAX_CODE_ATTEMPTS);
    expect(isLocked(state, now + 2000)).toBe(true);
    expect(isLocked(state, now + 2000 + LOCK_MS)).toBe(false);
  });

  it("beginnt nach langer Pause wieder bei eins", () => {
    const now = 9_000_000;
    let state = registerFailure(emptyAttemptState(), now);
    state = registerFailure(state, now + 500);
    state = registerFailure(state, now + ATTEMPT_WINDOW_MS + 1000);
    expect(state.fails).toBe(1);
    expect(isLocked(state, now + ATTEMPT_WINDOW_MS + 1000)).toBe(false);
  });
});

describe("Viewer-Typen", () => {
  it("Gast hat keine Person und keinen Schreibzugriff", () => {
    const viewers: Viewer[] = [nico, guest];
    expect(viewers.map(canEdit)).toEqual([true, false]);
  });
});
