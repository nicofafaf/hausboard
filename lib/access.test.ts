import { describe, expect, it } from "vitest";
import {
  ATTEMPT_WINDOW_MS,
  LOCK_MS,
  MAX_CODE_ATTEMPTS,
  canCompleteTask,
  canConfirm,
  canEarnPoints,
  canEdit,
  canGuestSeeFloor,
  canGuestTakeTask,
  canSeeTv,
  guestEndFor,
  canManagePeople,
  canSeeArea,
  canSeeEveningGames,
  canSeeGames,
  canSeeSettings,
  canSeeTask,
  canSeeTasks,
  canWriteShopping,
  emptyAttemptState,
  guestSessionEnd,
  isAdmin,
  isExpired,
  isGuestExpired,
  isLocked,
  lastAdminError,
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
  canConfirm: true,
  earnsPoints: true,
  getsReminders: true,
  expiresAt: null,
};
const lukas: FamilyViewer = {
  kind: "family",
  personId: "lukas",
  name: "Lukas",
  role: "FAMILY",
  adult: false,
  canConfirm: true,
  earnsPoints: true,
  getsReminders: true,
  expiresAt: null,
};
const selina: FamilyViewer = {
  kind: "family",
  personId: "selina",
  name: "Selina",
  role: "FAMILY",
  adult: true,
  canConfirm: true,
  earnsPoints: true,
  getsReminders: true,
  expiresAt: null,
};
const friend: FamilyViewer = {
  kind: "family",
  personId: "biggi",
  name: "Biggi",
  role: "FRIEND",
  adult: false,
  canConfirm: false,
  earnsPoints: false,
  getsReminders: false,
  expiresAt: null,
};
const tv: FamilyViewer = {
  kind: "family",
  personId: "tv",
  name: "TV",
  role: "TV",
  adult: false,
  canConfirm: false,
  earnsPoints: false,
  getsReminders: false,
  expiresAt: null,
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
  it("nur Bewohner (ADMIN) dürfen schreiben, Gäste nie", () => {
    expect(canEdit(nico)).toBe(true);
    expect(canEdit(lukas)).toBe(false);
    expect(canEdit(friend)).toBe(false);
    expect(canEdit(guest)).toBe(false);
    expect(canEdit(null)).toBe(false);
  });

  it("Admin ist nur die Admin-Rolle", () => {
    expect(isAdmin(nico)).toBe(true);
    expect(isAdmin(lukas)).toBe(false);
    expect(isAdmin(friend)).toBe(false);
    expect(isAdmin(tv)).toBe(false);
    expect(isAdmin(guest)).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it("Familie, Freund, Gast und TV schreiben nicht", () => {
    expect(canEdit(nico)).toBe(true);
    for (const viewer of [lukas, selina, friend, tv, guest]) {
      expect(canEdit(viewer)).toBe(false);
    }
  });

  it("Gäste sehen keine Aufgaben, keine Punkte, keine Einstellungen", () => {
    for (const viewer of [lukas, selina, friend, tv, guest]) {
      expect(canSeeTasks(viewer)).toBe(false);
      expect(canEarnPoints(viewer)).toBe(false);
      expect(canSeeSettings(viewer)).toBe(false);
      expect(canWriteShopping(viewer)).toBe(false);
    }
    expect(canSeeTasks(nico)).toBe(true);
    expect(canSeeSettings(nico)).toBe(true);
    expect(canWriteShopping(nico)).toBe(true);
  });

  it("Bestätigen nur Bewohner mit Schalter", () => {
    expect(canConfirm(nico)).toBe(true);
    expect(canConfirm({ ...nico, canConfirm: false })).toBe(false);
    expect(canConfirm(lukas)).toBe(false);
    expect(canConfirm(friend)).toBe(false);
    expect(canConfirm(guest)).toBe(false);
  });

  it("Punkte nur Bewohner mit Schalter", () => {
    expect(canEarnPoints(nico)).toBe(true);
    expect(canEarnPoints({ ...nico, earnsPoints: false })).toBe(false);
    expect(canEarnPoints(lukas)).toBe(false);
    expect(canEarnPoints(friend)).toBe(false);
  });

  it("Personen verwaltet nur der Admin", () => {
    expect(canManagePeople(nico)).toBe(true);
    expect(canManagePeople(lukas)).toBe(false);
    expect(canManagePeople(friend)).toBe(false);
    expect(canManagePeople(tv)).toBe(false);
  });

  it("Spiele sehen nur Angemeldete", () => {
    expect(canSeeGames(nico)).toBe(true);
    expect(canSeeGames(guest)).toBe(true);
    expect(canSeeGames(null)).toBe(false);
  });

  it("Abendspiele nur für freigegebene Bewohner, nie für Gäste", () => {
    expect(canSeeEveningGames(nico)).toBe(true);
    expect(canSeeEveningGames(selina)).toBe(false);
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

  it("erledigen darf nur ein Bewohner, der die Aufgabe sieht", () => {
    expect(canCompleteTask(sharedTask, nico)).toBe(true);
    expect(canCompleteTask(lukasPrivateTask, nico)).toBe(false);
    expect(canCompleteTask(sharedTask, lukas)).toBe(false);
    expect(canCompleteTask(lukasPrivateTask, lukas)).toBe(false);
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

  it("Gast-Zugang endet mit expiresAt", () => {
    const now = 1_000_000;
    expect(isGuestExpired("GUEST", now - 1, now)).toBe(true);
    expect(isGuestExpired("GUEST", now + 1, now)).toBe(false);
    expect(isGuestExpired("GUEST", null, now)).toBe(true);
    expect(isGuestExpired("FRIEND", null, now)).toBe(false);
  });
});

describe("Letzter Admin", () => {
  it("kann sich nicht herabstufen", () => {
    expect(lastAdminError({ targetRole: "ADMIN", nextRole: "FAMILY", adminCount: 1 })).toBe(
      "Der letzte Admin bleibt Admin.",
    );
    expect(lastAdminError({ targetRole: "ADMIN", nextRole: "FAMILY", adminCount: 2 })).toBeNull();
  });

  it("kann sich nicht löschen", () => {
    expect(lastAdminError({ targetRole: "ADMIN", adminCount: 1 })).toBe(
      "Der letzte Admin bleibt Admin.",
    );
    expect(lastAdminError({ targetRole: "ADMIN", adminCount: 2 })).toBeNull();
    expect(lastAdminError({ targetRole: "FAMILY", adminCount: 1 })).toBeNull();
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

const gast: FamilyViewer = {
  kind: "family",
  personId: "gast-1",
  name: "Anna",
  role: "GUEST",
  adult: false,
  canConfirm: false,
  earnsPoints: false,
  getsReminders: false,
  expiresAt: Date.now() + 1000,
};

describe("Gast-Modus", () => {
  it("nur die TV-Rolle sieht die TV-Ansicht", () => {
    expect(canSeeTv(tv)).toBe(true);
    expect(canSeeTv(nico)).toBe(false);
    expect(canSeeTv(gast)).toBe(false);
    expect(canSeeTv(null)).toBe(false);
  });

  it("Gast sieht nur Etage 0 und 1", () => {
    expect(canGuestSeeFloor("0")).toBe(true);
    expect(canGuestSeeFloor("1")).toBe(true);
    expect(canGuestSeeFloor("2")).toBe(false);
    expect(canGuestSeeFloor("3")).toBe(false);
  });

  it("Gäste übernehmen keine Haushaltsaufgaben", () => {
    const shared = { type: "SHARED", floor: "1" };
    const privateArea = { type: "PRIVATE", floor: "0" };
    expect(canGuestTakeTask({ scope: "SHARED" }, shared, gast)).toBe(false);
    expect(canGuestTakeTask({ scope: "PRIVATE" }, shared, gast)).toBe(false);
    expect(canGuestTakeTask({ scope: "SHARED" }, privateArea, gast)).toBe(false);
    expect(canGuestTakeTask({ scope: "SHARED" }, shared, friend)).toBe(false);
    expect(canGuestTakeTask({ scope: "SHARED" }, shared, nico)).toBe(false);
  });

  it("Dauer endet nach einem, drei oder sieben Tagen", () => {
    const now = 1_000_000;
    expect(guestEndFor(1, now)).toBe(now + 86_400_000);
    expect(guestEndFor(3, now)).toBe(now + 3 * 86_400_000);
    expect(guestEndFor(7, now)).toBe(now + 7 * 86_400_000);
    expect(guestEndFor(99, now)).toBe(now + 86_400_000);
  });
});

describe("Viewer-Typen", () => {
  it("Gast hat keine Person und keinen Schreibzugriff", () => {
    const viewers: Viewer[] = [nico, guest];
    expect(viewers.map(canEdit)).toEqual([true, false]);
  });
});
