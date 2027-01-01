import { describe, expect, it } from "vitest";
import {
  baueRemoteMenu,
  einkaufText,
  kochradText,
  REMOTE_MENU_IDS,
  timerText,
  zieleText,
} from "./remoteMenu";

describe("remoteMenu", () => {
  it("vier Ziele in fester Reihenfolge mit Zielpfaden", () => {
    const menu = baueRemoteMenu({ kochradGerichte: 5, einkaufOffen: 3, wochenziele: 3 });
    expect(menu.map((z) => z.id)).toEqual([...REMOTE_MENU_IDS]);
    expect(menu.map((z) => z.href)).toEqual(["/tv/timer", "/tv/essen/rad", "/tv/einkauf", "/tv/ziele"]);
    expect(menu.map((z) => z.label)).toEqual(["Timer", "Koch-Rad", "Einkauf", "Wochenziele"]);
    expect(menu.map((z) => z.text)).toEqual(["Bereit", "5 Gerichte", "3 offen", "3 Ziele"]);
  });

  it("kurze Zustandstexte auch bei leer und eins", () => {
    expect(timerText()).toBe("Bereit");
    expect(kochradText(0)).toBe("Kein Gericht");
    expect(kochradText(1)).toBe("1 Gericht");
    expect(einkaufText(0)).toBe("Alles erledigt");
    expect(einkaufText(1)).toBe("1 offen");
    expect(zieleText(0)).toBe("Kein Ziel");
    expect(zieleText(1)).toBe("1 Ziel");
  });

  it("negative oder kaputte Zahlen werden ruhig auf null gelegt", () => {
    expect(kochradText(-3)).toBe("Kein Gericht");
    expect(einkaufText(2.9)).toBe("2 offen");
    expect(zieleText(Number.NaN)).toBe("Kein Ziel");
  });
});
