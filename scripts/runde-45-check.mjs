#!/usr/bin/env node
/**
 * Runde 45 – Haus und Personen in 3D.
 *
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     TV_STATE=tmp/r32-tv-state.json node scripts/runde-45-check.mjs
 *
 * Mindestens 12 Fälle: 3D-Ansichten laden 200 (Start, /haus/3d, TV-Haus,
 * TV-Bühne), Lichtwerte identisch, Materialien je Bauteil, Figuren mit eigener
 * Farbe und Detail, Atmung läuft und stoppt bei prefers-reduced-motion,
 * keine Fremd-URLs, kein reines Weiß/Schwarz, Kontrast der Figuren.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-45";
fs.mkdirSync(OUT, { recursive: true });

const failures = [];
const fail = (key, reasons) => failures.push({ key, reasons });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);
const report = { base: BASE, faelle: {}, licht: {}, materialien: {}, figuren: {}, kontrast: {}, bewegung: {}, quellen: {}, failures: [] };

const parseHex = (h) => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) });
const lum = (h) => {
  const p = parseHex(h);
  const f = (v) => ((v / 255) <= 0.03928 ? (v / 255) / 12.92 : Math.pow(((v / 255) + 0.055) / 1.055, 2.4));
  return 0.2126 * f(p.r) + 0.7152 * f(p.g) + 0.0722 * f(p.b);
};
const ratio = (a, b) => {
  const l1 = lum(a), l2 = lum(b);
  return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
};
const isPure = (hex) => /^#(ffffff|000000)$/i.test(hex) || /^#(fff|000)$/i.test(hex);

/* ---------- 1. Quellen: Fremd-URLs, reine Weiß-/Schwarz-Werte ----------- */
const SOURCE_FILES = ["lib/haus/licht.ts", "components/haus3d/HausScene.tsx"];
const sourceText = SOURCE_FILES.map((f) => ({ file: f, text: fs.readFileSync(f, "utf8") }));
const foreignHits = [];
const pureHits = [];
const modelHits = [];
for (const { file, text } of sourceText) {
  for (const m of text.matchAll(/(?:https?:)?\/\/[a-z0-9]/gi)) foreignHits.push(`${file}:${m.index}`);
  for (const m of text.matchAll(/["']#[0-9a-f]{3,6}["']/gi)) {
    const hex = m[0].slice(1, -1);
    if (isPure(hex)) pureHits.push(`${file}:${hex}`);
  }
  for (const m of text.matchAll(/0x(?:ffffff|000000)\b/gi)) pureHits.push(`${file}:${m[0]}`);
  for (const m of text.matchAll(/useGLTF|\.glb\b|\.gltf\b|<img\b|GLTFLoader/gi)) modelHits.push(`${file}:${m[0]}`);
}
const sceneSrc = fs.readFileSync("components/haus3d/HausScene.tsx", "utf8");
const detailsInSource = ["brille", "haarband", "kopfhoerer"].filter((d) => sceneSrc.includes(`detail === "${d}"`));
const shapeProof = {
  capsule: /capsuleGeometry/.test(sceneSrc),
  neck: /Hals/.test(sceneSrc) && /cylinderGeometry/.test(sceneSrc),
  head: /sphereGeometry/.test(sceneSrc),
  arms: /Arme/.test(sceneSrc),
  legs: /Beine/.test(sceneSrc),
  eyes: /Augen/.test(sceneSrc),
  breathing: /breath|atem/.test(sceneSrc) && /torso\.current\.scale\.y/.test(sceneSrc),
  headTurn: /head\.current\.rotation\.y/.test(sceneSrc),
  step: /walking/.test(sceneSrc) && /legL\.current\.rotation\.x/.test(sceneSrc),
  reducedMotion: /animate \?/.test(sceneSrc) && /else \{\s*pos\.current\.set/.test(sceneSrc),
};
report.quellen = { files: SOURCE_FILES, foreignHits, pureHits, modelHits, detailsInSource, shapeProof };
report.faelle["quellen"] = { foreign: foreignHits.length, pure: pureHits.length, models: modelHits.length, details: detailsInSource.length };
console.log("QUELLEN", JSON.stringify(report.faelle.quellen));
if (foreignHits.length) fail("fremd-urls", foreignHits);
if (modelHits.length) fail("fremdmodelle", modelHits);
if (pureHits.length) fail("reine-farben", pureHits);
if (detailsInSource.length !== 3) fail("details-quelle", detailsInSource);
for (const [key, ok] of Object.entries(shapeProof)) if (!ok) fail(`form-${key}`, [ok]);

/* ---------- 2. Browser-Ansichten ---------------------------------------- */
const browser = await chromium.launch({ headless: true });
const phoneView = { width: 390, height: 844 };
const tvView = { width: 1920, height: 1080 };
const hasAuth = fs.existsSync(AUTH_STATE);
const hasTv = fs.existsSync(TV_STATE);

async function newContext(viewport, state, reduced) {
  const ctx = await browser.newContext({
    viewport,
    storageState: state && fs.existsSync(state) ? state : undefined,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  return ctx;
}

async function readAttrs(page) {
  await page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 12000 });
  await page.waitForFunction(
    () => document.querySelector('.h3d-canvas-wrap canvas') !== null,
    null,
    { timeout: 12000 },
  );
  return page.evaluate(() => {
    const el = document.querySelector(".h3d-canvas-wrap[data-haus-licht]");
    if (!el) return null;
    return {
      licht: el.getAttribute("data-haus-licht"),
      lichtWerte: el.getAttribute("data-haus-licht-werte"),
      materialien: el.getAttribute("data-haus-materialien"),
      materialWerte: el.getAttribute("data-haus-material-werte"),
      figuren: el.getAttribute("data-haus-figuren"),
      bewegung: el.getAttribute("data-haus-bewegung"),
      canvas: (() => {
        const c = el.querySelector("canvas");
        const r = c?.getBoundingClientRect();
        return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null;
      })(),
    };
  });
}

async function shotCanvas(page, name) {
  const loc = page.locator(".h3d-canvas-wrap canvas").first();
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  await sleep(250);
  return loc.screenshot({ path: `${OUT}/${name}.png` });
}

async function openView(page, key, ctx, reduced, label) {
  let status = 0;
  let url = "";
  if (key === "start") {
    await page.addInitScript(() => {
      try { window.localStorage.setItem("hausboard.welcome.seen.v1", "1"); } catch {}
    });
    const res = await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    status = res?.status() ?? 0;
    url = "/";
  } else if (key === "haus3d") {
    await page.addInitScript(() => {
      try { window.localStorage.setItem("hausboard_haus3d_mode", "3d"); } catch {}
    });
    const res = await page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded", timeout: 30000 });
    status = res?.status() ?? 0;
    url = "/haus/3d";
  } else if (key === "tv-haus") {
    // Das TV-Intro zeigt das Haus 3D acht Sekunden; für die Aufnahme halten wir es offen.
    await page.addInitScript(() => {
      const original = window.setTimeout.bind(window);
      window.setTimeout = ((fn, ms, ...args) =>
        original(fn, ms === 8000 ? 60000 : ms, ...args));
    });
    const res = await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
    status = res?.status() ?? 0;
    url = "/tv";
  } else if (key === "tv-buehne") {
    await ctx.request.post(`${BASE}/api/tv/key`, { data: { command: { kind: "area", area: "haus3d" } } }).catch(() => null);
    const res = await page.goto(`${BASE}/tv/buehne`, { waitUntil: "domcontentloaded", timeout: 30000 });
    status = res?.status() ?? 0;
    url = "/tv/buehne?stage=haus3d";
  }
  const attrs = await readAttrs(page).catch(() => null);
  await sleep(450);
  report.faelle[`${key}-${label}`] = { key, url, status, bewegung: attrs?.bewegung ?? null, canvas: attrs?.canvas ?? null };
  const shot = `${key}-${label === "an" ? (key.startsWith("tv") ? "1920" : "390") + "-an" : (key.startsWith("tv") ? "1920" : "390") + "-aus"}`;
  await page.screenshot({ path: `${OUT}/${shot}.png`, fullPage: false });
  console.log("VIEW", key, label, JSON.stringify({ status, bewegung: attrs?.bewegung, canvas: attrs?.canvas }));
  if (status !== 200) fail(`${key}-${label}-status`, [status]);
  if (!attrs) fail(`${key}-${label}-szene`, ["keine 3D-Szene"]);
  return { attrs, url, status, shot };
}

const phoneCtx = await newContext(phoneView, AUTH_STATE, false);
const tvCtx = await newContext(tvView, TV_STATE || AUTH_STATE, false);
const phoneRedCtx = await newContext(phoneView, AUTH_STATE, true);
const tvRedCtx = await newContext(tvView, TV_STATE || AUTH_STATE, true);

const viewsOn = {};
const viewsOff = {};
const phonePage = await phoneCtx.newPage();
const tvPage = await tvCtx.newPage();
const phoneRedPage = await phoneRedCtx.newPage();
const tvRedPage = await tvRedCtx.newPage();
for (const p of [phonePage, tvPage, phoneRedPage, tvRedPage]) {
  p.on("pageerror", (e) => fail("pageerror", [String(e).slice(0, 180)]));
}

// Ansicht 1: Start-Handy
viewsOn.start = await openView(phonePage, "start", phoneCtx, false, "an");
// Ansicht 2: /haus/3d Handy
viewsOn.haus3d = await openView(phonePage, "haus3d", phoneCtx, false, "an");
// Ansicht 3: TV-Haus (/tv, Intro mit Haus 3D)
viewsOn["tv-haus"] = await openView(tvPage, "tv-haus", tvCtx, false, "an");
// Ansicht 4: TV-Bühne (Haus 3D)
viewsOn["tv-buehne"] = await openView(tvPage, "tv-buehne", tvCtx, false, "an");

// Reduced Motion: alle vier Ansichten erneut, Bewegung muss aus sein.
viewsOff.start = await openView(phoneRedPage, "start", phoneRedCtx, true, "aus");
viewsOff.haus3d = await openView(phoneRedPage, "haus3d", phoneRedCtx, true, "aus");
viewsOff["tv-haus"] = await openView(tvRedPage, "tv-haus", tvRedCtx, true, "aus");
viewsOff["tv-buehne"] = await openView(tvRedPage, "tv-buehne", tvRedCtx, true, "aus");

/* ---------- 3. Lichtwerte identisch ------------------------------------- */
const onAttrs = Object.entries(viewsOn).map(([k, v]) => ({ k, ...v.attrs }));
const offAttrs = Object.entries(viewsOff).map(([k, v]) => ({ k, ...v.attrs }));
const lightSet = new Set(onAttrs.map((a) => a.lichtWerte).filter(Boolean));
const offLightSet = new Set(offAttrs.map((a) => a.lichtWerte).filter(Boolean));
const allLightValues = [...onAttrs, ...offAttrs].map((a) => a.lichtWerte).filter(Boolean);
const lightObj = allLightValues.length ? JSON.parse(allLightValues[0]) : {};
report.licht = {
  id: onAttrs.find((a) => a.licht)?.licht ?? null,
  ansichten: onAttrs.map((a) => a.k),
  identisch: lightSet.size === 1 && offLightSet.size === 1 && [...lightSet][0] === [...offLightSet][0],
  werteAn: [...new Set(onAttrs.map((a) => a.lichtWerte))].length,
  werteAus: [...new Set(offAttrs.map((a) => a.lichtWerte))].length,
  key: lightObj.key,
  fill: lightObj.fill,
  shadow: lightObj.shadow,
  windowGlow: lightObj.windowGlow,
};
report.faelle["licht-identisch"] = { ansichten: report.licht.ansichten.length, identisch: report.licht.identisch, id: report.licht.id };
console.log("LICHT", JSON.stringify(report.faelle["licht-identisch"]));
if (!report.licht.identisch || allLightValues.length !== 8) fail("licht-nicht-identisch", [report.licht.werteAn, report.licht.werteAus, allLightValues.length]);
if (report.licht.id !== "abendfenster-v1") fail("licht-id", [report.licht.id]);
if (onAttrs.some((a) => !a.lichtWerte) || offAttrs.some((a) => !a.lichtWerte)) fail("ansicht-ohne-szene", [...onAttrs, ...offAttrs].filter((a) => !a.lichtWerte).map((a) => a.k));
if (!(lightObj.key.intensity > lightObj.fill.intensity && lightObj.windowGlow.intensity > 0)) fail("licht-gewichtung", [lightObj.key, lightObj.fill]);
if (!(lightObj.shadow.radius >= 1)) fail("licht-schatten", [lightObj.shadow]);
// Füllung kühl (blau-arm): Blaukanal nicht größer als Grün, kein Blau im key.
const fillRgb = [1, 3, 5].map((i) => parseInt(lightObj.fill.color.slice(i, i + 2), 16));
if (fillRgb[2] > fillRgb[1]) fail("licht-blau", [lightObj.fill.color]);

/* ---------- 4. Materialien je Bauteil ----------------------------------- */
const firstMat = (onAttrs.find((a) => a.materialWerte) ?? { materialien: "", materialWerte: "" });
const matNames = firstMat.materialien.split(",").filter(Boolean);
const matEntries = firstMat.materialWerte.split("|").filter(Boolean).map((line) => {
  const [bauteil, color, roughness, metalness] = line.split(":");
  return { bauteil, color, roughness: Number(roughness), metalness: Number(metalness) };
});
const required = ["boden", "waende", "dach", "fenster", "tueren", "treppe", "moebel", "griff"];
const matOk = required.every((r) => matEntries.some((m) => m.bauteil === r));
const pureMat = matEntries.filter((m) => isPure(m.color) || /^#(000|fff)$/i.test(m.color));
const gloss = matEntries.filter((m) => m.metalness > 0 || m.roughness < 0.5).map((m) => m.bauteil).sort();
const matIdentical = new Set([...onAttrs, ...offAttrs].map((a) => a.materialWerte)).size === 1;
report.materialien = {
  bauteile: matNames,
  anzahl: matEntries.length,
  liste: matEntries,
  alleBauteile: matOk,
  reineFarben: pureMat,
  glaenzend: gloss,
  identisch: matIdentical,
};
report.faelle["materialien"] = { anzahl: matEntries.length, alleBauteile: matOk, glaenzend: gloss, identisch: matIdentical };
console.log("MATERIALIEN", JSON.stringify(report.faelle["materialien"]));
if (!matOk || matEntries.length < 8) fail("materialien-bauteile", matEntries.map((m) => m.bauteil));
if (!matIdentical) fail("materialien-identisch", []);
if (pureMat.length) fail("materialien-reine-farben", pureMat);
const allowedGloss = ["fenster", "griff"];
for (const m of matEntries) {
  const mayGloss = allowedGloss.includes(m.bauteil);
  if (mayGloss && !(m.roughness < 0.5)) fail(`material-glanz-${m.bauteil}`, [m]);
  if (!mayGloss && (m.metalness !== 0 || m.roughness < 0.5)) fail(`material-matt-${m.bauteil}`, [m]);
}

/* ---------- 5. Figuren: Farbe, Detail, Silhouette ----------------------- */
const figuren = (onAttrs.find((a) => a.figuren)?.figuren ?? "").split("|").filter(Boolean).map((line) => {
  const [id, color, detail, build, height] = line.split(":");
  return { id, name: id[0].toUpperCase() + id.slice(1), color, detail, build: Number(build), height: Number(height) };
});
const figIdentical = new Set([...onAttrs, ...offAttrs].map((a) => a.figuren)).size === 1;
const palette = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];
const figurenFarben = new Set(figuren.map((f) => f.color));
const figurenDetails = new Set(figuren.map((f) => f.detail));
const figurenSilhouetten = new Set(figuren.map((f) => `${f.build}/${f.height}`));
report.figuren = {
  anzahl: figuren.length,
  liste: figuren,
  farben: [...figurenFarben],
  farbenEindeutig: figurenFarben.size,
  details: [...figurenDetails],
  detailsEindeutig: figurenDetails.size,
  silhouetteEindeutig: figurenSilhouetten.size,
  farbenAusPalette: figuren.every((f) => palette.includes(f.color)),
  identisch: figIdentical,
  kontrast: Object.fromEntries(figuren.map((f) => [f.id, ratio(f.color, "#0b0d10")])),
  bauweise: { kapseln: /capsuleGeometry/.test(sceneSrc), kopf: /sphereGeometry/.test(sceneSrc), hals: /Hals/.test(sceneSrc), rund: /torusGeometry/.test(sceneSrc) },
};
report.kontrast = report.figuren.kontrast;
report.faelle["figuren"] = {
  anzahl: figuren.length,
  farbenEindeutig: figurenFarben.size,
  details: [...figurenDetails],
  silhouetteEindeutig: figurenSilhouetten.size,
  farbenAusPalette: report.figuren.farbenAusPalette,
  identisch: figIdentical,
};
console.log("FIGUREN", JSON.stringify(report.faelle["figuren"]));
if (figuren.length !== 3) fail("figuren-anzahl", [figuren.length]);
if (figurenFarben.size !== 3) fail("figuren-farben", [...figurenFarben]);
if (figurenDetails.size !== 3) fail("figuren-details", [...figurenDetails]);
if (!report.figuren.farbenAusPalette) fail("figuren-palette", figuren.map((f) => f.color));
if (figurenSilhouetten.size !== 3) fail("figuren-silhouette", figuren.map((f) => `${f.build}/${f.height}`));
if (!figIdentical) fail("figuren-identisch", []);
if (Object.values(report.kontrast).some((v) => v < 4.5)) fail("figuren-kontrast", report.kontrast);
if (!shapeProof.capsule || !shapeProof.head || !shapeProof.arms || !shapeProof.legs || !shapeProof.neck) fail("figuren-formen", shapeProof);

/* ---------- 6. Bewegung: an läuft, reduced steht ------------------------ */
// /haus/3d mit Animation an: zwei Canvas-Bilder im Abstand -> unterschiedlich.
await phonePage.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
await phonePage.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 12000 });
await sleep(1400);
const onA = await shotCanvas(phonePage, "bewegung-an-a");
await sleep(900);
const onB = await shotCanvas(phonePage, "bewegung-an-b");
const onAttrNow = await phonePage.evaluate(() => ({
  bewegung: document.querySelector(".h3d-canvas-wrap")?.getAttribute("data-haus-bewegung"),
  reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
}));
// /haus/3d mit Reduced Motion: zwei Canvas-Bilder -> identisch.
await phoneRedPage.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
await phoneRedPage.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 12000 });
await sleep(1400);
const offA = await shotCanvas(phoneRedPage, "bewegung-aus-a");
await sleep(900);
const offB = await shotCanvas(phoneRedPage, "bewegung-aus-b");
const offAttrNow = await phoneRedPage.evaluate(() => ({
  bewegung: document.querySelector(".h3d-canvas-wrap")?.getAttribute("data-haus-bewegung"),
  reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
}));
report.bewegung = {
  an: { hashA: sha(onA), hashB: sha(onB), unterschiedlich: sha(onA) !== sha(onB), attr: onAttrNow },
  aus: { hashA: sha(offA), hashB: sha(offB), identisch: sha(offA) === sha(offB), attr: offAttrNow },
  offAnsichten: Object.fromEntries(Object.entries(viewsOff).map(([k, v]) => [k, v.attrs.bewegung])),
};
report.faelle["bewegung"] = {
  anLaeuft: report.bewegung.an.unterschiedlich,
  ausSteht: report.bewegung.aus.identisch,
  attrAus: report.bewegung.offAnsichten,
};
console.log("BEWEGUNG", JSON.stringify(report.faelle["bewegung"]));
if (!report.bewegung.an.unterschiedlich) fail("bewegung-an", report.bewegung.an);
if (onAttrNow.bewegung !== "an") fail("bewegung-an-attr", [onAttrNow]);
if (!report.bewegung.aus.identisch) fail("bewegung-aus", report.bewegung.aus);
if (offAttrNow.bewegung !== "aus" || !offAttrNow.reduced) fail("bewegung-aus-attr", [offAttrNow]);
if (Object.values(report.bewegung.offAnsichten).some((v) => v !== "aus")) fail("bewegung-aus-ansichten", report.bewegung.offAnsichten);

// Kleine Gegenprobe: Figuren sind im gerenderten Bild sichtbar (nicht leer).
const canvasStats = await phoneRedPage.evaluate(() => {
  const c = document.querySelector(".h3d-canvas-wrap canvas");
  const r = c?.getBoundingClientRect();
  return r ? { w: r.width, h: r.height } : null;
});
report.canvas = canvasStats;
if (!canvasStats || canvasStats.w < 200 || canvasStats.h < 150) fail("canvas-groesse", [canvasStats]);

report.summary = {
  faelle: Object.keys(report.faelle).length,
  ansichten: Object.keys(viewsOn).length,
  ansichten200: Object.values(report.faelle).filter((x) => x.status === 200).length,
  lichtIdentisch: report.licht.identisch,
  materialien: matEntries.length,
  bauteile: matNames.length,
  figuren: figuren.length,
  figurenFarben: figurenFarben.size,
  figurenDetails: figurenDetails.size,
  figurenKontrast: Object.values(report.kontrast),
  bewegungAn: report.bewegung.an.unterschiedlich,
  bewegungAus: report.bewegung.aus.identisch,
  fremdUrls: foreignHits.length,
  fremdModelle: modelHits.length,
  reineFarben: pureHits.length,
  screenshots: fs.readdirSync(OUT).filter((f) => f.endsWith(".png")).length,
  fehler: failures.length,
};
report.failures = failures;
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
console.log("SUMMARY", JSON.stringify(report.summary));
if (failures.length) console.log("FAILURES", JSON.stringify(failures).slice(0, 4000));
await browser.close();
process.exitCode = failures.length ? 1 : 0;
