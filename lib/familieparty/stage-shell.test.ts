import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const stage = readFileSync("components/familieparty/stage/FamiliePartyStage.tsx", "utf8");
const frame = readFileSync("components/shell/AppFrame.tsx", "utf8");
const css = readFileSync("components/familieparty/stage/FamiliePartyStage.module.css", "utf8");
const oldPlay = readFileSync("app/familieparty/spiel/page.tsx", "utf8");
const oldTv = readFileSync("app/familieparty/spiel/tv/page.tsx", "utf8");
const tvPage = readFileSync("app/tv/familieparty/page.tsx", "utf8");
const tvStart = readFileSync("components/tv/TvFamiliePartyStart.tsx", "utf8");

describe("FamilieParty – Bühne und alte Wege", () => {
  it("schickt die alten Routen weiter: Spielpfad auf den Einstieg, TV auf /tv/familieparty", () => {
    expect(oldPlay).toContain('redirect("/familieparty")');
    expect(oldTv).toContain("/tv/familieparty");
    // Die alten Routen rendern die Bühne nicht mehr selbst.
    expect(oldPlay).not.toContain("FamiliePartyStage");
    expect(oldTv).not.toContain("FamiliePartyStage");
    expect(oldPlay).not.toContain("Partie starten");
    expect(oldTv).not.toContain("Partie starten");
  });

  it("legt die Bühne auf /tv/familieparty – nur für die laufende TV-Runde", () => {
    expect(tvPage).toContain("FamiliePartyStage");
    expect(tvPage).toContain('view="tv"');
    expect(tvPage).toContain('dynamic = "force-dynamic"');
    expect(tvPage).not.toContain('view="play"');
    expect(stage).toContain('view: "play" | "tv"');
  });

  it("führt den TV-Einstieg über die neue Lobby statt über den alten Start", () => {
    expect(tvPage).toContain("TvFamiliePartyStart");
    expect(tvPage).toContain('partie: "/tv/lobby?kind=spiel"');
    expect(tvStart).toContain("data-tvfa-card");
    expect(tvPage).not.toContain("fp-start");
  });

  it("trennt die Bühne von der HausBoard-Hülle", () => {
    // Jede angemeldete Seite ist eine eigene Fläche ohne Kopf und Tab-Leiste;
    // die TV-Seiten und Spiele-Räume bringen ihre Bühne selbst mit.
    expect(frame).toContain("viewer !== null");
    expect(frame).toContain('pathname.startsWith("/tv/")');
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

  it("zeigt am TV die Stadtkarte und am Handy weiter den Controller für Einzelwege", () => {
    expect(stage).toContain("FamiliePartyTv");
    expect(stage).toContain("liveTv");
    expect(stage).toContain("livePad");
    expect(stage).toContain("FamiliePartyPad");
    expect(css).toContain("max-width: 720px");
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
