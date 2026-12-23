import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Verborgene Dialog- und Spielschirme (Runde 26): keine rohen kleinen
 * Schriftwerte mehr. Untergrenze ist 16 px (Token --ds-type-mobile-body);
 * 0.5–0.79rem/10–15px werden auf die vorhandenen Tokens abgebildet.
 *
 * Ausnahme: font-size: 0 in FamiliePartyMainMenu.module.css ist ein
 * absichtlicher Trick, damit der Alt-Text des Bildes für Screenreader
 * verfügbar bleibt (siehe Kommentar dort).
 */
const ROOT = process.cwd();
const TOP_LEVEL = [
  "app/packs/packs.css",
  "components/packs/dishsheet.css",
  "components/haushalt/quickTask.css",
  "components/welt/world-diorama.css",
  "app/familieparty.css",
  "app/tv/familieparty/familieparty-tv.css",
  "app/familieparty/brett/brett.css",
];
const ZERO_ALLOWED = new Set(["components/familieparty/FamiliePartyMainMenu.module.css"]);

function collectCss(dir: string, out: string[]) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectCss(full, out);
    else if (entry.name.endsWith(".css")) out.push(path.relative(ROOT, full));
  }
}

function files(): string[] {
  const list = [...TOP_LEVEL];
  collectCss(path.join(ROOT, "components/familieparty"), list);
  return [...new Set(list)].filter((file) => fs.existsSync(path.join(ROOT, file))).sort();
}

function rawSmall(file: string): { line: number; value: string }[] {
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  const hits: { line: number; value: string }[] = [];
  const re = /font-size\s*:\s*([^;}]+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const value = match[1].trim();
    const line = text.slice(0, match.index).split("\n").length;
    if (value === "0") {
      if (!ZERO_ALLOWED.has(file)) hits.push({ line, value });
      continue;
    }
    const px = value.match(/^(\d+(?:\.\d+)?)px$/);
    if (px && Number(px[1]) < 16) hits.push({ line, value });
    const rem = value.match(/^(\d*\.?\d+)rem$/);
    if (rem && Number(rem[1]) < 1) hits.push({ line, value });
    const clampPx = value.match(/^clamp\(\s*(\d+(?:\.\d+)?)px/);
    if (clampPx && Number(clampPx[1]) < 16) hits.push({ line, value });
    const clampRem = value.match(/^clamp\(\s*(\d*\.?\d+)rem/);
    if (clampRem && Number(clampRem[1]) < 1) hits.push({ line, value });
    const calc = value.match(/calc\([^)]*?(\d*\.?\d+)rem/);
    if (calc && Number(calc[1]) < 1) hits.push({ line, value });
  }
  return hits;
}

describe("Verborgene Dialog- und Spielschirme", () => {
  it("nutzen keine rohen Schriftwerte unter 16 px in den gelisteten CSS-Dateien", () => {
    const problems: string[] = [];
    for (const file of files()) {
      for (const hit of rawSmall(file)) problems.push(`${file}:${hit.line} font-size: ${hit.value}`);
    }
    expect(problems).toEqual([]);
  });

  it("prüft die erwarteten Dateien mit", () => {
    const list = files();
    expect(list).toContain("app/packs/packs.css");
    expect(list).toContain("components/packs/dishsheet.css");
    expect(list).toContain("components/haushalt/quickTask.css");
    expect(list).toContain("components/welt/world-diorama.css");
    expect(list).toContain("app/familieparty.css");
    expect(list.some((file) => file.includes("FamiliePartyStage.module.css"))).toBe(true);
  });
});
