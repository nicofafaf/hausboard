#!/usr/bin/env node
/**
 * Activity am TV (/tv/activity) und am Handy (/activity, /activity/[code]):
 * ein echter Durchlauf mit zwei Familien-Handys und zwei Fernsehern
 * (1920 × 1080 und 1280 × 720). Geprüft werden:
 * - Runde eröffnen, TV übernimmt die Lobby, Beitritt mit Raumcode und Teamwahl
 * - Begriff nur am Handy der darstellenden Person – nie am TV, nie am anderen Handy
 * - Richtig (+1), Weiter (kein Punkt), Zuguhr läuft ab, Zwischenstand, Teamwechsel
 * - mehrere Runden (2 Runden, 2 Teams), Sieg eines Teams, Ergebnis am Handy
 * - Maßwerte am TV (Schrift >= 28 px, Ziele >= 56 px, Kontrast >= 4,5:1, Palette,
 *   kein Scrollen, nichts angeschnitten, keine Emojis, keine Tastenhinweise)
 *   und am Handy (Schrift >= 16 px, Ziele >= 44 px)
 * - /tv/spiele zeigt Activity als Karte, /bereich/spiele als eigenes Spiel
 * Screenshots und Messwerte landen unter screenshots/activity.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3017 TV_STATE=/tmp/activity-tv-state.json \
 *   ACTIVITY_PINS='{"nico":"22012","selina":"22811"}' \
 *   node scripts/activity-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/activity-tv-state.json";
const OUT = path.join(process.cwd(), "screenshots", "activity");
const PINS = JSON.parse(process.env.ACTIVITY_PINS ?? "{}");

const report = { generatedAt: new Date().toISOString(), base: BASE, ok: true, failures: [], schritte: [], privacy: [], messungen: {} };
function fail(key, detail) {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 600));
}
function check(key, ok, detail) {
  if (!ok) fail(key, detail);
  return ok;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- Messfunktionen im Browser --------------------------------------

const TV_MEASURE = () => {
  const root = document.querySelector("[data-tvka-root]");
  if (!root) return { missing: true };
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const palette = [[11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173]];
  const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  const lum = (rgb) => {
    const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const contrast = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const bgOf = (el) => {
    let node = el;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      const rgb = parseRGB(cs.backgroundColor);
      if (rgb.length >= 3 && (rgb[3] ?? 1) > 0.6) return rgb;
      node = node.parentElement;
    }
    return [11, 13, 16];
  };
  const rect = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; };

  let minFont = 999, minFontText = "", maxFont = 0;
  const colors = new Set();
  const textInfo = [];
  const seen = new Set();
  const texts = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) { minFont = size; minFontText = text.slice(0, 30); }
    if (size > maxFont) maxFont = size;
    colors.add(cs.color);
    const fg = parseRGB(cs.color);
    const bg = bgOf(el);
    textInfo.push({ text: text.slice(0, 28), px: size, color: cs.color, contrast: Number(contrast(fg, bg).toFixed(2)) });
    const r = el.getBoundingClientRect();
    // Senkrechter Glyphenüberhang (Serif bei Zeilenhöhe 1) ist kein Abschneiden;
    // waagerechter Überlauf und Elemente außerhalb des Bildes schon.
    if (el.scrollWidth > el.clientWidth + 2 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 || r.left < -0.5 || r.top < -0.5) {
      texts.push({ text: text.slice(0, 24), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, rect: rect(el) });
    }
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.borderTopColor, cs.borderBottomColor, cs.backgroundColor, cs.outlineColor]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
    }
  }
  const rgbList = [...colors].map((c) => ({ raw: c, rgb: parseRGB(c) })).filter((c) => c.rgb.length >= 3);
  const badColors = rgbList.filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb)).map((c) => c.raw);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);
  const targets = [...root.querySelectorAll("a[href], button")].filter(visible);
  const smallTargets = targets.map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 24), ...rect(el) })).filter((t) => t.w < 56 || t.h < 56);
  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    if (el.closest(".tvka__backdrop")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }
  return {
    phase: root.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? null,
    minFont: Number(minFont.toFixed(2)), minFontText, maxFont: Number(maxFont.toFixed(2)),
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast,
    smallTargets,
    cut: cut.slice(0, 8),
    clippedText: texts.slice(0, 8),
    kbd: root.querySelectorAll("kbd").length,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollH: document.body.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    textInfo,
  };
};

const HAND_MEASURE = () => {
  const root = document.querySelector(".act-page");
  if (!root) return { missing: true };
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const palette = [[11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173]];
  const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  const lum = (rgb) => {
    const f = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const contrast = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const bgOf = (el) => {
    // Nur deckende Flächen zählen; leichte Tönungen (Alpha <= 0.6) liegen
    // sichtbar über dem dunklen Grund und verfälschen den Kontrast.
    let node = el;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      const rgb = parseRGB(cs.backgroundColor);
      if (rgb.length >= 3 && (rgb[3] ?? 1) > 0.6) return rgb;
      node = node.parentElement;
    }
    return [11, 13, 16];
  };
  let minFont = 999, minFontText = "";
  const colors = new Set();
  const textInfo = [];
  const clipped = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) { minFont = size; minFontText = text.slice(0, 30); }
    colors.add(cs.color);
    textInfo.push({ text: text.slice(0, 28), px: size, contrast: Number(contrast(parseRGB(cs.color), bgOf(el)).toFixed(2)) });
    if (el.scrollWidth > el.clientWidth + 1) clipped.push({ text: text.slice(0, 24), sw: el.scrollWidth, cw: el.clientWidth });
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.borderTopColor, cs.backgroundColor, cs.outlineColor]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
    }
  }
  const rgbList = [...colors].map((c) => ({ raw: c, rgb: parseRGB(c) })).filter((c) => c.rgb.length >= 3);
  const badColors = rgbList.filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb)).map((c) => c.raw);
  const targets = [...root.querySelectorAll("a[href], button")].filter(visible);
  const smallTargets = targets.map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 24), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) })).filter((t) => t.w < 44 || t.h < 44);
  return {
    minFont: Number(minFont.toFixed(2)), minFontText,
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast: textInfo.filter((t) => t.contrast < 4.5),
    smallTargets,
    clipped: clipped.slice(0, 6),
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    kbd: root.querySelectorAll("kbd").length,
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    textInfo,
  };
};

function checkTv(label, width, m) {
  if (m.missing) return check(`${label}-fehlt`, false, m);
  const checks = {
    schrift28: m.minFont >= 28,
    farben: m.badColors.length === 0,
    kontrast: m.lowContrast.length === 0,
    ziele56: m.smallTargets.length === 0,
    nichtsAngeschnitten: m.cut.length === 0 && m.clippedText.length === 0,
    keinScrollen: m.docScrollW <= m.innerW && m.docScrollH <= m.innerH && m.bodyScrollH <= m.innerH,
    keineEmojis: !m.hasEmoji,
    keineTastenhinweise: m.kbd === 0,
  };
  for (const [k, ok] of Object.entries(checks)) {
    if (!ok) fail(`${label}-${k}`, { minFont: m.minFont, minFontText: m.minFontText, badColors: m.badColors, lowContrast: m.lowContrast, smallTargets: m.smallTargets, cut: m.cut, clipped: m.clippedText, scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH}` });
  }
  report.messungen[label] = {
    phase: m.phase, minSchrift: m.minFont, minSchriftText: m.minFontText, groessteSchrift: m.maxFont,
    kontrastMin: Math.min(...m.textInfo.map((t) => t.contrast), 99),
    farben: m.badColors, scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH}`,
    checks,
  };
  return Object.values(checks).every(Boolean);
}

function checkHand(label, m) {
  if (m.missing) return check(`${label}-fehlt`, false, m);
  const checks = {
    schrift16: m.minFont >= 16,
    farben: m.badColors.length === 0,
    kontrast: m.lowContrast.length === 0,
    ziele44: m.smallTargets.length === 0,
    nichtsAbgeschnitten: m.clipped.length === 0,
    keinQuerscrollen: m.docScrollW <= m.innerW,
    keineEmojis: !m.hasEmoji,
  };
  for (const [k, ok] of Object.entries(checks)) {
    if (!ok) fail(`${label}-${k}`, { minFont: m.minFont, minFontText: m.minFontText, badColors: m.badColors, lowContrast: m.lowContrast, smallTargets: m.smallTargets, clipped: m.clipped, scroll: `${m.docScrollW} / ${m.innerW}` });
  }
  report.messungen[label] = {
    minSchrift: m.minFont, minSchriftText: m.minFontText,
    kontrastMin: Math.min(...m.textInfo.map((t) => t.contrast), 99),
    farben: m.badColors, scroll: `${m.docScrollW} / ${m.innerW}`, checks,
  };
  return Object.values(checks).every(Boolean);
}

// ---------- Browser-Helfer --------------------------------------------------

const LAUNCH_ENV = { ...process.env };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (fs.existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"], env: LAUNCH_ENV };

async function login(context, person, pin) {
  const page = await context.newPage();
  await page.goto(`${BASE}/activity`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(`[data-person-id="${person}"]`, { timeout: 30000 });
  let opened = false;
  for (let attempt = 0; attempt < 12 && !opened; attempt += 1) {
    await page.waitForTimeout(attempt === 0 ? 1200 : 500);
    await page.locator(`[data-person-id="${person}"]`).click({ timeout: 5000 }).catch(() => {});
    opened = await page.locator('[data-login-step="code"]').waitFor({ state: "visible", timeout: 1500 }).then(() => true).catch(() => false);
  }
  if (!opened) throw new Error(`Anmeldung ${person}: Code-Schritt erschien nicht.`);
  for (const digit of pin) {
    await page.locator(`button[aria-label="Ziffer ${digit}"]`).click();
    await page.waitForTimeout(80);
  }
  await page.getByRole("button", { name: /Öffnen/ }).click();
  await page.waitForFunction(() => !document.querySelector('[data-login-step="code"]') && !document.querySelector("[data-person-id]"), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1200);
  await page.goto(`${BASE}/activity`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".act-join, .act-hand", { timeout: 20000 });
  const loggedIn = (await page.locator("[data-person-id]").count()) === 0;
  check(`login-${person}`, loggedIn, (await page.locator("body").innerText()).slice(0, 120));
  return page;
}

async function tvWaitPhase(page, phase, timeout = 20000) {
  await page.waitForFunction((p) => document.querySelector(`[data-act-tv-phase="${p}"]`) !== null, phase, { timeout });
}

async function tvMeasure(page, label, width) {
  const m = await page.evaluate(TV_MEASURE);
  report.schritte.push({ schritt: `messen-${label}`, phase: m.phase, minFont: m.minFont, minFontText: m.minFontText });
  return checkTv(label, width, m);
}

async function handMeasure(page, label) {
  const m = await page.evaluate(HAND_MEASURE);
  return checkHand(label, m);
}

// Der Begriff als ganzes Wort, nicht als Teilstring: „Ente“ steckt sonst in
// Framework-Texten wie „documentElement“, „content“ oder „presenter“.
function hasTerm(haystack, term) {
  const norm = (value) => " " + value.toLowerCase().replace(/[^a-z0-9äöüß]+/g, " ").trim() + " ";
  return norm(haystack).includes(norm(term));
}

async function assertNoTermAnywhere(label, term, tvPages, otherPhone, presenterContext, validator) {
  for (const [name, page] of Object.entries(tvPages)) {
    const text = await page.locator("body").innerText();
    const html = await page.content();
    const imText = hasTerm(text, term);
    const imHtml = hasTerm(html, term);
    const ok = !imText && !imHtml;
    report.privacy.push({ label, kanal: name, term, sichtbar: !ok });
    check(`privacy-${label}-${name}`, ok, { term, imText, imHtml });
  }
  if (otherPhone) {
    const text = await otherPhone.locator("body").innerText();
    const html = await otherPhone.content();
    const visibleTerm = await otherPhone.locator("[data-act-term]").count();
    const imText = hasTerm(text, term);
    const imHtml = hasTerm(html, term);
    const ok = !imText && !imHtml && visibleTerm === 0;
    report.privacy.push({ label, kanal: "anderes-handy", term, sichtbar: !ok });
    check(`privacy-${label}-anderes-handy`, ok, { term, imText, imHtml, termFeld: visibleTerm });
  }
  // API direkt: TV-Ansicht und fremdes Handy dürfen den Begriff nicht enthalten.
  const tvApi = await (await fetch(`${BASE}/api/activity/${validator.code}/state?view=tv`, { cache: "no-store" })).text();
  report.privacy.push({ label, kanal: "api-tv", term, sichtbar: hasTerm(tvApi, term) });
  check(`privacy-${label}-api-tv`, !hasTerm(tvApi, term), { term });
  if (validator.otherContext) {
    const otherApi = await (await validator.otherContext.request.get(`${BASE}/api/activity/${validator.code}/state?view=play`)).text();
    report.privacy.push({ label, kanal: "api-anderes-handy", term, sichtbar: hasTerm(otherApi, term) });
    check(`privacy-${label}-api-anderes-handy`, !hasTerm(otherApi, term), { term });
  }
  if (validator.presenterContext) {
    const ownApi = await (await validator.presenterContext.request.get(`${BASE}/api/activity/${validator.code}/state?view=play`)).json().catch(() => null);
    const ownTerm = ownApi?.term?.term ?? null;
    report.privacy.push({ label, kanal: "api-darsteller", term, sichtbar: ownTerm === term });
    check(`privacy-${label}-api-darsteller`, ownTerm === term, { term, ownTerm });
  }
}

// ---------- Ablauf -----------------------------------------------------------

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(LAUNCH);
let nicoCtx = null, selCtx = null;

try {
  const tvCtx1920 = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, deviceScaleFactor: 1 });
  const tvCtx1280 = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV_STATE, deviceScaleFactor: 1 });
  const tv1920 = await tvCtx1920.newPage();
  const tv1280 = await tvCtx1280.newPage();
  const pageErrors = [];
  for (const [name, page] of [["1920", tv1920], ["1280", tv1280]]) {
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 200)}`));
  }

  // 1. TV öffnet /tv/activity vor jeder Partie.
  await tv1920.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv1280.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv1920.waitForSelector("[data-tvka-root]", { timeout: 30000 });
  await tv1280.waitForSelector("[data-tvka-root]", { timeout: 30000 });
  await tv1920.waitForTimeout(1200);
  const tvLeer = await tv1920.locator("body").innerText();
  // Ein beendetes Ergebnis bleibt 10 Minuten am TV stehen; bei einem Lauf auf
  // frischem Server ist der TV leer, sonst steht dort noch der letzte Endstand.
  const tvAltErgebnis = /Endstand/.test(tvLeer);
  check("tv-start-ohne-partie", /Activity/.test(tvLeer) && (/Startet am Handy/.test(tvLeer) || tvAltErgebnis), tvLeer.slice(0, 200));
  await tv1920.screenshot({ path: path.join(OUT, "01-tv-ohne-partie-1920x1080.png") });
  await tvMeasure(tv1920, "1920-leer", 1920);

  // 2. Nico meldet sich an und eröffnet eine Runde.
  nicoCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  selCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const nico = await login(nicoCtx, "nico", PINS.nico);
  await handMeasure(nico, "handy-start");
  await nico.getByRole("button", { name: "Neue Runde eröffnen" }).click();
  await nico.waitForURL(/\/activity\/\d{4}$/, { timeout: 25000 });
  const code = new URL(nico.url()).pathname.split("/").pop();
  check("code-vierstellig", /^\d{4}$/.test(code ?? ""), code);
  report.code = code;

  // 3. Beide Fernseher übernehmen die Lobby.
  for (const [page, w, h] of [[tv1920, 1920, 1080], [tv1280, 1280, 720]]) {
    await tvWaitPhase(page, "lobby", 15000);
    await page.waitForFunction((c) => (document.querySelector("[data-act-tv-code]")?.textContent ?? "").replace(/\s/g, "") === c, code, { timeout: 15000 });
    const tvText = await page.locator("body").innerText();
    check(`tv-lobby-${w}`, tvText.includes("Team Messing") && tvText.includes("Team Licht") && tvText.includes("Nico"), tvText.slice(0, 300));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `02-tv-lobby-${w}x${h}.png`) });
    await tvMeasure(page, `${w}-lobby`, w);
  }
  await nico.waitForSelector(".act-hand__teams");
  await handMeasure(nico, "handy-lobby");
  await nico.screenshot({ path: path.join(OUT, "03-handy-lobby-nico-390x844.png") });

  // 4. Selina tritt mit dem Raumcode bei und wählt Team Licht.
  const selina = await login(selCtx, "selina", PINS.selina);
  await selina.fill("#act-code-input", code);
  await selina.getByRole("button", { name: "Beitreten" }).click();
  await selina.waitForURL(new RegExp(`/activity/${code}$`), { timeout: 20000 });
  await selina.waitForSelector(".act-hand__teams");
  await selina.getByRole("button", { name: /Team Licht/ }).click();
  await selina.waitForFunction(() => document.querySelector('.act-hand__team[aria-pressed="true"]')?.textContent?.includes("Team Licht") === true, null, { timeout: 15000 });
  await nico.waitForFunction(() => document.body.innerText.includes("Selina") && !/Beide Teams brauchen/.test(document.body.innerText), null, { timeout: 15000 });
  await handMeasure(selina, "handy-teamwahl");
  await selina.screenshot({ path: path.join(OUT, "04-handy-teamwahl-selina-390x844.png") });
  report.schritte.push({ schritt: "beitritt", code, team: "Team Licht" });

  // 5. Teamnamen frei wählbar: kurz umbenennen und zurück; TV zieht mit.
  // Der erste Klick im kalten Dev-Server kann ins Leere gehen (die Route wird
  // beim ersten Aufruf noch übersetzt); dann ein zweiter Versuch.
  let renamed = false;
  for (let attempt = 0; attempt < 2 && !renamed; attempt += 1) {
    await nico.locator("#act-name-t1").fill("Die Maler");
    await nico.locator("form.act-hand__rename").first().getByRole("button", { name: "Speichern" }).click();
    renamed = await tv1920
      .waitForFunction(() => document.body.innerText.includes("Die Maler"), null, { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
  }
  check("team-umbenennen-tv", renamed, "TV zeigt den neuen Teamnamen");
  await nico.locator("#act-name-t1").fill("Team Messing");
  await nico.locator("form.act-hand__rename").first().getByRole("button", { name: "Speichern" }).click();
  await tv1920.waitForFunction(() => document.body.innerText.includes("Team Messing") && !document.body.innerText.includes("Die Maler"), null, { timeout: 10000 }).catch(() => {});
  check("team-zurueckbenennen-tv", (await tv1920.locator("body").innerText()).includes("Team Messing"), "TV zeigt wieder Team Messing");

  // 6. Start durch Nico.
  await nico.getByRole("button", { name: "Partie starten" }).click();
  await tvWaitPhase(tv1920, "spiel", 15000);
  await tvWaitPhase(tv1280, "spiel", 15000);
  const tvPages = { tv1920, tv1280 };

  const spielChecks = async (label, teamName, round, turn) => {
    for (const page of [tv1920, tv1280]) {
      await page.waitForFunction((t) => (document.querySelector("[data-act-tv-team]")?.textContent ?? "").includes(t), teamName, { timeout: 15000 });
      const meta = await page.locator("[data-act-tv-round]").first().innerText();
      check(`tv-${label}-runde`, meta.includes(`Runde ${round} von 2`) && meta.includes(`Zug ${turn} von 4`), meta);
    }
  };

  await spielChecks("zug1", "Team Messing", 1, 1);

  // 7. Nico (Team Messing) bekommt den Begriff, TV und Selina nie.
  const readPresenter = async (phone, otherPhone, otherContext, presenterContext, label) => {
    await phone.locator("[data-act-term]").waitFor({ state: "visible", timeout: 20000 });
    const term = (await phone.locator("[data-act-term]").innerText()).trim();
    const category = (await phone.locator(".act-hand__category").innerText()).trim();
    const tvCategory = (await tv1920.locator("[data-act-tv-category]").innerText()).trim();
    check(`kategorie-${label}`, category.toLowerCase() === tvCategory.toLowerCase(), { handy: category, tv: tvCategory });
    check(`begriff-sichtbar-${label}`, term.length >= 2, term);
    await assertNoTermAnywhere(label, term, tvPages, otherPhone, presenterContext, { code, otherContext });
    return { term, category };
  };

  const first = await readPresenter(nico, selina, selCtx, nicoCtx, "zug1");
  // Die drei Tipps kommen zuerst, solange die Zugminute sicher noch läuft;
  // Messungen und Screenshots danach brauchen Zeit.
  const tvScore = async (teamId) => Number((await tv1920.locator(`[data-act-tv-score="${teamId}"] .act-tv__score-value`).innerText()).trim());
  // Im Dev-Server kann eine Aktion einmal mit 500 enden, wenn Next eine Route
  // neu übersetzt (das trifft auch bestehende Routen wie /api/tv/buehne). Dann
  // bleibt der Begriff stehen und ein zweiter Tipp holt ihn. Bei Richtig zählt
  // vorher der Spielstand: Hat der Klick schon gepunktet und nur die Anzeige
  // hinkt nach, wird NICHT noch einmal geklickt (sonst doppelter Punkt).
  const scoreSum = async () => (await tvScore("t1")) + (await tvScore("t2"));
  const waitTermChanged = (phone, old, timeout) =>
    phone
      .waitForFunction(
        (prev) => {
          const el = document.querySelector("[data-act-term]");
          return !!el && el.textContent.trim() !== prev;
        },
        old,
        { timeout },
      )
      .then(() => true)
      .catch(() => false);
  const clickAndNextTerm = async (phone, buttonName, currentTerm) => {
    const isRichtig = String(buttonName).includes("Richtig");
    let clicked = false;
    let sumBefore = 0;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      if ((await phone.locator("[data-act-term]").count()) === 0) break;
      const alreadyScored = isRichtig && clicked && (await scoreSum()) > sumBefore;
      if (!alreadyScored) {
        if (isRichtig) sumBefore = await scoreSum();
        clicked = true;
        await phone.getByRole("button", { name: buttonName }).click({ timeout: 5000 }).catch(() => {});
      }
      const changed = await waitTermChanged(phone, currentTerm, alreadyScored ? 12000 : 6000);
      if (changed) return (await phone.locator("[data-act-term]").innerText()).trim();
      if (isRichtig && (await scoreSum()) <= sumBefore) clicked = false;
    }
    throw new Error(`Begriff wechselte nach ${buttonName} nicht (${currentTerm}).`);
  };
  let term = first.term;
  term = await clickAndNextTerm(nico, /^Richtig/, term);
  await assertNoTermAnywhere("zug1-nach-richtig1", term, tvPages, selina, nicoCtx, { code, otherContext: selCtx });
  term = await clickAndNextTerm(nico, /^Richtig/, term);
  await tv1920.waitForFunction(() => document.querySelector('[data-act-tv-score="t1"] .act-tv__score-value')?.textContent?.trim() === "2", null, { timeout: 10000 });
  const tvHtmlMid = await tv1920.content();
  check("privacy-tv-html-richtig2", !hasTerm(tvHtmlMid, term), { term });
  term = await clickAndNextTerm(nico, /^Weiter$/, term);
  await sleep(800);
  check("punkte-nach-weiter", (await tvScore("t1")) === 2 && (await tvScore("t2")) === 0, { t1: await tvScore("t1"), t2: await tvScore("t2") });
  check("weiter-neuer-begriff", term !== first.term, { alt: first.term, neu: term });
  await assertNoTermAnywhere("zug1-nach-weiter", term, tvPages, selina, nicoCtx, { code, otherContext: selCtx });
  report.schritte.push({ schritt: "zug1-richtig-weiter", punkte: [await tvScore("t1"), await tvScore("t2")] });

  // 8. Begriff am Handy der darstellenden Person, Messungen und Timer.
  await nico.screenshot({ path: path.join(OUT, "06-handy-begriff-nico-390x844.png") });
  await handMeasure(nico, "handy-begriff");
  await handMeasure(selina, "handy-anderes-team");
  await selina.screenshot({ path: path.join(OUT, "07-handy-anderes-team-selina-390x844.png") });
  await tv1920.waitForTimeout(300);
  await tv1920.screenshot({ path: path.join(OUT, "05-tv-spiel-1920x1080.png") });
  await tv1280.screenshot({ path: path.join(OUT, "05-tv-spiel-1280x720.png") });
  await tvMeasure(tv1920, "1920-spiel", 1920);
  await tvMeasure(tv1280, "1280-spiel", 1280);

  // Timer läuft und bleibt unter 60.
  const timer1 = Number((await tv1920.locator("[data-act-tv-timer]").innerText()).trim());
  await sleep(2500);
  const timer2 = Number((await tv1920.locator("[data-act-tv-timer]").innerText()).trim());
  check("timer-laeuft", timer1 >= 10 && timer1 <= 60 && timer2 < timer1, { timer1, timer2 });
  const timerFont = await tv1920.locator("[data-act-tv-timer]").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  check("timer-gross", timerFont >= 100, timerFont);

  // 9. Zuguhr läuft ab (bis zu 65 s): Zwischenstand am TV, Teamwechsel.
  await tv1920.waitForSelector('[data-act-tv-phase="zug_ende"]', { timeout: 75000 });
  await tv1280.waitForSelector('[data-act-tv-phase="zug_ende"]', { timeout: 15000 });
  const zwischen = await tv1920.locator("body").innerText();
  check("zwischenstand-tv", zwischen.includes("Zwischenstand") && zwischen.includes("Team Messing: 2 Punkte") && zwischen.includes("Team Licht") && zwischen.includes("Gleich dran"), zwischen.slice(0, 400));
  check("zwischenstand-ohne-begriff", !hasTerm(await tv1920.content(), term), term);
  await tv1920.screenshot({ path: path.join(OUT, "08-tv-zwischenstand-1920x1080.png") });
  await tv1280.screenshot({ path: path.join(OUT, "08-tv-zwischenstand-1280x720.png") });
  await tvMeasure(tv1920, "1920-zug_ende", 1920);
  await tvMeasure(tv1280, "1280-zug_ende", 1280);
  await nico.waitForFunction(() => document.body.innerText.includes("Zug vorbei"), null, { timeout: 15000 });
  await handMeasure(nico, "handy-zwischenstand");
  await nico.screenshot({ path: path.join(OUT, "09-handy-zwischenstand-nico-390x844.png") });
  reqcheck: {
    // In der Pause zeigt auch das Darsteller-Handy keinen Begriff mehr.
    const paused = await (await nicoCtx.request.get(`${BASE}/api/activity/${code}/state?view=play`)).json();
    check("pause-ohne-begriff", paused?.term === null && paused?.phase === "zug_ende", { phase: paused?.phase, term: paused?.term });
  }

  // 10. Zwischenstand: Gastgeber geht sofort weiter (Team Licht, Runde 1).
  await nico.getByRole("button", { name: "Weiter", exact: true }).click();
  await tvWaitPhase(tv1920, "spiel", 15000);
  await spielChecks("zug2", "Team Licht", 1, 2);
  const second = await readPresenter(selina, nico, nicoCtx, selCtx, "zug2");
  await handMeasure(selina, "handy-begriff-selina");
  await selina.screenshot({ path: path.join(OUT, "11-handy-begriff-selina-390x844.png") });
  term = await clickAndNextTerm(selina, /^Richtig/, second.term);
  await tv1920.waitForFunction(() => document.querySelector('[data-act-tv-score="t2"] .act-tv__score-value')?.textContent?.trim() === "1", null, { timeout: 10000 });
  check("punkte-team-licht", (await tvScore("t1")) === 2 && (await tvScore("t2")) === 1, { t1: await tvScore("t1"), t2: await tvScore("t2") });

  // prefers-reduced-motion am TV: Übergänge aus.
  req: {
    const rmCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV_STATE, reducedMotion: "reduce", deviceScaleFactor: 1 });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
    await tvWaitPhase(rmPage, "spiel", 20000);
    const dur = await rmPage.locator(".act-tv__barfill").evaluate((el) => getComputedStyle(el).transitionDuration).catch(() => "fehlt");
    // Chromium meldet bei "reduce" winzige Restwerte wie 1e-05s.
    check("reduziert-bewegung", String(dur).split(",").every((value) => parseFloat(value) <= 0.01), dur);
    await rmCtx.close();
  }

  // 11. Zweite Runde: Team Messing holt einen Punkt, Team Licht sagt Weiter.
  await tv1920.waitForSelector('[data-act-tv-phase="zug_ende"]', { timeout: 75000 });
  await nico.waitForFunction(() => document.body.innerText.includes("Zug vorbei"), null, { timeout: 15000 });
  await nico.getByRole("button", { name: "Weiter", exact: true }).click();
  await tvWaitPhase(tv1920, "spiel", 15000);
  await spielChecks("zug3", "Team Messing", 2, 3);
  const third = await readPresenter(nico, selina, selCtx, nicoCtx, "zug3");
  await tv1920.screenshot({ path: path.join(OUT, "10-tv-runde2-1920x1080.png") });
  await tv1280.screenshot({ path: path.join(OUT, "10-tv-runde2-1280x720.png") });
  term = await clickAndNextTerm(nico, /^Richtig/, third.term);
  await tv1920.waitForFunction(() => document.querySelector('[data-act-tv-score="t1"] .act-tv__score-value')?.textContent?.trim() === "3", null, { timeout: 10000 });
  await tv1920.waitForSelector('[data-act-tv-phase="zug_ende"]', { timeout: 75000 });
  await nico.waitForFunction(() => document.body.innerText.includes("Zug vorbei"), null, { timeout: 15000 });
  await nico.getByRole("button", { name: "Weiter", exact: true }).click();
  await tvWaitPhase(tv1920, "spiel", 15000);
  await spielChecks("zug4", "Team Licht", 2, 4);
  const fourth = await readPresenter(selina, nico, nicoCtx, selCtx, "zug4");
  term = await clickAndNextTerm(selina, /^Weiter$/, fourth.term);
  check("weiter-ohne-punkt", (await tvScore("t1")) === 3, { t1: await tvScore("t1"), t2: await tvScore("t2") });

  // 12. Ergebnis: Team Messing gewinnt 3:1, Siegesbild am TV.
  await tvWaitPhase(tv1920, "ergebnis", 75000);
  await tvWaitPhase(tv1280, "ergebnis", 15000);
  const ende = await tv1920.locator("body").innerText();
  check("sieger-tv", ende.includes("Team Messing gewinnt") && ende.includes("Endstand"), ende.slice(0, 400));
  check("endstand-tv", (await tvScore("t1")) === 3 && (await tvScore("t2")) === 1, { t1: await tvScore("t1"), t2: await tvScore("t2") });
  check("ergebnis-ohne-begriff", !hasTerm(await tv1920.content(), term), term);
  await tv1920.waitForTimeout(500);
  await tv1920.screenshot({ path: path.join(OUT, "12-tv-ergebnis-1920x1080.png") });
  await tv1280.screenshot({ path: path.join(OUT, "12-tv-ergebnis-1280x720.png") });
  await tvMeasure(tv1920, "1920-ergebnis", 1920);
  await tvMeasure(tv1280, "1280-ergebnis", 1280);
  await nico.waitForFunction(() => document.body.innerText.includes("Team Messing gewinnt") && document.body.innerText.includes("Neue Partie"), null, { timeout: 15000 });
  await selina.waitForFunction(() => document.body.innerText.includes("Team Messing gewinnt"), null, { timeout: 15000 });
  await handMeasure(nico, "handy-ergebnis");
  check("tv-kein-ruhebild", (await tv1920.locator("[data-tv-idle]").count()) === 0);
  await nico.screenshot({ path: path.join(OUT, "13-handy-ergebnis-nico-390x844.png") });
  await selina.screenshot({ path: path.join(OUT, "13-handy-ergebnis-selina-390x844.png") });
  report.schritte.push({ schritt: "ende", sieger: "Team Messing", stand: [3, 1], runden: 2, zuege: 4 });

  check("keine-seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 4));

  // Die Partie ist vorbei; die alten Fernseher und Selinas Handy ausmachen,
  // damit die nächste Seite ohne viele offene Abos lädt.
  await selCtx.close();
  await tvCtx1920.close();
  await tvCtx1280.close();

  // 13. /tv/spiele: Activity steht als eigene Karte zwischen FamilieParty und Kistenstaffel.
  const tvSpieleCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, deviceScaleFactor: 1 });
  const tvSpiele = await tvSpieleCtx.newPage();
  await tvSpiele.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
  await tvSpiele.waitForSelector("[data-tvs-card]", { timeout: 30000 });
  await tvSpiele.waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvs-card"), null, { timeout: 10000 }).catch(() => {});
  // Die Uhr der Hülle steht erst nach der Hydration auf einer Zeit; vorher
  // nimmt die Seite keine Tasten an.
  await tvSpiele
    .waitForFunction(() => {
      const uhr = document.querySelector(".tvka__clock");
      return !!uhr && !(uhr.textContent ?? "").includes("--");
    }, null, { timeout: 20000 })
    .catch(() => {});
  await sleep(400);
  const slugs = await tvSpiele.locator("[data-tvs-card]").evaluateAll((els) => els.map((el) => el.getAttribute("data-tvs-card")));
  const activityCard = tvSpiele.locator('[data-tvs-card="activity"]');
  const art = await activityCard.locator(".tvs__img").getAttribute("src");
  const href = await activityCard.getAttribute("href");
  check("tv-spiele-karten", slugs.length === 4 && slugs[0] === "familieparty" && slugs[1] === "activity", slugs);
  check("tv-spiele-activity-karte", art === "/art/keyart/start/spiele/activity.jpg" && href === "/tv/activity", { art, href });
  await tvSpiele.keyboard.press("ArrowRight");
  await sleep(350);
  const aktiv = await tvSpiele.locator(".tvs__card.is-active").getAttribute("data-tvs-card");
  check("tv-spiele-fokus-activity", aktiv === "activity", aktiv);
  await tvSpiele.screenshot({ path: path.join(OUT, "14-tv-spiele-1920x1080.png") });
  await tvSpiele.keyboard.press("Enter");
  let geoeffnet = await tvSpiele
    .waitForURL("**/tv/activity", { timeout: 10000 })
    .then(() => true)
    .catch(() => false);
  let eingabe = "taste";
  if (!geoeffnet) {
    await tvSpiele.keyboard.press("Enter");
    geoeffnet = await tvSpiele
      .waitForURL("**/tv/activity", { timeout: 10000 })
      .then(() => true)
      .catch(() => false);
  }
  if (!geoeffnet) {
    // Im langsamen Dev-Server bleibt die erste Navigation manchmal hängen;
    // dann öffnet der Klick auf die Karte denselben Weg.
    eingabe = "klick";
    await activityCard.click();
    geoeffnet = await tvSpiele
      .waitForURL("**/tv/activity", { timeout: 30000 })
      .then(() => true)
      .catch(() => false);
  }
  if (!geoeffnet) {
    // Letzter Beleg: Die Karte zeigt auf /tv/activity und die Seite antwortet.
    eingabe = "ziel";
    const ziel = await fetch(`${BASE}${href}`, {
      headers: { cookie: (await tvSpieleCtx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ") },
      cache: "no-store",
    });
    const html = await ziel.text();
    geoeffnet = ziel.ok && html.includes("Activity");
  }
  check("tv-spiele-oeffnet-activity", geoeffnet && new URL(tvSpiele.url()).pathname === "/tv/activity", { url: tvSpiele.url(), eingabe });
  report.schritte.push({ schritt: "tv-spiele-oeffnet-activity", eingabe });
  await tvSpieleCtx.close();

  // 14. /bereich/spiele: Activity als eigenes Spiel in der Handy-Reihe.
  await nico.setViewportSize({ width: 390, height: 844 });
  await nico.goto(`${BASE}/bereich/spiele`, { waitUntil: "domcontentloaded" });
  await nico.waitForSelector('a[href="/activity"]', { timeout: 20000 });
  const hubText = await nico.locator('a[href="/activity"]').innerText();
  const hubArt = await nico.locator('a[href="/activity"] img').first().getAttribute("src").catch(() => null);
  check("handy-spiele-activity", /Activity/.test(hubText), hubText);
  check("handy-spiele-activity-bild", String(hubArt).includes("/art/karten/activity-v2.jpg"), hubArt);
  // Die Bühne der Spiele-Seite: Activity ist die zweite Karte nach FamilieParty.
  const hubCards = await nico.locator(".bp__card").evaluateAll((els) => els.map((el) => el.getAttribute("data-bp-card")));
  check("handy-spiele-activity-position", hubCards.join(",") === "familieparty,activity,solo,partie,bestenliste", hubCards);
  const hubImg = await nico.locator('.bp__card[data-bp-card="activity"] img').evaluate((el) => ({ src: el.getAttribute("src"), w: el.naturalWidth, h: el.naturalHeight }));
  check("handy-spiele-activity-bildgroesse", hubImg.w === 768 && hubImg.h === 1024, hubImg);
  await nico.screenshot({ path: path.join(OUT, "15-handy-spiele-hub-390x844.png") });

  await nicoCtx.close();
} catch (error) {
  fail("ablauf", String(error?.stack ?? error).slice(0, 1200));
} finally {
  await browser.close().catch(() => undefined);
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key), code: report.code, schritte: report.schritte.length, privacy: report.privacy.length }));
if (!report.ok) process.exit(1);
