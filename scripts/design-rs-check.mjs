#!/usr/bin/env node
/**
 * Runde 23 – Welle R (Handy) und S (TV) messen.
 *
 *   BASE=http://127.0.0.1:3012 \
 *   AUTH_STATE=tmp/r19-auth.json TV_STATE=tmp/r19-tv-state.json \
 *   QA_CHROME=/pfad/chrome node scripts/design-rs-check.mjs
 *
 * Schreibt den Bericht nach tmp/r23-design-rs.log (oder DESIGN_RS_OUT).
 * Misst je Seite: Überlappungen, Elemente außerhalb, kleinste Schrift,
 * kleinste Ziele, waagerechtes Scrollen und OK-Status.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r19-auth.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r19-tv-state.json";
const OUT = process.env.DESIGN_RS_OUT ?? "tmp/r23-design-rs.log";
const lines = [];
const failures = [];
const report = { mobile: [], tv: [] };

function log(text = "") {
  lines.push(text);
  console.log(text);
}

const MOBILE_ROUTES = [
  "/",
  "/heute",
  "/meine",
  "/tage",
  "/woche",
  "/woche/pack",
  "/woche/zug",
  "/einkauf",
  "/muell",
  "/verlauf",
  "/mein-verlauf",
  "/chronik",
  "/kalender",
  "/figur",
  "/einstellungen",
  "/verwaltung",
  "/verwalten",
  "/personen",
  "/mehr",
  "/gast-info",
  "/zuruecksetzen",
  "/bestaetigen",
  "/rueckblick",
  "/papierkorb",
  "/haus",
  "/haus/3d",
  "/haus/wohnzimmer",
  "/bereich/charaktere",
  "/bereich/einkauf",
  "/bereich/einstellungen",
  "/bereich/haushalt",
  "/bereich/muell",
  "/bereich/spiele",
  "/bereich/spiele/einzelspiel",
  "/bereich/verwaltung",
  "/bereich/pflegen",
  "/spiele",
  "/spiele/solo",
  "/spiele/beitreten",
  "/spiele/welt",
  "/spiele/welt/beitreten",
  "/weltkarte",
  "/wo-liegt-was",
  "/familieparty",
  "/abend",
  "/tag",
  "/sonntag",
  "/pflegen",
  "/essen",
  "/essen/kisten",
  "/essen/kisten/alltag",
  "/essen/budget",
  "/essen/duell",
  "/essen/einkauf",
  "/essen/rueckblick",
  "/essen/sammlung",
  "/packs",
  "/packs/sammlung",
  "/packs/tv",
  "/fernbedienung",
  "/dev/styleguide",
];

const TV_ROUTES = [
  "/tv",
  "/tv/buehne",
  "/tv/uebersicht",
  "/tv/haus",
  "/tv/essen",
  "/tv/essen/alltag",
  "/tv/essen/duell",
  "/tv/essen/sammlung",
  "/tv/zug",
  "/tv/kisten",
  "/tv/chronik",
  "/tv/budget",
  "/tv/muell",
  "/tv/sonntag",
  "/tv/koppeln",
  "/tv/erinnerung",
  "/tv/rueckblick",
  "/tv/familieparty",
  "/tv/pack",
];

function evalMetrics({ minFont, minTarget, ignoreFixed = false, horizontalOnlyOutside = false, allowVerticalScroll = false }) {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width <= 1 || r.height <= 1) return false;
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.02) return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    if (el.closest("details:not([open])") && !el.closest("summary")) return false;
    return true;
  };
  const fixedRoot = (el) => {
    let cur = el;
    let root = null;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      if (cs.position === "fixed" || cs.position === "sticky") root = cur;
      cur = cur.parentElement;
    }
    return root;
  };
  const clipRect = (el, rect) => {
    let box = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const clipX = ["hidden", "clip", "auto", "scroll"].includes(cs.overflowX);
      const clipY = ["hidden", "clip", "auto", "scroll"].includes(cs.overflowY);
      if (clipX || clipY) {
        const cr = cur.getBoundingClientRect();
        if (clipX) {
          box.left = Math.max(box.left, cr.left);
          box.right = Math.min(box.right, cr.right);
        }
        if (clipY) {
          box.top = Math.max(box.top, cr.top);
          box.bottom = Math.min(box.bottom, cr.bottom);
        }
      }
      cur = cur.parentElement;
    }
    return {
      left: box.left,
      top: box.top,
      right: box.right,
      bottom: box.bottom,
      width: box.right - box.left,
      height: box.bottom - box.top,
    };
  };
  const textEls = [];
  const fonts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.textContent.trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || !vis(el) || el instanceof SVGElement) continue;
    const cs = getComputedStyle(el);
    const px = Math.round(parseFloat(cs.fontSize) * 10) / 10;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()]
      .map((rect) => clipRect(el, rect))
      .filter((rect) => rect.width > 1 && rect.height > 1);
    if (rects.length === 0) continue;
    fonts.push({ text: text.slice(0, 40), px, cls: (el.className?.toString?.() || "").slice(0, 44) });
    textEls.push({ el, text: text.slice(0, 40), cls: (el.className?.toString?.() || "").slice(0, 44), rects });
  }
  const overlaps = [];
  for (let i = 0; i < textEls.length; i += 1) {
    for (let j = i + 1; j < textEls.length; j += 1) {
      const a = textEls[i];
      const b = textEls[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (ignoreFixed) {
        const fa = fixedRoot(a.el);
        const fb = fixedRoot(b.el);
        if (fa !== fb && (fa || fb)) continue;
      }
      for (const ra of a.rects) {
        for (const rb of b.rects) {
          const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (ix > 3 && iy > 3) {
            overlaps.push({ a: a.text, aCls: a.cls, b: b.text, bCls: b.cls, ix: Math.round(ix), iy: Math.round(iy) });
          }
        }
      }
    }
  }
  const focusables = [
    ...document.querySelectorAll(
      'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',
    ),
  ].filter((el) => vis(el));
  const targets = focusables.map((el) => {
    const r = el.getBoundingClientRect();
    return {
      label: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 36),
      w: Math.round(r.width),
      h: Math.round(r.height),
      cls: (el.className?.toString?.() || "").slice(0, 44),
      tag: el.tagName,
    };
  });
  const sortedTargets = [...targets].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h));
  const minW = targets.length ? Math.min(...targets.map((t) => t.w)) : null;
  const minH = targets.length ? Math.min(...targets.map((t) => t.h)) : null;
  const clippedByAncestor = (el) => {
    let cur = el.parentElement;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      if (["hidden", "auto", "scroll", "clip"].includes(cs.overflowX)) {
        const r = cur.getBoundingClientRect();
        if (r.right > 0 && r.left < innerWidth) return true;
      }
      cur = cur.parentElement;
    }
    return false;
  };
  const outside = [...document.querySelectorAll("body *")]
    .filter((el) => {
      if (!vis(el)) return false;
      if (el.closest('[aria-hidden="true"]') || el.closest("svg")) return false;
      if (clippedByAncestor(el)) return false;
      const r = el.getBoundingClientRect();
      if (horizontalOnlyOutside) return r.right > innerWidth + 1 || r.left < -1;
      return r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || r.top < -1;
    })
    .slice(0, 12)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return {
        cls: (el.className?.toString?.() || "").slice(0, 44),
        tag: el.tagName,
        l: Math.round(r.left),
        t: Math.round(r.top),
        r: Math.round(r.right),
        b: Math.round(r.bottom),
      };
    });
  const sortedFonts = [...fonts].sort((a, b) => a.px - b.px);
  const minText = sortedFonts[0] ?? null;
  const belowFont = fonts.filter((f) => f.px < minFont);
  const belowTarget = targets.filter((t) => t.w < minTarget || t.h < minTarget);
  const scrollX = document.documentElement.scrollWidth > innerWidth + 1;
  const scrollY = document.documentElement.scrollHeight > innerHeight + 1;
  return {
    minText,
    minW,
    minH,
    smallestTarget: sortedTargets[0] ?? null,
    overlaps,
    outside,
    belowFontCount: belowFont.length,
    belowTargetCount: belowTarget.length,
    belowTarget: belowTarget.slice(0, 6),
    belowFont: belowFont.slice(0, 6),
    scrollX,
    scrollY,
    ok:
      !scrollX &&
      (allowVerticalScroll || !scrollY) &&
      overlaps.length === 0 &&
      outside.length === 0 &&
      belowFont.length === 0 &&
      belowTarget.length === 0,
  };
}

async function main() {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME || undefined,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  log("Runde 23 – Wellen R (Handy) + S (TV) – echte Messwerte");
  log(`Basis ${BASE} · Handy 390x844 · TV 1280x720 · ${new Date().toISOString()}`);
  log("");

  log("=== Handy 390x844 ===");
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
  });
  const mobilePage = await mobileCtx.newPage();
  let mobileOk = 0;
  for (const route of MOBILE_ROUTES) {
    let response;
    try {
      response = await mobilePage.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 18000 });
      // Runde 25: 800 ms statt 450 ms, damit Einblend-/Kartenanimation (240 ms)
      // auch unter Last sicher beendet sind (sonst 47,3 px = 48 px × scale 0,985).
      await mobilePage.waitForTimeout(800);
    } catch (error) {
      failures.push(`${route}: Ladefehler ${String(error).slice(0, 80)}`);
      log(`FEHL ${route.padEnd(32)} Ladefehler`);
      continue;
    }
    const status = response?.status() ?? 0;
    const data = await mobilePage.evaluate(evalMetrics, {
      minFont: 16,
      minTarget: 48,
      ignoreFixed: true,
      horizontalOnlyOutside: true,
      allowVerticalScroll: true,
    });
    const ok = status === 200 && data.ok;
    const entry = { route, status, finalUrl: mobilePage.url().replace(BASE, ""), ...data, ok };
    report.mobile.push(entry);
    if (ok) mobileOk += 1;
    else {
      failures.push(
        `${route}: status=${status} scrollX=${data.scrollX} overlaps=${data.overlaps.length} outside=${data.outside.length} unter16=${data.belowFontCount} unter48=${data.belowTargetCount}`,
      );
    }
    log(
      `${ok ? "OK  " : "FEHL"} ${route.padEnd(32)} ${status} scrollX=${data.scrollX ? "ja" : "nein"} scrollY=${data.scrollY ? "ja" : "nein"} overlaps=${data.overlaps.length} outside=${data.outside.length} minText=${data.minText ? `${data.minText.px}px` : "—"} minTarget=${data.minW ?? "—"}x${data.minH ?? "—"} unter${16}=${data.belowFontCount} unter${48}=${data.belowTargetCount}`,
    );
    if (!ok) {
      if (data.overlaps.length) log(`     overlaps: ${JSON.stringify(data.overlaps.slice(0, 4))}`);
      if (data.outside.length) log(`     outside: ${JSON.stringify(data.outside.slice(0, 4))}`);
      if (data.belowFont.length) log(`     unter16: ${JSON.stringify(data.belowFont.slice(0, 3))}`);
      if (data.belowTarget.length) log(`     unter48: ${JSON.stringify(data.belowTarget.slice(0, 4))}`);
      if (status !== 200) log(`     finalUrl: ${entry.finalUrl}`);
    }
    void entry;
  }
  await mobileCtx.close();
  log(`Handy: ${mobileOk}/${MOBILE_ROUTES.length} Seiten OK`);
  log("");

  log("=== TV 1280x720 ===");
  const tvCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined,
  });
  const tvPage = await tvCtx.newPage();
  let tvOk = 0;
  for (const route of TV_ROUTES) {
    let response;
    try {
      response = await tvPage.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 18000 });
      await tvPage.waitForTimeout(700);
    } catch (error) {
      failures.push(`TV ${route}: Ladefehler ${String(error).slice(0, 80)}`);
      log(`FEHL ${route.padEnd(24)} Ladefehler`);
      continue;
    }
    const status = response?.status() ?? 0;
    const data = await tvPage.evaluate(evalMetrics, { minFont: 28, minTarget: 56 });
    const ok = status === 200 && data.ok;
    const entry = { route, status, finalUrl: tvPage.url().replace(BASE, ""), ...data, ok };
    report.tv.push(entry);
    if (ok) tvOk += 1;
    else {
      failures.push(
        `TV ${route}: status=${status} scrollX=${data.scrollX} scrollY=${data.scrollY} overlaps=${data.overlaps.length} outside=${data.outside.length} unter28=${data.belowFontCount} unter56=${data.belowTargetCount}`,
      );
    }
    log(
      `${ok ? "OK  " : "FEHL"} ${route.padEnd(24)} ${status} scrollX=${data.scrollX ? "ja" : "nein"} scrollY=${data.scrollY ? "ja" : "nein"} overlaps=${data.overlaps.length} outside=${data.outside.length} minText=${data.minText ? `${data.minText.px}px` : "—"} minTarget=${data.minW ?? "—"}x${data.minH ?? "—"} unter${28}=${data.belowFontCount} unter${56}=${data.belowTargetCount}`,
    );
    if (!ok) {
      if (data.overlaps.length) log(`     overlaps: ${JSON.stringify(data.overlaps.slice(0, 4))}`);
      if (data.outside.length) log(`     outside: ${JSON.stringify(data.outside.slice(0, 4))}`);
      if (data.belowFont.length) log(`     unter28: ${JSON.stringify(data.belowFont.slice(0, 3))}`);
      if (data.belowTarget.length) log(`     unter56: ${JSON.stringify(data.belowTarget.slice(0, 4))}`);
      if (status !== 200) log(`     finalUrl: ${entry.finalUrl}`);
    }
  }
  await tvCtx.close();
  log(`TV: ${tvOk}/${TV_ROUTES.length} Bühnen OK`);
  log("");
  log("=== Ergebnis ===");
  log(`Handy ${mobileOk}/${MOBILE_ROUTES.length} OK · TV ${tvOk}/${TV_ROUTES.length} OK · Fehler ${failures.length}`);
  if (failures.length) {
    for (const item of failures.slice(0, 30)) log(` - ${item}`);
  } else {
    log("Alle Seiten und Bühnen bestanden.");
  }
  await browser.close();
  fs.writeFileSync(OUT, `${lines.join("\n")}\n`);
  fs.writeFileSync(OUT.replace(/\.log$/, ".json"), JSON.stringify({ failures, ...report }, null, 2));
  if (failures.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
