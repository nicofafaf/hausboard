import { describe, expect, it } from "vitest";
import { addDays } from "../date";
import {
  applyMuellExceptions,
  buildLegacySchedules,
  expandMuell,
} from "./eineQuelle";
import { buildMuellKarte, type MuellRhythmusAngabe, type MuellTermin } from "./karte";
import { buildWasteView, wastePickupsBetween } from "../haushalt/waste";

const DAY = "2026-12-27";

describe("eine Müllquelle", () => {
  it("zeigt einen eingetragenen Termin in Müllkarte und alter Sicht am selben Tag", () => {
    const appointments: MuellTermin[] = [{ kind: "papier", date: "2026-12-29" }];
    const cycles: MuellRhythmusAngabe[] = [];

    const karte = buildMuellKarte({ appointments, cycles, dayKey: DAY });
    const legacy = buildLegacySchedules({ appointments, cycles, dayKey: DAY });
    const view = buildWasteView(legacy, DAY);

    expect(karte.next?.date).toBe("2026-12-29");
    expect(karte.next?.kinds.map((kind) => kind.kind)).toEqual(["papier"]);
    expect(view.next?.date).toBe("2026-12-29");
    expect(view.next?.kind).toBe("papier");
  });

  it("mischt Rhythmus und Einzeltermin ohne Doppel", () => {
    const appointments: MuellTermin[] = [
      { kind: "rest", date: "2026-12-30" },
      { kind: "rest", date: "2027-01-02" },
    ];
    const cycles: MuellRhythmusAngabe[] = [{ kind: "rest", rhythm: "weekly", startOn: "2026-12-23" }];

    const karte = buildMuellKarte({ appointments, cycles, dayKey: DAY });
    const legacy = buildLegacySchedules({ appointments, cycles, dayKey: DAY });
    const view = buildWasteView(legacy, DAY);

    const karteDates = karte.entries.map((entry) => entry.date);
    const legacyDates = view.entries.find((entry) => entry.kind === "rest")?.upcoming.map((pickup) => pickup.date);
    expect(karteDates.slice(0, 3)).toEqual(["2026-12-30", "2027-01-02", "2027-01-06"]);
    expect(legacyDates?.slice(0, 3)).toEqual(["2026-12-30", "2027-01-02", "2027-01-06"]);
  });

  it("wendet Ausnahmen in beiden Sichten gleich an", () => {
    const appointments: MuellTermin[] = [
      { kind: "papier", date: "2026-12-29" },
      { kind: "bio", date: "2026-12-30" },
    ];
    const exceptions = [
      { kind: "papier" as const, date: "2026-12-29", movedTo: "2026-12-31" },
      { kind: "bio" as const, date: "2026-12-30", movedTo: null },
    ];

    const expanded = expandMuell({ appointments, cycles: [], exceptions, dayKey: DAY });
    const karte = buildMuellKarte({ appointments: expanded, cycles: [], dayKey: DAY });
    const legacy = buildLegacySchedules({ appointments, cycles: [], dayKey: DAY });
    const pickups = wastePickupsBetween(legacy, DAY, addDays(DAY, 14), DAY, [], exceptions);

    expect(karte.entries.map((entry) => `${entry.date}:${entry.kinds.map((k) => k.kind).join("+")}`)).toEqual([
      "2026-12-31:papier",
    ]);
    expect(pickups.map((pickup) => `${pickup.date}:${pickup.kind}`)).toEqual(["2026-12-31:papier"]);
  });

  it("lässt eine verschobene Tonne auf einen bestehenden Tag nur einmal erscheinen", () => {
    const result = applyMuellExceptions(
      [
        { kind: "rest", date: "2026-12-28" },
        { kind: "rest", date: "2026-12-29" },
      ],
      [{ kind: "rest", date: "2026-12-28", movedTo: "2026-12-29" }],
    );
    expect(result).toEqual([{ kind: "rest", date: "2026-12-29" }]);
  });

  it("erzeugt für unbekannte Arten oder leere Daten keine Termine", () => {
    const legacy = buildLegacySchedules({
      appointments: [{ kind: "schadstoff" as never, date: "2026-12-29" }],
      cycles: [],
      dayKey: DAY,
    });
    expect(legacy).toEqual([]);
    expect(expandMuell({ appointments: [], cycles: [], dayKey: DAY })).toEqual([]);
  });
});
