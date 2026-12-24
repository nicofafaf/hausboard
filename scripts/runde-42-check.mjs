#!/usr/bin/env node
/**
 * Runde 42 – die 60 Symbole.
 *
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     TV_STATE=tmp/r32-tv-state.json node scripts/runde-42-check.mjs
 *
 * Prüft:
 *   1. Icon.tsx: 60 Symbole, 60 Namen, 60 Titel, keine zwei gleichen Pfade,
 *      Palette-only, keine Flächen, Strich 1,75, 24er-Raster.
 *   2. Styleguide: 60 Karten mit Namen, je 20/28/56 px, Titel je SVG,
 *      alle bei 20 px sichtbar, Farben nur Palette.
 *   3. Keine Emoji-Zeichen in UI-Dateien (app/, components/).
 *   4. TV-Flächen: 20 Routen bei 1920x1080 grün (Status 200, kein Überlauf).
 * Schreibt screenshots/runde-42/messung.json und styleguide.png.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-42";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const failures = [];
const fail = (key, reasons) => failures.push({ key, reasons });
const log = (...args) => console.log(...args);
const PALETTE = ["rgb(11, 13, 16)", "rgb(201, 162, 39)", "rgb(242, 239, 233)", "rgb(154, 163, 173)"];
const PALETTE_HEX = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];

/* ---------- 1. Icon.tsx -------------------------------------------------- */
const src = fs.readFileSync("components/ui/hb/Icon.tsx", "utf8");
const lineBlock = src.slice(src.indexOf("const LINE"), src.indexOf("export const ICON_NAMES"));
const namesBlock = src.slice(src.indexOf("export const ICON_NAMES"), src.indexOf("] as const;"));
const labelsStart = src.indexOf("const ICON_LABELS");
const labelsEnd = src.indexOf("};", labelsStart) + 2;
const labelsBlock = src.slice(labelsStart, labelsEnd);
const names = [...namesBlock.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
const keys = [...lineBlock.matchAll(/^ {2}(?:"([^"]+)"|([a-z][a-z0-9-]*)):\s*/gm)].map((m) => m[1] ?? m[2]);
const labels = {};
for (const m of labelsBlock.matchAll(/^ {2}(?:"([^"]+)"|([a-z][a-z0-9-]*)):\s*"([^"]+)"/gm)) labels[m[1] ?? m[2]] = m[3];
const entries = {};
const keyRe = /^ {2}(?:"([^"]+)"|([a-z][a-z0-9-]*)):\s*([\s\S]*?)(?=^ {2}(?:"[^"]+"|[a-z][a-z0-9-]*):|\n\};)/gm;
for (const m of lineBlock.matchAll(keyRe)) {
  const key = m[1] ?? m[2];
  entries[key] = m[3];
}
const allPaths = [];
for (const [name, jsx] of Object.entries(entries)) {
  for (const d of jsx.matchAll(/\bd="([^"]+)"/g)) allPaths.push({ name, d: d[1] });
}
const pathCounts = new Map();
for (const p of allPaths) pathCounts.set(p.d, (pathCounts.get(p.d) ?? []).concat(p.name));
const duplicatePaths = [...pathCounts.entries()].filter(([, owners]) => owners.length > 1).map(([d, owners]) => ({ d, owners }));

const sourceHex = [...src.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase());
const foreignHex = sourceHex.filter((h) => !PALETTE_HEX.includes(h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h.slice(0, 7)));
const sourceFill = [...src.matchAll(/fill="(?!none")[^"]*"/g)].map((m) => m[0]);
const strokeOk = /strokeWidth=\{1\.75\}/.test(src) && !/strokeWidth=\{2\}/.test(src);
const capOk = /strokeLinecap="round"/.test(src) && /strokeLinejoin="round"/.test(src);
const viewBoxOk = /viewBox="0 0 24 24"/.test(src);
const titleOk = /<title>\{label\}<\/title>/.test(src) && /aria-label=\{label\}/.test(src);
const iconFile = {
  names: names.length,
  keys: keys.length,
  entries: Object.keys(entries).length,
  labels: names.filter((n) => labels[n]).length,
  missingKeys: names.filter((n) => !keys.includes(n) || !entries[n]),
  missingLabels: names.filter((n) => !labels[n]),
  geometry: allPaths.length,
  duplicatePaths,
  foreignHex,
  sourceFill,
  strokeOk,
  capOk,
  viewBoxOk,
  titleOk,
};
log("ICON", JSON.stringify({ ...iconFile, duplicatePaths: duplicatePaths.length }));
if (names.length !== 60) fail("icon-anzahl", [`ICON_NAMES=${names.length}`]);
if (keys.length !== 60 || Object.keys(entries).length !== 60) fail("icon-eintraege", [`LINE keys=${keys.length}/${Object.keys(entries).length}`]);
if (iconFile.missingKeys.length) fail("icon-eintraege-fehlen", iconFile.missingKeys);
if (iconFile.missingLabels.length) fail("icon-titel-fehlen", iconFile.missingLabels);
if (duplicatePaths.length) fail("icon-doppelte-pfade", duplicatePaths.slice(0, 5));
if (foreignHex.length) fail("icon-palette", foreignHex);
if (sourceFill.length) fail("icon-flaechen", sourceFill);
if (!strokeOk) fail("icon-strich", "strokeWidth nicht 1,75");
if (!capOk) fail("icon-enden", "runde Enden fehlen");
if (!viewBoxOk) fail("icon-raster", "viewBox nicht 0 0 24 24");
if (!titleOk) fail("icon-titel", "aria-label/title fehlen");

/* ---------- 3. Keine Emojis in UI-Dateien -------------------------------- */
function walk(dir, ext) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, ext));
    else if (ext.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}
const uiFiles = [...walk("app", [".tsx", ".ts", ".css"]), ...walk("components", [".tsx", ".ts", ".css"])];
const emojiRe = /\p{Extended_Pictographic}/gu;
const emojiHits = [];
for (const file of uiFiles) {
  const raw = fs.readFileSync(file, "utf8");
  const hits = [...raw.matchAll(emojiRe)].map((m) => m[0]);
  if (hits.length) emojiHits.push({ file, count: hits.length, chars: [...new Set(hits)].slice(0, 5) });
}
const emojiScan = { files: uiFiles.length, hits: emojiHits.length, offen: emojiHits };
log("EMOJI", JSON.stringify({ files: emojiScan.files, hits: emojiScan.hits }));
if (emojiHits.length) fail("emoji-ui", emojiHits.slice(0, 5));

/* ---------- Browser: Styleguide + TV ------------------------------------ */
const browser = await chromium.launch({ headless: true });
const report = { base: BASE, iconFile, emojiScan, styleguide: null, tvFlaeche: null, failures };

const auth = fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined;
const sgCtx = await browser.newContext({ viewport: { width: 1440, height: 1100 }, storageState: auth });
const page = await sgCtx.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 180)));
const res = await page.goto(`${BASE}/dev/styleguide`, { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForTimeout(900);
const styleguide = await page.evaluate((palette) => {
  const cards = [...document.querySelectorAll(".sg-symbol")];
  const expectedSizes = ["20", "28", "56"];
  const cardsData = cards.map((card) => {
    const svgs = [...card.querySelectorAll("svg")];
    return {
      name: card.getAttribute("data-symbol"),
      nameText: card.querySelector(".sg-symbol__name")?.textContent?.trim() ?? "",
      meaning: card.querySelector(".sg-symbol__meaning")?.textContent?.trim() ?? "",
      sizes: svgs.map((svg) => {
        const cs = getComputedStyle(svg);
        const rect = svg.getBoundingClientRect();
        const variant = svg.closest("[data-size]");
        return {
          size: variant?.getAttribute("data-size") ?? null,
          w: Math.round(rect.width),
          h: Math.round(rect.height),
          attrW: Number(svg.getAttribute("width")),
          title: svg.querySelector("title")?.textContent?.trim() ?? "",
          aria: svg.getAttribute("aria-label") ?? "",
          strokeWidth: svg.getAttribute("stroke-width"),
          viewBox: svg.getAttribute("viewBox"),
          fill: cs.fill,
          stroke: cs.stroke,
          shapes: svg.querySelectorAll("path, circle, rect, line, polyline, polygon").length,
        };
      }),
    };
  });
  const allSvg = cardsData.flatMap((c) => c.sizes);
  return {
    status: 0,
    cards: cards.length,
    uniqueNames: new Set(cardsData.map((c) => c.name)).size,
    allHaveName: cardsData.every((c) => c.name && c.nameText === c.name && c.meaning.length > 0),
    allSizes: cardsData.every((c) => expectedSizes.every((s) => c.sizes.some((x) => x.size === s))),
    allTitled: allSvg.every((x) => (x.title || x.aria).length > 0),
    allStroke: allSvg.every((x) => x.strokeWidth === "1.75" && x.viewBox === "0 0 24 24"),
    allPalette: allSvg.every((x) => palette.includes(x.stroke) && x.fill === "none"),
    visible20: cardsData.every((c) => {
      const s = c.sizes.find((x) => x.size === "20");
      return s && s.w >= 18 && s.h >= 18 && s.attrW === 20 && s.shapes > 0;
    }),
    missing: cardsData.filter((c) => !expectedSizes.every((s) => c.sizes.some((x) => x.size === s))).map((c) => c.name),
    foreignColors: [...new Set(allSvg.map((x) => `${x.stroke}|${x.fill}`).filter((v) => !palette.includes(v.split("|")[0]) || v.split("|")[1] !== "none"))],
    svgCount: allSvg.length,
    cardsData,
  };
}, PALETTE);
styleguide.status = res?.status() ?? 0;
report.styleguide = { ...styleguide, cardsData: undefined };
await page.screenshot({ path: `${OUT}/styleguide.png`, fullPage: false });
log("STYLEGUIDE", JSON.stringify({ ...styleguide, cardsData: undefined }));
if (styleguide.status !== 200) fail("styleguide-status", [`Status ${styleguide.status}`]);
if (styleguide.cards !== 60 || styleguide.uniqueNames !== 60) fail("styleguide-anzahl", [`${styleguide.cards}/${styleguide.uniqueNames}`]);
if (!styleguide.allHaveName) fail("styleguide-namen", "Name oder Bedeutung fehlt");
if (!styleguide.allSizes || styleguide.missing.length) fail("styleguide-groessen", styleguide.missing.slice(0, 5));
if (!styleguide.allTitled) fail("styleguide-titel", "SVG ohne aria-label/title");
if (!styleguide.allStroke) fail("styleguide-striche", "nicht 1,75/24er");
if (!styleguide.allPalette || styleguide.foreignColors.length) fail("styleguide-palette", styleguide.foreignColors.slice(0, 5));
if (!styleguide.visible20) fail("styleguide-20px", "nicht sichtbar bei 20 px");
if (pageErrors.length) fail("styleguide-fehler", pageErrors[0]);
await sgCtx.close();

const TV_ROUTES = ["/tv", "/tv/koppeln", "/tv/buehne", "/tv/haus", "/tv/zug", "/tv/kisten", "/tv/chronik", "/tv/budget", "/tv/muell", "/tv/sonntag", "/tv/essen", "/tv/essen/alltag", "/tv/essen/duell", "/tv/essen/sammlung", "/tv/rueckblick", "/tv/familieparty", "/tv/spiele", "/tv/pack", "/tv/uebersicht", "/tv/erinnerung"];
const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: fs.existsSync(TV_STATE) ? TV_STATE : auth });
const tvPage = await tvCtx.newPage();
const tvCases = [];
for (const route of TV_ROUTES) {
  let status = 0;
  let scroll = 0;
  try {
    const r = await tvPage.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 30000 });
    status = r?.status() ?? 0;
    await tvPage.waitForTimeout(220);
    scroll = await tvPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  } catch (e) {
    status = -1;
  }
  tvCases.push({ route, status, overflowX: Math.max(0, scroll), gruen: status === 200 && scroll <= 1 });
}
await tvCtx.close();
const tvGreen = tvCases.filter((c) => c.gruen).length;
report.tvFlaeche = { routen: TV_ROUTES.length, gruen: tvGreen, nichtGruen: tvCases.filter((c) => !c.gruen), viewport: "1920x1080" };
log("TV", JSON.stringify(report.tvFlaeche));
if (tvGreen !== TV_ROUTES.length) fail("tv-flaeche", report.tvFlaeche.nichtGruen.slice(0, 5));

report.failures = failures;
report.summary = {
  symbole: names.length,
  titel: iconFile.labels,
  pfade: allPaths.length,
  doppeltePfade: duplicatePaths.length,
  styleguideKarten: styleguide.cards,
  styleguideGroessen: "20/28/56",
  emojiUiTreffer: emojiHits.length,
  tvGruen: `${tvGreen}/${TV_ROUTES.length}`,
  fehler: failures.length,
};
fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));
log("SUMMARY", JSON.stringify(report.summary));
if (failures.length) log("FAILURES", JSON.stringify(failures).slice(0, 4000));
await browser.close();
process.exitCode = failures.length ? 1 : 0;
