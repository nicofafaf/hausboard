import { describe, expect, it } from "vitest";
import { scoreRows } from "./scoring";

const spieler = [
  { id: "a", name: "Ada" },
  { id: "b", name: "Bo" },
];

describe("Wertung ist unabhängig von der Reihenfolge", () => {
  it("gibt bei gleichen Punkten beiden dieselbe Auszahlung", () => {
    const eineReihe = scoreRows(
      [
        { playerId: "a", name: "Ada", score: -4, label: "4 m daneben", valid: true },
        { playerId: "b", name: "Bo", score: -4, label: "4 m daneben", valid: true },
      ],
      spieler,
    );
    const andereReihe = scoreRows(
      [
        { playerId: "b", name: "Bo", score: -4, label: "4 m daneben", valid: true },
        { playerId: "a", name: "Ada", score: -4, label: "4 m daneben", valid: true },
      ],
      spieler,
    );
    expect(eineReihe.awards).toEqual(andereReihe.awards);
    expect(eineReihe.awards.a).toBe(eineReihe.awards.b);
    expect(eineReihe.tiedTop).toBe(true);
    expect(andereReihe.tiedTop).toBe(true);
  });

  it("gibt bei verschieden guten Schätzungen derselben Person gleich viele Punkte", () => {
    const werte = [
      { playerId: "a", name: "Ada", score: -2, label: "2 m daneben", valid: true },
      { playerId: "b", name: "Bo", score: -8, label: "8 m daneben", valid: true },
    ];
    const vorwaerts = scoreRows(werte, spieler);
    const rueckwaerts = scoreRows([...werte].reverse(), spieler);
    expect(vorwaerts.awards).toEqual(rueckwaerts.awards);
    expect(vorwaerts.awards.a).toBeGreaterThan(vorwaerts.awards.b);
  });
});
