import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import FamilyCodesPanel from "@/components/settings/FamilyCodesPanel";

describe("Einstellungen: Familien-Codes", () => {
  it("zeigt Admins den direkten Weg nach Einrichten", () => {
    const html = renderToStaticMarkup(createElement(FamilyCodesPanel, { role: "ADMIN" }));
    expect(html).toContain("Familien-Codes ändern");
    expect(html).toContain('href="/verwaltung#familien-codes"');
    expect(html).toContain("Admin");
    expect(html).toContain("Familie");
  });

  it("zeigt Familienmitgliedern keinen Eintrag", () => {
    const html = renderToStaticMarkup(createElement(FamilyCodesPanel, { role: "FAMILY" }));
    expect(html).toBe("");
  });
});
