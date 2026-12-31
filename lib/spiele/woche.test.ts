import { describe, expect, it } from "vitest";
import { spielwocheFuer, spielwocheZielId, type SpielwocheZielId } from "./woche";
import type { ChronikEintrag, SpielArt } from "./chronik";

function eintrag(game: SpielArt, playedAt: string, extras: Partial<ChronikEintrag> & { album?: string[] } = {}): ChronikEintrag {
  const { album, ...rest } = extras;
  return {
    game,
    ref: `${game}:${playedAt}`,
    playedAt: new Date(`${playedAt}T18:00:00+01:00`),
    durationSec: 900,
    winnerName: "Nico",
    result: "Partie beendet",
    participants: [
      { personId: "nico", name: "Nico", score: 10, rolle: null },
      { personId: "selina", name: "Selina", score: 8, rolle: null },
    ],
    summary: album ? { album: album.map((gameId) => ({ gameId, playerIds: ["p:nico"] })) } : null,
    ...rest,
  };
}

/** Eine Woche mit passendem Ziel, damit der Test feste Daten nutzt. */
function wocheMitZiel(zielId: SpielwocheZielId): Date {
  // 2026-12-31 ist ein Donnerstag in ISO-Woche 53; die Ziele wechseln je Woche.
  for (let tag = 0; tag < 28; tag += 1) {
    const d = new Date(Date.UTC(2026, 11, 1 + tag, 12, 0, 0));
    if (spielwocheZielId(d) === zielId) return d;
  }
  throw new Error(`Kein Tag für Ziel ${zielId}`);
}

describe("Spielwoche (M4)", () => {
  it("wählt je ISO-Woche ein festes Ziel, das am Montag wechselt", () => {
    // Montag 28.12.2026 und Donnerstag 31.12.2026 liegen in derselben Woche.
    expect(spielwocheZielId(new Date("2026-12-28T10:00:00+01:00"))).toBe(
      spielwocheZielId(new Date("2026-12-31T20:00:00+01:00")),
    );
    const gesehen = new Set<SpielwocheZielId>();
    for (let i = 0; i < 4; i += 1) {
      gesehen.add(spielwocheZielId(new Date(Date.UTC(2026, 11, 7 + i * 7, 12, 0, 0))));
    }
    expect(gesehen.size).toBe(4);
  });

  it("zählt nur Chronik-Einträge der laufenden Woche (zwei Partien)", () => {
    const at = wocheMitZiel("zwei-partien");
    const tag = at.toISOString().slice(0, 10);
    const vorwoche = new Date(at.getTime() - 7 * 24 * 3600_000).toISOString().slice(0, 10);
    const leer = spielwocheFuer(at, []);
    expect(leer).toMatchObject({ zielId: "zwei-partien", stand: 0, ziel: 2, anzeige: "0 von 2", erfuellt: false });

    const eins = spielwocheFuer(at, [eintrag("activity", tag), eintrag("activity", vorwoche)]);
    expect(eins).toMatchObject({ stand: 1, ziel: 2, anzeige: "1 von 2", erfuellt: false });

    const zwei = spielwocheFuer(at, [eintrag("activity", tag), eintrag("kopfgeld", tag), eintrag("activity", tag)]);
    expect(zwei).toMatchObject({ stand: 2, anzeige: "2 von 2", erfuellt: true });
  });

  it("zählt eine Partie mit mindestens vier Personen als erfüllt", () => {
    const at = wocheMitZiel("vier-personen");
    const tag = at.toISOString().slice(0, 10);
    const zuDritt = eintrag("familieparty", tag);
    expect(spielwocheFuer(at, [zuDritt])).toMatchObject({ stand: 0, ziel: 1, anzeige: "0 von 1", erfuellt: false });
    const zuViert: ChronikEintrag = {
      ...zuDritt,
      participants: ["nico", "selina", "lukas", "clara"].map((personId) => ({ personId, name: personId, score: 1, rolle: null })),
    };
    expect(spielwocheFuer(at, [zuViert])).toMatchObject({ stand: 1, ziel: 1, anzeige: "1 von 1", erfuellt: true });
  });

  it("zählt verschiedene Spiele und neue Karten aus dem Album der Chronik", () => {
    const atSpiele = wocheMitZiel("drei-spiele");
    const tagSpiele = atSpiele.toISOString().slice(0, 10);
    const zwei = spielwocheFuer(atSpiele, [
      eintrag("activity", tagSpiele),
      eintrag("activity", tagSpiele),
      eintrag("kopfgeld", tagSpiele),
    ]);
    expect(zwei).toMatchObject({ zielId: "drei-spiele", stand: 2, ziel: 3, anzeige: "2 von 3", erfuellt: false });
    const drei = spielwocheFuer(atSpiele, [
      eintrag("activity", tagSpiele),
      eintrag("kopfgeld", tagSpiele),
      eintrag("nullstunde", tagSpiele),
      eintrag("schwarzmarkt", tagSpiele),
    ]);
    expect(drei).toMatchObject({ stand: 3, anzeige: "3 von 3", erfuellt: true });

    const atKarten = wocheMitZiel("zwei-karten");
    const tagKarten = atKarten.toISOString().slice(0, 10);
    const eineKarte = spielwocheFuer(atKarten, [eintrag("familieparty", tagKarten, { album: ["karte-01"] })]);
    expect(eineKarte).toMatchObject({ zielId: "zwei-karten", stand: 1, ziel: 2, anzeige: "1 von 2", erfuellt: false });
    const zweiKarten = spielwocheFuer(atKarten, [
      eintrag("familieparty", tagKarten, { album: ["karte-01", "karte-02"] }),
      eintrag("familieparty", tagKarten, { album: ["karte-02"] }),
    ]);
    expect(zweiKarten).toMatchObject({ stand: 2, anzeige: "2 von 2", erfuellt: true });
  });

  it("kein Text nennt eine Restzeit, ein Ablaufdatum oder eine Frist", () => {
    const verboten = /\bnoch\b|\bläuft ab\b|\bablauf\b|restzeit|stunden|minuten|sekunden|\btage?\b|\bin \d+\b|\d+:\d{2}/i;
    for (const zielId of ["vier-personen", "zwei-partien", "drei-spiele", "zwei-karten"] as const) {
      const at = wocheMitZiel(zielId);
      const f = spielwocheFuer(at, []);
      expect(f.zielText).not.toMatch(verboten);
      expect(f.kurz).not.toMatch(verboten);
      expect(f.anzeige).toBe(`0 von ${f.ziel}`);
      expect(f.anzeige).not.toMatch(verboten);
      expect(f.weekKey).toMatch(/^\d{4}-W\d{2}$/);
    }
  });
});
