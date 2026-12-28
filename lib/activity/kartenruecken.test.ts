import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ActivityKartenruecken from "@/components/activity/ActivityKartenruecken";
import { BEGRIFF_KATEGORIEN, BEGRIFF_KATEGORIE_LABEL } from "./begriffe";

describe("Activity: sechs Kategorie-Kartenrücken als SVG", () => {
  it("zeichnet je Thema einen eigenen 3:4-Kartenrücken im Messing-Stil ohne Bilddatei", () => {
    const svgs = BEGRIFF_KATEGORIEN.map((thema) => {
      const markup = renderToStaticMarkup(createElement(ActivityKartenruecken, { thema }));
      expect(markup).toContain('viewBox="0 0 660 880"');
      expect(markup).toContain(`data-kartenruecken-thema="${thema}"`);
      expect(markup).toContain(
        `aria-label="Kartenrücken ${BEGRIFF_KATEGORIE_LABEL[thema].replace("&", "&amp;")}"`,
      );
      expect(markup).not.toMatch(/<img|href="\/assets/);
      expect(markup).toContain("#c9a227");
      expect(markup).toContain("#0b0d10");
      return markup;
    });
    expect(new Set(svgs).size).toBe(6);
  });
});
