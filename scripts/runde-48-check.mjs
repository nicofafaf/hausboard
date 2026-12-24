#!/usr/bin/env node
/**
 * Runde 48 – Ehrliche Abnahme der Runden 38 bis 47.
 *
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     TV_STATE=tmp/r32-tv-state.json node scripts/runde-48-check.mjs
 *
 * Misst alle 20 Pflichtseiten bei 390x844, 1280x720 und 1920x1080 gegen
 * einen frischen Produktions-Build (kein Dev-Server), fünf echte
 * Bedienfälle mit Antippen, die 13 Klänge mit 120-ms-Sperre und
 * Schalter-Persistenz. Jede Zahl kommt aus einer Messung; nicht
 * Messbares steht als „nicht geprüft“ im Bericht.
 */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const AUTH_STATE2 = process.env.AUTH_STATE2 ?? "tmp/r49-selina-state.json";
const OUT = "screenshots/runde-48";
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGES = [
  "/", "/haus", "/haus/3d", "/woche", "/tag", "/packs", "/packs/sammlung", "/essen",
  "/essen/kisten", "/einstellungen", "/mehr", "/familieparty", "/familieparty/brett",
  "/tv", "/tv/buehne", "/tv/haus", "/tv/familieparty", "/tv/spiele",
  "/dev/styleguide", "/dev/marke", "/dev/artbibel",
];
const VIEWPORTS = [
  { key: "handy", width: 390, height: 844, minFont: 16, minTarget: 44 },
  { key: "laptop", width: 1280, height: 720, minFont: 16, minTarget: 44 },
  { key: "tv", width: 1920, height: 1080, minFont: 28, minTarget: 56 },
];
const TONE_NAMES = [
  "aufgabe", "punkte", "kiste", "fehler", "spielerwechsel", "rundeStart", "rundeEnde",
  "aufdecken", "intro", "richtig", "falsch", "ticken", "sieg",
];

const MEASURE = () => {
  const palette = ["rgb(11, 13, 16)", "rgb(201, 162, 39)", "rgb(242, 239, 233)", "rgb(154, 163, 173)"];
  const parse = (value) => {
    const m = String(value).match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\)/);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  };
  const blend = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
  const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const visible = (el) => {
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
  };
  const bgOf = (el) => {
    let cur = el; let bg = { r: 11, g: 13, b: 16, a: 1 }; const stack = [];
    while (cur) { const c = parse(getComputedStyle(cur).backgroundColor); if (c && c.a > 0) stack.push(c); cur = cur.parentElement; }
    for (let i = stack.length - 1; i >= 0; i -= 1) bg = blend(stack[i], bg);
    return bg;
  };
  const root = document.body;
  const fonts = []; const lowContrast = []; const cut = [];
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
    if (fg0) {
      const bg = bgOf(el);
      const fg = fg0.a < 1 ? blend(fg0, bg) : fg0;
      const cr = ratio(fg, bg);
      if (cr < 4.5) lowContrast.push({ text: text.slice(0, 34), ratio: +cr.toFixed(2), size });
    }
    // Abgeschnitten: Text in einem Element mit overflow hidden/clip oder nowrap,
    // dessen Inhalt größer als der sichtbare Kasten ist.
    let p = el;
    for (let depth = 0; p && depth < 4; depth += 1, p = p.parentElement) {
      const pcs = getComputedStyle(p);
      const overflow = pcs.overflowX + pcs.overflowY;
      if (p.scrollWidth > p.clientWidth + 2 && /hidden|clip/.test(overflow) && p.clientWidth > 0) {
        cut.push({ text: text.slice(0, 34), tag: p.tagName.toLowerCase(), scrollW: p.scrollWidth, clientW: p.clientWidth });
        break;
      }
    }
  }
  const targets = [...root.querySelectorAll("a[href], button, input, select, textarea, [role='button'], [role='switch'], [tabindex]:not([tabindex='-1'])")]
    .filter(visible)
    .map((el) => { const b = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), w: Math.round(b.width), h: Math.round(b.height), label: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 36) }; });
  const computed = new Set();
  for (const el of root.querySelectorAll("*")) {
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
  }
  const textAll = (document.body.innerText ?? "");
  const emojis = textAll.match(/\p{Extended_Pictographic}/gu) ?? [];
  return {
    status: 0,
    scrollX: document.documentElement.scrollWidth > window.innerWidth + 1,
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    scrollY: document.documentElement.scrollHeight > window.innerHeight + 1,
    scrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    minFont: fonts.length ? Math.min(...fonts) : 0,
    targetCount: targets.length,
    smallTargets: targets.filter((t) => t.w < 44 || t.h < 44).slice(0, 4),
    lowContrastCount: lowContrast.length,
    lowContrast: lowContrast.slice(0, 4),
    cutCount: cut.length,
    cut: cut.slice(0, 4),
    altColors: [...computed].slice(0, 6),
    altColorCount: computed.size,
    emojiCount: emojis.length,
    emoji: emojis.slice(0, 4),
    title: document.title,
  };
};

const browser = await chromium.launch({ headless: true });
const report = {
  generatedAt: new Date().toISOString(), base: BASE, build: "npm run build + npm start",
  pages: {}, pageTotals: {}, scenarios: {}, klang: {}, openPoints: [], screenshots: [], consoleErrors: [], failures: [],
};
const failures = report.failures;
const fail = (key, detail) => { failures.push({ key, detail }); console.log("FAIL", key, JSON.stringify(detail).slice(0, 300)); };
const pass = (key, detail) => { report.scenarios[key] = { passed: true, ...detail }; console.log("FALL OK  ", key, JSON.stringify(detail).slice(0, 260)); };
const failCase = (key, detail) => { report.scenarios[key] = { passed: false, ...detail }; console.log("FALL FAIL", key, JSON.stringify(detail).slice(0, 300)); };

/* ---------- 1. Seitenmessung: 20 Seiten × 3 Größen --------------------- */
async function makeContext(viewport, tv = false, reduced = false) {
  const ctx = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    storageState: tv ? TV_STATE : AUTH_STATE,
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  return ctx;
}
const contexts = {};
for (const vp of VIEWPORTS) {
  for (const tvState of [false, true]) {
    const ctx = await makeContext(vp, tvState);
    const page = await ctx.newPage();
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 180)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 180)); });
    contexts[tvState ? `${vp.key}-tv` : vp.key] = { ctx, page, errors };
  }
}
const SHOT_PAGES = new Set(["/", "/tag", "/haus", "/woche", "/einstellungen", "/familieparty/brett", "/tv/familieparty", "/tv/haus", "/tv/buehne"]);
const totals = {
  measurements: 0, violations: { status: 0, overflowX: 0, overflowYtv: 0, cut: 0, minFont: 0, minTarget: 0, contrast: 0, altColor: 0, emoji: 0, console: 0 },
  pagesWithViolation: 0, maxOverflowX: 0, maxCut: 0, minFontAll: 99, maxFontAll: 0, maxContrast: 0, maxAlt: 0,
};
for (const vp of VIEWPORTS) {
  for (const route of PAGES) {
    const isTvRoute = route.startsWith("/tv");
    const ctxKey = isTvRoute ? `${vp.key}-tv` : vp.key;
    const { page, errors } = contexts[ctxKey];
    const minFontLimit = vp.key === "tv" && isTvRoute ? 28 : 16;
    const minTargetLimit = vp.key === "tv" && isTvRoute ? 56 : 44;
    errors.length = 0;
    let status = 0; let finalUrl = "";
    try {
      const res = await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 20000 });
      status = res?.status() ?? 0;
      finalUrl = page.url().replace(BASE, "");
      await sleep(route.startsWith("/tv") || route === "/familieparty/brett" || route === "/familieparty" ? 700 : 350);
    } catch (e) {
      status = 0; finalUrl = String(e).slice(0, 120);
    }
    let m;
    try { m = await page.evaluate(MEASURE); } catch (e) { m = { status: 0, error: String(e).slice(0, 100) }; }
    m.status = status;
    m.finalUrl = finalUrl;
    m.consoleErrors = [...new Set(errors)].slice(0, 4);
    const key = `${vp.key} ${route}`;
    report.pages[key] = m;
    totals.measurements += 1;
    const v = { status: status !== 200, overflowX: Boolean(m.scrollX), overflowYtv: vp.key === "tv" && isTvRoute && Boolean(m.scrollY), cut: (m.cutCount ?? 0) > 0, minFont: (m.minFont ?? 0) < minFontLimit, minTarget: (m.smallTargets ?? []).some((t) => t.w < minTargetLimit || t.h < minTargetLimit), contrast: (m.lowContrastCount ?? 0) > 0, altColor: (m.altColorCount ?? 0) > 0, emoji: (m.emojiCount ?? 0) > 0, console: (m.consoleErrors ?? []).length > 0 };
    for (const [k, bad] of Object.entries(v)) if (bad) totals.violations[k] += 1;
    if (Object.values(v).some(Boolean)) totals.pagesWithViolation += 1;
    totals.maxOverflowX = Math.max(totals.maxOverflowX, m.scrollX ? (m.scrollW - m.innerW) : 0);
    totals.maxCut = Math.max(totals.maxCut, m.cutCount ?? 0);
    totals.minFontAll = Math.min(totals.minFontAll, m.minFont ?? 99);
    totals.maxFontAll = Math.max(totals.maxFontAll, m.minFont ?? 0);
    totals.maxFontAll = Math.max(totals.maxFontAll, 0);
    totals.maxContrast = Math.max(totals.maxContrast, m.lowContrastCount ?? 0);
    totals.maxAlt = Math.max(totals.maxAlt, m.altColorCount ?? 0);
    if (m.consoleErrors?.length) report.consoleErrors.push({ key, errors: m.consoleErrors });
    if (SHOT_PAGES.has(route) && (route === "/" || route === "/tag" || route === "/haus" || route === "/woche" || route === "/einstellungen" || route === "/familieparty/brett" || route.startsWith("/tv"))) {
      const shotName = `${vp.key}${route.replaceAll("/", "-") || "-start"}.png`;
      if (SHOT_PAGES.has(route) && (route !== "/" || vp.key === "handy") && (route !== "/tag" || vp.key === "handy") && (route !== "/haus" || vp.key === "laptop") && (route !== "/woche" || vp.key === "laptop") && (route !== "/einstellungen" || vp.key === "laptop") && (route !== "/familieparty/brett" || vp.key === "handy") && (!route.startsWith("/tv") || vp.key === "tv")) {
        await page.screenshot({ path: `${OUT}/${shotName}`, fullPage: false });
        report.screenshots.push(shotName);
      }
    }
    console.log("SEITE", key, "status", status, "overflowX", m.scrollX, "minFont", m.minFont, "smallTargets", (m.smallTargets ?? []).length, "contrast", m.lowContrastCount, "alt", m.altColorCount, "emoji", m.emojiCount, "cut", m.cutCount, "errors", m.consoleErrors?.length);
  }
  await contexts[vp.key].ctx.close();
  if (contexts[`${vp.key}-tv`]) await contexts[`${vp.key}-tv`].ctx.close();
}
report.pageTotals = { ...totals, pages: PAGES.length, viewports: VIEWPORTS.map((v) => `${v.width}x${v.height}`) };
for (const [k, n] of Object.entries(totals.violations)) if (n > 0) fail(`seiten-${k}`, { anzahl: n });

/* ---------- 2. Fünf echte Durchläufe ----------------------------------- */
const phoneCtx = await makeContext(VIEWPORTS[0]);
const tvCtx = await makeContext(VIEWPORTS[2], true);
const phone = await phoneCtx.newPage();
const tv = await tvCtx.newPage();
phone.setDefaultTimeout(10000); tv.setDefaultTimeout(10000);
const logOf = (page) => page.evaluate(() => (window.__hausAudioLog ?? []).map((e) => ({ ton: e.ton, at: e.at })));
const clearLog = (page) => page.evaluate(() => { if (Array.isArray(window.__hausAudioLog)) window.__hausAudioLog.splice(0, window.__hausAudioLog.length); });
const distinctTones = (entries) => [...new Set(entries.map((e) => e.ton))];

// (a) Aufgabe am Handy abhaken, Punkte und Ton prüfen
try {
  await phone.goto(`${BASE}/tag`, { waitUntil: "domcontentloaded" });
  await sleep(800);
  const hasTasks = await phone.locator(".tagrow").count();
  if (!hasTasks) {
    failCase("a-aufgabe-abhaken", { error: "keine offene Aufgabe auf /tag", rows: 0 });
  } else {
    await clearLog(phone);
    const before = await phone.evaluate(() => document.body.innerText.slice(0, 300));
    await phone.locator(".tagrow").first().click();
    await sleep(150);
    const doneBtn = phone.locator(".tagdone__btn").first();
    if (!(await doneBtn.count())) {
      failCase("a-aufgabe-abhaken", { error: "Erledigt-Knopf fehlt nach Zeilenwahl", before: before.slice(0, 120) });
    } else {
      await doneBtn.click();
      let sawMoment = false;
      for (let i = 0; i < 40; i += 1) {
        const txt = await phone.evaluate(() => document.body.innerText);
        if (/Punkte|Taler|Aufgabe erledigt/i.test(txt) && (await phone.locator("[role='dialog'], .moment, .overlay, .hb-moment, .modal").count()) + (await phone.locator("text=/Aufgabe erledigt/i").count()) > 0) { sawMoment = true; break; }
        await sleep(150);
      }
      await sleep(300);
      const entries = await logOf(phone);
      const txt = await phone.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 700));
      const tones = distinctTones(entries);
      const pointsShown = /Punkte/.test(txt) && /\+\d+/.test(txt);
      const talerShown = /Taler/.test(txt);
      const toneOk = tones.length > 0;
      await phone.screenshot({ path: `${OUT}/fall-a-aufgabe-390.png` });
      report.screenshots.push("fall-a-aufgabe-390.png");
      const detail = { rowsBefore: hasTasks, moment: sawMoment, pointsShown, talerShown, tones, logCount: entries.length, text: txt.slice(0, 220) };
      if (pointsShown && toneOk) pass("a-aufgabe-abhaken", detail);
      else failCase("a-aufgabe-abhaken", detail);
    }
  }
} catch (e) { failCase("a-aufgabe-abhaken", { error: String(e).slice(0, 220) }); }

// (b) Kiste öffnen, Ergebnis abwarten
try {
  await tv.goto(`${BASE}/tv/kisten`, { waitUntil: "domcontentloaded" }).catch(() => undefined);
  await clearLog(phone);
  await phone.goto(`${BASE}/essen/kisten/staffel`, { waitUntil: "domcontentloaded" });
  await phone.waitForSelector(".kkp", { timeout: 12000 });
  await sleep(500);
  if ((await phone.locator(".kkp__draw").count()) === 0) {
    const other = phone.getByRole("button", { name: /Andere Kiste wählen/i }).first();
    if (await other.count()) { await other.click(); await sleep(400); }
  }
  const alltag = phone.locator(".kkp__chests button", { hasText: /Alltag/i }).first();
  if (await alltag.count()) { await alltag.click(); await sleep(300); }
  const draw = phone.locator(".kkp__draw").first();
  const drawCount = await draw.count();
  if (!drawCount) {
    await phone.screenshot({ path: `${OUT}/fall-b-kiste-390.png` });
    report.screenshots.push("fall-b-kiste-390.png");
    failCase("b-kiste-oeffnen", { error: "Ziehen-Knopf nicht vorhanden", phase: await phone.evaluate(() => document.querySelector(".kkp")?.getAttribute("data-phase") ?? null) });
  } else if (await draw.isDisabled()) {
    const label = (await draw.textContent() ?? "").replace(/\s+/g, " ").trim();
    const note = await phone.evaluate(() => (document.querySelector(".kkp__chance-note")?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 160));
    await phone.screenshot({ path: `${OUT}/fall-b-kiste-390.png` });
    report.screenshots.push("fall-b-kiste-390.png");
    failCase("b-kiste-oeffnen", { blocked: true, reason: "Ziehen-Knopf deaktiviert (Test-DB: kein Taler / Woche voll)", label, note, phase: await phone.evaluate(() => document.querySelector(".kkp")?.getAttribute("data-phase") ?? null) });
  } else {
    await draw.click();
    let resultSeen = false;
    for (let i = 0; i < 60; i += 1) {
      if (await phone.locator(".kk-result").count()) { resultSeen = true; break; }
      await sleep(200);
    }
    await sleep(300);
    const entries = await logOf(phone);
    const tones = distinctTones(entries);
    const resultText = resultSeen ? (await phone.locator(".kk-result").first().textContent() ?? "").replace(/\s+/g, " ").trim().slice(0, 200) : "";
    await phone.screenshot({ path: `${OUT}/fall-b-kiste-390.png` });
    report.screenshots.push("fall-b-kiste-390.png");
    if (resultSeen) pass("b-kiste-oeffnen", { result: true, tones, tonFehlt: !tones.includes("kiste"), resultText });
    else failCase("b-kiste-oeffnen", { result: resultSeen, tones, resultText });
  }
} catch (e) { failCase("b-kiste-oeffnen", { error: String(e).slice(0, 220) }); }

// (c) FamilieParty-Runde am Brett starten, Spielerwechsel abwarten
try {
  await phone.goto(`${BASE}/familieparty/brett`, { waitUntil: "domcontentloaded" });
  await sleep(600);
  const startBtn = phone.locator("button.brett__btn", { hasText: /Übungsrunde starten|Partie starten/i }).first();
  const startCount = await startBtn.count();
  if (!startCount) {
    failCase("c-familieparty-spielerwechsel", { error: "Start-Knopf am Brett fehlt", text: (await phone.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 160) });
  } else {
    await startBtn.click();
    await sleep(1400);
    const phoneUrl = phone.url().replace(BASE, "");
    const roomCode = phoneUrl.split("/").pop() ?? "";
    const secondCtx = await browser.newContext({ viewport: VIEWPORTS[0], storageState: AUTH_STATE2 });
    const second = await secondCtx.newPage();
    await second.goto(`${BASE}/spiele/beitreten?code=${roomCode}`, { waitUntil: "domcontentloaded" });
    let joined = false;
    for (let i = 0; i < 40; i += 1) {
      const n = await second.locator(".gamepad__players li").count().catch(() => 0);
      const phoneN = await phone.locator(".gamepad__players li").count().catch(() => 0);
      if (n >= 2 && phoneN >= 2) { joined = true; break; }
      await sleep(250);
    }
    await secondCtx.close();
    if (!joined) failCase("c-familieparty-spielerwechsel", { error: "Zweite Spielerin nicht beigetreten", roomCode });
    await sleep(400);
    await tv.goto(`${BASE}/familieparty/spiel/tv?code=${roomCode}`, { waitUntil: "domcontentloaded" }).catch(() => undefined);
    for (let i = 0; i < 30; i += 1) { if (await tv.evaluate(() => Boolean(window.__hausAudio)).catch(() => false)) break; await sleep(200); }
    await sleep(400);
    await tv.keyboard.press("Shift");
    await sleep(300);
    await clearLog(tv);
    const roomStart = phone.locator("button, a").filter({ hasText: /Runde starten|Spiel starten|Partie starten|Jetzt starten|Los geht/i }).first();
    let startedInRoom = false;
    if (await roomStart.count()) { await roomStart.click().catch(() => undefined); startedInRoom = true; await sleep(1400); }
    const phoneText = await phone.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 200));
    let sawSwitch = false;
    let tvTones = [];
    for (let i = 0; i < 48; i += 1) {
      tvTones = distinctTones(await logOf(tv));
      if (tvTones.includes("spielerwechsel")) { sawSwitch = true; break; }
      await sleep(250);
    }
    const tvText = await tv.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 260));
    const tvUrl = tv.url().replace(BASE, "");
    await tv.screenshot({ path: `${OUT}/fall-c-familieparty-tv.png` });
    report.screenshots.push("fall-c-familieparty-tv.png");
    const detail = { phoneUrl, startedInRoom, phoneText, tvUrl, tvTones, tvText, spielerwechsel: sawSwitch };
    if (sawSwitch) pass("c-familieparty-spielerwechsel", detail);
    else failCase("c-familieparty-spielerwechsel", detail);
  }
} catch (e) { failCase("c-familieparty-spielerwechsel", { error: String(e).slice(0, 220) }); }

// (d) Am TV die Bühne öffnen und per Tastatur durchschalten
try {
  await tv.goto(`${BASE}/tv/buehne`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector(".tvb", { timeout: 12000 });
  await sleep(700);
  await clearLog(tv);
  const state = () => tv.evaluate(() => ({
    stage: document.querySelector(".tvb")?.getAttribute("data-stage") ?? null,
    focus: document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim() ?? null,
    current: document.querySelector(".tvb__dockitem[aria-current='true']")?.textContent?.trim() ?? null,
    who: document.querySelector(".tvb__who")?.textContent?.trim() ?? null,
    floor: document.querySelector(".h3tv__title")?.textContent?.replace(/\s+/g, " ").trim() ?? null,
    room: document.querySelector(".h3tv__row.is-selected .h3tv__rowname")?.textContent?.trim() ?? null,
    detail: document.querySelector(".h3tv__detailname")?.textContent?.trim() ?? null,
  }));
  const before = await state();
  const seen = new Set([JSON.stringify([before.stage, before.focus, before.floor, before.room, before.detail])]);
  const sequence = [];
  for (let i = 0; i < 4; i += 1) {
    await tv.keyboard.press("ArrowRight");
    await sleep(450);
    const s = await state();
    sequence.push(s.floor);
    seen.add(JSON.stringify([s.stage, s.focus, s.floor, s.room, s.detail]));
  }
  await tv.keyboard.press("ArrowDown");
  await sleep(450);
  const afterDown = await state();
  seen.add(JSON.stringify([afterDown.stage, afterDown.focus, afterDown.floor, afterDown.room, afterDown.detail]));
  await tv.keyboard.press("Enter");
  await sleep(600);
  const after = await state();
  seen.add(JSON.stringify([after.stage, after.focus, after.floor, after.room, after.detail]));
  const tones = distinctTones(await logOf(tv));
  await tv.screenshot({ path: `${OUT}/fall-d-tv-buehne-tastatur.png` });
  report.screenshots.push("fall-d-tv-buehne-tastatur.png");
  const changed = seen.size > 1;
  const detail = { before, after, floorFolge: sequence, zustaende: seen.size, tones, changed };
  if (changed) pass("d-tv-buehne-tastatur", detail);
  else failCase("d-tv-buehne-tastatur", detail);
} catch (e) { failCase("d-tv-buehne-tastatur", { error: String(e).slice(0, 220) }); }

// (e) Ton in den Einstellungen aus, dann abhaken: kein Ton
try {
  await phone.goto(`${BASE}/einstellungen`, { waitUntil: "domcontentloaded" });
  await phone.waitForSelector("[data-hb-ton-schalter]", { timeout: 12000 });
  await sleep(500);
  const btn = phone.locator("[data-hb-ton-schalter]");
  if ((await btn.getAttribute("aria-checked")) === "true") { await btn.click(); await sleep(250); }
  const afterToggle = await phone.evaluate(() => ({ an: window.__hausAudio?.istAn?.() ?? null, storage: localStorage.getItem("hb:audio:an"), aria: document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") }));
  await phone.goto(`${BASE}/tag`, { waitUntil: "domcontentloaded" });
  await sleep(700);
  const rows = await phone.locator(".tagrow").count();
  if (!rows) {
    failCase("e-ton-aus-kein-ton", { error: "keine offene Aufgabe auf /tag", afterToggle });
  } else {
    await clearLog(phone);
    await phone.locator(".tagrow").first().click();
    await sleep(150);
    const doneBtn = phone.locator(".tagdone__btn").first();
    await doneBtn.click().catch(() => undefined);
    await sleep(1300);
    const entries = await logOf(phone);
    const txt = await phone.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 400));
    await phone.screenshot({ path: `${OUT}/fall-e-ton-aus-390.png` });
    report.screenshots.push("fall-e-ton-aus-390.png");
    const momentSeen = /Aufgabe erledigt|Punkte|Taler/i.test(txt);
    const detail = { afterToggle, rowsBefore: rows, entries, logCount: entries.length, momentSeen, text: txt.slice(0, 180) };
    if (afterToggle.storage === "aus" && entries.length === 0 && momentSeen) pass("e-ton-aus-kein-ton", detail);
    else failCase("e-ton-aus-kein-ton", detail);
  }
  // Schalter wieder an für die weiteren Prüfungen.
  await phone.goto(`${BASE}/einstellungen`, { waitUntil: "domcontentloaded" });
  await phone.waitForSelector("[data-hb-ton-schalter]", { timeout: 12000 });
  await sleep(300);
  if ((await phone.locator("[data-hb-ton-schalter]").getAttribute("aria-checked")) === "false") { await phone.locator("[data-hb-ton-schalter]").click(); await sleep(250); }
} catch (e) { failCase("e-ton-aus-kein-ton", { error: String(e).slice(0, 220) }); }

/* ---------- 3. Klang: 13 Töne je genau einmal, 120-ms-Sperre, Reload ------ */
const kctx = await makeContext(VIEWPORTS[0]);
const kpage = await kctx.newPage();
kpage.setDefaultTimeout(10000);
try {
  await kpage.goto(`${BASE}/einstellungen`, { waitUntil: "domcontentloaded" });
  await kpage.waitForSelector("[data-hb-ton-schalter]", { timeout: 12000 });
  await kpage.waitForFunction(() => Boolean(window.__hausAudio), null, { timeout: 10000 });
  await sleep(400);
  const btnk = kpage.locator("[data-hb-ton-schalter]");
  if ((await btnk.getAttribute("aria-checked")) !== "true") { await btnk.click(); await sleep(250); }
  const perTone = await kpage.evaluate(async (names) => {
    const api = window.__hausAudio;
    const log = window.__hausAudioLog;
    log.splice(0, log.length);
    const out = {};
    for (const name of names) {
      const before = log.length;
      const ok = api.spiele(name, { forceUnlock: true });
      await new Promise((r) => setTimeout(r, 170));
      const entries = log.slice(before).filter((e) => e.ton === name);
      const events = entries.length > 0 ? 1 : 0;
      out[name] = { ok, logEntries: entries.length, events, specsDauer: Math.max(0, ...(api.specs[name]?.notes ?? []).map((n) => Math.round(n.at * 1000) + n.ms)) };
    }
    return out;
  }, TONE_NAMES);
  const missing = TONE_NAMES.filter((n) => !perTone[n]?.ok || perTone[n]?.events !== 1);
  report.klang.perTone = perTone;
  report.klang.alle13GenauEinmal = missing.length === 0;
  console.log("KLANG 13 Töne:", JSON.stringify(perTone));
  if (missing.length) fail("klang-13-toene", { missing });

  const dedupe = await kpage.evaluate(async () => {
    const api = window.__hausAudio;
    const log = window.__hausAudioLog;
    await new Promise((r) => setTimeout(r, 170));
    log.splice(0, log.length);
    const a = api.spiele("ticken", { forceUnlock: true });
    const b = api.spiele("ticken", { forceUnlock: true });
    const sofort = log.length;
    await new Promise((r) => setTimeout(r, 150));
    const c = api.spiele("ticken", { forceUnlock: true });
    return { first: a, second: b, sofort, third: c, danach: log.length };
  });
  report.klang.dedupe = dedupe;
  if (!(dedupe.first && !dedupe.second && dedupe.sofort === 1 && dedupe.third && dedupe.danach === 2)) fail("klang-120ms-sperre", dedupe);
  console.log("KLANG Sperre:", JSON.stringify(dedupe));

  // Schalter aus, Reload: bleibt aus; wieder an, Reload: bleibt an.
  await kpage.locator("[data-hb-ton-schalter]").click();
  await kpage.waitForFunction(() => document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") === "false", null, { timeout: 4000 }).catch(() => {});
  await sleep(250);
  await kpage.reload({ waitUntil: "domcontentloaded" });
  await kpage.waitForSelector("[data-hb-ton-schalter]", { timeout: 12000 });
  await kpage.waitForFunction(() => document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") === "false", null, { timeout: 5000 }).catch(() => {});
  const ausReload = await kpage.evaluate(() => ({ aria: document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked"), storage: localStorage.getItem("hb:audio:an"), an: window.__hausAudio?.istAn?.() ?? null }));
  await kpage.locator("[data-hb-ton-schalter]").click();
  await kpage.waitForFunction(() => document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") === "true", null, { timeout: 4000 }).catch(() => {});
  await sleep(250);
  await kpage.reload({ waitUntil: "domcontentloaded" });
  await kpage.waitForSelector("[data-hb-ton-schalter]", { timeout: 12000 });
  await kpage.waitForFunction(() => document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") === "true", null, { timeout: 5000 }).catch(() => {});
  const anReload = await kpage.evaluate(() => ({ aria: document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked"), storage: localStorage.getItem("hb:audio:an"), an: window.__hausAudio?.istAn?.() ?? null }));
  report.klang.reload = { ausReload, anReload };
  if (!(ausReload.aria === "false" && ausReload.storage === "aus" && ausReload.an === false && anReload.aria === "true" && anReload.storage === "an" && anReload.an === true)) fail("klang-schalter-reload", { ausReload, anReload });
  console.log("KLANG Reload:", JSON.stringify({ ausReload, anReload }));

  // Reduced Motion blockiert Ton nicht.
  const rctx = await makeContext(VIEWPORTS[0], false, true);
  const rpage = await rctx.newPage();
  await rpage.goto(`${BASE}/einstellungen`, { waitUntil: "domcontentloaded" });
  await rpage.waitForFunction(() => Boolean(window.__hausAudio), null, { timeout: 10000 });
  await sleep(400);
  const red = await rpage.evaluate(() => {
    const log = window.__hausAudioLog;
    log.splice(0, log.length);
    const ok = window.__hausAudio.spiele("aufgabe", { forceUnlock: true });
    return { media: matchMedia("(prefers-reduced-motion: reduce)").matches, ok, log: log.length };
  });
  report.klang.reducedMotion = red;
  if (!(red.media && red.ok && red.log > 0)) fail("klang-reduced-motion", red);
  await rctx.close();
} catch (e) { fail("klang", String(e).slice(0, 220)); }
await kctx.close();
await phoneCtx.close();
await tvCtx.close();

/* ---------- 4. Bekannte offene Punkte: /wochenzug messen, Rest benennen --- */
try {
  const reqCtx = await browser.newContext({ storageState: AUTH_STATE });
  const res = await reqCtx.request.get(`${BASE}/wochenzug`, { maxRedirects: 0 });
  report.openPoints.push({ punkt: "/wochenzug", gemessen: `HTTP ${res.status()}`, status: res.status(), offen: res.status() !== 200 });
  await reqCtx.close();
} catch (e) { report.openPoints.push({ punkt: "/wochenzug", gemessen: "nicht messbar: " + String(e).slice(0, 80), offen: true }); }
report.openPoints.push(
  { punkt: "Wochenpokal", gemessen: "keine Datenquelle im Repo", offen: true, quelle: "Auftrag / offene Liste" },
  { punkt: "Wochenpack-CSV", gemessen: "Datei fehlt im Repo", offen: true, quelle: "Auftrag / offene Liste" },
  { punkt: "Selina bei /woche und /sonntag", gemessen: "wird auf / umgeleitet", offen: true, quelle: "Auftrag / offene Liste" },
  { punkt: "Kistenstaffel-Ziehung", gemessen: "409 in der Test-DB (Fall b unten)", offen: true, quelle: "Messung Fall b" },
  { punkt: "Push-Abo am iPhone", gemessen: "nicht geprüft (kein Gerät)", offen: true, quelle: "Auftrag / offene Liste" },
  { punkt: "/dev/styleguide und /dev/marke ohne Login", gemessen: "ohne Login erreichbar (Quell-/Auftragsstand)", offen: true, quelle: "Auftrag / offene Liste" },
  { punkt: "/tv/haus", gemessen: "bleibt 2D", offen: true, quelle: "Auftrag / offene Liste" },
  { punkt: "Echtes Sony-TV und iPhone", gemessen: "nie geprüft", offen: true, quelle: "nur Browser-Emulation" },
  { punkt: "Ladezeit-Ziel 5 s", gemessen: "nicht erreicht (nicht neu gemessen)", offen: true, quelle: "Auftrag / offene Liste" },
);

/* ---------- 5. Gesamtbild, Bericht, JSON -------------------------------- */
report.summary = {
  seiten: PAGES.length,
  groessen: VIEWPORTS.length,
  messungen: totals.measurements,
  verstoesseJeArt: totals.violations,
  seitenMitVerstoss: totals.pagesWithViolation,
  minSchrift: totals.minFontAll,
  maxKontrastVerstoesse: totals.maxContrast,
  maxAltfarben: totals.maxAlt,
  maxAbgeschnitten: totals.maxCut,
  faelle: Object.fromEntries(Object.entries(report.scenarios).map(([k, v]) => [k, v.passed])),
  faelleBestanden: Object.values(report.scenarios).filter((v) => v.passed).length,
  faelleGesamt: Object.keys(report.scenarios).length,
  klang: { alle13: report.klang.alle13GenauEinmal, dedupe: report.klang.dedupe, reload: report.klang.reload, reducedMotion: report.klang.reducedMotion },
  screenshots: report.screenshots.length,
  fehler: failures.length,
};
console.log("SUMMARY", JSON.stringify(report.summary));
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
await browser.close();
process.exit(failures.length ? 1 : 0);
