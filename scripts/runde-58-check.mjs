#!/usr/bin/env node
/**
 * Runde 58 – Prüfung für Design-Bibel und aktuellen Asset-Bestand.
 *
 * Die alten SVG-Pfade (-v1.svg) sind entfernt. Dieses Skript prüft deshalb
 * den heutigen Stand:
 * 1. docs/design-bibel.md, docs/asset-plan.md und docs/asset-herkunft.md
 *    liegen vor und sind nicht leer.
 * 2. Jede aktive Kunst-Referenz in lib/shell/areas.ts und app/dev/kunst/route.ts
 *    zeigt auf eine vorhandene Datei unter public/.
 * 3. Kein aktiver Code in app/, components/ oder lib/ verweist noch auf eine
 *    gelöschte -v1.svg-Datei.
 * 4. Keine Emojis in der Design-Bibel.
 */
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (code, detail) => errors.push({ code, detail });

for (const rel of ["docs/design-bibel.md", "docs/asset-plan.md", "docs/asset-herkunft.md"]) {
  const file = path.join(ROOT, rel);
  if (!existsSync(file) || statSync(file).size < 100) fail("doku-fehlt", rel);
}

const areas = readFileSync(path.join(ROOT, "lib/shell/areas.ts"), "utf8");
const kunst = readFileSync(path.join(ROOT, "app/dev/kunst/route.ts"), "utf8");
const artRefs = new Set();
for (const m of areas.matchAll(/"(\/art\/[^"]+)"/g)) artRefs.add(m[1]);
const [werkePart, kartenPart] = kunst.split(/const KARTEN\s*=/);
for (const m of (werkePart ?? "").matchAll(/datei: "([^"]+\.(?:jpg|jpeg|png|webp))"/g)) artRefs.add(`/art/keyart/start/${m[1]}`);
for (const m of (kartenPart ?? "").matchAll(/datei: "([^"]+\.(?:jpg|jpeg|png|webp))"/g)) artRefs.add(`/art/karten/${m[1]}`);
let missing = 0;
for (const ref of artRefs) {
  const file = path.join(ROOT, "public", ref.replace(/^\//, ""));
  if (!existsSync(file) || statSync(file).size === 0) {
    missing += 1;
    fail("asset-fehlt", ref);
  }
}

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(?:ts|tsx|css)$/.test(name)) out.push(p);
  }
  return out;
}
let oldRefs = 0;
for (const dir of ["app", "components", "lib"]) {
  for (const file of walk(path.join(ROOT, dir))) {
    const text = readFileSync(file, "utf8");
    const hits = [...text.matchAll(/[A-Za-z0-9_./-]*-v1\.svg/g)].map((m) => m[0]);
    if (hits.length) {
      oldRefs += hits.length;
      fail("alter-svg-pfad", `${path.relative(ROOT, file)}: ${hits.join(", ")}`);
    }
  }
}

const bibel = readFileSync(path.join(ROOT, "docs/design-bibel.md"), "utf8");
const emoji = /\p{Extended_Pictographic}|[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(bibel);
if (emoji) fail("emoji", "docs/design-bibel.md");

const summary = {
  docs: ["docs/design-bibel.md", "docs/asset-plan.md", "docs/asset-herkunft.md"],
  kunstReferenzen: artRefs.size,
  fehlendeAssets: missing,
  alteSvgPfadeImCode: oldRefs,
  emojiInBibel: emoji,
  fehler: errors,
  ok: errors.length === 0,
};
console.log(JSON.stringify(summary, null, 2));
if (errors.length > 0) {
  for (const e of errors) console.error(`FAIL ${e.code} ${e.detail}`);
  process.exit(1);
}
