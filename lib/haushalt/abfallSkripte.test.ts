/**
 * Die Abfall-Skripte laufen im Container auch ohne tsx und ohne Quellcode.
 * Diese Tests prüfen die reine Rechenlogik und den Abruf gegen einen
 * gemockten fetch – ohne Datenbank und ohne echtes Netz.
 */
import { describe, expect, it } from "vitest";

// @ts-expect-error Die Skripte sind bewusst .mjs (Laufzeit-Image ohne tsx).
import { firstActiveDate, kindForArt, mergeTerms, normalizeTerms, parseArgs as parseImportArgs } from "../../scripts/abfall-import.mjs";
// @ts-expect-error Die Skripte sind bewusst .mjs (Laufzeit-Image ohne tsx).
import { fetchTermine, parseArgs as parseFetchArgs, pickByName, pickHouseNumber, resolveConfig, toDocument } from "../../scripts/abfall-holen.mjs";

interface Term {
  date: string;
  active: boolean;
}

interface MergeResult {
  terms: Term[];
  neu: number;
  aktualisiert: number;
  inaktiv: number;
}

interface ImportModule {
  kindForArt: (art: string) => string | null;
  normalizeTerms: (termine: { datum: string; art: string }[]) => {
    byKind: Map<string, string[]>;
    unbekannt: string[];
  };
  mergeTerms: (existing: Term[], incoming: string[]) => MergeResult;
  firstActiveDate: (terms: Term[]) => string | null;
  parseArgs: (argv: string[]) => { datei: string; help: boolean };
}

const imp = {
  kindForArt,
  normalizeTerms,
  mergeTerms,
  firstActiveDate,
  parseArgs: parseImportArgs,
} as unknown as ImportModule;

describe("Abfall-Import: Müllarten", () => {
  it("ordnet die fünf Arten der Quelle zu", () => {
    expect(imp.kindForArt("Bioabfall")).toBe("bio");
    expect(imp.kindForArt("Restabfall")).toBe("rest");
    expect(imp.kindForArt("Gelbe Tonne")).toBe("gelb");
    expect(imp.kindForArt("Papiertonne")).toBe("papier");
    expect(imp.kindForArt("Schadstoffe")).toBe("schadstoff");
    expect(imp.kindForArt("  Bioabfall ")).toBe("bio");
  });

  it("überspringt unbekannte Arten, statt zu raten", () => {
    expect(imp.kindForArt("Sperrmüll")).toBeNull();
    expect(imp.kindForArt("")).toBeNull();
  });
});

describe("Abfall-Import: Duplikate", () => {
  it("fasst gleiches Datum und gleiche Art zu einem Termin zusammen", () => {
    const { byKind, unbekannt } = imp.normalizeTerms([
      { datum: "2027-03-06", art: "Schadstoffe" },
      { datum: "2027-03-06", art: "Schadstoffe" },
      { datum: "2027-03-11", art: "Bioabfall" },
      { datum: "2027-03-11", art: "Sperrmüll" },
    ]);

    expect(byKind.get("schadstoff")).toEqual(["2027-03-06"]);
    expect(byKind.get("bio")).toEqual(["2027-03-11"]);
    expect(unbekannt).toEqual(["Sperrmüll"]);
  });

  it("sortiert die Termine einer Art aufsteigend", () => {
    const { byKind } = imp.normalizeTerms([
      { datum: "2027-05-07", art: "Papiertonne" },
      { datum: "2026-12-17", art: "Papiertonne" },
      { datum: "2027-01-14", art: "Papiertonne" },
    ]);

    expect(byKind.get("papier")).toEqual(["2026-12-17", "2027-01-14", "2027-05-07"]);
  });

  it("ignoriert kaputte Datumsangaben", () => {
    const { byKind } = imp.normalizeTerms([
      { datum: "14.01.2027", art: "Bioabfall" },
      { datum: "2027-01-14", art: "Bioabfall" },
    ]);

    expect(byKind.get("bio")).toEqual(["2027-01-14"]);
  });
});

describe("Abfall-Import: Zusammenführen", () => {
  const existing: Term[] = [
    { date: "2027-01-14", active: true },
    { date: "2027-01-21", active: true },
    { date: "2027-02-04", active: false },
  ];

  it("zählt neue Termine als neu", () => {
    const result = imp.mergeTerms(existing, ["2027-01-14", "2027-01-21", "2027-01-28"]);
    expect(result.neu).toBe(1);
    expect(result.aktualisiert).toBe(0);
    expect(result.inaktiv).toBe(0);
    expect(result.terms.find((term) => term.date === "2027-01-28")).toEqual({
      date: "2027-01-28",
      active: true,
    });
  });

  it("markiert entfallene Termine als inaktiv, statt sie zu löschen", () => {
    const result = imp.mergeTerms(existing, ["2027-01-14", "2027-02-04"]);
    expect(result.inaktiv).toBe(1);
    expect(result.terms.find((term) => term.date === "2027-01-21")).toEqual({
      date: "2027-01-21",
      active: false,
    });
    expect(result.terms).toHaveLength(3);
  });

  it("aktiviert einen Termin wieder, der zurückkommt", () => {
    const result = imp.mergeTerms(existing, ["2027-01-14", "2027-01-21", "2027-02-04"]);
    expect(result.aktualisiert).toBe(1);
    expect(result.neu).toBe(0);
    expect(result.terms.find((term) => term.date === "2027-02-04")?.active).toBe(true);
  });

  it("zählt unveränderte Termine nicht", () => {
    const result = imp.mergeTerms(existing, ["2027-01-14", "2027-01-21"]);
    expect(result).toMatchObject({ neu: 0, aktualisiert: 0, inaktiv: 0 });
    expect(result.terms).toEqual(existing);
  });

  it("ist idempotent: zweimal derselbe Import ändert nichts mehr", () => {
    const incoming = ["2027-01-14", "2027-01-28", "2027-02-04"];
    const first = imp.mergeTerms([], incoming);
    expect(first).toMatchObject({ neu: 3, aktualisiert: 0, inaktiv: 0 });

    const second = imp.mergeTerms(first.terms, incoming);
    expect(second).toMatchObject({ neu: 0, aktualisiert: 0, inaktiv: 0 });
    expect(second.terms).toEqual(first.terms);
  });

  it("lässt einen zweiten Lauf auch nach einem entfallenen Termin unverändert", () => {
    const first = imp.mergeTerms([{ date: "2027-01-21", active: true }], ["2027-01-14"]);
    expect(first).toMatchObject({ neu: 1, inaktiv: 1 });

    const second = imp.mergeTerms(first.terms, ["2027-01-14"]);
    expect(second).toMatchObject({ neu: 0, aktualisiert: 0, inaktiv: 0 });
    expect(second.terms).toEqual(first.terms);
  });

  it("nennt das früheste aktive Datum", () => {
    expect(
      imp.firstActiveDate([
        { date: "2026-12-11", active: false },
        { date: "2027-01-14", active: true },
        { date: "2026-12-29", active: true },
      ]),
    ).toBe("2026-12-29");
    expect(imp.firstActiveDate([{ date: "2026-12-11", active: false }])).toBeNull();
  });
});

describe("Abfall-Import: Argumente", () => {
  it("liest --datei und --help", () => {
    expect(imp.parseArgs([])).toMatchObject({ help: false });
    expect(imp.parseArgs(["--datei", "data/x.json"]).datei).toBe("data/x.json");
    expect(imp.parseArgs(["--datei=data/y.json"]).datei).toBe("data/y.json");
    expect(imp.parseArgs(["--help"]).help).toBe(true);
  });

  it("weist unbekannte Angaben ab", () => {
    expect(() => imp.parseArgs(["--datum", "2027-01-14"])).toThrow(/Unbekannte Angabe/);
    expect(() => imp.parseArgs(["--datei"])).toThrow(/fehlt ein Pfad/);
  });
});

describe("Abfall-Abruf: Konfiguration", () => {
  const env = {
    ABFALL_API_KEY: "key",
    ABFALL_ORT: "Neckarsulm",
    ABFALL_STRASSE: "Rathausstraße",
  };

  it("nimmt sinnvolle Vorgaben, wenn nichts gesetzt ist", () => {
    const config = resolveConfig(env);
    expect(config.hausnummer).toBe("Alle Hausnummern");
    expect(config.spanne).toBe(400);
  });

  it("nennt jede fehlende Pflichtvariable", () => {
    expect(() => resolveConfig({})).toThrow(/ABFALL_API_KEY, ABFALL_ORT, ABFALL_STRASSE/);
    expect(() => resolveConfig({ ABFALL_API_KEY: "k" })).toThrow(/ABFALL_ORT/);
  });

  it("wählt Namen tolerant und meldet Mehrdeutigkeit", () => {
    const entries = [
      { id: "1", name: "Neckarsulm" },
      { id: "2", name: "Neckarsulm-Amorbach" },
    ];
    expect(pickByName(entries, "neckarsulm", "Ort").id).toBe("1");
    expect(pickByName(entries, "Amorbach", "Ort").id).toBe("2");
    expect(() => pickByName(entries, "Stuttgart", "Ort")).toThrow(/Kein Ort/);
  });

  it("nimmt „Alle Hausnummern“, wenn die gewünschte fehlt", () => {
    expect(
      pickHouseNumber(
        [
          { id: "1", name: "12" },
          { id: "2", name: "Alle Hausnummern" },
        ],
        "14",
      ).id,
    ).toBe("2");
    expect(pickHouseNumber([{ id: "9", name: "Alle Hausnummern" }], "Alle Hausnummern").id).toBe(
      "9",
    );
  });
});

describe("Abfall-Abruf: Dateistruktur", () => {
  it("dedupliziert und sortiert die Termine", () => {
    const document = toDocument({
      ort: "Neckarsulm",
      strasse: "Rathausstraße",
      stand: "2026-12-07",
      appointments: [
        { date: "2027-01-14", wasteType: { name: "Bioabfall" } },
        { date: "2027-01-14", wasteType: { name: "Bioabfall" } },
        { date: "2026-12-11", wasteType: { name: "Bioabfall" } },
        { date: "2026-12-16", wasteType: { name: "Gelbe Tonne" } },
        { date: "kaputt", wasteType: { name: "Restabfall" } },
      ],
    });

    expect(document).toMatchObject({
      ort: "Neckarsulm",
      strasse: "Rathausstraße",
      stand: "2026-12-07",
    });
    expect(document.termine).toEqual([
      { datum: "2026-12-11", art: "Bioabfall" },
      { datum: "2026-12-16", art: "Gelbe Tonne" },
      { datum: "2027-01-14", art: "Bioabfall" },
    ]);
  });
});

describe("Abfall-Abruf: Kette Stadt → Straße → Hausnummer", () => {
  interface Call {
    query: string;
    variables: Record<string, unknown>;
  }

  function mockFetch(calls: Call[], overrides: { city?: unknown } = {}) {
    return async (url: string, init?: { body?: string }) => {
      if (String(url).startsWith("https://api.abfall.io")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ apiKey: "gql-key", settings: { PUB_ABFALLTYPEN: [] } }),
        };
      }

      const body = JSON.parse(init?.body ?? "{}") as { query: string; variables: Record<string, unknown> };
      calls.push({ query: body.query, variables: body.variables });

      const reply = (data: unknown) => ({ ok: true, status: 200, json: async () => ({ data }) });

      if (body.query.includes("cities(")) {
        return reply({
          cities: [
            overrides.city ?? {
              id: "city-1",
              name: "Neckarsulm",
              idHouseNumber: null,
              districtsCount: 1,
              appointmentsSupported: true,
            },
          ],
        });
      }
      if (body.query.includes("districts")) {
        return reply({ city: { districts: [{ id: "district-1", name: "Neckarsulm", idHouseNumber: null }] } });
      }
      if (body.query.includes("streets")) {
        return reply({
          district: { streets: [{ id: "street-1", name: "Rathausstraße", idHouseNumber: null }] },
        });
      }
      if (body.query.includes("houseNumbers")) {
        return reply({ street: { houseNumbers: [{ id: "hn-1", name: "Alle Hausnummern" }] } });
      }
      // „appointments(“ statt „appointments“, sonst passt auch
      // `appointmentsSupported` aus der Städteabfrage.
      if (body.query.includes("appointments(")) {
        return reply({
          appointments: [
            { date: "2027-01-14", wasteType: { name: "Bioabfall" } },
            { date: "2027-01-14", wasteType: { name: "Gelbe Tonne" } },
          ],
        });
      }
      return reply({});
    };
  }

  const env = {
    ABFALL_API_KEY: "service-key",
    ABFALL_ORT: "Neckarsulm",
    ABFALL_STRASSE: "Rathausstraße",
  };

  it("läuft die ganze Kette und liefert die Dateistruktur", async () => {
    const calls: Call[] = [];
    const document = await fetchTermine({
      env,
      fetchImpl: mockFetch(calls) as unknown as typeof fetch,
      heute: new Date("2026-12-07T12:00:00Z"),
    });

    expect(document.ort).toBe("Neckarsulm");
    expect(document.strasse).toBe("Rathausstraße");
    expect(document.stand).toBe("2026-12-07");
    expect(document.termine).toEqual([
      { datum: "2027-01-14", art: "Bioabfall" },
      { datum: "2027-01-14", art: "Gelbe Tonne" },
    ]);

    const appointments = calls.find((call) => call.query.includes("appointments("));
    expect(appointments?.variables).toMatchObject({
      idHouseNumber: "hn-1",
      dateMin: "2026-12-07",
      dateMax: "2028-01-11",
      showInactive: false,
    });
  });

  it("ist mit fertiger Hausnummer in der Stadt direkt fertig", async () => {
    const calls: Call[] = [];
    const document = await fetchTermine({
      env,
      fetchImpl: mockFetch(calls, {
        city: {
          id: "city-2",
          name: "Neckarsulm",
          idHouseNumber: "hn-direkt",
          districtsCount: 0,
          appointmentsSupported: true,
        },
      }) as unknown as typeof fetch,
      heute: new Date("2026-12-07T12:00:00Z"),
    });

    expect(document.termine).toHaveLength(2);
    expect(calls.some((call) => call.query.includes("streets"))).toBe(false);
    expect(calls.find((call) => call.query.includes("appointments("))?.variables.idHouseNumber).toBe(
      "hn-direkt",
    );
  });

  it("scheitert mit klarer Meldung, wenn die Straße fehlt", async () => {
    const calls: Call[] = [];
    await expect(
      fetchTermine({
        env: { ...env, ABFALL_STRASSE: "Gartenweg" },
        fetchImpl: mockFetch(calls) as unknown as typeof fetch,
        heute: new Date("2026-12-07T12:00:00Z"),
      }),
    ).rejects.toThrow(/Keine Straße „Gartenweg“/);
  });

  it("liest --datei auch für die Ausgabedatei", () => {
    const args = parseFetchArgs(["--datei", "data/abfall-test.json"]);
    expect(args.datei).toBe("data/abfall-test.json");
    expect(() => parseFetchArgs(["--ort", "Neckarsulm"])).toThrow(/Unbekannte Angabe/);
    expect(parseFetchArgs(["--help"]).help).toBe(true);
  });
});
