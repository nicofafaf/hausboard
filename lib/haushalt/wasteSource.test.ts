import { describe, expect, it } from "vitest";
import { fetchWasteSource, toTerms, wasteSourceConfig } from "./wasteSource";

describe("wasteSource", () => {
  it("nutzt die feste Adresse des Haushalts, wenn keine Umgebung gesetzt ist", () => {
    const config = wasteSourceConfig({});
    expect(config.city).toBe("Neckarsulm");
    expect(config.street).toBe("Rathausstraße");
    expect(config.houseNumber).toBe("39/1");
    expect(config.horizonDays).toBeGreaterThan(300);
    expect(config.key.length).toBeGreaterThan(20);
  });

  it("übernimmt gesetzte Umgebung und ignoriert eine kaputte Vorlaufzahl", () => {
    const config = wasteSourceConfig({
      ABFALL_ORT: "Neckarsulm",
      ABFALL_STRASSE: "Rathausstraße",
      ABFALL_HAUSNUMMER: "39/1",
      ABFALL_VORLAUF_TAGE: "kaputt",
    });
    expect(config.horizonDays).toBe(400);
  });

  it("macht aus den Quellterminen je Müllart eine Liste ohne Doppel", () => {
    const { groups, countByKind, total } = toTerms([
      { date: "2027-01-14", wasteType: { name: "Bioabfall" } },
      { date: "2026-12-16", wasteType: { name: "Gelbe Tonne" } },
      { date: "2027-01-14", wasteType: { name: "Bioabfall" } },
      { date: "2026-12-17", wasteType: { name: "Papiertonne" } },
      { date: "unbekannt", wasteType: { name: "Restabfall" } },
      { date: "2026-12-18", wasteType: { name: "Unbekannte Art" } },
      { date: "2026-12-18", wasteType: { name: "Restabfall" } },
    ]);

    expect(total).toBe(4);
    expect(countByKind).toEqual({ bio: 1, gelb: 1, papier: 1, rest: 1 });
    expect(groups.find((group) => group.kind === "bio")?.terms).toEqual([
      { date: "2027-01-14", active: true },
    ]);
    expect(groups.find((group) => group.kind === "rest")?.terms).toEqual([
      { date: "2026-12-18", active: true },
    ]);
  });

  it("liefert für eine leere Antwort eine leere Liste", () => {
    expect(toTerms([])).toEqual({ groups: [], countByKind: {}, total: 0 });
  });

  it("sagt ruhig, wenn die Quelle nicht antwortet", async () => {
    const fetchImpl = (async () => new Response("kaputt", { status: 503 })) as unknown as typeof fetch;
    await expect(fetchWasteSource({ fetchImpl, today: "2026-12-11" })).rejects.toThrow(
      "HTTP 503",
    );
  });
});
