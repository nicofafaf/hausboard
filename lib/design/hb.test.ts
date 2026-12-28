import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Aufgabenzeile } from "../../components/ui/hb/Aufgabenzeile";
import { Fortschritt } from "../../components/ui/hb/Fortschritt";
import { Karte } from "../../components/ui/hb/Karte";
import { PersonenChip } from "../../components/ui/hb/PersonenChip";
import { Icon, ICON_LABELS, ICON_NAMES, iconForHref, iconForTvTopic, Symbol, SYMBOL_NAMES } from "../../components/ui/hb/Icon";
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

  it("zeichnet sechzig eigene Symbole in drei Varianten ohne Fremdquelle", () => {
    expect(ICON_NAMES).toHaveLength(60);
    expect(SYMBOL_NAMES).toHaveLength(60);
    expect(new Set(ICON_NAMES).size).toBe(60);
    expect(new Set(SYMBOL_NAMES).size).toBe(60);
    for (const name of ICON_NAMES) {
      expect(ICON_LABELS[name]).toBeTruthy();
      for (const variant of ["line", "filled", "small"] as const) {
        const svg = renderToStaticMarkup(createElement(Icon, { name, variant }));
        expect(svg).toContain('viewBox="0 0 24 24"');
        expect(svg).toContain('stroke-width="1.75"');
        expect(svg).toContain(`data-icon="${name}"`);
        expect(svg).toContain(`data-variant="${variant}"`);
        expect(svg).toContain('role="img"');
        expect(svg).toContain('aria-label=');
        expect(svg).not.toContain("http");
        expect(svg).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
      }
      const small = renderToStaticMarkup(createElement(Icon, { name, variant: "small" }));
      expect(small).toContain('width="20"');
      expect(small).toContain('height="20"');
    }
    expect(renderToStaticMarkup(createElement(Symbol, { name: "home" }))).toContain("hb-icon--line");
  });

  it("ordnet jedem TV-Thema und Navigationsziel ein gültiges Symbol zu", () => {
    for (const topic of ["heute", "haushalt", "haus", "haus3d", "muell", "essen", "spiele", "zug", "kisten", "chronik", "budget", "sonntag", "koppeln", "uebersicht"]) {
      expect(ICON_NAMES).toContain(iconForTvTopic(topic));
    }
    for (const href of ["/", "/heute", "/tage", "/woche", "/essen", "/haus", "/muell", "/einkauf", "/bereich/spiele", "/fernbedienung", "/einstellungen", "/mehr", "/weltkarte", "/chronik", "/kisten"]) {
      expect(ICON_NAMES).toContain(iconForHref(href));
    }
  });

  it("klappt eine erledigte Aufgabenzeile ruhig zusammen", () => {
    const row = renderToStaticMarkup(
      createElement(Aufgabenzeile, { title: "Küche", status: "erledigt", points: 2, collapsible: true, collapsed: true }),
    );
    expect(row).toContain('class="hb-taskrow-wrap"');
    expect(row).toContain('data-collapsed="true"');
    expect(row).toContain("hb-taskrow--erledigt");
  });
});
