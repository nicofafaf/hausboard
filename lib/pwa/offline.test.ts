import { describe, expect, it } from "vitest";
import {
  OFFLINE_SHELL_PATHS,
  OFFLINE_TEXT,
  PWA_SHELL_CACHE,
  UPDATE_RELOAD,
  UPDATE_TEXT,
  ALIAS_ZIELE,
  aliasZiel,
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

  it("erlaubt Offline für Start, Einkauf und alle Shell-Seiten", () => {
    expect(OFFLINE_SHELL_PATHS).toEqual(["/", "/einkauf"]);
    expect(istOfflineHuelle("/")).toBe(true);
    expect(istOfflineHuelle("/einkauf")).toBe(true);
    expect(istOfflineHuelle("/einkauf/")).toBe(true);
    expect(istOfflineHuelle("/verwalten")).toBe(true);
    expect(istOfflineHuelle("/ausgaben")).toBe(true);
    expect(istOfflineHuelle("/tv")).toBe(false);
    expect(istOfflineHuelle("/verbinden")).toBe(false);
    expect(istOfflineHuelle("/activity/abc")).toBe(false);
    expect(istOfflineHuelle("/activity-begriffe")).toBe(true);
    expect(istOfflineHuelle("/spiele/abc")).toBe(false);
    expect(istOfflineHuelle("/api/events")).toBe(false);
    expect(istOfflineHuelle("/dev/heute")).toBe(false);
    expect(istOfflineHuelle("/dev/styleguide")).toBe(false);
    // W10 P4: Umleitungs-Aliasse und die dynamische Einzelspiel-Route sind Shell-Pfade.
    expect(istOfflineHuelle("/heute")).toBe(true);
    expect(istOfflineHuelle("/rueckblick")).toBe(true);
    expect(istOfflineHuelle("/verwaltung")).toBe(true);
    expect(istOfflineHuelle("/zuruecksetzen")).toBe(true);
    expect(istOfflineHuelle("/bereich/spiele/einzelspiel/karte-01-hafen-blitz")).toBe(true);
  });

  it("löst Umleitungs-Aliasse auf ihr Ziel auf", () => {
    expect(aliasZiel("/heute")).toBe("/");
    expect(aliasZiel("/heute/")).toBe("/");
    expect(aliasZiel("/rueckblick")).toBe("/verlauf");
    expect(aliasZiel("/verwaltung")).toBe("/verwalten");
    expect(aliasZiel("/zuruecksetzen")).toBe("/einstellungen");
    expect(aliasZiel("/einkauf")).toBeNull();
    expect(Object.keys(ALIAS_ZIELE)).toHaveLength(4);
  });

  it("hält sensible Pfade immer frisch", () => {
    expect(istImmerFrisch("/api/tv/einkauf")).toBe(true);
    expect(istImmerFrisch("/activity/abc")).toBe(true);
    expect(istImmerFrisch("/activity")).toBe(true);
    expect(istImmerFrisch("/activity-begriffe")).toBe(false);
    expect(istImmerFrisch("/verbinden")).toBe(true);
    expect(istImmerFrisch("/tv/einkauf")).toBe(true);
    expect(istImmerFrisch("/spiele/abc")).toBe(true);
    expect(istImmerFrisch("/dev/heute")).toBe(true);
    expect(istImmerFrisch("/dev/styleguide")).toBe(true);
    expect(istImmerFrisch("/dev")).toBe(true);
    expect(istImmerFrisch("/einkauf")).toBe(false);
    expect(istImmerFrisch("/")).toBe(false);
  });

  it("Cache-Name und Texte sind ruhig und deutsch", () => {
    expect(PWA_SHELL_CACHE).toBe("hausboard-shell-v4");
    expect(OFFLINE_TEXT).toBe("Offline – letzter Stand.");
    expect(UPDATE_TEXT).toBe("Neue Fassung bereit.");
    expect(UPDATE_RELOAD).toBe("Neu laden");
  });
});
