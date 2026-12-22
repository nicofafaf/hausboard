import { describe, expect, it } from "vitest";
import {
  MUELL_ARTEN,
  buildMuellKarte,
  muellDatesForKind,
  muellHintText,
  muellKindsText,
  muellTermineBetween,
  parseMuellRhythmusForm,
  parseMuellTerminForm,
  type MuellRhythmusAngabe,
  type MuellTermin,
} from "./karte";

const DAY = "2026-12-22"; // Dienstag

describe("Müllkarte", () => {
  it("kennt genau vier Arten mit eigener Farbe und klaren Namen", () => {
    expect(MUELL_ARTEN.map((art) => art.label)).toEqual([
      "Restmüll",
      "Bioabfall",
      "Papier",
      "Gelber Sack",
    ]);
    expect(new Set(MUELL_ARTEN.map((art) => art.tone)).size).toBe(4);
    expect(new Set(MUELL_ARTEN.map((art) => art.kind)).size).toBe(4);
  });

  it("ist ohne Termine ehrlich leer", () => {
    const view = buildMuellKarte({ appointments: [], cycles: [], dayKey: DAY });
    expect(view.configured).toBe(false);
    expect(view.configuredCount).toBe(0);
    expect(view.next).toBeNull();
    expect(view.following).toEqual([]);
    expect(view.entries).toEqual([]);
    expect(view.perKind.every((entry) => entry.next === null)).toBe(true);
    expect(muellHintText(view)).toBe("Keine Termine gepflegt");
  });

  it("zeigt den nächsten Termin groß und danach die folgenden, sortiert", () => {
    const appointments: MuellTermin[] = [
      { kind: "gelb", date: "2026-12-28" },
      { kind: "rest", date: "2026-12-24" },
      { kind: "bio", date: "2026-12-23" },
      { kind: "papier", date: "2026-12-23" },
      { kind: "rest", date: "2026-12-20" }, // vorbei
    ];
    const view = buildMuellKarte({ appointments, cycles: [], dayKey: DAY });
    expect(view.configured).toBe(true);
    expect(view.next?.date).toBe("2026-12-23");
    expect(view.next?.weekday).toBe("Mittwoch");
    expect(view.next?.dateShort).toBe("23.12.");
    expect(view.next?.when).toBe("Morgen");
    expect(view.next?.kinds.map((kind) => kind.short)).toEqual(["Bio", "Papier"]);
    expect(view.following.map((entry) => entry.date)).toEqual(["2026-12-24", "2026-12-28"]);
    expect(view.entries.some((entry) => entry.date === "2026-12-20")).toBe(false);
    expect(muellHintText(view)).toBe("Morgen · Bioabfall + Papier");
  });

  it("rechnet einen Rhythmus aus dem Stichtag vor und lässt Vergangenes weg", () => {
    const cycles: MuellRhythmusAngabe[] = [
      { kind: "bio", rhythm: "every_2_weeks", startOn: "2026-12-01" },
      { kind: "rest", rhythm: "weekly", startOn: "2026-12-24" },
    ];
    expect(muellDatesForKind("bio", [], cycles, DAY, "2027-01-31")).toEqual([
      "2026-12-29",
      "2027-01-12",
      "2027-01-26",
    ]);
    expect(muellDatesForKind("rest", [], cycles, DAY, "2027-01-09")).toEqual([
      "2026-12-24",
      "2026-12-31",
      "2027-01-07",
    ]);
    const view = buildMuellKarte({ appointments: [], cycles, dayKey: DAY });
    expect(view.configured).toBe(true);
    expect(view.next?.date).toBe("2026-12-24");
    expect(view.next?.kinds.map((kind) => kind.label)).toEqual(["Restmüll"]);
    expect(view.following[0]).toMatchObject({ date: "2026-12-29", weekday: "Dienstag" });
  });

  it("zählt einen Tag nur einmal, auch wenn Termin und Rhythmus ihn beide nennen", () => {
    const appointments: MuellTermin[] = [{ kind: "gelb", date: "2026-12-29" }];
    const cycles: MuellRhythmusAngabe[] = [
      { kind: "gelb", rhythm: "every_2_weeks", startOn: "2026-12-01" },
    ];
    expect(muellDatesForKind("gelb", appointments, cycles, DAY, "2027-01-31")).toEqual([
      "2026-12-29",
      "2027-01-12",
      "2027-01-26",
    ]);
    const view = buildMuellKarte({ appointments, cycles, dayKey: DAY });
    expect(view.next?.kinds).toHaveLength(1);
    expect(view.next?.date).toBe("2026-12-29");
  });

  it("nennt je Art den nächsten Termin", () => {
    const view = buildMuellKarte({
      appointments: [
        { kind: "rest", date: "2026-12-24" },
        { kind: "papier", date: "2027-01-05" },
      ],
      cycles: [],
      dayKey: DAY,
    });
    const byKind = Object.fromEntries(view.perKind.map((entry) => [entry.info.kind, entry.next]));
    expect(byKind).toEqual({
      rest: "2026-12-24",
      bio: null,
      papier: "2027-01-05",
      gelb: null,
    });
  });

  it("meldet gepflegte, aber nur vergangene Termine ehrlich", () => {
    const view = buildMuellKarte({
      appointments: [{ kind: "rest", date: "2026-12-01" }],
      cycles: [],
      dayKey: DAY,
    });
    expect(view.configured).toBe(true);
    expect(view.next).toBeNull();
    expect(muellHintText(view)).toBe("Keine kommenden Termine");
  });

  it("liefert Termine für ein Wochenfenster, z. B. den Ausblick", () => {
    const view = muellTermineBetween(
      [{ kind: "rest", date: "2026-12-29" }],
      [{ kind: "gelb", rhythm: "weekly", startOn: "2026-12-28" }],
      "2026-12-28",
      "2027-01-03",
      DAY,
    );
    expect(view.map((entry) => entry.date)).toEqual(["2026-12-28", "2026-12-29"]);
    expect(view[1].when).toBe("in 7 Tagen");
    expect(muellKindsText(view[0])).toBe("Gelber Sack");
  });

  it("prüft das Admin-Formular für Termine", () => {
    expect(parseMuellTerminForm({ kind: "rest", date: "2026-12-24" })).toEqual({
      ok: true,
      value: { kind: "rest", date: "2026-12-24" },
    });
    expect(parseMuellTerminForm({ kind: "neon", date: "2026-12-24" }).ok).toBe(false);
    expect(parseMuellTerminForm({ kind: "rest", date: "24.12.2026" }).ok).toBe(false);
    expect(parseMuellTerminForm({ kind: "rest", date: "2026-02-31" }).ok).toBe(false);
  });

  it("prüft das Admin-Formular für den Rhythmus", () => {
    expect(
      parseMuellRhythmusForm({ kind: "bio", rhythm: "every_2_weeks", startOn: "2026-12-01" }),
    ).toEqual({
      ok: true,
      value: { kind: "bio", rhythm: "every_2_weeks", startOn: "2026-12-01" },
    });
    expect(parseMuellRhythmusForm({ kind: "bio", rhythm: "täglich", startOn: "2026-12-01" }).ok).toBe(
      false,
    );
    expect(parseMuellRhythmusForm({ kind: "bio", rhythm: "weekly", startOn: "" }).ok).toBe(false);
  });
});
