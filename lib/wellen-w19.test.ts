import { describe, expect, it } from "vitest";

// W19: Regressionstests fuer die Pruef- und Messhilfen (JS-Module unter scripts/lib).
// @ts-expect-error JS-Modul ohne Typdeklaration
import { klassifiziereLauf, teileLast } from "../scripts/lib/lastmessung.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { createSwWarteschlange } from "../scripts/lib/sw-warteschlange.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { normalisiereJson } from "../scripts/lib/nacht-normalisierung.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { pruefeStartzeiten } from "../scripts/lib/startzeiten-regeln.mjs";

describe("W19 P1: Lastaufteilung", () => {
  it("trennt eigene Burnerlast von Fremdlast", () => {
    expect(teileLast(16.4, 4)).toMatchObject({ gesamt: 16.4, eigen: 4, fremd: 12.4, art: "gemischt" });
    expect(teileLast(15.2, 16)).toMatchObject({ eigen: 15.2, fremd: 0, art: "eigen" });
    expect(teileLast(17.5, 0)).toMatchObject({ eigen: 0, fremd: 17.5, art: "fremd" });
    expect(teileLast(6.0, 0)).toMatchObject({ art: "lastarm" });
    expect(klassifiziereLauf(15.3, 17.1, 16, 16)).toBe("eigen");
    expect(klassifiziereLauf(16.2, 15.8, 0, 0)).toBe("fremd");
  });
});

describe("W19 P2: JSON-Normalisierung Nachtbeleg", () => {
  it("ignoriert Messfelder in Seitenzeiten und Startzeiten", () => {
    const a = {
      scanDauerS: 90,
      statistik: { summe: 100, mittel: 5, median: 4, p90: 9 },
      summeKategorien: { nav: 50, screenshot: 10 },
      seiten: [
        { route: "/b", art: "admin", nav: 10, gesamt: 20, wiederholt: false },
        { route: "/a", art: "tv", nav: 30, gesamt: 40, wiederholt: true },
      ],
    };
    const b = {
      scanDauerS: 120,
      statistik: { summe: 200, mittel: 9, median: 8, p90: 15 },
      summeKategorien: { nav: 80, screenshot: 30 },
      seiten: [
        { route: "/a", art: "tv", nav: 55, gesamt: 70, wiederholt: true },
        { route: "/b", art: "admin", nav: 25, gesamt: 35, wiederholt: false },
      ],
    };
    expect(normalisiereJson("screenshots/w10/w10-p1-seitenzeiten.json", a)).toEqual(
      normalisiereJson("screenshots/w10/w10-p1-seitenzeiten.json", b),
    );
    const startA = { eintraege: { "w5-p1": { mittelMs: 1000, mittelMsNormiert: 50, normiertMs: 52, letzterMs: 1040, last: 20, laeufe: 3 } } };
    const startB = { eintraege: { "w5-p1": { mittelMs: 1500, mittelMsNormiert: 80, normiertMs: 90, letzterMs: 1800, last: 20, laeufe: 4 } } };
    expect(normalisiereJson("screenshots/wellen/startzeiten.json", startA)).toEqual(
      normalisiereJson("screenshots/wellen/startzeiten.json", startB),
    );
  });
  it("erkennt echte Aenderungen an Route oder Pruefaussage", () => {
    const a = { seiten: [{ route: "/a", art: "admin", nav: 10 }] };
    const b = { seiten: [{ route: "/c", art: "admin", nav: 10 }] };
    expect(normalisiereJson("screenshots/w10/w10-p1-seitenzeiten.json", a)).not.toEqual(
      normalisiereJson("screenshots/w10/w10-p1-seitenzeiten.json", b),
    );
    const ok = { results: [{ name: "x", status: "OK", ms: 10 }] };
    const rot = { results: [{ name: "x", status: "ROT", ms: 12 }] };
    expect(normalisiereJson("screenshots/w8/p4-ergebnis.json", ok)).not.toEqual(
      normalisiereJson("screenshots/w8/p4-ergebnis.json", rot),
    );
  });
});

describe("W19 P3: SW-Warteschlange mit Lease und totem Halter", () => {
  it("gibt die Warteschlange nach Lease-Ablauf frei", () => {
    let jetzt = 0;
    const q = createSwWarteschlange({ leaseMs: 1000, now: () => jetzt, istPidLebendig: () => true });
    const antworten: string[] = [];
    expect(q.erwerben("a", 111, (s: number) => antworten.push(`a:${s}`))).toBe("erteilt");
    expect(q.erwerben("b", 222, (s: number) => antworten.push(`b:${s}`))).toBe("wartet");
    jetzt = 1200;
    q.pruefe();
    expect(antworten).toEqual(["a:200", "b:200"]);
    expect(q.status().besetzt).toBe("b");
  });
  it("bricht bei totem Halter sofort ab", () => {
    let jetzt = 0;
    const q = createSwWarteschlange({ leaseMs: 60000, now: () => jetzt, istPidLebendig: (pid: number) => pid !== 111 });
    const antworten: string[] = [];
    q.erwerben("a", 111, (s: number) => antworten.push(`a:${s}`));
    expect(q.erwerben("b", 222, (s: number) => antworten.push(`b:${s}`))).toBe("erteilt");
    expect(antworten).toEqual(["a:200", "b:200"]);
    expect(q.status().besetzt).toBe("b");
  });
  it("verlaengert die Lease per Heartbeat", () => {
    let jetzt = 0;
    const q = createSwWarteschlange({ leaseMs: 1000, now: () => jetzt, istPidLebendig: () => true });
    const antworten: string[] = [];
    q.erwerben("a", 111, (s: number) => antworten.push(`a:${s}`));
    q.erwerben("b", 222, (s: number) => antworten.push(`b:${s}`));
    jetzt = 900;
    expect(q.verlaengern("a", 111)).toBe(true);
    jetzt = 1500;
    q.pruefe();
    expect(antworten).toEqual(["a:200"]);
    expect(q.status().besetzt).toBe("a");
    jetzt = 2000;
    q.pruefe();
    expect(antworten).toEqual(["a:200", "b:200"]);
  });
});

describe("W19 P5: Schwellen fuer startzeiten.json", () => {
  it("akzeptiert gueltige Eintraege und meldet Abweichungen", () => {
    const gut = {
      eintraege: {
        "w5-p1": { mittelMs: 5000, mittelMsNormiert: 300, letzterMs: 4800, normiertMs: 300, last: 16, lastVorher: 16, lastNachher: 16, laeufe: 5, lastEigen: 4, lastFremd: 12, lastArt: "gemischt" },
        "w6-p1": { mittelMs: 3000, mittelMsNormiert: 180, letzterMs: 3200, normiertMs: 200, last: 16, lastVorher: 16, lastNachher: 16, laeufe: 5, lastEigen: 4, lastFremd: 12, lastArt: "gemischt" },
      },
    };
    expect(pruefeStartzeiten(gut).ok).toBe(true);
    const schlecht = { eintraege: { "w5-p1": { mittelMs: 5000, mittelMsNormiert: 300, letzterMs: 4800, normiertMs: 999, last: 16, lastVorher: 16, lastNachher: 16, laeufe: 5, lastEigen: 4, lastFremd: 12, lastArt: "gemischt" } } };
    expect(pruefeStartzeiten(schlecht).ok).toBe(false);
  });
});
