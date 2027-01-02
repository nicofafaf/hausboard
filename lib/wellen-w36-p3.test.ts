import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { resumeFortschrittText } from "../scripts/lib/w9p2-offline.mjs";

describe("W36 P3: w9-p2 Fortsetzung end-to-end", () => {
  it("formatiert den Resume-Fortschritt kompakt fuer Konsole und Bericht", () => {
    expect(
      resumeFortschrittText({
        aktiv: true,
        skip: ["A"],
        offen: ["B"],
        uebernommen: { online: 19, offline: 19 },
        gerannt: ["B:online", "B:offline"],
        erfolgreich: true,
      }),
    ).toBe("Fortsetzen: aktiv, uebersprungen A, offen B, uebernommen 19/19, gefahren B:online,B:offline, erfolgreich.");
    expect(resumeFortschrittText({ aktiv: true, skip: [], offen: ["A", "B"], uebernommen: { online: 0, offline: 0 }, gerannt: [] })).toBe(
      "Fortsetzen: aktiv, uebersprungen -, offen A,B, uebernommen 0/0, gefahren -.",
    );
    expect(resumeFortschrittText(null)).toContain("kein verschobener Zwischenstand");
  });
});
