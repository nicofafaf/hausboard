import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const stage = readFileSync("components/familieparty/stage/FamiliePartyStage.tsx", "utf8");
const frame = readFileSync("components/shell/AppFrame.tsx", "utf8");
const css = readFileSync("components/familieparty/stage/FamiliePartyStage.module.css", "utf8");
const page = readFileSync("app/familieparty/spiel/page.tsx", "utf8");
const tv = readFileSync("app/familieparty/spiel/tv/page.tsx", "utf8");

describe("FamilieParty – Bühnenhülle", () => {
  it("hat eine eigene Route und eine eigene TV-Route", () => {
    expect(page).toContain("FamiliePartyStage");
    expect(tv).toContain("FamiliePartyStage");
    expect(page).toContain('dynamic = "force-dynamic"');
    expect(page).toContain('view="play"');
  });

  it("trennt die Bühne von der HausBoard-Hülle", () => {
    expect(frame).toContain('pathname === "/familieparty/spiel"');
    // Jede angemeldete Seite ist eine eigene Fläche ohne Kopf und Tab-Leiste.
    expect(frame).toContain("viewer !== null");
    expect(frame).toContain('pathname.startsWith("/spiele/")');
    expect(frame).toContain("if (isStage)");
    expect(frame).toContain("return <>{children}</>");
  });

  it("zeigt im Bühnen-DOM keine HausBoard-Navigation", () => {
    expect(stage).not.toContain("Einkauf");
    expect(stage).not.toContain("Abmelden");
    expect(stage).not.toContain("Installieren");
    expect(stage).not.toContain("Heute");
  });

  it("zeigt am Handy den Controller und am TV die Stadtkarte", () => {
    expect(stage).toContain("FamiliePartyPad");
    expect(stage).toContain("livePad");
    expect(stage).toContain("liveTv");
    expect(css).toContain("max-width: 720px");
  });

  it("bietet vier Startknöpfe, Ton und Vollbild", () => {
    for (const label of ["Partie starten", "Übungsrunde", "Einzelspiel", "Einstellungen"]) {
      expect(stage).toContain(label);
    }
    expect(stage).toContain("Ton");
    expect(stage).toContain("Vollbild");
    expect(stage).toContain("requestFullscreen");
  });

  it("bleibt ein Bildschirm ohne Scrollen und mit 44-px-Zielen", () => {
    expect(css).toContain("height: 100dvh");
    expect(css).toContain("overflow: hidden");
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("@media (min-width: 1000px)");
    expect(css).toContain("font-size: 28px");
    expect(css).toContain("prefers-reduced-motion");
  });
});
