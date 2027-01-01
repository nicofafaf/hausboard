import { describe, expect, it } from "vitest";
import {
  neuerZustaendiger,
  punkteMitZustaendigkeit,
  tauschAblehnen,
  tauschBestaetigen,
  tauschChronikText,
  tauschStatus,
  tauschStatusText,
  type TauschStand,
} from "./tausch";

const offen: TauschStand = {
  fromPersonId: "nico",
  toPersonId: "selina",
  fromConfirmedAt: null,
  toConfirmedAt: null,
  status: "PENDING",
};

describe("W5 Tausch zu zweit", () => {
  it("beginnt offen und braucht beide Bestätigungen", () => {
    expect(tauschStatus(offen)).toBe("offen");
    const erste = tauschBestaetigen(offen, "nico", new Date("2026-12-22T10:00:00Z"));
    expect(erste.ok).toBe(true);
    if (!erste.ok) return;
    expect(erste.abgeschlossen).toBe(false);
    expect(tauschStatus(erste.naechster)).toBe("wartetAufNehmer");

    const zweite = tauschBestaetigen(erste.naechster, "selina", new Date("2026-12-22T10:05:00Z"));
    expect(zweite.ok).toBe(true);
    if (!zweite.ok) return;
    expect(zweite.abgeschlossen).toBe(true);
    expect(tauschStatus(zweite.naechster)).toBe("abgeschlossen");
  });

  it("zählt eine doppelte Bestätigung derselben Person nicht", () => {
    const erste = tauschBestaetigen(offen, "selina");
    expect(erste.ok).toBe(true);
    if (!erste.ok) return;
    const nochmal = tauschBestaetigen(erste.naechster, "selina");
    expect(nochmal).toEqual({ ok: false, grund: "schon_bestaetigt" });
    expect(tauschStatus(erste.naechster)).toBe("wartetAufGeber");
  });

  it("weist Fremde und beendete Anfragen ab", () => {
    expect(tauschBestaetigen(offen, "lukas")).toEqual({ ok: false, grund: "fremd" });
    expect(tauschAblehnen(offen, "lukas")).toEqual({ ok: false, grund: "fremd" });
    expect(tauschAblehnen(offen, "selina")).toEqual({ ok: true });
    expect(tauschBestaetigen({ ...offen, status: "DECLINED" }, "nico")).toEqual({ ok: false, grund: "beendet" });
    expect(tauschStatus({ ...offen, status: "DECLINED" })).toBe("abgelehnt");
  });

  it("wandert mit Zuständigkeit, Punkten und Chronik-Text", () => {
    expect(neuerZustaendiger(offen)).toBe("selina");
    expect(punkteMitZustaendigkeit(15, "selina")).toEqual({ punkte: 15, personId: "selina" });
    expect(tauschChronikText("Bad putzen", "Nico", "Selina")).toBe("Tausch: „Bad putzen“ von Nico an Selina.");
    expect(tauschStatusText("abgeschlossen")).toBe("Getauscht");
    expect(tauschStatusText("wartetAufGeber", "Nico")).toBe("Wartet auf Nico");
  });
});
