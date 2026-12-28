#!/usr/bin/env node
/**
 * Runde 61 – Startseite „/“ auf dem aktuellen Stand (statt der alten
 * Big-Picture-Bühne mit gelöschtem start-v1.svg).
 *
 * Prüft:
 * 1. / als Admin 200 mit neuem Start: data-hstart (Handy) und data-dstart
 *    (Rechner), fünf Karten Heute, Alltag, Küche, Spiele, Haus, Titel „Heute“,
 *    Wortzeichen HAUSBOARD, Keyart heute.jpg; kein -v1.svg im HTML.
 * 2. Desktop 1920 × 1080: fünf Karten, Pfeiltasten wechseln den Fokus mit
 *    Umlauf, Schrift ≥ 16 px, Ziele ≥ 44 px, kein waagerechter Überlauf,
 *    Messing-Fokus.
 * 3. Handy 390 × 844 und 768 × 1024: Handy-Aufbau sichtbar, fünf Karten,
 *    Schrift ≥ 16 px, Ziele ≥ 44 px, kein Überlauf.
 * 4. Kein :has()/color-mix() im CSS, keine Emojis, keine Seitefehler.
 * 5. Screenshots bei 1920 × 1080 und 390 × 844 in screenshots/runde-61.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3000 AUTH_STATE=tmp/rhp-admin-state.json \
 *     node scripts/runde-61-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const kit = await startTvCheck({ stateSpecs: { AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const AUTH_STATE = kit.states.AUTH_STATE;
const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "runde-61");
const SLUGS = ["heute", "alltag", "kueche", "spiele", "haus"];
const report = { generatedAt: new Date().toISOString(), base: BASE, server: null, desktop: null, responsive: [], css: null, screenshots: [], failures: [] };
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};
const cookieFromState = (file) => {
  if (!file || !fs.existsSync(file)) return "";
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  return (state.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ");
};
const cookie = cookieFromState(AUTH_STATE);

try {
  const res = await fetch(`${BASE}/`, { redirect: "manual", headers: cookie ? { cookie } : {}, cache: "no-store" });
  const body = await res.text();
  const checks = {
    status200: res.status === 200,
    handyStart: body.includes("data-hstart"),
    desktopStart: body.includes("data-dstart"),
    fuenfHandyKarten: SLUGS.every((s) => body.includes(`data-hstart-card="${s}"`)),
    fuenfDesktopKarten: SLUGS.every((s) => body.includes(`data-dstart-card="${s}"`)),
    titelHeute: body.includes(">Heute</h1>"),
    wortzeichen: body.includes("HAUSBOARD"),
    keyartHeute: body.includes("/art/keyart/start/heute.jpg"),
    keineAltenSvgs: !body.includes("-v1.svg"),
  };
  for (const [key, ok] of Object.entries(checks)) if (!ok) fail(`server-${key}`, { status: res.status });
  report.server = { status: res.status, checks };
  console.log("server / als Admin", res.status, Object.values(checks).every(Boolean) ? "ok" : "FEHLER");
} catch (error) {
  fail("server", String(error));
}

const measure = ({ rootSel, cardAttr }) => {
  const root = document.querySelector(rootSel);
  if (!root) return { missing: true };
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const visible = (el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  let minFont = 999, minFontText = "";
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = (walker.currentNode.textContent ?? "").trim();
    if (!text) continue;
    const el = walker.currentNode.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < minFont) { minFont = size; minFontText = text.slice(0, 30); }
  }
  const targets = [...root.querySelectorAll("a, button")].filter(visible);
  const small = targets.map((el) => {
    const r = el.getBoundingClientRect();
    return { t: (el.textContent ?? "").trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) };
  }).filter((t) => t.w < 44 || t.h < 44);
  const cards = [...root.querySelectorAll(`[${cardAttr}]`)];
  const active = root.querySelector(`[${cardAttr}].is-active`);
  const acs = active ? getComputedStyle(active) : null;
  const focusEl = cards[0];
  focusEl?.focus({ preventScroll: true });
  const fcs = getComputedStyle(focusEl);
  const rgb = parseRGB(fcs.outlineColor);
  return {
    rootVisible: visible(root),
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute(cardAttr)),
    activeSlug: active?.getAttribute(cardAttr) ?? null,
    activeCount: root.querySelectorAll(`[${cardAttr}].is-active`).length,
    minFont, minFontText, small,
    focusOutline: `${fcs.outlineStyle} ${fcs.outlineWidth} ${fcs.outlineColor}`,
    focusBrass: rgb[0] === 201 && rgb[1] === 162 && rgb[2] === 39,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    docScrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    bgLoaded: [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0),
    bgCount: root.querySelectorAll("img").length,
    activeTransform: acs ? acs.transform : null,
  };
};

fs.mkdirSync(OUT, { recursive: true });
try {
  const browser = await chromium.launch({ headless: true });
  const open = async (w, h, stateFile) => {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      storageState: stateFile && fs.existsSync(stateFile) ? stateFile : undefined,
      deviceScaleFactor: 1,
    });
    await ctx.addInitScript(() => {
      try { window.localStorage.setItem("hausboard.welcome.seen.v1", "1"); } catch {}
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    return { ctx, page, errors, status: res?.status() };
  };

  // Desktop 1920 × 1080: Rechner-Aufbau, Pfeiltasten, Fokus, CSS.
  const d = await open(1920, 1080, AUTH_STATE);
  const m = await d.page.evaluate(measure, { rootSel: ".dstart", cardAttr: "data-dstart-card" });
  const steps = [];
  for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft", "ArrowLeft"]) {
    await d.page.keyboard.press(key);
    await d.page.waitForTimeout(80);
    steps.push(await d.page.evaluate(() => ({
      active: document.querySelector(".dstart")?.getAttribute("data-dstart-active") ?? null,
      focus: document.activeElement?.getAttribute?.("data-dstart-card") ?? null,
    })));
  }
  const css = await d.page.evaluate(async () => {
    const parts = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try { if (sheet.ownerNode && sheet.ownerNode.textContent) parts.push(sheet.ownerNode.textContent); } catch {}
    }
    const text = parts.join("\n");
    return { has: /:has\(/.test(text), colorMix: /color-mix\(/.test(text) };
  });
  const desktopOk = !m.missing && m.rootVisible && m.cardCount === 5 && SLUGS.every((s, i) => m.slugs[i] === s) &&
    m.activeSlug === "heute" && m.activeCount === 1 && m.minFont >= 16 && m.small.length === 0 &&
    m.docScrollW <= m.innerW && !m.hasEmoji && m.bgLoaded && m.focusBrass;
  if (!desktopOk) fail("desktop", m);
  if (css.has) fail("css-has", css);
  if (css.colorMix) fail("css-color-mix", css);
  const tastaturOk = steps[0].active === "alltag" && steps[1].active === "kueche" && steps[2].active === "alltag" &&
    steps[3].active === "heute" && steps[4].active === "haus" && steps[4].focus === "haus";
  if (!tastaturOk) fail("tastatur", steps);
  if (d.errors.length) fail("pageerror-1920", d.errors);
  report.desktop = { ...m, steps, tastaturOk };
  report.css = css;
  await d.page.screenshot({ path: path.join(OUT, "start-1920x1080.png") });
  report.screenshots.push({ file: "start-1920x1080.png", viewport: "1920x1080", status: d.status, scrollW: m.docScrollW, innerW: m.innerW });
  console.log("desktop 1920x1080", desktopOk && tastaturOk ? "ok" : "FEHLER", "karten", m.cardCount, "minSchrift", m.minFont, "kleineZiele", m.small.length, "focus", m.focusOutline);
  await d.ctx.close();

  // Handy 390 × 844 und 768 × 1024: Handy-Aufbau sichtbar, kein Überlauf.
  for (const [w, h, file] of [[390, 844, "start-390x844.png"], [768, 1024, null]]) {
    const p = await open(w, h, AUTH_STATE);
    const mm = await p.page.evaluate(measure, { rootSel: ".hstart", cardAttr: "data-hstart-card" });
    const ok = !mm.missing && mm.rootVisible && mm.cardCount === 5 && SLUGS.every((s, i) => mm.slugs[i] === s) &&
      mm.activeSlug === "heute" && mm.minFont >= 16 && mm.small.length === 0 && mm.docScrollW <= mm.innerW && !mm.hasEmoji && mm.bgLoaded && mm.focusBrass;
    if (!ok) fail(`handy-${w}`, mm);
    if (p.errors.length) fail(`pageerror-${w}`, p.errors);
    if (file) {
      await p.page.screenshot({ path: path.join(OUT, file) });
      report.screenshots.push({ file, viewport: `${w}x${h}`, status: p.status, scrollW: mm.docScrollW, innerW: mm.innerW, scrollH: mm.docScrollH, innerH: mm.innerH });
    }
    report.responsive.push({ width: w, height: h, ok, cardCount: mm.cardCount, minFont: mm.minFont, smallTargets: mm.small.length, scrollW: mm.docScrollW, innerW: mm.innerW, scrollH: mm.docScrollH, innerH: mm.innerH });
    console.log(`handy ${w}x${h}`, ok ? "ok" : "FEHLER", "karten", mm.cardCount, "scrollW", mm.docScrollW, "innerW", mm.innerW);
    await p.ctx.close();
  }
  await browser.close();
} catch (error) {
  fail("browser", String(error));
}

const summary = { ...report, screenshotsDateien: report.screenshots.map((s) => s.file), ok: report.failures.length === 0 };
fs.writeFileSync(path.join(ROOT, "tmp", "r61-check.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, failures: summary.failures, screenshots: summary.screenshots, responsive: summary.responsive }, null, 2));
if (report.failures.length > 0) process.exit(1);
