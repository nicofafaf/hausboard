#!/usr/bin/env node
/**
 * Runde 58 – Prüfung für Design-Bibel und Asset-Plan.
 *
 * Prüft:
 * 1. docs/design-bibel.md und docs/asset-plan.md existieren.
 * 2. Die Asset-Tabelle enthält jede Nutzerseite aus app/ (ohne Dev und ohne
 *    reine Weiterleitungsseiten), jede genau einmal.
 * 3. Jede Tabellenzeile hat Format, Quelle und Runde.
 * 4. Das Namensschema steht in beiden Formen.
 * 5. Keine externen URLs, keine KI-Bild-Referenzen, keine Emojis.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (code, detail) => errors.push({ code, detail });

const BIBEL = "docs/design-bibel.md";
const PLAN = "docs/asset-plan.md";

function listPages(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listPages(p));
    else if (name === "page.tsx") out.push(p);
  }
  return out;
}

function routeOf(file) {
  let r = path.relative(path.join(ROOT, "app"), file).replace(/\\/g, "/");
  r = r.replace(/\/page\.tsx$/, "").replace(/^page\.tsx$/, "");
  r = r.replace(/^\([^)]+\)\//, "");
  return r === "" ? "/" : `/${r}`;
}

function isRedirectOnly(source) {
  const hasJsx =
    /return\s*\(/.test(source) ||
    /<div\b/.test(source) ||
    /<main\b/.test(source) ||
    /<section\b/.test(source);
  const hasRedirect = /(?:permanentRedirect|redirect)\(/.test(source);
  return hasRedirect && !hasJsx && source.split("\n").length < 25;
}

function userPages() {
  const pages = listPages(path.join(ROOT, "app"));
  const routes = [];
  const skipped = { dev: 0, redirect: 0 };
  for (const file of pages) {
    const route = routeOf(file);
    const source = readFileSync(file, "utf8");
    if (route.startsWith("/dev")) {
      skipped.dev += 1;
      continue;
    }
    if (isRedirectOnly(source)) {
      skipped.redirect += 1;
      continue;
    }
    routes.push(route);
  }
  return { routes: routes.sort(), total: pages.length, skipped };
}

function readDoc(rel) {
  const file = path.join(ROOT, rel);
  try {
    return readFileSync(file, "utf8");
  } catch {
    fail("datei-fehlt", rel);
    return "";
  }
}

const bibel = readDoc(BIBEL);
const plan = readDoc(PLAN);

for (const [rel, text] of [
  [BIBEL, bibel],
  [PLAN, plan],
]) {
  if (!text) continue;
  if (/(?:https?:\/\/|ftp:\/\/|www\.)/i.test(text)) {
    fail("externe-url", rel);
  }
  if (/(?:KI[- ]?(?:Bild|Grafik|generiert)|Bild-KI|AI[- ]?generated|Midjourney|DALL[- ]?E|Stable Diffusion|Bildgenerator|OpenAI|Gemini)/i.test(text)) {
    fail("ki-bild-referenz", rel);
  }
  if (/\p{Extended_Pictographic}/u.test(text) || /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(text)) {
    fail("emoji", rel);
  }
}

const pages = userPages();
const tableStart = plan.indexOf("## 4. Seitentabelle");
const tableText = tableStart >= 0 ? plan.slice(tableStart) : "";
if (!tableText) fail("seitentabelle-fehlt", "## 4. Seitentabelle");

const rows = [];
for (const line of tableText.split("\n")) {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|")) continue;
  const cells = trimmed
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());
  if (cells.every((cell) => /^:?-{3,}:?$/.test(cell))) continue;
  if (cells[0] === "Bereich" && cells[1] === "Seite") continue;
  rows.push(cells);
}

const seen = new Map();
const allowedAreas = new Set(["Heute", "Essen", "Haus", "TV", "Spiele", "Mehr"]);
for (const cells of rows) {
  if (cells.length !== 7) {
    fail("spaltenzahl", `${cells.length}: ${cells.join(" | ").slice(0, 80)}`);
    continue;
  }
  const [area, rawRoute, seenText, asset, format, source, round] = cells;
  const route = rawRoute.replace(/^`|`$/g, "");
  if (!allowedAreas.has(area)) fail("bereich", route || area);
  if (!route.startsWith("/")) {
    fail("route", rawRoute);
    continue;
  }
  if (seen.has(route)) fail("route-doppelt", route);
  seen.set(route, cells);
  if (!seenText) fail("beschreibung-fehlt", route);
  if (!asset) fail("asset-fehlt", route);
  if (!format || format === "-") fail("format-fehlt", route);
  if (!source || !/(eigenes SVG|vorhandene GLB|CC0|neu)/.test(source)) {
    fail("quelle-fehlt", route);
  }
  if (!/R\d{2}/.test(round)) fail("runde-fehlt", route);
}

for (const route of pages.routes) {
  if (!seen.has(route)) fail("seite-fehlt", route);
}
for (const route of seen.keys()) {
  if (!pages.routes.includes(route)) fail("seite-unbekannt", route);
}

let hasSchema = true;
for (const schema of ["art/<bereich>/<name>-v1.svg", "art/keyart/<seite>-v1.svg"]) {
  if (!plan.includes(schema)) {
    hasSchema = false;
    fail("namensschema-fehlt", schema);
  }
}

console.log(
  JSON.stringify(
    {
      docs: [BIBEL, PLAN],
      seitenImBaum: pages.routes.length,
      tabellenZeilen: rows.length,
      uebersprungen: pages.skipped,
      seitenGesamt: pages.total,
      alleSeiten: seen.size === pages.routes.length,
      alleZeilenVollstaendig: !errors.some((e) =>
        ["spaltenzahl", "beschreibung-fehlt", "asset-fehlt", "format-fehlt", "quelle-fehlt", "runde-fehlt"].includes(e.code),
      ),
      namensschema: hasSchema,
      fehler: errors,
      ok: errors.length === 0,
    },
    null,
    2,
  ),
);

if (errors.length > 0) {
  for (const error of errors) console.error(`FAIL ${error.code} ${error.detail}`);
  process.exit(1);
}
