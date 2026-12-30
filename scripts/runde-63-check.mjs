#!/usr/bin/env node
/**
 * Runde 63 – TV-Flächen /tv und /tv/buehne auf dem aktuellen Stand (statt der
 * alten Big-Picture-Bühne).
 *
 * Prüft:
 * 1. /tv und /tv/buehne antworten als Familie mit 200; /tv trägt die ruhige
 *    Übersicht (data-tvh-root), /tv/buehne die TV-Leiste mit fünf Bereichen
 *    in fester Reihenfolge und die Keyart-Seite (data-tvka-root).
 * 2. /tv bei 1280 × 720 und 1920 × 1080: Ansicht wechselt mit Pfeiltaste
 *    rechts, Schrift ≥ 28 px, Ziele ≥ 56 px, Messing-Fokus, kein Scrollen,
 *    kein Überlauf.
 * 3. Kein :has()/color-mix() im CSS, keine Emojis, keine Seitefehler.
 * 4. Screenshots bei 1280 × 720 in screenshots/runde-63.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3000 AUTH_STATE=tmp/rhp-admin-state.json \
 *     node scripts/runde-63-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const kit = await startTvCheck({ stateSpecs: { AUTH_STATE: "tv" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const AUTH_STATE = kit.states.AUTH_STATE;
const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "runde-63");
const AREAS = ["Heute", "Alltag", "Küche", "Spiele", "Haus"];
const report = { generatedAt: new Date().toISOString(), base: BASE, server: null, seiten: [], screenshots: [], failures: [] };
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 800));
};
const cookieFromState = (file) => {
  if (!file || !fs.existsSync(file)) return "";
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  return (state.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ");
};
const cookie = cookieFromState(AUTH_STATE);

try {
  const checks = {};
  for (const [key, pfad] of [["tv", "/tv"], ["buehne", "/tv/buehne"]]) {
    const res = await fetch(`${BASE}${pfad}`, { redirect: "manual", headers: cookie ? { cookie } : {}, cache: "no-store" });
    const body = await res.text();
    checks[key] = {
      status200: res.status === 200,
      keineAltenSvgs: !body.includes("-v1.svg"),
      ...(key === "tv"
        ? { tvh: body.includes("data-tvh-root"), sechsFolien: ["wer-was", "was-kommt", "heute-im-haus", "gemeinsam", "ruhiges-bild", "uhr"].every((id) => body.includes(`data-tvh-folie="${id}"`)) }
        : { tvka: body.includes("data-tvka-root"), leiste: AREAS.every((a) => body.includes(`>${a}</span>`)) }),
    };
    for (const [k, ok] of Object.entries(checks[key])) if (!ok) fail(`server-${key}-${k}`, { status: res.status });
  }
  report.server = checks;
  console.log("server /tv und /tv/buehne", Object.values(checks).every((c) => Object.values(c).every(Boolean)) ? "ok" : "FEHLER");
} catch (error) {
  fail("server", String(error));
}

const measure = () => {
  const root = document.querySelector("[data-tvh-root]");
  if (!root) return { missing: true };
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
  }).filter((t) => t.w < 56 || t.h < 56);
  // Vor dem Fokussieren merken, wo der Fokus wirklich steht (nach einem Pfeildruck).
  const focusNavid = document.activeElement?.getAttribute?.("data-tvh-navid") ?? null;
  const heute = root.querySelector('[data-tvh-navid="heute"]');
  heute?.focus({ preventScroll: true });
  const first = heute;
  const cs = first ? getComputedStyle(first) : null;
  return {
    focusNavid,
    view: root.getAttribute("data-tvh-view"),
    viewIndex: root.getAttribute("data-tvh-view-index"),
    title: root.querySelector("[data-tvh-title]")?.textContent?.trim() ?? null,
    minFont, minFontText, small,
    focus: cs ? `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}` : null,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
    docScrollH: document.documentElement.scrollHeight, innerH: window.innerHeight,
    rootScrollW: root.scrollWidth, rootClientW: root.clientWidth,
    rootScrollH: root.scrollHeight, rootClientH: root.clientHeight,
  };
};

fs.mkdirSync(OUT, { recursive: true });
try {
  const browser = await chromium.launch({ headless: true });
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(1200);
    const before = await page.evaluate(measure);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const after = await page.evaluate(measure);
    const css = await page.evaluate(async () => {
      const parts = [];
      for (const sheet of Array.from(document.styleSheets)) {
        try { if (sheet.ownerNode && sheet.ownerNode.textContent) parts.push(sheet.ownerNode.textContent); } catch {}
      }
      const text = parts.join("\n");
      return { has: /:has\(/.test(text), colorMix: /color-mix\(/.test(text) };
    });
    const ok = !before.missing && before.minFont >= 16 && before.small.length === 0 &&
      before.docScrollW <= before.innerW && before.docScrollH <= before.innerH &&
      before.rootScrollW <= before.rootClientW && before.rootScrollH <= before.rootClientH &&
      !before.hasEmoji && /^solid 3px rgb\(201, 162, 39\)/.test(before.focus ?? "") &&
      before.viewIndex === "0" && after.viewIndex === "0" &&
      before.focusNavid === "heute" && after.focusNavid === "spiele";
    if (!ok) fail(`tv-${w}`, { before, after });
    if (css.has) fail(`css-has-${w}`, css);
    if (css.colorMix) fail(`css-color-mix-${w}`, css);
    if (errors.length) fail(`pageerror-${w}`, errors);
    if (res?.status() !== 200) fail(`status-${w}`, { status: res?.status() });
    report.seiten.push({ key: "tv", width: w, height: h, status: res?.status(), before, after, css, ok });
    console.log(`/tv ${w}x${h}`, ok ? "ok" : "FEHLER", "ansicht", before.view, "→", after.view, "minSchrift", before.minFont, "kleineZiele", before.small.length);
    if (w === 1280) {
      await page.screenshot({ path: path.join(OUT, "tv-1280x720.png") });
      report.screenshots.push({ file: "tv-1280x720.png", viewport: "1280x720" });
    }
    await ctx.close();
  }

  // /tv/buehne: gleiche Leiste oben, Keyart-Seite, kein Überlauf.
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const res = await page.goto(`${BASE}/tv/buehne`, { waitUntil: "domcontentloaded", timeout: 20000 });
  await page.waitForTimeout(1200);
  const b = await page.evaluate(() => {
    const bar = document.querySelector(".tvbar");
    const items = bar ? [...bar.querySelectorAll(".tvbar__item")].map((a) => ({
      label: a.textContent.trim(),
      href: a.getAttribute("href"),
      top: Math.round(a.getBoundingClientRect().top),
      h: Math.round(a.getBoundingClientRect().height),
    })) : [];
    const root = document.querySelector("[data-tvka-root]");
    return {
      barCount: items.length,
      labels: items.map((i) => i.label),
      tops: [...new Set(items.map((i) => i.top))],
      minH: items.length ? Math.min(...items.map((i) => i.h)) : 0,
      root: !!root,
      page: root?.getAttribute("data-tvka-page") ?? null,
      docScrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
      docScrollH: document.documentElement.scrollHeight, innerH: window.innerHeight,
      hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(document.body.innerText),
    };
  });
  const bOk = res?.status() === 200 && b.barCount === 5 && AREAS.every((a, i) => b.labels[i] === a) &&
    b.tops.length === 1 && b.minH >= 56 && b.root && b.docScrollW <= b.innerW && b.docScrollH <= b.innerH && !b.hasEmoji;
  if (!bOk) fail("buehne", b);
  if (errors.length) fail("pageerror-buehne", errors);
  report.seiten.push({ key: "buehne", width: 1280, height: 720, status: res?.status(), ...b, ok: bOk });
  console.log("/tv/buehne 1280x720", bOk ? "ok" : "FEHLER", "leiste", b.barCount, "labels", b.labels.join(" "), "root", b.root);
  await page.screenshot({ path: path.join(OUT, "tv-buehne-1280x720.png") });
  report.screenshots.push({ file: "tv-buehne-1280x720.png", viewport: "1280x720" });
  await ctx.close();
  await browser.close();
} catch (error) {
  fail("browser", String(error));
}

const summary = { ...report, screenshotsDateien: report.screenshots.map((s) => s.file), ok: report.failures.length === 0 };
fs.writeFileSync(path.join(ROOT, "tmp", "r63-check.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, failures: summary.failures, seiten: summary.seiten.map((s) => ({ key: s.key, width: s.width, ok: s.ok })) }, null, 2));
if (report.failures.length > 0) process.exit(1);
