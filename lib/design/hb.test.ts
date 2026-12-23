import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Aufgabenzeile } from "../../components/ui/hb/Aufgabenzeile";
import { Fortschritt } from "../../components/ui/hb/Fortschritt";
import { Karte } from "../../components/ui/hb/Karte";
import { PersonenChip } from "../../components/ui/hb/PersonenChip";
import { Symbol, SYMBOL_NAMES } from "../../components/ui/hb/Symbol";
import { Symbolknopf } from "../../components/ui/hb/Symbolknopf";
import { Zahlenanzeige } from "../../components/ui/hb/Zahlenanzeige";
import { Erfolg, Fehler, Laden, Leer } from "../../components/ui/hb/Zustaende";

describe("Komponenten-Bibliothek", () => {
  it("gibt jedem Baustein seine feste Klasse und lesbare Semantik", () => {
    const card = renderToStaticMarkup(createElement(Karte, null, "Inhalt"));
    expect(card).toContain("hb-card");

    const row = renderToStaticMarkup(
      createElement(Aufgabenzeile, { title: "Bad putzen", meta: "Bad", status: "erledigt", points: 3 }),
    );
    expect(row).toContain("hb-taskrow--erledigt");
    expect(row).toContain("Erledigt");
    expect(row).toContain("3 Punkte");

    const person = renderToStaticMarkup(createElement(PersonenChip, { name: "Nico", role: "Admin" }));
    expect(person).toContain("hb-person");
    expect(person).toContain("Nico");
    expect(person).toContain("Admin");

    const number = renderToStaticMarkup(
      createElement(Zahlenanzeige, { value: 12, unit: "Punkte", label: "Heute" }),
    );
    expect(number).toContain("hb-number--mobile");
    expect(number).toContain("12");

    const progress = renderToStaticMarkup(createElement(Fortschritt, { value: 50, label: "Woche" }));
    expect(progress).toContain('role="progressbar"');
    expect(progress).toContain('aria-valuenow="50"');
    expect(progress).toContain("50 %");

    const iconButton = renderToStaticMarkup(
      createElement(Symbolknopf, { symbol: "plus", label: "Hinzufügen" }),
    );
    expect(iconButton).toContain("hb-iconbtn");
    expect(iconButton).toContain('aria-label="Hinzufügen"');
    expect(iconButton).toContain("<svg");
  });

  it("hält alle vier Zustände unterscheidbar und barrierefrei", () => {
    const loading = renderToStaticMarkup(createElement(Laden));
    expect(loading).toContain("hb-state--loading");
    expect(loading).toContain('role="status"');

    const empty = renderToStaticMarkup(createElement(Leer, { title: "Nichts offen." }));
    expect(empty).toContain("hb-state--empty");
    expect(empty).toContain("Nichts offen.");

    const error = renderToStaticMarkup(
      createElement(Fehler, { title: "Fehler", text: "Neu versuchen." }),
    );
    expect(error).toContain("hb-state--error");
    expect(error).toContain('role="alert"');

    const success = renderToStaticMarkup(createElement(Erfolg, { title: "Gespeichert." }));
    expect(success).toContain("hb-state--success");
    expect(success).toContain("Gespeichert.");
  });

  it("zeichnet zwanzig eigene Linien-Symbole ohne Emoji", () => {
    expect(SYMBOL_NAMES).toHaveLength(20);
    expect(new Set(SYMBOL_NAMES).size).toBe(20);
    for (const name of SYMBOL_NAMES) {
      const svg = renderToStaticMarkup(createElement(Symbol, { name }));
      expect(svg).toContain('viewBox="0 0 24 24"');
      expect(svg).toContain('stroke-width="2"');
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    }
  });
});
