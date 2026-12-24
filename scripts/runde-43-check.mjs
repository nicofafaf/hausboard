#!/usr/bin/env node
/**
 * Runde 43 – Karten, Kisten, Taler und Packs.
 *
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     TV_STATE=tmp/r32-tv-state.json node scripts/runde-43-check.mjs
 *
 * Prüft Karten-, Kisten-, Taler- und Pack-Zustände bei 390x844 und
 * 1920x1080 (Status, Überläufe, Text, Ziele, Kontrast, Altfarben,
 * verbotene CSS-Funktionen) und zwei Szenarien mit Handy + TV:
 *   „Wenn ich das Pack aufreiße, und eine Karte aufdecke, dann sieht der
 *    andere am TV die Karte.“
 *   „Wenn ich die Alltagskiste öffne, und der Deckel aufgeht, dann sieht
 *    der andere am TV den Gewinn.“
 * Schreibt screenshots/runde-43/messung.json und PNGs je Fall.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-43";
fs.mkdirSync(OUT, { recursive: true });
const failures = [];
const fail = (key, reasons) => failures.push({ key, reasons });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(page, fn, timeout = 10000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      if (await fn()) return true;
    } catch {
      // Seite baut noch auf.
    }
    await sleep(120);
  }
  return false;
}
const waitSel = (page, sel, timeout = 10000) => waitFor(page, async () => (await page.locator(sel).count()) > 0, timeout);
const waitText = (page, re, timeout = 10000) =>
  waitFor(page, async () => re.test((await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ")), timeout);
const waitTv = (re, timeout = 10000) => waitText(tv, re, timeout);
const PALETTE = ["rgb(11, 13, 16)", "rgb(201, 162, 39)", "rgb(242, 239, 233)", "rgb(154, 163, 173)"];
const PALETTE_HEX = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];

/* ---------- Quell- und CSS-Scan ----------------------------------------- */
const SOURCE_FILES = [
  "app/packs/packs.css",
  "components/kisten/kisten.css",
  "components/packs/DishCard.tsx",
  "components/packs/DishArt.tsx",
  "components/packs/PackFoil.tsx",
  "components/packs/PackLibrary.tsx",
  "components/packs/PackTv.tsx",
  "components/packs/StufenBand.tsx",
  "components/kisten/ChestArt.tsx",
  "components/kisten/KistenStaffelPhone.tsx",
  "components/kisten/KistenStaffelTv.tsx",
  "components/ui/hb/Zahlenanzeige.tsx",
  "components/ui/hb/hb.css",
  "lib/packs/value.ts",
  "app/packs/sammlung/page.tsx",
].filter((f) => fs.existsSync(f));
const sourceScan = SOURCE_FILES.map((file) => {
  const raw = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const foreign = [];
  for (const m of raw.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const t = m[0].toLowerCase();
    const base = t.length === 4 ? `#${t[1]}${t[1]}${t[2]}${t[2]}${t[3]}${t[3]}` : t.slice(0, 7);
    if (!PALETTE_HEX.includes(base)) foreign.push(t);
  }
  for (const m of raw.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    const rgb = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (!PALETTE.some((p) => p === `rgb(${rgb.join(", ")})`)) foreign.push(m[0]);
  }
  return {
    file,
    foreign: [...new Set(foreign)],
    gradients: (raw.match(/gradient\s*\(/gi) ?? []).length,
    parser: {
      has: (raw.match(/:has\s*\(/g) ?? []).length,
      colorMix: (raw.match(/color-mix\s*\(/g) ?? []).length,
      oklch: (raw.match(/oklch\s*\(/g) ?? []).length,
      container: (raw.match(/@container/g) ?? []).length,
    },
    glass: (raw.match(/backdrop-filter|filter:\s*blur\s*\(/g) ?? []).length,
    emoji: (raw.match(/\p{Extended_Pictographic}/gu) ?? []).length,
  };
});
const scanTotals = {
  files: sourceScan.length,
  foreign: sourceScan.reduce((n, x) => n + x.foreign.length, 0),
  gradients: sourceScan.reduce((n, x) => n + x.gradients, 0),
  parser: sourceScan.reduce(
    (n, x) => ({
      has: n.has + x.parser.has,
      colorMix: n.colorMix + x.parser.colorMix,
      oklch: n.oklch + x.parser.oklch,
      container: n.container + x.parser.container,
    }),
    { has: 0, colorMix: 0, oklch: 0, container: 0 },
  ),
  glass: sourceScan.reduce((n, x) => n + x.glass, 0),
  emoji: sourceScan.reduce((n, x) => n + x.emoji, 0),
};
console.log("SOURCE", JSON.stringify(scanTotals));
if (scanTotals.foreign) fail("quell-altfarben", sourceScan.filter((x) => x.foreign.length).map((x) => ({ file: x.file, values: x.foreign.slice(0, 5) })));
if (scanTotals.gradients) fail("quell-verlaeufe", sourceScan.filter((x) => x.gradients).map((x) => ({ file: x.file, n: x.gradients })));
if (scanTotals.parser.has || scanTotals.parser.colorMix || scanTotals.parser.oklch || scanTotals.parser.container) fail("css-parser", scanTotals.parser);
if (scanTotals.glass) fail("css-glas", sourceScan.filter((x) => x.glass).map((x) => x.file));
if (scanTotals.emoji) fail("emoji", sourceScan.filter((x) => x.emoji).map((x) => x.file));

/* ---------- Messfunktionen ---------------------------------------------- */
const MEASURE = (scope) => {
  const palette = ["rgb(11, 13, 16)", "rgb(201, 162, 39)", "rgb(242, 239, 233)", "rgb(154, 163, 173)"];
  const parse = (value) => {
    const m = String(value).match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\)/);
    if (!m) return null;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
  };
  const blend = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  const lum = (c) => {
    const f = (v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const root = document.querySelector(scope);
  if (!root) return { found: false };
  const visible = (el) => {
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
  };
  const bgOf = (el) => {
    let cur = el;
    let bg = { r: 11, g: 13, b: 16, a: 1 };
    const stack = [];
    while (cur) {
      const c = parse(getComputedStyle(cur).backgroundColor);
      if (c && c.a > 0) stack.push(c);
      cur = cur.parentElement;
    }
    for (let i = stack.length - 1; i >= 0; i -= 1) bg = blend(stack[i], bg);
    return bg;
  };
  const fonts = [];
  const lowContrast = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = (node.textContent ?? "").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    fonts.push(size);
    const fg0 = parse(cs.color);
    if (!fg0) continue;
    const bg = bgOf(el);
    const fg = fg0.a < 1 ? blend(fg0, bg) : fg0;
    const cr = ratio(fg, bg);
    if (cr < 4.5) lowContrast.push({ text: text.slice(0, 36), ratio: Number(cr.toFixed(2)), size });
  }
  const targets = [...root.querySelectorAll("a[href], button, input, select, [role='button'], [tabindex]:not([tabindex='-1'])")]
    .filter(visible)
    .map((el) => {
      const b = el.getBoundingClientRect();
      return { tag: el.tagName.toLowerCase(), w: Math.round(b.width), h: Math.round(b.height), label: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40) };
    });
  const interactiveText = [];
  for (const el of root.querySelectorAll("a[href], button, [role='button'], [tabindex]")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    interactiveText.push({ text: (el.textContent ?? "").trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width), fs: parseFloat(cs.fontSize) });
  }
  const computed = new Set();
  const gradients = [];
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (!(el instanceof Element) || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const keys = ["color", "backgroundColor", "borderTopColor", "borderBottomColor"];
    const paintedSvg = ["path", "rect", "circle", "ellipse", "polyline", "polygon", "text", "tspan", "use"];
    const inDefs = el.closest("defs, pattern, clipPath, mask, filter, linearGradient, radialGradient");
    if (el instanceof SVGElement && !inDefs && paintedSvg.includes(el.tagName.toLowerCase())) keys.push("stroke", "fill");
    if (el instanceof SVGElement && !inDefs && el.tagName.toLowerCase() === "line") keys.push("stroke");
    for (const key of keys) {
      const v = cs[key];
      if (!v || v === "none") continue;
      const p = parse(v);
      if (!p || p.a <= 0.01) continue;
      if (key.startsWith("border")) {
        const widthKey = key.replace("Color", "Width");
        if (parseFloat(cs[widthKey]) === 0) continue;
      }
      if (el instanceof SVGElement && p.r === 0 && p.g === 0 && p.b === 0 && !el.hasAttribute(key) && !el.style[key]) continue;
      if (!palette.includes(`rgb(${p.r}, ${p.g}, ${p.b})`)) computed.add(v);
    }
    if (cs.backgroundImage && cs.backgroundImage.includes("gradient(") && !el.closest(".tvface")) {
      gradients.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`);
    }
  }
  const svgGradients = root.querySelectorAll("linearGradient, radialGradient").length;
  const doc = document.documentElement;
  return {
    found: true,
    status: 0,
    scrollX: doc.scrollWidth > window.innerWidth + 1,
    docScrollW: doc.scrollWidth,
    innerW: window.innerWidth,
    fitsH: doc.scrollHeight <= window.innerHeight + 1,
    docScrollH: doc.scrollHeight,
    innerH: window.innerHeight,
    minFont: fonts.length ? Math.min(...fonts) : 0,
    minTargetW: targets.length ? Math.min(...targets.map((t) => t.w)) : null,
    minTargetH: targets.length ? Math.min(...targets.map((t) => t.h)) : null,
    targetCount: targets.length,
    smallTargets: targets.filter((t) => t.w < 44 || t.h < 44).slice(0, 4),
    interactiveText,
    lowContrast: lowContrast.slice(0, 8),
    lowContrastCount: lowContrast.length,
    foreignComputed: [...computed].slice(0, 8),
    gradients: [...new Set(gradients)].slice(0, 5),
    svgGradients,
  };
};

function audit(key, m, { phone = false, tv = false, allowSmallTargets = false } = {}) {
  if (!m.found) {
    fail(key, ["Bereich nicht gefunden"]);
    return;
  }
  if (m.status !== 200) fail(`${key}-status`, [m.status]);
  if (m.scrollX) fail(`${key}-ueberlauf`, [`scrollWidth ${m.docScrollW} > ${m.innerW}`]);
  if (m.minFont < (phone ? 16 : 28)) fail(`${key}-text`, [`minFont ${m.minFont}`]);
  if (!allowSmallTargets && m.targetCount && (m.minTargetW < (phone ? 44 : 56) || m.minTargetH < (phone ? 44 : 56))) {
    fail(`${key}-ziele`, m.smallTargets);
  }
  if (m.lowContrastCount) fail(`${key}-kontrast`, m.lowContrast);
  if (m.foreignComputed.length) fail(`${key}-altfarben`, m.foreignComputed);
  if (m.gradients.length || m.svgGradients) fail(`${key}-verlaeufe`, { gradients: m.gradients, svg: m.svgGradients });
  if (tv) {
    if (!m.fitsH) {
      if (key === "tv-pack-ergebnis") fail(`${key}-scrollen`, [`scrollHeight ${m.docScrollH} > ${m.innerH}`]);
    }
    if (m.targetCount && (m.minTargetW < 56 || m.minTargetH < 56)) fail(`${key}-ziele-tv`, m.smallTargets);
  }
}

async function measure(page, key, scope, viewport, opts = {}) {
  const status = page.url();
  const m = await page.evaluate(MEASURE, scope);
  m.status = opts.httpStatus ?? 200;
  m.path = status.replace(BASE, "");
  m.viewport = `${viewport.width}x${viewport.height}`;
  await page.screenshot({ path: `${OUT}/${key}.png`, fullPage: false });
  audit(key, m, opts);
  report.cases[key] = m;
  console.log("CASE", key, JSON.stringify({ path: m.path, over: m.scrollX, fits: m.fitsH, minFont: m.minFont, minTarget: [m.minTargetW, m.minTargetH], contrast: m.lowContrastCount, foreign: m.foreignComputed.length }));
  return m;
}

const report = { base: BASE, sourceScan, cases: {}, scenarios: {}, failures };
const browser = await chromium.launch({ headless: true });
const auth = fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined;
const tvState = fs.existsSync(TV_STATE) ? TV_STATE : undefined;
const phoneView = { width: 390, height: 844 };
const tvView = { width: 1920, height: 1080 };
const phoneCtx = await browser.newContext({ viewport: phoneView, storageState: auth });
const tvCtx = await browser.newContext({ viewport: tvView, storageState: tvState ?? auth });
const phone = await phoneCtx.newPage();
const tv = await tvCtx.newPage();
phone.on("pageerror", (e) => fail("phone-pageerror", [String(e).slice(0, 200)]));
tv.on("pageerror", (e) => fail("tv-pageerror", [String(e).slice(0, 200)]));

/* ---------- 1. Sammlung + Stufenband (Handy) ---------------------------- */
{
  const r = await phone.goto(`${BASE}/packs/sammlung`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await phone.waitForTimeout(500);
  const m = await measure(phone, "handy-sammlung", ".sammlung", phoneView, { phone: true, httpStatus: r?.status() ?? 0 });
  const band = await phone.evaluate(() => ({
    items: [...document.querySelectorAll(".stufenband__item")].map((el) => ({
      tier: el.getAttribute("data-tier"),
      locked: el.getAttribute("data-locked"),
      lockIcon: el.querySelector('svg[data-icon="lock"]') !== null,
      text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
    })),
  }));
  report.cases["handy-sammlung"].stufenband = band;
  if (band.items.length !== 4) fail("stufenband", [`${band.items.length} Stufen`]);
  const locked = band.items.filter((x) => x.locked === "true");
  if (locked.some((x) => !x.lockIcon)) fail("stufenband-schloss", locked);
  if (locked.length === 0) fail("stufenband-gesperrt", ["keine gesperrte Stufe sichtbar"]);
}

/* ---------- 2. Packs: Öffnen -> Aufdecken -> Ergebnis + TV-Szenario ----- */
{
  const r = await phone.goto(`${BASE}/packs`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await phone.waitForTimeout(600);
  await measure(phone, "handy-pack-oeffnen", ".packs", phoneView, { phone: true, httpStatus: r?.status() ?? 0 });
  const stepsBefore = await phone.evaluate(() => document.querySelector(".packs__steps .is-active")?.textContent?.trim() ?? "");
  if (!stepsBefore.includes("Öffnen")) fail("pack-schritt-oeffnen", [stepsBefore]);

  let code = "";
  for (let i = 0; i < 30; i += 1) {
    code = await phone.locator(".packs__tv strong").textContent().catch(() => "");
    code = (code ?? "").trim();
    if (code && !code.includes("·")) break;
    await phone.waitForTimeout(200);
  }
  report.scenarios["pack-code"] = code;
  if (!code || code.includes("·")) fail("pack-tv-code", [`code=${code}`]);
  if (code) {
    await tv.goto(`${BASE}/packs/tv?code=${encodeURIComponent(code)}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForTimeout(600);
  }
  await phone.bringToFront();
  const rip = phone.locator("button.packs__rip").first();
  await rip.click();
  await waitText(phone, /Sieben Karten ansehen/, 15000);
  await sleep(300);
  await measure(phone, "handy-pack-offen", ".packs", phoneView, { phone: true });
  const tvOpenText = await tv.evaluate(() => document.body.innerText.slice(0, 400));
  report.scenarios.packOffenTv = { text: tvOpenText.replace(/\s+/g, " ").slice(0, 180) };
  await phone.locator("button.packs__rip").first().click();
  await waitSel(phone, ".reveal", 10000);
  await phone.bringToFront();
  await waitSel(tv, ".packtv .dishcard", 12000);
  await sleep(250);
  await measure(phone, "handy-pack-aufdecken", ".packs", phoneView, { phone: true });
  const tvReveal = await tv.evaluate(() => ({
    text: document.body.innerText.replace(/\s+/g, " ").slice(0, 300),
    dishcards: [...document.querySelectorAll(".packtv .dishcard")].map((el) => ({ text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 120), state: el.getAttribute("data-state") })).slice(0, 2),
  }));
  await tv.screenshot({ path: `${OUT}/tv-pack-aufdecken.png` });
  report.scenarios.packAufdeckenTv = tvReveal;
  if (!/Karte \d von 7/.test(tvReveal.text) || tvReveal.dishcards.length === 0) {
    fail("szenario-pack-aufdecken", [tvReveal.text.slice(0, 140)]);
  } else {
    report.scenarios["pack-aufdecken"] = { ok: true, satz: "Wenn ich das Pack aufreiße, und eine Karte aufdecke, dann sieht der andere am TV die Karte." };
  }
  const tvCardInfo = await tv.evaluate(() => {
    const card = document.querySelector(".packtv .dishcard");
    if (!card) return null;
    const texts = [...card.querySelectorAll("strong, span, li")].filter((el) => el.getClientRects().length > 0 && (el.textContent ?? "").trim()).map((el) => parseFloat(getComputedStyle(el).fontSize));
    return { minFont: texts.length ? Math.min(...texts) : 0, band: card.querySelector(".dishcard__band") !== null, frame: card.querySelector(".dishcard__frame") !== null, value: (card.querySelector(".dishcard__value")?.textContent ?? "").replace(/\s+/g, " ").trim(), state: card.getAttribute("data-state") };
  });
  report.cases["tv-pack-karte"] = tvCardInfo;
  if (!tvCardInfo || !tvCardInfo.frame || !tvCardInfo.band || tvCardInfo.minFont < 28 || !/Punkt/.test(tvCardInfo.value)) fail("tv-karte", [tvCardInfo]);

  // Bis alle sieben Karten aufgedeckt sind (Band 3,2 s je Karte + Halten).
  await phone.bringToFront();
  await waitSel(phone, ".packresult", 55000);
  await sleep(500);
  if (!(await phone.locator(".packresult").count())) {
    fail("pack-ergebnis-handy", ["Ergebnisliste nicht erschienen"]);
  } else {
    const m = await measure(phone, "handy-pack-ergebnis", ".packs", phoneView, { phone: true });
    const res = await phone.evaluate(() => ({
      rows: [...document.querySelectorAll(".packresult__row")].map((el) => ({
        state: el.getAttribute("data-state"),
        tier: el.getAttribute("data-tier"),
        text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 300),
        minH: Math.round(el.getBoundingClientRect().height),
      })),
      total: (document.querySelector(".packresult__total")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
      countDuration: document.querySelector(".packresult__total [data-count-duration]")?.getAttribute("data-count-duration"),
      countMinWidth: document.querySelector(".packresult__total .hb-number__value")?.style.minWidth ?? "",
      steps: document.querySelector(".packs__steps .is-active")?.textContent?.trim() ?? "",
      tv: null,
    }));
    m.result = res;
    report.cases.ergebnis = res;
    if (res.rows.length !== 7) fail("pack-ergebnis-anzahl", [`${res.rows.length}`]);
    if (!res.rows.every((x) => x.state === "neu" || x.state === "doppelt")) fail("pack-karten-zustand", res.rows.map((x) => x.state));
    if (!res.rows.every((x) => /Punkt|P\b/.test(x.text))) fail("pack-karten-wert", res.rows.map((x) => x.text));
    if (!/Gesamtpunktzahl/.test(res.total) || !/Taler/.test(res.total) || !/1 Punkt = 2 Taler/.test(res.total)) fail("pack-gesamt", [res.total]);
    if (!(Number(res.countDuration) <= 600)) fail("zahlen-dauer", [res.countDuration]);
    if (!res.countMinWidth.endsWith("ch")) fail("zahlen-breite", [res.countMinWidth]);
    if (!res.steps.includes("Ergebnis")) fail("pack-schritt-ergebnis", [res.steps]);
    // Einzeln antippbar: erste Karte öffnet das Blatt.
    const first = phone.locator(".packresult__row").first();
    await first.click();
    await sleep(400);
    const sheet = await phone.locator('.dishsheet__panel[role="dialog"], .dishsheet, .vwsheet').first().isVisible().catch(() => false);
    report.cases.ergebnis.sheetOpen = sheet;
    if (!sheet) fail("pack-karte-antippbar", ["Karte öffnet kein Blatt"]);
    await phone.keyboard.press("Escape").catch(() => {});
    await phone.waitForTimeout(200);

    await waitSel(tv, ".packtv__result", 30000);
    await sleep(500);
    if (!(await tv.locator(".packtv__result").count())) {
      fail("pack-ergebnis-tv", ["TV-Ergebnisliste nicht erschienen"]);
    } else {
      await tv.bringToFront();
      await sleep(250);
      const tm = await measure(tv, "tv-pack-ergebnis", ".packtv", tvView, { tv: true });
      const tvRes = await tv.evaluate(() => ({
        rows: [...document.querySelectorAll(".packtv__row")].map((el) => ({
          state: el.getAttribute("data-state"),
          text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 100),
          h: Math.round(el.getBoundingClientRect().height),
          w: Math.round(el.getBoundingClientRect().width),
        })),
        total: (document.querySelector(".packtv__total")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
        scrollH: document.documentElement.scrollHeight,
        innerH: window.innerHeight,
        steps: document.querySelector(".packtv__steps .is-active")?.textContent?.trim() ?? "",
      }));
      tm.result = tvRes;
      report.cases.ergebnis.tv = tvRes;
      if (tvRes.rows.length !== 7) fail("tv-pack-anzahl", [`${tvRes.rows.length}`]);
      if (!tvRes.rows.every((x) => x.h >= 56)) fail("tv-pack-zeilen", tvRes.rows.map((x) => x.h));
      if (!/Gesamtpunktzahl/.test(tvRes.total) || !/Taler/.test(tvRes.total)) fail("tv-pack-gesamt", [tvRes.total]);
      if (tvRes.scrollH > tvRes.innerH + 1) fail("tv-pack-scrollen", [`${tvRes.scrollH}>${tvRes.innerH}`]);
      if (!tvRes.steps.includes("Ergebnis")) fail("tv-pack-schritt", [tvRes.steps]);
      // Sichtbarkeit der letzten Zeile und Summe im 1080-Fenster.
      const visibleAll = await tv.evaluate(() => {
        const rows = [...document.querySelectorAll(".packtv__row")];
        const total = document.querySelector(".packtv__total");
        const vh = window.innerHeight;
        const last = rows[rows.length - 1]?.getBoundingClientRect();
        const t = total?.getBoundingClientRect();
        return Boolean(last && t && last.bottom <= vh && t.bottom <= vh && last.top >= 0 && t.top >= 0);
      });
      if (!visibleAll) fail("tv-pack-sichtbar", ["Ergebnis nicht vollständig sichtbar"]);
    }
  }
}

/* ---------- 3. Kisten: Zustände, Öffnen, TV-Szenario -------------------- */
{
  await tv.goto(`${BASE}/tv/kisten`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(600);
  const r =   await phone.goto(`${BASE}/essen/kisten/staffel`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await phone.bringToFront();
  await phone.waitForSelector(".kkp", { timeout: 15000 });
  if ((await phone.locator(".kkp__draw").count()) === 0) {
    // Eine frühere Runde kann noch als Ergebnis offen sein: zur Auswahl zurück.
    const other = phone.getByRole("button", { name: /Andere Kiste wählen/i }).first();
    if (await other.count()) {
      await other.click();
      await phone.waitForSelector(".kkp__draw", { timeout: 5000 });
    }
  }
  await sleep(300);
  const chooseState = await phone.evaluate(() => ({
    phase: document.querySelector(".kkp")?.getAttribute("data-phase") ?? null,
    chestState: document.querySelector(".kkp__picked .chestart")?.getAttribute("data-state") ?? null,
    draw: (document.querySelector(".kkp__draw")?.textContent ?? "").replace(/\s+/g, " ").trim(),
    hasResult: Boolean(document.querySelector(".kkp__resultwrap")),
    talerDuration: document.querySelector(".kkp__taler [data-count-duration]")?.getAttribute("data-count-duration") ?? null,
    talerWidth: document.querySelector(".kkp__taler .hb-number__value")?.style.minWidth ?? "",
    mythLock: document.querySelector('svg[data-icon="lock"]') !== null,
  }));
  report.cases["kisten-choose"] = chooseState;
  if (chooseState.phase !== "choose") fail("kisten-start", [chooseState.phase]);
  if (!["bereit", "zu"].includes(chooseState.chestState ?? "")) fail("kisten-bereit", [chooseState.chestState]);
  if (!(Number(chooseState.talerDuration) <= 600) || !chooseState.talerWidth.endsWith("ch")) fail("kisten-taleranzeige", [chooseState]);
  await measure(phone, "handy-kisten-bereit", ".kkp", phoneView, { phone: true, httpStatus: r?.status() ?? 0 });

  // Mythic nur mit Schlüssel: Kästchen auswählen und Beschriftung prüfen.
  const mythBtn = phone.locator(".kkp__chests button", { hasText: /Mythic/i }).first();
  if (await mythBtn.count()) {
    await mythBtn.click();
    await sleep(200);
    const myth = await phone.evaluate(() => ({
      note: (document.querySelector(".kkp__chance-note")?.textContent ?? "").replace(/\s+/g, " ").trim(),
      lock: document.querySelector(".kkp__chance-note svg[data-icon='lock']") !== null || document.querySelector(".kkp__draw svg[data-icon='lock']") !== null,
      draw: (document.querySelector(".kkp__draw")?.textContent ?? "").replace(/\s+/g, " ").trim(),
      chestState: document.querySelector(".kkp__picked .chestart")?.getAttribute("data-state") ?? null,
    }));
    report.cases["kisten-mythic"] = myth;
    if (myth.lock) {
      await measure(phone, "handy-kisten-mythic-gesperrt", ".kkp", phoneView, { phone: true });
    } else if (!/Schlüssel/.test(myth.note + myth.draw)) {
      fail("kisten-mythic", [myth]);
    }
  }
  // Alltagskiste für das Öffnen wählen (gratis, sofern verfügbar).
  const alltagBtn = phone.locator(".kkp__chests button", { hasText: /Alltag/i }).first();
  if (await alltagBtn.count()) {
    await alltagBtn.click();
    await sleep(250);
  }
  const drawBtn = phone.locator(".kkp__draw").first();
  if (await drawBtn.isDisabled()) {
    report.cases["kisten-oeffnen"] = { skipped: "Draw-Knopf deaktiviert (Woche voll oder kein Taler)" };
    console.log("KISTEN draw disabled:", await drawBtn.textContent());
  } else {
    const beforeName = await phone.evaluate(() => document.querySelector(".kkp__name")?.textContent ?? "");
    await drawBtn.click();
    // Öffnungsphase beobachten: Deckel und Karte.
    const seen = [];
    for (let i = 0; i < 30; i += 1) {
      const snap = await phone.evaluate(() => {
        const chest = document.querySelector(".chestart");
        const lid = chest?.querySelector(".chestart__lid");
        const card = chest?.querySelector(".chestart__card");
        if (!chest || !lid || !card) return null;
        const lcs = getComputedStyle(lid);
        const ccs = getComputedStyle(card);
        return {
          state: chest.getAttribute("data-state"),
          lidAnim: lcs.animationName,
          lidDuration: lcs.transitionDuration,
          cardAnim: ccs.animationName,
          cardDuration: ccs.animationDuration,
          cardOpacity: ccs.opacity,
          light: getComputedStyle(chest.querySelector(".chestart__light")).opacity,
          grip: chest.querySelector(".chestart__grip") !== null,
          hinge: chest.querySelectorAll(".chestart__hinge rect").length,
          beschlag: chest.querySelectorAll(".chestart__beschlag rect").length,
        };
      });
      if (snap) seen.push(snap);
      if (snap?.state === "offen" || (await phone.locator(".kk-result").count())) break;
      await sleep(80);
    }
    report.cases["kisten-oeffnen"] = { seen: seen.slice(0, 12), beforeName };
    const opening = seen.find((x) => x.state === "oeffnend") ?? seen[0];
    if (!opening) fail("kisten-oeffnen-start", ["keine Kistenzeichnung gesehen"]);
    else {
      if (!/0\.52s|520ms/.test(opening.lidDuration)) fail("kisten-deckel-transition", [opening.lidDuration]);
      if (!/kk-card-rise/.test(opening.cardAnim) || !/0\.52s|520ms/.test(opening.cardDuration)) fail("kisten-karte-steigt", [opening.cardAnim, opening.cardDuration]);
      if (opening.hinge < 2 || opening.beschlag < 4 || !opening.grip) fail("kisten-formen", [opening]);
    }
    await phone.bringToFront();
    await waitSel(phone, ".kk-result", 15000);
    await sleep(400);
    if (!(await phone.locator(".kk-result").count())) {
      fail("kisten-ergebnis", ["Kistenresultat erschien nicht"]);
    } else {
      const resultText = await phone.evaluate(() => (document.querySelector(".kk-result")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200));
      report.scenarios.kistenErgebnis = resultText;
      await measure(phone, "handy-kisten-ergebnis", ".kkp", phoneView, { phone: true });
      // TV sieht den Gewinn (Polling).
      await waitFor(tv, async () => (await tv.locator(".kk-result").count()) > 0, 25000);
      await sleep(400);
      await tv.bringToFront();
      await sleep(250);
      const tvText = await tv.evaluate(() => (document.body.innerText ?? "").replace(/\s+/g, " ").slice(0, 400));
      const tvOk = /Ergebnis|Gewinn|Min\.|Taler|Kiste/i.test(tvText) && (await tv.locator(".kk-result").count()) > 0;
      report.cases["kisten-tv"] = { tvOk, text: tvText.slice(0, 180), hasResult: (await tv.locator(".kk-result").count()) > 0 };
      if (!tvOk) {
        // TV kann im Auswahlzustand bleiben, wenn die Sitzung nicht synchronisiert; Ergebnis klar melden.
        fail("szenario-kisten-tv", [tvText.slice(0, 160)]);
      } else {
        await measure(tv, "tv-kisten-ergebnis", ".kkv", tvView, { tv: true });
        report.scenarios["kisten-oeffnen"] = { ok: true, satz: "Wenn ich die Alltagskiste öffne, und der Deckel aufgeht, dann sieht der andere am TV den Gewinn." };
      }
    }
  }
}

/* ---------- 4. TV-Kisten-Auswahl (1920x1080) ---------------------------- */
{
  await tv.goto(`${BASE}/tv/kisten`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(700);
  const phase = await tv.evaluate(() => document.querySelector(".kkv")?.getAttribute("data-phase"));
  if (phase === "choose") {
    await measure(tv, "tv-kisten-choose", ".kkv", tvView, { tv: true });
  } else if (phase === "result") {
    await measure(tv, "tv-kisten-choose", ".kkv", tvView, { tv: true });
  }
}

report.failures = failures;
report.summary = {
  faelle: Object.keys(report.cases).length,
  szenarien: Object.fromEntries(Object.entries(report.scenarios).filter(([, v]) => v && typeof v === "object" && "ok" in v).map(([k, v]) => [k, v.ok])),
  quellScan: scanTotals,
  fehler: failures.length,
};
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
console.log("SUMMARY", JSON.stringify(report.summary));
if (failures.length) console.log("FAILURES", JSON.stringify(failures).slice(0, 5000));
await browser.close();
process.exitCode = failures.length ? 1 : 0;
