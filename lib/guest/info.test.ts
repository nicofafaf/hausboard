import { describe, expect, it } from "vitest";
import {
  DEFAULT_GUEST_INFO,
  guestInfoLines,
  parseGuestInfo,
  serializeGuestInfo,
} from "./info";

describe("Haus-Info für Gäste", () => {
  it("liest leere und kaputte Werte als leere Stichpunkte", () => {
    expect(parseGuestInfo(null)).toEqual(DEFAULT_GUEST_INFO);
    expect(parseGuestInfo("{kaputt")).toEqual(DEFAULT_GUEST_INFO);
  });

  it("speichert und liest die fünf Stichpunkte", () => {
    const info = {
      wifi: "hausboard",
      bath: "unten links",
      meals: "18:30",
      shoes: "im Flur",
      tv: "Fernbedienung am Tisch",
    };
    expect(parseGuestInfo(serializeGuestInfo(info))).toEqual(info);
  });

  it("zeigt nur gefüllte Zeilen", () => {
    expect(
      guestInfoLines({ ...DEFAULT_GUEST_INFO, wifi: "hausboard", meals: "18:30" }),
    ).toEqual([
      { label: "WLAN", value: "hausboard" },
      { label: "Essenszeiten", value: "18:30" },
    ]);
  });
});
