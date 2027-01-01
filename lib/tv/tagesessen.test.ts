import { describe, expect, it } from "vitest";
import { TAGESESSEN_TIPP, TAGESESSEN_ZIEL, tagesessenAusPack } from "./tagesessen";

const montag = "2026-12-21";

describe("W4 Tagesessen am TV", () => {
  it("nimmt das heutige, aufgedeckte Gericht aus dem Wochenpack", () => {
    const essen = tagesessenAusPack(
      {
        startsOn: montag,
        revealedCount: 2,
        cards: [
          { dayIndex: 0, drawIndex: 0, recipe: { name: "Kartoffelsuppe" } },
          { dayIndex: 1, drawIndex: 1, recipe: { name: "Ofengemüse mit Feta" } },
          { dayIndex: 2, drawIndex: 2, recipe: { name: "Noch verdeckt" } },
        ],
      },
      "2026-12-22",
    );
    expect(essen?.name).toBe("Ofengemüse mit Feta");
    expect(essen?.bild).toBe("/art/keyart/start/essen.jpg");
    expect(essen?.zutatenHinweis).toBe(TAGESESSEN_TIPP);
    expect(essen?.zutatenZiel).toBe(TAGESESSEN_ZIEL);
  });

  it("zeigt ein verdecktes oder fehlendes Gericht nicht", () => {
    const pack = {
      startsOn: montag,
      revealedCount: 1,
      cards: [
        { dayIndex: 0, drawIndex: 0, recipe: { name: "Kartoffelsuppe" } },
        { dayIndex: 1, drawIndex: 1, recipe: { name: "Ofengemüse" } },
      ],
    };
    expect(tagesessenAusPack(pack, "2026-12-22")).toBeNull();
    expect(tagesessenAusPack(pack, "2026-12-28")).toBeNull();
    expect(tagesessenAusPack(null, "2026-12-22")).toBeNull();
  });

  it("kürzt lange Namen ruhig", () => {
    const lang = "Gebratenes Gemüse mit Kartoffeln, Kräutern und einer langen Soße";
    const essen = tagesessenAusPack(
      { startsOn: montag, revealedCount: 1, cards: [{ dayIndex: 0, drawIndex: 0, recipe: { name: lang } }] },
      montag,
    );
    expect(essen?.name.length).toBeLessThanOrEqual(34);
  });
});
