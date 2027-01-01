import { describe, expect, it } from "vitest";
import {
  OFFLINE_SHELL_PATHS,
  OFFLINE_TEXT,
  PWA_SHELL_CACHE,
  UPDATE_RELOAD,
  UPDATE_TEXT,
  istImmerFrisch,
  istOfflineHuelle,
  normalisierePfad,
} from "./offline";

describe("PWA-Hülle", () => {
  it("normalisiert Pfade", () => {
    expect(normalisierePfad("")).toBe("/");
    expect(normalisierePfad("/einkauf/")).toBe("/einkauf");
    expect(normalisierePfad("/?x=1")).toBe("/");
  });

  it("erlaubt Offline nur für Start und Einkauf", () => {
    expect(OFFLINE_SHELL_PATHS).toEqual(["/", "/einkauf"]);
    expect(istOfflineHuelle("/")).toBe(true);
    expect(istOfflineHuelle("/einkauf")).toBe(true);
    expect(istOfflineHuelle("/einkauf/")).toBe(true);
    expect(istOfflineHuelle("/verwalten")).toBe(false);
    expect(istOfflineHuelle("/tv")).toBe(false);
  });

  it("hält sensible Pfade immer frisch", () => {
    expect(istImmerFrisch("/api/tv/einkauf")).toBe(true);
    expect(istImmerFrisch("/activity/abc")).toBe(true);
    expect(istImmerFrisch("/verbinden")).toBe(true);
    expect(istImmerFrisch("/tv/einkauf")).toBe(true);
    expect(istImmerFrisch("/spiele/abc")).toBe(true);
    expect(istImmerFrisch("/einkauf")).toBe(false);
    expect(istImmerFrisch("/")).toBe(false);
  });

  it("Cache-Name und Texte sind ruhig und deutsch", () => {
    expect(PWA_SHELL_CACHE).toBe("hausboard-shell-v3");
    expect(OFFLINE_TEXT).toBe("Offline – letzter Stand.");
    expect(UPDATE_TEXT).toBe("Neue Fassung bereit.");
    expect(UPDATE_RELOAD).toBe("Neu laden");
  });
});
