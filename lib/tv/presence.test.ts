import { describe, expect, it } from "vitest";
import {
  TV_ONLINE_MS,
  areaForStage,
  readAutoOpen,
  shouldAutoOpen,
  tvNextAction,
  tvOnline,
  writeAutoOpenValue,
} from "./presence";

describe("TV läuft: nächste Aktion am Handy", () => {
  it("bietet nichts an, wenn der TV nicht läuft", () => {
    expect(tvNextAction({ active: false, stage: "heute", paused: false, screenOn: true })).toBeNull();
  });

  it("nennt Pause, Bildschirm aus, Wochenzug und sonst Steuern", () => {
    expect(tvNextAction({ active: true, stage: "heute", paused: true, screenOn: true })).toMatchObject({
      key: "weiter",
      label: "Weiter schauen",
      href: "/fernbedienung",
    });
    expect(tvNextAction({ active: true, stage: "heute", paused: false, screenOn: false })).toMatchObject({
      key: "an",
      label: "TV an",
    });
    expect(tvNextAction({ active: true, stage: "zug", paused: false, screenOn: true })).toMatchObject({
      key: "zug",
      label: "Wochenzug",
    });
    expect(tvNextAction({ active: true, stage: "essen", paused: false, screenOn: true })).toMatchObject({
      key: "steuern",
      label: "TV steuern",
    });
  });

  it("ordnet Bühnen den Fernbedienungsbereichen zu, sonst nichts", () => {
    expect(areaForStage("heute")).toBe("heute");
    expect(areaForStage("muell")).toBe("alltag");
    expect(areaForStage("budget")).toBe("kueche");
    expect(areaForStage("essen")).toBe("kueche");
    expect(areaForStage("haus")).toBe("haus");
    expect(areaForStage("pause")).toBeNull();
    expect(areaForStage("aufgabe")).toBeNull();
    expect(areaForStage(null)).toBeNull();
  });
});

describe("Fernbedienung von selbst öffnen", () => {
  it("merkt sich den Wunsch als 1 oder 0", () => {
    expect(readAutoOpen("1")).toBe(true);
    expect(readAutoOpen("0")).toBe(false);
    expect(readAutoOpen(null)).toBe(false);
    expect(writeAutoOpenValue(true)).toBe("1");
    expect(writeAutoOpenValue(false)).toBe("0");
  });

  it("öffnet nur, wenn TV läuft, Wunsch an, nicht schon dort und noch nicht geöffnet", () => {
    const base = { active: true, enabled: true, pathname: "/", alreadyOpened: false };
    expect(shouldAutoOpen(base)).toBe(true);
    expect(shouldAutoOpen({ ...base, active: false })).toBe(false);
    expect(shouldAutoOpen({ ...base, enabled: false })).toBe(false);
    expect(shouldAutoOpen({ ...base, alreadyOpened: true })).toBe(false);
    expect(shouldAutoOpen({ ...base, pathname: "/fernbedienung" })).toBe(false);
  });
});

const NOW = Date.UTC(2026, 11, 22, 18, 0, 0);

describe("TV-Präsenz", () => {
  it("ist ohne Sitzung aus", () => {
    expect(tvOnline(null, NOW)).toBe(false);
    expect(tvOnline(undefined, NOW)).toBe(false);
  });

  it("ist an, solange der letzte Kontakt frisch ist", () => {
    expect(tvOnline(new Date(NOW - TV_ONLINE_MS + 1000), NOW)).toBe(true);
    expect(tvOnline(NOW - TV_ONLINE_MS, NOW)).toBe(false);
    expect(tvOnline(new Date(NOW - 5 * 60 * 1000), NOW)).toBe(false);
  });

  it("akzeptiert Zeitstempel als Zahl oder Datum", () => {
    expect(tvOnline(NOW, NOW)).toBe(true);
    expect(tvOnline(new Date(NOW), NOW)).toBe(true);
    expect(tvOnline(NOW + 60_000, NOW)).toBe(false);
  });
});
