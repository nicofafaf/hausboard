import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("app/familieparty.css", "utf8");
const tv = readFileSync("components/familieparty/FamiliePartyTv.tsx", "utf8");

function block(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const matches = [...css.matchAll(new RegExp(`${escaped}\\s*\\{[^}]*\\}`, "g"))];
  return matches.map((match) => match[0]).join("\n");
}

describe("FamilieParty – TV-Lesbarkeit", () => {
  it("hält Inhalt in Spielerleiste, Ergebnis, Finale und Duell bei mindestens 28 px", () => {
    for (const selector of [
      ".fp-playerbar__name",
      ".fp-playerbar__stats",
      ".fp-result__stats",
      ".fp-finale__order li",
      ".fp-duel__cardtext",
    ]) {
      expect(block(selector), selector).toMatch(/font-size:\s*28px/);
    }
  });

  it("zeigt die Spielerleiste ohne Umbruch mit Name, Taler, Schlüssel und Zugzeichen", () => {
    expect(tv).toContain("function PlayerBar");
    expect(tv).toContain("fp-playerbar__name");
    expect(tv).toContain("Taler");
    expect(tv).toContain("Schlüssel");
    expect(tv).toContain("am Zug");
    expect(block(".fp-playerbar ol")).toMatch(/grid-auto-flow:\s*column/);
  });

  it("zeigt Debug nur mit debug=1 und blendet es wieder aus", () => {
    expect(tv).toContain("debug = false");
    expect(tv).toContain("debug ? <DebugPanel");
    expect(tv).toContain('href="?debug=0"');
    expect(tv).not.toContain("Spieler-ID");
  });
});
