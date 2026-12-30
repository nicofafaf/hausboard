import { describe, expect, it } from "vitest";
import { siegRangliste } from "./sieg-rang";

type Spieler = { id: string; name: string; punkte?: number | null };

const NICO: Spieler = { id: "p:nico", name: "Nico", punkte: 8 };
const CLARA: Spieler = { id: "p:clara", name: "Clara", punkte: 4 };
const LUKAS: Spieler = { id: "p:lukas", name: "Lukas", punkte: 0 };
const ANNA: Spieler = { id: "p:anna", name: "Anna", punkte: 4 };

const namen = (liste: Spieler[]) => liste.map((player) => player.name);

describe("siegRangliste", () => {
  it("setzt den Sieger oben, auch wenn eine andere Figur mehr Punkte hat", () => {
    // Clara erreicht zuerst das Ziel (4 Punkte), Nico hat 8 Punkte.
    const rang = siegRangliste([NICO, CLARA, LUKAS], CLARA.id);
    expect(namen(rang)).toEqual(["Clara", "Nico", "Lukas"]);
    expect(rang[0].punkte).toBe(4);
  });

  it("sortiert die übrigen Figuren nach Punkten absteigend", () => {
    const rang = siegRangliste([LUKAS, CLARA, NICO, ANNA], LUKAS.id);
    expect(namen(rang)).toEqual(["Lukas", "Nico", "Clara", "Anna"]);
  });

  it("hält bei gleichem Punktestand die bisherige Reihenfolge", () => {
    const rang = siegRangliste([ANNA, CLARA, NICO], LUKAS.id);
    expect(namen(rang)).toEqual(["Nico", "Anna", "Clara"]);
  });

  it("ohne Sieger (Partie beendet) gilt nur die Punkte-Reihenfolge", () => {
    const rang = siegRangliste([LUKAS, NICO, CLARA], null);
    expect(namen(rang)).toEqual(["Nico", "Clara", "Lukas"]);
  });

  it("behandelt fehlende Punkte wie 0 und verändert die Eingabe nicht", () => {
    const eingabe = [{ id: "a", name: "A" }, { id: "b", name: "B", punkte: 2 }];
    const kopie = eingabe.map((player) => ({ ...player }));
    const rang = siegRangliste(eingabe, "a");
    expect(namen(rang)).toEqual(["A", "B"]);
    expect(eingabe).toEqual(kopie);
  });

  it("unbekannte Sieger-Kennung fällt auf die Punkte-Reihenfolge zurück", () => {
    const rang = siegRangliste([CLARA, NICO, LUKAS], "p:fehlt");
    expect(namen(rang)).toEqual(["Nico", "Clara", "Lukas"]);
  });
});
