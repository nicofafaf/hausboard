import { describe, expect, it } from "vitest";
import { parseFigur } from "@/lib/figur";
import { buildTagesansage, istSpielabend } from "./tagesansage";

const figur = parseFigur(null);
const figurFuer = () => figur;

describe("W4 Tagesansage am TV", () => {
  it("nennt zuerst die überfällige Aufgabe mit Figur der Person", () => {
    const ansage = buildTagesansage({
      ueberfaellig: [{ title: "Bad putzen", personId: "lukas", personName: "Lukas" }],
      muell: { when: "heute", kinds: "Restmüll", personId: "selina", personName: "Selina" },
      spielabend: true,
      figurFuer,
    });
    expect(ansage.art).toBe("ueberfaellig");
    expect(ansage.text).toBe("Überfällig: Bad putzen");
    expect(ansage.personName).toBe("Lukas");
    expect(ansage.figur).toEqual(figur);
  });

  it("nennt Müll, wenn nichts überfällig ist", () => {
    const heute = buildTagesansage({
      ueberfaellig: [],
      muell: { when: "heute", kinds: "Biotonne", personId: "nico", personName: "Nico" },
      spielabend: false,
      figurFuer,
    });
    expect(heute.art).toBe("muell");
    expect(heute.text).toBe("Müll heute: Biotonne");
    expect(heute.personId).toBe("nico");

    const morgen = buildTagesansage({
      ueberfaellig: [],
      muell: { when: "morgen", kinds: "Papier", personId: null, personName: null },
      spielabend: false,
      figurFuer,
    });
    expect(morgen.text).toBe("Müll morgen: Papier");
  });

  it("nennt den Spielabend und sonst die Ruhe", () => {
    const spiel = buildTagesansage({ ueberfaellig: [], muell: null, spielabend: true, figurFuer });
    expect(spiel.art).toBe("spielabend");
    expect(spiel.text).toBe("Spielabend heute");

    const ruhe = buildTagesansage({ ueberfaellig: [], muell: null, spielabend: false, figurFuer });
    expect(ruhe.art).toBe("ruhe");
    expect(ruhe.text).toBe("Heute ist nichts offen.");
  });

  it("Spielabend ist Freitag und Samstag", () => {
    expect(istSpielabend(4)).toBe(true);
    expect(istSpielabend(5)).toBe(true);
    expect(istSpielabend(1)).toBe(false);
  });
});
