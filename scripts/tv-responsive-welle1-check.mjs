#!/usr/bin/env node
/**
 * TV-Responsive Welle 1: Sichtprüfung aller betroffenen TV-Seiten auf
 * 1280x400, 1280x450, 1280x520, 1280x720 und 1920x1080.
 * Prüft Scrollen, Leisten, Überlappung, Textgrößen, Ziele, Clipping und
 * Pfeiltasten-Fokus und legt Screenshots in screenshots/tv-responsive-welle1/ ab.
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-responsive-welle1");
mkdirSync(OUT, { recursive: true });

const SEITEN = [
  ["buehne", "/tv/buehne"],
  ["essen", "/tv/essen"],
  ["muell", "/tv/muell"],
  ["familieparty", "/tv/familieparty"],
  ["haus", "/tv/haus"],
  ["uebersicht", "/tv/uebersicht"],
  ["spiele", "/tv/spiele"],
  ["activity-menue", "/tv/activity"],
  ["duell", "/tv/essen/duell"],
];
const GROESSEN = [
  [1280, 400],
  [1280, 450],
  [1280, 520],
  [1280, 720],
  [1920, 1080],
];

let failed = 0;
const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 260)}` : ""}`);
}

const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/chromedeps/etc/fonts")) LAUNCH_ENV.FONTCONFIG_PATH = "/tmp/chromedeps/etc/fonts";
const LAUNCH = {
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--disable-webgl", "--disable-webgl2"],
  env: LAUNCH_ENV,
};

function messen() {
  const vis = (el) => {
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
  };
  const R = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
  };
  const root = document.querySelector(".act-salon") || document.querySelector(".tvka");
  const stage = document.querySelector(".act-salon__raster") || document.querySelector(".tvka__stage");
  const bar = R(document.querySelector(".tvbar"));
  const keys = R(document.querySelector(".tvkeys"));
  const main = R(document.querySelector(".tv-shell__main"));

  const docEl = document.documentElement;
  const scroll = [docEl.scrollWidth, docEl.scrollHeight];
  const vw = innerWidth;
  const vh = innerHeight;

  // Alle sichtbaren Textknoten und Ziele im Inhalt.
  const scopes = [root, keys && document.querySelector(".tvkeys"), bar && document.querySelector(".tvbar")].filter(Boolean);
  const textLeaves = [];
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll("*")) {
      if (el.closest("svg")) continue;
      if (!vis(el)) continue;
      const eigen = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!eigen) continue;
      textLeaves.push(el);
    }
  }
  const klein = textLeaves
    .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 27.5)
    .map((el) => ({ t: (el.textContent || "").trim().slice(0, 24), s: parseFloat(getComputedStyle(el).fontSize) }))
    .slice(0, 6);

  const ziele = [...document.querySelectorAll(".tv-shell button, .tv-shell a[href], .tv-shell [role='button']")]
    .filter(vis)
    .map((el) => ({ b: R(el), t: (el.textContent || "").trim().slice(0, 20) || el.getAttribute("aria-label") || el.tagName }))
    .filter((z) => z.b.h < 55.5 || z.b.w < 55.5)
    .slice(0, 6);

  // Vertikale Überlappung mit Bereichsleiste/Farbtasten: Inhalt muss zwischen beiden bleiben.
  const contentEls = [...(root ? root.querySelectorAll("button, a[href], li, p, h1, h2, h3, span, img, svg") : [])].filter(vis);
  const ueber = contentEls
    .map((el) => ({ c: (el.className || "").toString().slice(0, 24), b: R(el) }))
    .filter((x) => (bar && x.b.t < bar.b - 1) || (keys && x.b.b > keys.t + 1))
    .slice(0, 6)
    .map((x) => `${x.c}:${x.b.t}-${x.b.b}`);

  // Clipping: sichtbarer Text oder Karteninhalt in einem overflow:hidden-Behälter.
  const clip = [];
  for (const el of [...root.querySelectorAll("*"), root].filter(Boolean)) {
    if (!vis(el) || el.closest("svg")) continue;
    const cs = getComputedStyle(el);
    if (cs.overflow !== "hidden" && cs.overflowY !== "hidden") continue;
    if (el.closest(".tvkeys, .tvbar")) continue;
    if (el.scrollHeight > el.clientHeight + 3 && el === stage) {
      // Bühne darf intern nicht abschneiden; aktive Skalierung kleiner Karten tolerieren.
      if (el.scrollHeight > el.clientHeight + 12) clip.push({ c: "stage", sh: el.scrollHeight, ch: el.clientHeight });
      continue;
    }
    if (el.scrollHeight > el.clientHeight + 3 && (el.textContent || "").trim().length > 0) {
      clip.push({ c: (el.className || "").toString().slice(0, 22), sh: el.scrollHeight, ch: el.clientHeight });
    }
  }

  const titel = document.querySelector(".tvka__title");
  const titelGroesse = titel && vis(titel) ? parseFloat(getComputedStyle(titel).fontSize) : null;
  const kaR = R(root);
  const buehne = R(stage);

  return {
    root: kaR,
    buehne,
    bar,
    keys,
    main,
    scroll,
    vw,
    vh,
    klein,
    ziele,
    ueber,
    clip: clip.slice(0, 6),
    titelGroesse,
    titel: titel ? (titel.textContent || "").trim() : null,
  };
}

let kit;
let browser;
try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv" } });
  browser = await chromium.launch(LAUNCH);
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 400 },
    storageState: kit.states.TV_STATE,
    locale: "de-DE",
    reducedMotion: "reduce",
  });

  for (const [w, h] of GROESSEN) {
    for (const [name, url] of SEITEN) {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(kit.base + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(500);
      const m = await page.evaluate(messen);
      const tag = `${name} ${w}x${h}`;
      await page.screenshot({ path: path.join(OUT, `${name}-${w}x${h}.png`) });

      check(`${tag}: kein Scrollen`, m.scroll[0] <= w && m.scroll[1] <= h, `scroll=${m.scroll.join("x")}`);
      check(`${tag}: Leisten 56/56`, m.bar?.h === 56 && m.keys?.h === 56 && m.bar?.t === 0 && m.keys?.b === h, `bar=${m.bar?.h} keys=${m.keys?.h}`);
      check(`${tag}: Inhalt zwischen den Leisten`, Boolean(m.root && m.bar && m.keys) && m.root.t >= m.bar.b - 1 && m.root.b <= m.keys.t + 1, `root=${m.root?.t}-${m.root?.b} bar=${m.bar?.b} keys=${m.keys?.t}`);
      check(`${tag}: keine Überlappung`, m.ueber.length === 0, m.ueber.join(", "));
      check(`${tag}: kein Clipping`, m.clip.length === 0, JSON.stringify(m.clip));
      check(`${tag}: Text ab 28 px`, m.klein.length === 0, JSON.stringify(m.klein));
      check(`${tag}: Ziele ab 56 px`, m.ziele.length === 0, JSON.stringify(m.ziele));
      if (m.titelGroesse != null) check(`${tag}: Titel 36-42 px`, m.titelGroesse >= 35.5 && m.titelGroesse <= 42.5, `${m.titelGroesse}px „${m.titel}“`);

      // Pfeiltasten-Fokus: zweimal nach rechts, einmal nach unten; Fokus muss sichtbar im Inhalt bleiben.
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(90);
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(90);
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(120);
      const fokus = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { ok: false, why: "kein Fokus" };
        const b = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const frame = el.querySelector('.tvka__frame, [class$="__frame"]');
        const fcs = frame ? getComputedStyle(frame) : null;
        const rahmen =
          (cs.borderTopColor === "rgb(201, 162, 39)" && parseFloat(cs.borderTopWidth) >= 2 && cs.borderTopStyle !== "none") ||
          Boolean(fcs && fcs.borderTopColor === "rgb(201, 162, 39)" && parseFloat(fcs.borderTopWidth) >= 2 && fcs.borderTopStyle !== "none");
        const sichtbar = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || (cs.boxShadow && cs.boxShadow !== "none") || rahmen;
        const keys = document.querySelector(".tvkeys")?.getBoundingClientRect();
        const bar = document.querySelector(".tvbar")?.getBoundingClientRect();
        const inLeiste = Boolean(el.closest(".tvbar, .tvkeys"));
        const verdeckt = !inLeiste && (Boolean(bar && b.top < bar.bottom - 1) || Boolean(keys && b.bottom > keys.top + 1));
        return {
          ok: sichtbar && b.width >= 2 && b.height >= 2 && b.bottom > 0 && b.top < innerHeight && !verdeckt,
          why: `${el.tagName}.${(el.className || "").toString().slice(0, 24)} rect=${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)} outline=${cs.outlineStyle}/${cs.outlineWidth} shadow=${cs.boxShadow !== "none"} border=${cs.borderTopColor}/${cs.borderTopWidth} inLeiste=${inLeiste} verdeckt=${verdeckt}`,
          text: (el.textContent || "").trim().slice(0, 24),
        };
      });
      check(`${tag}: Pfeilfokus sichtbar`, fokus.ok, `${fokus.text} · ${fokus.why}`);
      await page.close();
    }

    // Activity-Lobby (echter Party-Salon) auf derselben Größe.
    {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(kit.base + "/tv/activity?start=1", { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
      await page.waitForTimeout(600);
      const m = await page.evaluate(messen);
      const tag = `activity-lobby ${w}x${h}`;
      await page.screenshot({ path: path.join(OUT, `activity-lobby-${w}x${h}.png`) });
      check(`${tag}: kein Scrollen`, m.scroll[0] <= w && m.scroll[1] <= h, `scroll=${m.scroll.join("x")}`);
      check(`${tag}: Leisten 56/56`, m.bar?.h === 56 && m.keys?.h === 56 && m.bar?.t === 0 && m.keys?.b === h, `bar=${m.bar?.h} keys=${m.keys?.h}`);
      check(`${tag}: Salon zwischen den Leisten`, Boolean(m.root && m.bar && m.keys) && m.root.t >= m.bar.b - 1 && m.root.b <= m.keys.t + 1, `root=${m.root?.t}-${m.root?.b} bar=${m.bar?.b} keys=${m.keys?.t}`);
      check(`${tag}: keine Überlappung`, m.ueber.length === 0, m.ueber.join(", "));
      check(`${tag}: kein Clipping`, m.clip.length === 0, JSON.stringify(m.clip));
      check(`${tag}: Text ab 28 px`, m.klein.length === 0, JSON.stringify(m.klein));
      check(`${tag}: Ziele ab 56 px`, m.ziele.length === 0, JSON.stringify(m.ziele));
      const fokus = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { ok: false, why: "kein Fokus" };
        const b = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const frame = el.querySelector('.tvka__frame, [class$="__frame"]');
        const fcs = frame ? getComputedStyle(frame) : null;
        const rahmen =
          (cs.borderTopColor === "rgb(201, 162, 39)" && parseFloat(cs.borderTopWidth) >= 2 && cs.borderTopStyle !== "none") ||
          Boolean(fcs && fcs.borderTopColor === "rgb(201, 162, 39)" && parseFloat(fcs.borderTopWidth) >= 2 && fcs.borderTopStyle !== "none");
        const sichtbar = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || (cs.boxShadow && cs.boxShadow !== "none") || rahmen;
        const keys = document.querySelector(".tvkeys")?.getBoundingClientRect();
        const bar = document.querySelector(".tvbar")?.getBoundingClientRect();
        const inLeiste = Boolean(el.closest(".tvbar, .tvkeys"));
        const verdeckt = !inLeiste && (Boolean(bar && b.top < bar.bottom - 1) || Boolean(keys && b.bottom > keys.top + 1));
        return { ok: sichtbar && b.width >= 2 && b.height >= 2 && !verdeckt, why: `${el.tagName}.${(el.className || "").toString().slice(0, 24)} outline=${cs.outlineStyle}/${cs.outlineWidth} border=${cs.borderTopColor}/${cs.borderTopWidth} inLeiste=${inLeiste} verdeckt=${verdeckt}`, text: (el.textContent || "").trim().slice(0, 24) };
      });
      check(`${tag}: Startfokus sichtbar`, fokus.ok, `${fokus.text} · ${fokus.why}`);
      // Regeltafel: darf Leisten und Farbtasten nicht verdecken, nichts abschneiden.
      if (w === 1280 && (h === 400 || h === 450)) {
        const codeVorher = ((await page.locator("[data-act-lobby-code-value]").first().textContent().catch(() => "")) || "").replace(/\D/g, "").slice(0, 4);
        if (codeVorher) {
          await page.evaluate(async (c) => {
            await fetch("/api/lobby/control", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: c, action: "close" }) });
          }, codeVorher).catch(() => {});
          await page.waitForTimeout(200);
        }
        await page.goto(kit.base + "/tv/activity", { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(400);
        await page.locator('[data-act-menu="so"]').click();
        await page.waitForSelector(".act-menu__panel--rules", { timeout: 5000 });
        await page.waitForTimeout(200);
        await page.screenshot({ path: path.join(OUT, `activity-regeln-${w}x${h}.png`) });
        const r = await page.evaluate(() => {
          const p = document.querySelector(".act-menu__panel--rules").getBoundingClientRect();
          const bar = document.querySelector(".tvbar").getBoundingClientRect();
          const keys = document.querySelector(".tvkeys").getBoundingClientRect();
          const rules = document.querySelector(".act-menu__rules");
          const rb = rules.getBoundingClientRect();
          const back = document.querySelector(".act-menu__back").getBoundingClientRect();
          let maxB = 0, maxR = 0;
          for (const el of document.querySelectorAll(".act-menu__rule")) {
            const range = document.createRange();
            range.selectNodeContents(el);
            for (const rect of range.getClientRects()) {
              if (rect.width > 0 && rect.height > 0) { maxB = Math.max(maxB, rect.bottom); maxR = Math.max(maxR, rect.right); }
            }
          }
          return { t: p.top, b: p.bottom, barB: bar.bottom, keysT: keys.top, ruleB: rb.bottom, maxB, ruleR: rb.right, maxR, backOk: back.height >= 56 };
        });
        check(`activity-regeln ${w}x${h}: Leisten frei`, r.t >= r.barB - 1 && r.b <= r.keysT + 1, JSON.stringify(r));
        check(`activity-regeln ${w}x${h}: Regeln vollständig`, r.maxB <= r.ruleB + 1 && r.maxR <= r.ruleR + 1 && r.backOk, `textB=${r.maxB}/${r.ruleB} textR=${r.maxR}/${r.ruleR} back=${r.backOk}`);
      }
      const codeText = await page.locator("[data-act-lobby-code-value]").first().textContent().catch(() => "");
      const code = (codeText || "").replace(/\D/g, "").slice(0, 4);
      if (code) {
        await page.evaluate(async (c) => {
          await fetch("/api/lobby/control", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: c, action: "close" }) });
        }, code).catch(() => {});
      }
      await page.close();
    }
  }
} catch (err) {
  failed += 1;
  console.error("ABBRUCH", err);
} finally {
  await browser?.close().catch(() => {});
  await kit?.cleanup?.().catch(() => {});
}
console.log(`\nERGEBNIS: ${results.length - failed}/${results.length} grün, ${failed} rot`);
process.exit(failed ? 1 : 0);
