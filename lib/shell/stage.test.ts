import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GAME_IDS } from "../games/types";
import { stageCards, withRunning } from "./stage";

describe("Spiele-Bühne", () => {
  it("zeigt jedes Spiel genau einmal, FamilieParty zuerst", () => {
    const cards = stageCards();
    expect(cards).toHaveLength(GAME_IDS.length);
    expect(cards[0].id).toBe("familieparty");
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
  });

  it("gibt jeder Karte ein Bild, das wirklich im Repo liegt", () => {
    for (const card of stageCards()) {
      expect(card.image.src.startsWith("/"), card.id).toBe(true);
      expect(card.image.alt.length, card.id).toBeGreaterThan(12);
      const file = join(process.cwd(), "public", card.image.src);
      expect(existsSync(file), `${card.id}: ${file}`).toBe(true);
    }
  });

  it("gibt jeder Karte einen kurzen Namen für die schmale Außenkarte", () => {
    for (const card of stageCards()) {
      expect(card.shortTitle, card.id).toBeTruthy();
      // Kurz genug für die schmale Karte am Rand.
      expect(card.shortTitle!.length, card.id).toBeLessThanOrEqual(14);
    }
  });

  it("öffnet jede Karte über einen eigenen Weg", () => {
    const cards = stageCards();
    expect(cards.map((card) => card.href)).toEqual([
      "/familieparty",
      "/spiele/quiz",
      "/spiele/reaktion",
      "/spiele/werbinich",
      "/spiele/woliegtwas",
    ]);
    expect(cards.every((card) => card.cta === "Öffnen")).toBe(true);
    expect(cards.every((card) => card.status === null)).toBe(true);
  });

  it("markiert eine laufende Partie und führt zurück in den Raum", () => {
    const cards = withRunning(
      stageCards(),
      [{ code: "4711", game: "familieparty", round: 3, totalRounds: 10 }],
      { guest: false },
    );
    const party = cards.find((card) => card.id === "familieparty");
    expect(party?.status).toBe("Läuft · Runde 3");
    expect(party?.shortStatus).toBe("Läuft");
    expect(party?.cta).toBe("Weiter spielen");
    expect(party?.href).toBe("/spiele/familieparty/4711");
    expect(cards.filter((card) => card.status !== null)).toHaveLength(1);
    expect(cards.find((card) => card.id === "quiz")?.cta).toBe("Öffnen");
  });

  it("lässt Gäste mit dem Code beitreten statt weiterzuspielen", () => {
    const cards = withRunning(
      stageCards(),
      [{ code: "4711", game: "quiz", round: 0, totalRounds: 10 }],
      { guest: true },
    );
    const quiz = cards.find((card) => card.id === "quiz");
    expect(quiz?.status).toBe("Läuft · Runde 1");
    expect(quiz?.cta).toBe("Beitreten");
    expect(quiz?.href).toBe("/spiele/beitreten");
  });
});
