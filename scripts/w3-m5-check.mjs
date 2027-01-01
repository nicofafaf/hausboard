#!/usr/bin/env node
/**
 * Welle W3 – Paket M5: 8 Playwright-Szenarien im Stil „Wenn ich …, und …,
 * dann …“ für Figuren-Werkstatt, Foto-Vorschlag, Speichern, Startseite,
 * TV-Bühne, TV-Diashow und reduzierte Bewegung. Prüft Maße, Überlauf,
 * Touchziele, Schriftgrößen und legt Screenshots unter screenshots/w3 ab.
 *
 * Aufruf: node scripts/w3-m5-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const ROOT = process.cwd();
const SHOTS = path.join(ROOT, "screenshots", "w3");
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 700)}`}`);
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Kleines Testbild (PNG) für den Foto-Vorschlag: dunkles Haar, helle Haut. */
function testPng() {
  const width = 128;
  const height = 128;
  const rows = [];
  for (let y = 0; y < height; y += 1) {
    const row = [0];
    for (let x = 0; x < width; x += 1) {
      let r = 198;
      let g = 142;
      let b = 106;
      if (y < 28) {
        r = 44;
        g = 30;
        b = 22;
      } else if (y > 92 && y < 114 && x > 38 && x < 90) {
        r = 58;
        g = 38;
        b = 26;
      } else if (x < 16 || x > 112) {
        r = 46;
        g = 32;
        b = 24;
      }
      row.push(r, g, b, 255);
    }
    rows.push(Buffer.from(row));
  }
  const raw = Buffer.concat(rows);
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body), 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const kit = await startTvCheck({
  stateSpecs: { SELINA_STATE: "selina", TV_STATE: "tv" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const SELINA = kit.states.SELINA_STATE;
const TV = kit.states.TV_STATE;

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

  // ---------- 1. Grundgesicht wählen ----------
  const handyCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: SELINA,
    locale: "de-DE",
  });
  await handyCtx.addInitScript(() => {
    try {
      localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const handy = await handyCtx.newPage();
  const handyErrors = [];
  handy.on("pageerror", (e) => handyErrors.push(String(e).slice(0, 200)));
  await handy.goto(`${BASE}/figur`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await handy.waitForSelector("form[data-figur-werkstatt]", { timeout: 30000 });
  await sleep(400);

  const readFigur = (page) => page.locator('form[data-figur-werkstatt] input[name="figur"]').inputValue();
  const parseJson = (value) => {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  };
  const equalFigur = (a, b) => JSON.stringify(parseJson(a)) === JSON.stringify(parseJson(b));

  const rangesGesicht = await handy.locator('[data-kategorie="gesicht"] [data-regler] input[type="range"]').count();
  const rangeAttrs = await handy.locator('[data-kategorie="gesicht"] [data-regler] input[type="range"]').evaluateAll((els) =>
    els.map((el) => ({ min: el.getAttribute("min"), max: el.getAttribute("max"), step: el.getAttribute("step") })),
  );
  check("S1: 9 Kopfregler mit Bereich -1..1 und Schritt 0,05", rangesGesicht === 9 && rangeAttrs.every((a) => a.min === "-1" && a.max === "1" && a.step === "0.05"), { rangesGesicht, rangeAttrs: rangeAttrs.slice(0, 2) });
  const vorPreset = await readFigur(handy);
  await handy.click('[data-kategorie-btn="gesichter"]');
  await handy.waitForSelector("[data-preset]");
  const presetCount = await handy.locator("[data-preset]").count();
  const presetIds = await handy.locator("[data-preset]").evaluateAll((els) => els.map((el) => el.getAttribute("data-preset")));
  await handy.locator("[data-preset]").nth(5).click();
  await sleep(200);
  const nachPreset = await readFigur(handy);
  check("S1: Wenn ich ein Grundgesicht wähle, übernimmt die Figur dessen Werte", presetCount === 12 && !equalFigur(vorPreset, nachPreset) && parseJson(nachPreset)?.v === 1 && (await handy.locator(".fw__buehne .figur-anzeige").count()) === 1, { presetCount, presetIds: presetIds.slice(0, 3) });
  await handy.screenshot({ path: path.join(SHOTS, "handy-390x844-gesichter.png") });

  // ---------- 2. Kopfregler ----------
  await handy.click('[data-kategorie-btn="gesicht"]');
  await handy.waitForSelector('[data-kategorie="gesicht"] [data-regler="kopfbreite"] input[type="range"]');
  await handy.locator('[data-kategorie="gesicht"] [data-regler="kopfbreite"] input[type="range"]').evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, "0.5");
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await sleep(200);
  const nachRegler = parseJson(await readFigur(handy));
  const reglerGrid = Object.values(nachRegler?.kopf ?? {}).every((wert) => Math.abs(Math.round(wert * 20) - wert * 20) < 1e-6);
  check("S2: Wenn ich Kopfbreite verstelle, bleibt der Wert in 0,05-Schritten und die Figur übernimmt ihn", nachRegler?.kopf?.kopfbreite === 0.5 && reglerGrid, { kopfbreite: nachRegler?.kopf?.kopfbreite });
  await handy.screenshot({ path: path.join(SHOTS, "handy-390x844-regler.png") });

  // ---------- 3. Frisur + Speichern ----------
  await handy.click('[data-kategorie-btn="haare"]');
  await handy.waitForSelector('[data-opt="frisur"]');
  const alteFrisur = await handy.locator('[data-opt="frisur"].is-selected').first().getAttribute("data-wert");
  const frisurWerte = await handy.locator('[data-opt="frisur"]').evaluateAll((els) => els.map((el) => el.getAttribute("data-wert")));
  const neueFrisur = frisurWerte.find((wert) => wert !== alteFrisur);
  await handy.locator(`[data-opt="frisur"][data-wert="${neueFrisur}"]`).click();
  await sleep(150);
  const vorSpeichern = await readFigur(handy);
  await handy.click("[data-speichern]");
  await handy.waitForURL(/gespeichert=1/, { timeout: 30000 });
  await handy.waitForSelector("form[data-figur-werkstatt]", { timeout: 30000 });
  const nachSpeichern = await readFigur(handy);
  await handy.reload({ waitUntil: "domcontentloaded" });
  await handy.waitForSelector("form[data-figur-werkstatt]", { timeout: 30000 });
  const nachNeuladen = await readFigur(handy);
  check("S3: Wenn ich eine Frisur wechsle und speichere, trägt die Figur nach dem Neuladen dieselben Werte", parseJson(vorSpeichern)?.teile?.frisur === neueFrisur && equalFigur(vorSpeichern, nachSpeichern) && equalFigur(vorSpeichern, nachNeuladen), { alteFrisur, neueFrisur });
  const savedJson = nachNeuladen;
  const savedWerte = parseJson(savedJson);

  // ---------- 4. Foto-Vorschlag + Rückgängig ----------
  await handy.click('[data-kategorie-btn="foto"]');
  await handy.waitForSelector('[data-foto]');
  const vorFoto = await readFigur(handy);
  const netzVorher = [];
  const onRequest = (req) => netzVorher.push({ url: req.url(), method: req.method(), post: (req.postData() ?? "").slice(0, 80) });
  handy.on("request", onRequest);
  await handy.locator('[data-foto]').setInputFiles({ name: "probe.png", mimeType: "image/png", buffer: testPng() });
  await handy.waitForSelector("[data-undo]", { timeout: 15000 });
  await sleep(400);
  handy.off("request", onRequest);
  const nachFoto = await readFigur(handy);
  const bildNetz = netzVorher.filter((r) => r.method !== "GET" || /data:image|base64|\.png|\.jpg|upload/i.test(`${r.url}${r.post}`));
  await handy.screenshot({ path: path.join(SHOTS, "handy-390x844-foto.png") });
  await handy.click("[data-undo]");
  await sleep(250);
  const nachUndo = await readFigur(handy);
  const undoWeg = (await handy.locator("[data-undo]").count()) === 0;
  check("S4: Wenn ich ein Foto wähle, kommt der Vorschlag sofort ohne Netzwerkanfrage, ein Tipp auf Rückgängig stellt alles zurück", !equalFigur(vorFoto, nachFoto) && equalFigur(vorFoto, nachUndo) && undoWeg && bildNetz.length === 0, { geaendert: !equalFigur(vorFoto, nachFoto), anfragen: netzVorher.length, bildNetz });

  // ---------- 5. Startseite zeigt dieselbe Figur ----------
  await handy.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await handy.waitForSelector("[data-hstart-figur] svg[data-figur-json]", { state: "attached", timeout: 30000 });
  await sleep(600);
  const handySicht = await handy.evaluate(() => {
    const link = document.querySelector("[data-hstart-figur]");
    const svg = link?.querySelector("svg");
    const row = [];
    let node = link;
    while (node && node !== document.documentElement) {
      const st = getComputedStyle(node);
      const r = node.getBoundingClientRect();
      row.push({ cls: String(node.className).slice(0, 30), display: st.display, vis: st.visibility, w: Math.round(r.width), h: Math.round(r.height) });
      node = node.parentElement;
    }
    const sr = svg?.getBoundingClientRect();
    return { linkW: link?.getBoundingClientRect().width ?? 0, linkH: link?.getBoundingClientRect().height ?? 0, svgW: sr?.width ?? 0, svgH: sr?.height ?? 0, row };
  });
  check("S5: Figur am Handy sichtbar", handySicht.linkW > 40 && handySicht.linkH > 40 && handySicht.svgW > 20 && handySicht.svgH > 20, handySicht);
  const handyFigur = await handy.locator("[data-hstart-figur] svg[data-figur-json]").first().getAttribute("data-figur-json");
  const handyLink = await handy.locator("[data-hstart-figur]").first().boundingBox();
  const handyOverflow = await handy.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    sh: document.documentElement.scrollHeight,
    iw: window.innerWidth,
    ih: window.innerHeight,
  }));
  check("S5a: Wenn ich speichere und die Startseite am Handy öffne, steht dort dieselbe Figur ohne Überlauf", equalFigur(savedJson, handyFigur) && handyOverflow.sw <= handyOverflow.iw + 1 && handyOverflow.sh <= handyOverflow.ih + 1 && Boolean(handyLink) && handyLink.height >= 44 && handyLink.x >= 0 && handyLink.x + handyLink.width <= 390, { handyOverflow, handyLink });
  await handy.screenshot({ path: path.join(SHOTS, "handy-390x844-start.png") });

  const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: SELINA, locale: "de-DE" });
  await desktopCtx.addInitScript(() => {
    try {
      localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const desktop = await desktopCtx.newPage();
  await desktop.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await desktop.waitForSelector("[data-dstart-figur] svg[data-figur-json]", { timeout: 30000 });
  const desktopFigur = await desktop.locator("[data-dstart-figur] svg[data-figur-json]").first().getAttribute("data-figur-json");
  const desktopOverflow = await desktop.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    sh: document.documentElement.scrollHeight,
    iw: window.innerWidth,
    ih: window.innerHeight,
  }));
  check("S5b: Wenn ich die Startseite am Rechner öffne, steht dort dieselbe Figur ohne Überlauf", equalFigur(savedJson, desktopFigur) && desktopOverflow.sw <= desktopOverflow.iw + 1 && desktopOverflow.sh <= desktopOverflow.ih + 1, { desktopOverflow });
  await desktop.screenshot({ path: path.join(SHOTS, "tv-1280x720-start.png") });
  await desktopCtx.close();

  // ---------- 6. TV-Bühne /tv/figur ----------
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV, locale: "de-DE" });
  const tv = await tvCtx.newPage();
  const tvErrors = [];
  tv.on("pageerror", (e) => tvErrors.push(String(e).slice(0, 200)));
  await tv.goto(`${BASE}/tv/figur`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-figur]", { timeout: 30000 });
  await tv.waitForSelector(".tvf__name[data-figur-json]", { timeout: 30000 });
  await tv.waitForSelector(".tvf__reihe [data-figur3d], .tvf__reihe .figur-buehne__fallback", { timeout: 30000 });
  await sleep(1200);
  const tvFiguren = await tv.locator(".tvf__name").evaluateAll((els) =>
    els.map((el) => ({ name: el.textContent?.trim(), figur: el.getAttribute("data-figur-json") })),
  );
  const selinaTv = tvFiguren.find((e) => e.name === "Selina");
  const posenCount = await tv.locator("[data-tv-figur-pose-btn]").count();
  const tvSchrift = await tv.evaluate(() => {
    const root = document.querySelector(".tvf");
    if (!root) return { min: 0, kleine: [] };
    const kleine = [];
    let min = 999;
    for (const el of root.querySelectorAll("*")) {
      const hatText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 0);
      if (!hatText) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const size = parseFloat(style.fontSize);
      min = Math.min(min, size);
      if (size < 28) kleine.push({ tag: el.tagName, cls: el.className, size, text: (el.textContent ?? "").trim().slice(0, 20) });
    }
    return { min, kleine };
  });
  const tvOverflow = await tv.evaluate(() => {
    const root = document.querySelector(".tvf");
    const rect = root?.getBoundingClientRect();
    return {
      sw: document.documentElement.scrollWidth,
      sh: document.documentElement.scrollHeight,
      iw: window.innerWidth,
      ih: window.innerHeight,
      bottom: rect?.bottom ?? 0,
      right: rect?.right ?? 0,
    };
  });
  await tv.screenshot({ path: path.join(SHOTS, "tv-1280x720-figur-tv.png") });
  await tv.click('[data-tv-figur-pose-btn="jubeln"]');
  await sleep(500);
  const poseAktiv = await tv.locator("[data-tv-figur]").getAttribute("data-tv-figur-pose");
  const poseGedrueckt = await tv.locator('[data-tv-figur-pose-btn="jubeln"]').getAttribute("aria-pressed");
  await tv.screenshot({ path: path.join(SHOTS, "tv-1280x720-figur.png") });
  check("S6: Wenn ich die TV-Bühne öffne und eine Pose wähle, wechselt die Pose, dieselbe Figur steht da, Schrift ≥ 28 px und kein Überlauf", selinaTv ? equalFigur(savedJson, selinaTv.figur) : false, { selinaTv: Boolean(selinaTv), figuren: tvFiguren.length });
  check("S6b: TV-Bühne: 5 Posen, Posenwechsel, Schrift ≥ 28 px, kein Überlauf", posenCount === 5 && poseAktiv === "jubeln" && poseGedrueckt === "true" && tvSchrift.min >= 28 && tvOverflow.sw <= tvOverflow.iw + 1 && tvOverflow.sh <= tvOverflow.ih + 1 && tvOverflow.bottom <= 720 && tvErrors.length === 0, { posenCount, poseAktiv, tvSchrift, tvOverflow, tvErrors });

  // ---------- 7. TV-Diashow ----------
  await tv.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await tv.waitForSelector("[data-tvh-home] svg[data-figur-json]", { timeout: 30000 });
  // Bis zur Heute-Folie blättern, damit die Figuren sichtbar sind.
  for (let i = 0; i < 8; i += 1) {
    const slide = await tv.locator("[data-tvh-root]").getAttribute("data-tvh-slide");
    if (slide === "heute") break;
    await tv.keyboard.press("ArrowRight");
    await sleep(350);
  }
  await tv.waitForSelector('[data-tvh-home] svg[data-figur-json]', { timeout: 15000 });
  const diaFiguren = await tv.locator("[data-tvh-folie]", { has: tv.locator("[data-tvh-home]") }).evaluateAll((folien) => {
    const out = [];
    for (const folie of folien) {
      for (const home of folie.querySelectorAll("[data-tvh-home]")) {
        const svg = home.querySelector("svg[data-figur-json]");
        out.push({ person: home.getAttribute("data-tvh-home"), name: home.textContent?.trim(), figur: svg?.getAttribute("data-figur-json") ?? null });
      }
    }
    return out;
  });
  const selinaDia = diaFiguren.find((e) => /Selina/i.test(e.name ?? ""));
  const gemeinsame = await tv.locator("[data-tvh-shared] svg[data-figur-json]").count();
  await tv.screenshot({ path: path.join(SHOTS, "tv-1280x720-diashow.png") });
  check("S7: Wenn ich die TV-Diashow öffne, zeigen die Figuren dieselben Reglerwerte wie in der Werkstatt", Boolean(selinaDia) && equalFigur(savedJson, selinaDia?.figur) && diaFiguren.length >= 1, { anzahl: diaFiguren.length, selina: Boolean(selinaDia), gemeinsame });
  await tvCtx.close();

  // ---------- 8. Reduzierte Bewegung + Handy-Maße ----------
  const ruhigCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: SELINA,
    locale: "de-DE",
    reducedMotion: "reduce",
  });
  const ruhig = await ruhigCtx.newPage();
  await ruhig.goto(`${BASE}/figur`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await ruhig.waitForSelector("form[data-figur-werkstatt]", { timeout: 30000 });
  await sleep(1200);
  const ruhigZustand = await ruhig.evaluate(() => {
    const stage = document.querySelector(".fw__buehne [data-figur3d]");
    return stage ? { art: stage.getAttribute("data-figur3d"), ruhig: stage.getAttribute("data-figur-ruhig") } : null;
  });
  const masse = await ruhig.evaluate(() => {
    const form = document.querySelector("form[data-figur-werkstatt]");
    if (!form) return null;
    const zuKlein = [];
    for (const el of form.querySelectorAll('button, a, input[type="range"], label.fw-btn, label.fw-opt, [role="tab"]')) {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || rect.width === 0 || rect.height === 0) continue;
      if (rect.height < 44 || rect.width < 44) {
        zuKlein.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), w: Math.round(rect.width), h: Math.round(rect.height), text: (el.textContent ?? "").trim().slice(0, 16) });
      }
    }
    const schriftKlein = [];
    for (const el of form.querySelectorAll("*")) {
      const hatText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 0);
      if (!hatText) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const size = parseFloat(style.fontSize);
      if (size < 16) schriftKlein.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), size, text: (el.textContent ?? "").trim().slice(0, 16) });
    }
    const buehne = form.querySelector(".fw__buehne")?.getBoundingClientRect();
    const leiste = form.querySelector(".fw__leiste")?.getBoundingClientRect();
    const panel = form.querySelector(".fw__panel")?.getBoundingClientRect();
    return {
      zuKlein,
      schriftKlein,
      overflow: { sw: document.documentElement.scrollWidth, iw: window.innerWidth },
      reihenfolge: Boolean(buehne && leiste && panel && buehne.bottom <= leiste.top + 1 && leiste.bottom <= panel.top + 1),
    };
  });
  await ruhig.click('[data-pose="winken"]');
  await sleep(200);
  const poseGewaehlt = await ruhig.locator('[data-pose="winken"]').getAttribute("aria-pressed");
  await ruhig.screenshot({ path: path.join(SHOTS, "handy-390x844-handy.png"), fullPage: false });
  check("S8: Wenn ich reduzierte Bewegung eingestellt habe und die Werkstatt am Handy öffne, steht die Figur ruhig, alles passt ohne Überlauf, Ziele ≥ 44 px, Schrift ≥ 16 px", Boolean(ruhigZustand) && (ruhigZustand.art === "svg" || ruhigZustand.ruhig === "true") && Boolean(masse) && masse.overflow.sw <= masse.overflow.iw + 1 && masse.zuKlein.length === 0 && masse.schriftKlein.length === 0 && masse.reihenfolge && poseGewaehlt === "true", { ruhigZustand, masse });

  check("Keine Fehler im Browser (Handy, TV)", handyErrors.length === 0 && tvErrors.length === 0, { handyErrors, tvErrors });
  await handyCtx.close();
  await ruhigCtx.close();
} catch (error) {
  check("Ablauf ohne Ausnahme", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  if (browser) await browser.close().catch(() => {});
  await kit.cleanup();
}

const shots = fs.readdirSync(SHOTS).filter((n) => n.endsWith(".png"));
const pflicht = [
  "handy-390x844-gesichter.png",
  "handy-390x844-regler.png",
  "handy-390x844-foto.png",
  "handy-390x844-start.png",
  "handy-390x844-handy.png",
  "tv-1280x720-start.png",
  "tv-1280x720-figur-tv.png",
  "tv-1280x720-figur.png",
  "tv-1280x720-diashow.png",
];
check("Screenshots 390×844 und 1280×720 vorhanden", pflicht.every((n) => shots.includes(n)), { fehlen: pflicht.filter((n) => !shots.includes(n)) });

console.log(`\n${results.length - failures.length}/${results.length} Prüfungen bestanden.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure.sentence}${failure.detail === undefined ? "" : ` · ${JSON.stringify(failure.detail).slice(0, 400)}`}`);
  process.exit(1);
}
console.log("\nW3 M5: alle 8 Szenarien bestanden.");
