import { describe, expect, it } from "vitest";
import { mehrLinks } from "./mehr";

describe("Mehr-Seite", () => {
  it("nennt für Bewohner nur vorhandene Seiten", () => {
    const links = mehrLinks("ADMIN");
    expect(links.map((link) => link.href)).toEqual(["/einstellungen", "/gast-info", "/personen"]);
    for (const link of links) {
      expect(link.label.length).toBeGreaterThan(0);
      expect(link.hint.length).toBeGreaterThan(0);
      expect(link.href.startsWith("/")).toBe(true);
    }
  });

  it("zeigt Gäste-Verwaltung nur dem Admin", () => {
    const links = mehrLinks("FAMILY");
    expect(links.map((link) => link.href)).toEqual(["/einstellungen", "/gast-info"]);
    expect(links.some((link) => link.href === "/personen")).toBe(false);
  });
});
