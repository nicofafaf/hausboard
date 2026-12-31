import { describe, expect, it } from "vitest";
import { addPlayer, advance, createRoom, pruefeKopfgeld, setSettings, startGame } from "./engine";
import { kopfgeldAnsagen, naechsteKopfgeldAnsage } from "./ansage";
import type { Ereignis } from "./types";

const T = 1_000_000;
const spieler = [
  { id: "p1", name: "Ada" },
  { id: "p2", name: "Bene" },
];

function ev(teil: Partial<Ereignis> & Pick<Ereignis, "folge" | "art">): Ereignis {
  return { bei: T, ...teil };
}

describe("Kopfgeld-Ansagen am TV", () => {
  it("übersetzt gesetzt und erledigt mit wer, auf wen, Betrag und Zeitpunkt", () => {
    const ansagen = kopfgeldAnsagen(
      [
        ev({ folge: 1, art: "START", text: "Der Ring öffnet sich." }),
        ev({ folge: 2, art: "KOPFGELD", spielerId: "p1", zielId: "p1", wert: 2, bei: T + 1000 }),
        ev({ folge: 3, art: "KOPFGELD", spielerId: "p1", wert: 3, bei: T + 2000, text: "Kopfgeld steigt auf 3." }),
        ev({ folge: 4, art: "KOPFGELD_WEG", bei: T + 3000, text: "Das Kopfgeld ruht." }),
        ev({ folge: 5, art: "KOPFGELD_AUSZAHLUNG", spielerId: "p2", zielId: "p1", wert: 3, bei: T + 4000 }),
      ],
      spieler,
    );
    expect(ansagen).toEqual([
      { art: "GESETZT", wer: "Ada", aufWen: "Ada", wert: 2, bei: T + 1000, folge: 2 },
      { art: "ERLEDIGT", wer: "Bene", aufWen: "Ada", wert: 3, bei: T + 4000, folge: 5 },
    ]);
  });

  it("meldet nur Ansagen nach der zuletzt gesehenen Folge", () => {
    const ereignisse = [
      ev({ folge: 2, art: "KOPFGELD", spielerId: "p1", zielId: "p1", wert: 2, bei: T }),
      ev({ folge: 5, art: "KOPFGELD_AUSZAHLUNG", spielerId: "p2", zielId: "p1", wert: 2, bei: T + 10 }),
    ];
    expect(naechsteKopfgeldAnsage(ereignisse, spieler, 5)).toBeNull();
    expect(naechsteKopfgeldAnsage(ereignisse, spieler, 2)?.art).toBe("ERLEDIGT");
    expect(naechsteKopfgeldAnsage(ereignisse, spieler, 1)?.art).toBe("ERLEDIGT");
  });

  it("erfindet keine Ansage ohne Ereignis und nennt unbekannte Namen sachlich", () => {
    expect(kopfgeldAnsagen([], spieler)).toEqual([]);
    const [a] = kopfgeldAnsagen([ev({ folge: 1, art: "KOPFGELD", spielerId: "x", zielId: "y", wert: 2 })], spieler);
    expect(a?.wer).toBe("Unbekannt");
    expect(a?.aufWen).toBe("Unbekannt");
  });

  it("die Engine setzt das Kopfgeld als Ansage-Ereignis mit Träger und Wert", () => {
    const raum = createRoom("1234", "tv:offen", T);
    addPlayer(raum, { id: "p1", name: "Ada", istGast: false }, T);
    addPlayer(raum, { id: "p2", name: "Bene", istGast: false }, T);
    setSettings(raum, { length: "standard", edition: "standard" }, T);
    expect(startGame(raum, T, () => 0.5).ok).toBe(true);
    const laufend = advance(raum, T + 250, () => 0.5);
    laufend.spieler[0]!.feld = 5;
    laufend.spieler[1]!.feld = 2;
    laufend.letzteEreignisse = [];
    pruefeKopfgeld(laufend, T + 300, false);
    const ansage = naechsteKopfgeldAnsage(laufend.letzteEreignisse, laufend.spieler, 0);
    expect(ansage).toMatchObject({ art: "GESETZT", wer: "Ada", aufWen: "Ada", wert: 2, bei: T + 300 });
  });
});
