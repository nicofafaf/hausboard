import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FamiliePartyCard from "@/components/familieparty/FamiliePartyCard";
import { FamiliePartyHand } from "@/components/familieparty/FamiliePartyHand";
import {
  ALL_CARDS,
  cardById,
  cardTypeLabel,
  cardValueLabel,
  minigameCardByTitle,
} from "./cards";

describe("FamilieParty-Karten in der Anzeige", () => {
  it("hat 30 Karten in vier Typen", () => {
    expect(ALL_CARDS).toHaveLength(30);
    const counts = ALL_CARDS.reduce<Record<string, number>>((acc, card) => {
      acc[card.type] = (acc[card.type] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({ schluessel: 8, rennen: 8, uebung: 7, sonder: 7 });
  });

  it("rendert jede der 30 Karten einmal mit Bild, Typ, Name, Wirkung und Wert", () => {
    for (const card of ALL_CARDS) {
      const markup = renderToStaticMarkup(createElement(FamiliePartyCard, { cardId: card.id }));
      expect(markup).toContain(`data-card-id="${card.id}"`);
      expect(markup).toContain(`data-type="${card.type}"`);
      expect(markup).toContain(`/assets/familieparty/cards/${card.id}.svg`);
      expect(markup).toContain(cardTypeLabel(card.type));
      expect(markup).toContain(card.name);
      expect(markup).toContain(cardValueLabel(card));
    }
  });

  it("rendert die ganze Hand als Reihe und verdeckt als Rückseite", () => {
    const ids = ALL_CARDS.map((card) => card.id);
    const open = renderToStaticMarkup(createElement(FamiliePartyHand, { cardIds: ids }));
    expect(open.match(/data-card-id="/g) ?? []).toHaveLength(30);

    const hidden = renderToStaticMarkup(
      createElement(FamiliePartyHand, { cardIds: ["a", "b", "c"], faceDown: true }),
    );
    expect(hidden.match(/data-card-id="rueckseite"/g) ?? []).toHaveLength(3);
    expect(hidden).toContain("card-back.jpg");
    expect(hidden).toContain("card-back-frame.svg");
  });

  it("ordnet einer Minispiel-Überschrift die passende Karte zu", () => {
    expect(minigameCardByTitle("Hafenlauf")?.id).toBe("rennen-hafenlauf");
    expect(minigameCardByTitle("Schleusenwärter")?.id).toBe("uebung-schleusenwaerter");
    expect(minigameCardByTitle("Gibt es nicht")).toBeNull();
    expect(cardById("sonder-finale")?.name).toBe("Schleuse Horkheim");
  });
});
