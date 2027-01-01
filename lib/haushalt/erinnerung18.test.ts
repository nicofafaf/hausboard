import { describe, expect, it } from "vitest";
import {
  ERINNERUNG_MINUTE,
  erinnerungDraft,
  erinnerungErlaubt,
  erinnerungFaellig,
  erinnerungPushText,
  erinnerungSchluessel,
  istErinnerungZeit,
  offeneAufgabenDesTages,
} from "./erinnerung18";

describe("W5 Erinnerung 18 Uhr", () => {
  it("trifft nur das Fenster ab 18:00", () => {
    expect(ERINNERUNG_MINUTE).toBe(18 * 60);
    expect(istErinnerungZeit(17 * 60 + 59)).toBe(false);
    expect(istErinnerungZeit(18 * 60)).toBe(true);
    expect(istErinnerungZeit(18 * 60 + 9)).toBe(true);
    expect(istErinnerungZeit(18 * 60 + 10)).toBe(false);
  });

  it("ist je Person abschaltbar und ohne Eintrag an", () => {
    expect(erinnerungErlaubt(null)).toBe(true);
    expect(erinnerungErlaubt({})).toBe(true);
    expect(erinnerungErlaubt({ erinnerung18: true })).toBe(true);
    expect(erinnerungErlaubt({ erinnerung18: false })).toBe(false);
  });

  it("ist nur fällig, wenn erlaubt, im Fenster und noch nicht gesendet", () => {
    expect(erinnerungFaellig({ erinnerung18: true }, 18 * 60, false)).toBe(true);
    expect(erinnerungFaellig({ erinnerung18: false }, 18 * 60, false)).toBe(false);
    expect(erinnerungFaellig({ erinnerung18: true }, 18 * 60, true)).toBe(false);
    expect(erinnerungFaellig({ erinnerung18: true }, 17 * 60, false)).toBe(false);
  });

  it("vergibt einen Schlüssel je Tag und Person", () => {
    expect(erinnerungSchluessel("2026-12-22", "nico")).toBe("erinnerung18:2026-12-22:nico");
    expect(erinnerungSchluessel("2026-12-22", "nico")).not.toBe(erinnerungSchluessel("2026-12-23", "nico"));
  });

  it("zählt nur offene Aufgaben des Tages", () => {
    expect(
      offeneAufgabenDesTages([
        { title: "Bad putzen" },
        { title: "Müll rausbringen", completedInPeriod: false },
        { title: "Küche wischen", completedInPeriod: true },
        { title: "   " },
      ]),
    ).toEqual(["Bad putzen", "Müll rausbringen"]);
  });

  it("formt einen kurzen Text und schweigt bei nichts offen", () => {
    expect(erinnerungPushText(["Bad putzen"])).toBe("Noch 1 Aufgabe offen: Bad putzen.");
    expect(erinnerungPushText(["Bad putzen", "Müll rausbringen"])).toBe(
      "Noch 2 Aufgaben offen: Bad putzen, Müll rausbringen.",
    );
    expect(erinnerungPushText(["A", "B", "C", "D"])).toBe("Noch 4 Aufgaben offen: A, B +2 weitere.");
    expect(erinnerungPushText(["  "])).toBeNull();
  });

  it("baut die Nachricht mit Tag und Ziel", () => {
    const draft = erinnerungDraft(["Bad putzen", "Müll rausbringen"], "2026-12-22");
    expect(draft).toMatchObject({
      kind: "tasks",
      title: "HausBoard",
      body: "Noch 2 Aufgaben offen: Bad putzen, Müll rausbringen.",
      tag: "hb-erinnerung18-2026-12-22",
      url: "/meine",
    });
    expect(erinnerungDraft([], "2026-12-22")).toBeNull();
  });
});
