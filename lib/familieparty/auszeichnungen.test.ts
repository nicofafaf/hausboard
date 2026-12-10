import { describe, expect, it } from "vitest";
import { berechneAuszeichnungen, type FamiliePartyAuszeichnungKandidat } from "./auszeichnungen";

function kandidat(
  playerId: string,
  name: string,
  werte: Partial<Omit<FamiliePartyAuszeichnungKandidat, "playerId" | "name">> = {},
): FamiliePartyAuszeichnungKandidat {
  return {
    playerId,
    name,
    keys: 0,
    coins: 0,
    duelWins: 0,
    handCards: 0,
    distance: 0,
    comeback: 0,
    ...werte,
  };
}

describe("FamilieParty – Auszeichnungen", () => {
  it("teilt eine Auszeichnung bei Gleichstand", () => {
    const awards = berechneAuszeichnungen([
      kandidat("a", "Ada", { keys: 3 }),
      kandidat("b", "Bo", { keys: 3 }),
      kandidat("c", "Cy", { keys: 1 }),
    ]);
    const schluessel = awards.find((award) => award.id === "schluessel");
    expect(schluessel).toMatchObject({
      winnerIds: ["a", "b"],
      winnerNames: ["Ada", "Bo"],
      value: 3,
    });
  });

  it("vergibt keine Auszeichnung ohne Datengrundlage", () => {
    expect(berechneAuszeichnungen([kandidat("a", "Ada"), kandidat("b", "Bo")])).toEqual([]);
  });

  it("lässt den Comeback-Preis weg, wenn niemand aufgeholt hat", () => {
    const awards = berechneAuszeichnungen([
      kandidat("a", "Ada", { keys: 2 }),
      kandidat("b", "Bo", { keys: 1 }),
    ]);
    expect(awards.some((award) => award.id === "comeback")).toBe(false);
    expect(awards.some((award) => award.id === "schluessel")).toBe(true);
  });

  it("teilt auch den Comeback-Preis bei gleichem aufgeholten Rückstand", () => {
    const awards = berechneAuszeichnungen([
      kandidat("a", "Ada", { comeback: 5 }),
      kandidat("b", "Bo", { comeback: 5 }),
      kandidat("c", "Cy", { comeback: 2 }),
    ]);
    expect(awards.find((award) => award.id === "comeback")?.winnerIds).toEqual(["a", "b"]);
  });
});
