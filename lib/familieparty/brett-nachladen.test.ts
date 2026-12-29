import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const tv = readFileSync("components/familieparty/FamiliePartyTv.tsx", "utf8");
const platzhalter = readFileSync("components/familieparty/brett3d/BrettPlatzhalter.tsx", "utf8");
const css = readFileSync("app/familieparty.css", "utf8");
const live = readFileSync("components/familieparty/brett3d/BrettLive.tsx", "utf8");
const szene = readFileSync("components/familieparty/brett3d/BrettScene.tsx", "utf8");

function cssBlock(selektor: string): string {
  const start = css.indexOf(`${selektor} {`);
  if (start < 0) return "";
  return css.slice(start, css.indexOf("}", start) + 1);
}

describe("FamilieParty – 3D-Brett wird nachgeladen", () => {
  it("lädt BrettLive per next/dynamic nach, nicht statisch", () => {
    // three/@react-three liegen im Brett-Paket (BrettScene), nicht in der Bühne.
    expect(szene).toContain('from "@react-three/fiber"');
    expect(live).toContain('from "./BrettScene"');
    // Die Bühne selbst importiert BrettLive nicht mehr statisch, sondern lädt es nach.
    expect(tv).not.toMatch(/import\s+BrettLive\s+from\s+["']\.\/brett3d\/BrettLive["']/);
    expect(tv).toContain('import dynamic from "next/dynamic"');
    expect(tv).toMatch(/dynamic\(\s*\(\)\s*=>\s*import\(\s*["']\.\/brett3d\/BrettLive["']\s*\)/);
    expect(tv).toContain("ssr: false");
    expect(tv).toContain("loading: () => <BrettPlatzhalter />");
  });

  it("zeigt bis dahin einen ruhigen Platzhalter in der Fläche des Bretts", () => {
    // Gleiche Hülle wie das geladene Brett, randlos dunkel (#0b0d10), Messingkante,
    // aria-hidden, ohne Text, ohne Spinner, ohne Animation.
    expect(platzhalter).toContain('className="fp-live fp-live--laedt"');
    expect(platzhalter).toContain('aria-hidden="true"');
    // Kein Text, kein Bild, kein Symbol im Platzhalter.
    expect(platzhalter).not.toMatch(/<(span|p|img|svg|i|em|strong)\b/);
    const block = cssBlock(".fp-live--laedt");
    expect(block).not.toBe("");
    expect(block).toContain("#0b0d10");
    expect(block).toMatch(/box-shadow:[^;]*201,\s*162,\s*39/);
    expect(block).not.toContain("animation");
    expect(block).not.toContain("keyframes");
    // Dieselbe feste Mindesthöhe wie .fp-live, damit der Bildschirm nicht springt.
    expect(cssBlock(".fp-live")).toContain("min-height: 240px");
  });

  it("lässt die 3D-Bühne selbst unverändert", () => {
    // Die Szene bleibt dieselbe: 3D mit 2D-Rückfall, FPS-Messung, data-ready.
    expect(live).toContain('data-fallback="3d"');
    expect(live).toContain('data-fallback="2d"');
    expect(live).toContain("BrettFehlergrenze");
    expect(live).toContain("onReady");
  });
});
