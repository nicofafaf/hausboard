import { describe, expect, it } from "vitest";
import {
  CONNECT_CODE_LENGTH,
  isConnectCode,
  normalizeConnectCode,
} from "../connect/code";
import {
  CONTROLLER_MS,
  TASK_TITLE_MAX,
  TV_ONLINE_MS,
  TV_REMOTE_AREAS,
  TV_REMOTE_COOKIE,
  TV_REMOTE_COOKIE_MAX_AGE,
  TV_REMOTE_COOKIE_OPTIONS,
  TV_REMOTE_DAYS,
  applyRemoteCommand,
  areaLabel,
  areaStep,
  canControlTv,
  canToggleGuestControl,
  controllerActive,
  defaultRemoteState,
  isRemoteArea,
  moveFocus,
  parseRemoteCommand,
  parseTvScreenReport,
  remoteAccess,
  remoteUsable,
  tvOnline,
  volumeStep,
  type TvRemoteCommand,
  type TvRemoteState,
} from "./remote";

const NOW = Date.UTC(2026, 11, 22, 18, 0, 0);

function state(overrides: Partial<TvRemoteState> = {}): TvRemoteState {
  return { ...defaultRemoteState(), ...overrides };
}

describe("Fernbedienung: Bereiche", () => {
  it("kennt nur Bereiche, die es am TV wirklich gibt", () => {
    expect(TV_REMOTE_AREAS.map((area) => area.id)).toEqual([
      "heute",
      "alltag",
      "kueche",
      "spiele",
      "haus",
    ]);
    expect(TV_REMOTE_AREAS.map((area) => area.href)).toEqual([
      "/tv/buehne",
      "/tv/muell",
      "/tv/essen",
      "/tv/spiele",
      "/tv/haus",
    ]);
    for (const area of TV_REMOTE_AREAS) expect(isRemoteArea(area.id)).toBe(true);
    expect(isRemoteArea("gruppenfotos")).toBe(false);
    expect(isRemoteArea("wochenzug")).toBe(false);
    expect(areaLabel("alltag")).toBe("Alltag");
    expect(areaLabel("kueche")).toBe("Küche");
    expect(parseRemoteCommand({ kind: "area", area: "kueche" })).toEqual({ kind: "area", area: "kueche" });
  });
});

describe("Kopplung", () => {
  it("nutzt ein httpOnly-Cookie für 180 Tage", () => {
    expect(TV_REMOTE_COOKIE).toBe("hausboard_tvremote");
    expect(TV_REMOTE_DAYS).toBe(180);
    expect(TV_REMOTE_COOKIE_MAX_AGE).toBe(180 * 24 * 60 * 60);
    expect(TV_REMOTE_COOKIE_OPTIONS).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  });

  it("nutzt den einen Verbinden-Code mit vier Ziffern", () => {
    expect(CONNECT_CODE_LENGTH).toBe(4);
    expect(normalizeConnectCode(" 12 34-5 ")).toBe("1234");
    expect(normalizeConnectCode("123456789")).toBe("1234");
    expect(normalizeConnectCode("abc")).toBe("");
    expect(isConnectCode("1234")).toBe(true);
    expect(isConnectCode("12345")).toBe(false);
    expect(isConnectCode("123")).toBe(false);
    expect(isConnectCode("12a4")).toBe(false);
  });
});

describe("Rechte: Bewohner und Gäste", () => {
  it("lässt Bewohner (ADMIN) immer steuern und koppeln", () => {
    expect(remoteAccess("ADMIN", false)).toBe("resident");
    expect(remoteAccess("ADMIN", true)).toBe("resident");
    expect(canControlTv("ADMIN", false)).toBe(true);
    expect(canToggleGuestControl("ADMIN")).toBe(true);
  });

  it("lässt Gäste nur mit Erlaubnis eines Bewohners steuern", () => {
    for (const role of ["FAMILY", "FRIEND", "GUEST"]) {
      expect(remoteAccess(role, false)).toBe("guest-locked");
      expect(canControlTv(role, false)).toBe(false);
      expect(remoteAccess(role, true)).toBe("guest-allowed");
      expect(canControlTv(role, true)).toBe(true);
      expect(canToggleGuestControl(role)).toBe(false);
    }
    expect(remoteAccess("TV", true)).toBe("none");
    expect(remoteAccess(null, true)).toBe("none");
    expect(canControlTv("TV", true)).toBe(false);
    expect(canToggleGuestControl("FAMILY")).toBe(false);
  });

  it("erlaubt den Gastschalter am gekoppelten TV-Gerät, aber nicht im offenen TV-Zugang", () => {
    // Das gekoppelte TV-Gerät selbst (am Fernseher, mit der TV-Fernbedienung)
    // darf Gäste freigeben und sperren – wie ein Bewohner am Handy.
    expect(canToggleGuestControl("TV", { tvDevice: true })).toBe(true);
    // Der offene TV-Zugang ohne Gerät (jeder Browser) nicht.
    expect(canToggleGuestControl("TV")).toBe(false);
    expect(canToggleGuestControl("TV", { tvDevice: false })).toBe(false);
    // Gäste und andere Rollen auch nicht über das TV-Gerät.
    for (const role of ["FAMILY", "FRIEND", "GUEST", null, undefined]) {
      expect(canToggleGuestControl(role, { tvDevice: true })).toBe(false);
    }
    expect(canToggleGuestControl("ADMIN", { tvDevice: false })).toBe(true);
  });

  it("sperrt eine gekoppelte Gast-Steuerung sofort, wenn der Bewohner sie ausschaltet", () => {
    const guest = { personId: "gast1", name: "Anna", role: "GUEST" };
    const device = { personId: "gast1", role: "GUEST", expiresAt: new Date(NOW + 1000) };
    expect(remoteUsable(device, guest, true, NOW)).toBe(true);
    expect(remoteUsable(device, guest, false, NOW)).toBe(false);
  });

  it("lässt einen QR-Gast auch ohne Gastfreigabe steuern", () => {
    const guest = { personId: null, name: "Gast", role: "GUEST" };
    const device = { personId: null, role: "GUEST_QR", expiresAt: new Date(NOW + 1000) };
    expect(remoteUsable(device, guest, false, NOW)).toBe(true);
    expect(remoteUsable(device, guest, true, NOW)).toBe(true);
    expect(remoteUsable(device, { personId: "nico", name: "Nico", role: "ADMIN" }, false, NOW)).toBe(false);
    expect(remoteUsable({ ...device, expiresAt: new Date(NOW - 1) }, guest, false, NOW)).toBe(false);
  });

  it("bindet ein gekoppeltes Gerät an genau die Person, die es gekoppelt hat", () => {
    const remote = { personId: "nico", role: "ADMIN", expiresAt: new Date(NOW + 1000) };
    expect(remoteUsable(remote, { personId: "nico", name: "Nico", role: "ADMIN" }, false, NOW)).toBe(true);
    expect(remoteUsable(remote, { personId: "lukas", name: "Lukas", role: "ADMIN" }, false, NOW)).toBe(false);
    // Ein Bewohner, der zum Gast herabgestuft wurde, braucht die Gastfreigabe.
    expect(remoteUsable(remote, { personId: "nico", name: "Nico", role: "GUEST" }, false, NOW)).toBe(false);
  });

  it("lässt reine Gast-Sitzungen ohne Person nur untereinander zu", () => {
    const device = { personId: null, role: "GUEST", expiresAt: new Date(NOW + 1000) };
    expect(remoteUsable(device, { personId: null, name: "Gast", role: "GUEST" }, true, NOW)).toBe(true);
    expect(remoteUsable(device, { personId: "nico", name: "Nico", role: "ADMIN" }, true, NOW)).toBe(false);
  });

  it("verwirft abgelaufene Geräte und Geräte ohne Anmeldung", () => {
    const expired = { personId: "nico", role: "ADMIN", expiresAt: new Date(NOW - 1) };
    expect(remoteUsable(expired, { personId: "nico", name: "Nico", role: "ADMIN" }, true, NOW)).toBe(false);
    expect(remoteUsable(null, { personId: "nico", name: "Nico", role: "ADMIN" }, true, NOW)).toBe(false);
    expect(remoteUsable(expired, null, true, NOW)).toBe(false);
  });
});

describe("Befehle", () => {
  it("prüft Befehle streng und lehnt Unbekanntes ab", () => {
    expect(parseRemoteCommand({ kind: "dpad", dir: "left" })).toEqual({ kind: "dpad", dir: "left" });
    expect(parseRemoteCommand({ kind: "dpad", dir: "diagonal" })).toBeNull();
    expect(parseRemoteCommand({ kind: "ok" })).toEqual({ kind: "ok" });
    expect(parseRemoteCommand({ kind: "area", area: "alltag" })).toEqual({ kind: "area", area: "alltag" });
    expect(parseRemoteCommand({ kind: "area", area: "fotos" })).toBeNull();
    expect(parseRemoteCommand({ kind: "volume", delta: 2 })).toBeNull();
    expect(parseRemoteCommand({ kind: "volume", delta: -1 })).toEqual({ kind: "volume", delta: -1 });
    expect(parseRemoteCommand({ kind: "task", taskId: "t1", title: "  Bad putzen  " })).toEqual({
      kind: "task",
      taskId: "t1",
      title: "Bad putzen",
      meta: "",
    });
    expect(parseRemoteCommand({ kind: "task", taskId: "", title: "Bad" })).toBeNull();
    expect(parseRemoteCommand({ kind: "task", taskId: "t1", title: "x".repeat(500) })).toMatchObject({
      title: "x".repeat(TASK_TITLE_MAX),
    });
    expect(parseRemoteCommand(null)).toBeNull();
    expect(parseRemoteCommand({ kind: "formatieren" })).toBeNull();
  });

  it("bewegt die Auswahl wie am Fire-TV-Remote und läuft an den Enden um", () => {
    expect(moveFocus("heute", "right")).toBe("alltag");
    expect(moveFocus("alltag", "right")).toBe("kueche");
    expect(moveFocus("kueche", "right")).toBe("spiele");
    expect(moveFocus("spiele", "right")).toBe("haus");
    expect(moveFocus("haus", "right")).toBe("heute");
    expect(moveFocus("heute", "left")).toBe("haus");
    expect(moveFocus("alltag", "down")).toBe("kueche");
    expect(moveFocus("alltag", "up")).toBe("heute");
  });

  it("zählt Zustand bei jedem Befehl hoch und ändert nur, was der Befehl sagt", () => {
    const before = state({ seq: 4, focus: "alltag" });
    const result = applyRemoteCommand(before, { kind: "dpad", dir: "right" });
    expect(result.state.seq).toBe(5);
    expect(result.state.focus).toBe("kueche");
    expect(result.stage).toBeNull();
    expect(result.state.volume).toBe(before.volume);
  });

  it("öffnet mit OK und Bereichstasten sofort die Bühne", () => {
    const moved = applyRemoteCommand(state({ focus: "kueche" }), { kind: "ok" });
    expect(moved.stage).toBe("essen");
    expect(moved.state.focus).toBe("kueche");
    expect(moved.state.nav).toBe("open:kueche");
    expect(moved.state.taskId).toBeNull();
    expect(moved.state.paused).toBe(false);

    const area = applyRemoteCommand(state({ focus: "heute" }), { kind: "area", area: "alltag" });
    expect(area.stage).toBe("haus");
    expect(area.state.focus).toBe("alltag");
    expect(area.state.mode).toBe("start");
    expect(area.state.nav).toBe("open:alltag");

    const home = applyRemoteCommand(
      state({ focus: "spiele", paused: true, taskId: "t1", taskTitle: "Bad" }),
      { kind: "home" },
    );
    expect(home.stage).toBe("heute");
    expect(home.state.focus).toBe("heute");
    expect(home.state.paused).toBe(false);
    expect(home.state.taskId).toBeNull();
  });

  it("schaltet Pause und Weiter um und beendet die Pause mit Weiter", () => {
    const paused = applyRemoteCommand(state(), { kind: "pause" });
    expect(paused.state.paused).toBe(true);
    expect(paused.stage).toBeNull();
    const resumed = applyRemoteCommand(paused.state, { kind: "pause" });
    expect(resumed.state.paused).toBe(false);
  });

  it("öffnet eine Aufgabe groß am TV und schließt sie mit Zurück", () => {
    const opened = applyRemoteCommand(state({ focus: "alltag" }), {
      kind: "task",
      taskId: "t-bad",
      title: "Bad putzen",
      meta: "Bad · 10 Punkte",
    });
    expect(opened.state.taskId).toBe("t-bad");
    expect(opened.state.taskTitle).toBe("Bad putzen");
    expect(opened.state.taskMeta).toBe("Bad · 10 Punkte");
    expect(opened.stage).toBeNull();

    const closed = applyRemoteCommand(opened.state, { kind: "back" });
    expect(closed.state.taskId).toBeNull();
    expect(closed.stage).toBeNull();
    expect(closed.state.focus).toBe("alltag");
  });

  it("führt Zurück zur Heute-Bühne, wenn keine Fläche offen ist", () => {
    const back = applyRemoteCommand(state({ focus: "kueche", paused: true }), { kind: "back" });
    expect(back.state.paused).toBe(false);
    expect(back.stage).toBeNull();
    const backAgain = applyRemoteCommand(back.state, { kind: "back" });
    expect(backAgain.stage).toBe("heute");
    expect(backAgain.state.focus).toBe("heute");
  });

  it("begrenzt die Lautstärke zwischen 0 und 10", () => {
    expect(volumeStep(6, 1)).toBe(7);
    expect(volumeStep(6, -1)).toBe(5);
    expect(volumeStep(10, 1)).toBe(10);
    expect(volumeStep(0, -1)).toBe(0);
    expect(volumeStep(Number.NaN, 1)).toBe(7);
    const muted = applyRemoteCommand(state({ volume: 1 }), { kind: "volume", delta: -1 });
    expect(muted.state.volume).toBe(0);
  });

  it("schaltet den Bildschirm aus und mit demselben Befehl wieder an", () => {
    const off = applyRemoteCommand(state(), { kind: "power" });
    expect(off.state.screenOn).toBe(false);
    expect(off.stage).toBeNull();
    const on = applyRemoteCommand(off.state, { kind: "power" });
    expect(on.state.screenOn).toBe(true);
  });

  it("lässt zwei Handys nacheinander steuern (gleicher Zustand, laufende Nummer)", () => {
    const commands: TvRemoteCommand[] = [
      { kind: "area", area: "kueche" },
      { kind: "volume", delta: 1 },
      { kind: "dpad", dir: "right" },
    ];
    let current = state();
    for (const command of commands) current = applyRemoteCommand(current, command).state;
    expect(current.seq).toBe(3);
    expect(current.focus).toBe("spiele");
    expect(current.volume).toBe(7);
  });
});

describe("Zustandssync mit dem TV", () => {
  it("prüft die TV-Meldung und begrenzt Längen", () => {
    expect(
      parseTvScreenReport({
        stage: "muell",
        title: "Heute raus",
        hint: "Restmüll",
        volume: 99,
        paused: false,
        screenOn: true,
      }),
    ).toEqual({
      stage: "muell",
      title: "Heute raus",
      hint: "Restmüll",
      volume: 10,
      paused: false,
      screenOn: true,
    });
    expect(parseTvScreenReport({ stage: "", title: "x", hint: "" })).toBeNull();
    expect(parseTvScreenReport({ stage: "heute" })).toBeNull();
    expect(parseTvScreenReport(null)).toBeNull();
  });

  it("gilt nur als online, wenn der TV sich frisch gemeldet hat", () => {
    expect(TV_ONLINE_MS).toBe(3500);
    expect(tvOnline(NOW, NOW)).toBe(true);
    expect(tvOnline(NOW - TV_ONLINE_MS, NOW)).toBe(true);
    expect(tvOnline(NOW - TV_ONLINE_MS - 1, NOW)).toBe(false);
    expect(tvOnline(NOW + 5000, NOW)).toBe(false);
    expect(tvOnline(null, NOW)).toBe(false);
    expect(tvOnline(new Date(NOW - 1000), NOW)).toBe(true);
  });

  it("wechselt per Wischen zum Nachbarbereich und läuft an den Enden um", () => {
    expect(areaStep("heute", "left")).toBe("alltag");
    expect(areaStep("alltag", "right")).toBe("heute");
    expect(areaStep("heute", "right")).toBe("haus");
    expect(areaStep("haus", "left")).toBe("heute");
  });

  it("zeigt „wer steuert“ nur kurz an", () => {
    expect(CONTROLLER_MS).toBe(4000);
    expect(controllerActive(NOW, NOW + 1000)).toBe(true);
    expect(controllerActive(NOW, NOW + CONTROLLER_MS)).toBe(true);
    expect(controllerActive(NOW, NOW + CONTROLLER_MS + 1)).toBe(false);
    expect(controllerActive(null, NOW)).toBe(false);
  });
});
