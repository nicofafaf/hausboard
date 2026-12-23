#!/usr/bin/env node
/**
 * Runde 24: Prüft Laden, Leer, Fehler und Erfolg auf jeder Handy-Seite und
 * jeder TV-Bühne. Der Zustandswechsler läuft über ?zustand=... (nur Admin/TV).
 *
 * Schreibt mit Umleitung nach tmp/r24-design-t.log und .json:
 *   node scripts/design-t-check.mjs > tmp/r24-design-t.log
 */
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE || "http://127.0.0.1:3012";
const ZUSTAENDE = ["laden", "leer", "fehler", "erfolg"];
const STATE_CLASS = {
  laden: "ok",
  leer: "hb-state--empty",
  fehler: "hb-state--error",
  erfolg: "hb-state--success",
};

const mobileRoutes = [
  "/", "/heute", "/meine", "/tage", "/woche", "/woche/pack", "/woche/zug", "/einkauf", "/muell",
  "/verlauf", "/mein-verlauf", "/chronik", "/kalender", "/figur", "/einstellungen", "/verwaltung", "/verwalten",
  "/personen", "/mehr", "/gast-info", "/zuruecksetzen", "/bestaetigen", "/rueckblick", "/papierkorb",
  "/haus", "/haus/3d", "/haus/wohnzimmer", "/bereich/charaktere", "/bereich/einkauf", "/bereich/einstellungen",
  "/bereich/haushalt", "/bereich/muell", "/bereich/spiele", "/bereich/spiele/einzelspiel", "/bereich/verwaltung",
  "/bereich/pflegen", "/spiele", "/spiele/solo", "/spiele/beitreten", "/spiele/welt", "/spiele/welt/beitreten",
  "/weltkarte", "/wo-liegt-was", "/familieparty", "/abend", "/tag", "/sonntag", "/pflegen",
  "/essen", "/essen/kisten", "/essen/kisten/alltag", "/essen/budget", "/essen/duell", "/essen/einkauf",
  "/essen/rueckblick", "/essen/sammlung", "/packs", "/packs/sammlung", "/packs/tv",
  "/fernbedienung", "/dev/styleguide",
];
const tvRoutes = [
  "/tv", "/tv/buehne", "/tv/uebersicht", "/tv/haus", "/tv/essen", "/tv/essen/alltag", "/tv/essen/duell",
  "/tv/essen/sammlung", "/tv/zug", "/tv/kisten", "/tv/chronik", "/tv/budget", "/tv/muell", "/tv/sonntag",
  "/tv/koppeln", "/tv/erinnerung", "/tv/rueckblick", "/tv/familieparty", "/tv/pack",
];

function evalMetrics({ kind, minFont, minTarget, isTv }) {
  const probe = document.querySelector(".zustand-probe");
  if (!probe) return { probe: false, ok: false };
  const probeRect = probe.getBoundingClientRect();
  const withinViewport = (r) =>
    r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || r.top < -1;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) return false;
    return true;
  };
  const stateClass = kind === "laden" ? "hb-state--loading" : `hb-state--${kind === "erfolg" ? "success" : kind === "fehler" ? "error" : "empty"}`;
  const stateEl = probe.querySelector(`.hb-state.${stateClass}`);
  const stateText = stateEl ? stateEl.textContent.replace(/\s+/g, " ").trim() : "";
  const buttons = [...probe.querySelectorAll("a, button")].filter(vis);
  let markerOk = Boolean(stateEl);
  if (kind === "laden") markerOk = markerOk && /Wird geladen/.test(stateText);
  if (kind === "leer") markerOk = markerOk && stateText.length > 20 && buttons.length > 0;
  if (kind === "fehler") markerOk = markerOk && buttons.some((b) => /Nochmal/.test(b.textContent || ""));
  if (kind === "erfolg") markerOk = markerOk && /Taler/.test(stateText) && /Punkte/.test(stateText);

  const textEls = [];
  const fonts = [];
  const walker = document.createTreeWalker(probe, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.textContent.trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || el instanceof SVGElement || !vis(el)) continue;
    const cs = getComputedStyle(el);
    const px = Math.round(parseFloat(cs.fontSize) * 10) / 10;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()]
      .filter((r) => r.width > 1 && r.height > 1 && r.right > probeRect.left - 2 && r.left < probeRect.right + 2);
    if (rects.length === 0) continue;
    fonts.push({ text: text.slice(0, 40), px });
    textEls.push({ el, text: text.slice(0, 32), rects });
  }
  const overlaps = [];
  for (let i = 0; i < textEls.length; i += 1) {
    for (let j = i + 1; j < textEls.length; j += 1) {
      const a = textEls[i];
      const b = textEls[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      for (const ra of a.rects) {
        for (const rb of b.rects) {
          const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (w > 2 && h > 2) {
            overlaps.push({ a: a.text, b: b.text, w: Math.round(w), h: Math.round(h) });
            break;
          }
        }
        if (overlaps.length && overlaps[overlaps.length - 1].a === a.text && overlaps[overlaps.length - 1].b === b.text) break;
      }
    }
  }

  const outside = [];
  for (const el of probe.querySelectorAll("*")) {
    if (el instanceof SVGElement) continue;
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (withinViewport(r)) {
      outside.push({
        tag: el.tagName,
        cls: String(el.className || "").slice(0, 40),
        rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
      });
    }
  }

  const targets = [];
  const belowTarget = [];
  for (const el of buttons) {
    const r = el.getBoundingClientRect();
    const label = (el.getAttribute("aria-label") || el.textContent || el.tagName).replace(/\s+/g, " ").trim().slice(0, 32);
    targets.push({ label, w: Math.round(r.width), h: Math.round(r.height) });
    if (r.width < minTarget - 0.5 || r.height < minTarget - 0.5) {
      belowTarget.push({ label, w: Math.round(r.width), h: Math.round(r.height) });
    }
  }
  const belowFont = fonts.filter((f) => f.px < minFont - 0.05);
  const minText = fonts.length ? fonts.reduce((m, f) => (f.px < m.px ? f : m), fonts[0]) : null;
  const minW = targets.length ? Math.min(...targets.map((t) => t.w)) : null;
  const minH = targets.length ? Math.min(...targets.map((t) => t.h)) : null;
  const smallestTarget = targets.length
    ? targets.reduce((m, t) => (t.w * t.h < m.w * m.h ? t : m), targets[0])
    : null;
  const scrollX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
  const scrollY = document.documentElement.scrollHeight > document.documentElement.clientHeight + 1;
  const ok =
    markerOk &&
    overlaps.length === 0 &&
    outside.length === 0 &&
    belowFont.length === 0 &&
    belowTarget.length === 0 &&
    !scrollX &&
    (isTv ? !scrollY : true);

  return {
    probe: true,
    kind,
    markerOk,
    stateText: stateText.slice(0, 80),
    overlaps,
    outside,
    fonts: fonts.length,
    belowFont,
    belowFontCount: belowFont.length,
    belowTarget,
    belowTargetCount: belowTarget.length,
    minText,
    minW,
    minH,
    smallestTarget,
    scrollX,
    scrollY,
    ok,
  };
}

async function visitState(page, route, state, isTv, minFont, minTarget) {
  const url = BASE + route + "?zustand=" + state;
  let res = await page.goto(url, { waitUntil: "commit", timeout: 20000 });
  try {
    await page.waitForSelector(".zustand-probe", { state: "attached", timeout: 4500 });
  } catch {
    // Weiterleitung ohne Query: dieselbe Zielseite erneut mit Zustand öffnen.
    const finalPath = new URL(page.url()).pathname;
    await page.goto(BASE + finalPath + "?zustand=" + state, { waitUntil: "commit", timeout: 20000 });
    await page.waitForSelector(".zustand-probe", { state: "attached", timeout: 6000 }).catch(() => null);
  }
  await page.waitForTimeout(140);
  const data = await page.evaluate(evalMetrics, { kind: state, minFont, minTarget, isTv });
  return { status: res ? res.status() : 0, finalUrl: new URL(page.url()).pathname, ...data };
}

const browser = await chromium.launch({ executablePath: process.env.QA_CHROME });
const report = { mobile: [], tv: [], failures: [], real: [] };

for (const [label, routes, stateFile, viewport, isTv, minFont, minTarget] of [
  ["Handy", mobileRoutes, "tmp/r19-auth.json", { width: 390, height: 844 }, false, 16, 48],
  ["TV", tvRoutes, "tmp/r19-tv-state.json", { width: 1280, height: 720 }, true, 28, 56],
]) {
  console.log(`\n=== ${label} ${viewport.width}x${viewport.height} ===`);
  const ctx = await browser.newContext({ viewport, storageState: stateFile });
  const page = await ctx.newPage();
  for (const route of routes) {
    const states = {};
    for (const state of ZUSTAENDE) {
      let data;
      try {
        data = await visitState(page, route, state, isTv, minFont, minTarget);
      } catch (error) {
        data = { ok: false, status: 0, error: String(error).slice(0, 100), overlaps: [], outside: [], belowFontCount: 0, belowTargetCount: 0, scrollX: false };
      }
      states[state] = data;
      if (!data.ok) {
        report.failures.push({
          label,
          route,
          state,
          reason: !data.probe
            ? "kein Zustand sichtbar"
            : [
                data.markerOk ? null : "Zustandstext/Aktion fehlt",
                data.overlaps?.length ? `overlaps=${data.overlaps.length}` : null,
                data.outside?.length ? `outside=${data.outside.length}` : null,
                data.belowFontCount ? `unter${minFont}=${data.belowFontCount}` : null,
                data.belowTargetCount ? `unter${minTarget}=${data.belowTargetCount}` : null,
                data.scrollX ? "scrollX" : null,
                isTv && data.scrollY ? "scrollY" : null,
              ]
                .filter(Boolean)
                .join(", "),
        });
      }
    }
    const list = Object.values(states);
    const okCount = list.filter((s) => s && s.ok).length;
    const allOk = okCount === ZUSTAENDE.length;
    const overlaps = list.reduce((n, s) => n + (s.overlaps?.length ?? 0), 0);
    const outside = list.reduce((n, s) => n + (s.outside?.length ?? 0), 0);
    const belowFont = list.reduce((n, s) => n + (s.belowFontCount ?? 0), 0);
    const belowTarget = list.reduce((n, s) => n + (s.belowTargetCount ?? 0), 0);
    const scrollX = list.filter((s) => s?.scrollX).length;
    const scrollY = list.filter((s) => s?.scrollY).length;
    const minTexts = list.map((s) => s?.minText?.px).filter((v) => typeof v === "number");
    const minW = list.map((s) => s?.minW).filter((v) => typeof v === "number");
    const minH = list.map((s) => s?.minH).filter((v) => typeof v === "number");
    const row = {
      route,
      finalUrl: list[0]?.finalUrl ?? route,
      ok: allOk,
      zustaende: okCount,
      zustaendeGesamt: ZUSTAENDE.length,
      overlaps,
      outside,
      belowFont,
      belowTarget,
      scrollX,
      scrollY,
      minText: minTexts.length ? Math.min(...minTexts) : null,
      minW: minW.length ? Math.min(...minW) : null,
      minH: minH.length ? Math.min(...minH) : null,
      states,
    };
    report[isTv ? "tv" : "mobile"].push(row);
    console.log(
      `${allOk ? "OK  " : "FAIL"} ${route.padEnd(32)} zustaende=${okCount}/${ZUSTAENDE.length} ` +
        `overlaps=${overlaps} outside=${outside} unter${minFont}=${belowFont} unter${minTarget}=${belowTarget} ` +
        `minText=${row.minText ?? "—"} minTarget=${row.minW ?? "—"}x${row.minH ?? "—"} scrollX=${scrollX ? "ja" : "nein"} scrollY=${scrollY ? "ja" : "nein"}`,
    );
  }
  await ctx.close();
}

// Echte Einsatzstellen, unabhängig vom Zustandswechsler.
console.log("\n=== Echte Einsatzstellen ===");
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: "tmp/r19-auth.json" });
  const page = await ctx.newPage();
  const checks = [
    { name: "Falscher Code", url: "/spiele/beitreten?code=000000", must: ["Code unbekannt", "Nochmal"] },
    { name: "Erfolg Gespeichert", url: "/tage?ok=1", must: ["Gespeichert"] },
  ];
  for (const c of checks) {
    await page.goto(BASE + c.url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(250);
    const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
    const ok = c.must.every((m) => text.includes(m));
    report.real.push({ label: "Handy", name: c.name, url: c.url, ok, must: c.must });
    console.log(`${ok ? "OK  " : "FAIL"} ${c.name}: ${c.url} (${ok ? "Texte vorhanden" : "fehlt: " + c.must.filter((m) => !text.includes(m)).join(", ")})`);
    if (!ok) report.failures.push({ label: "Handy", route: c.url, state: "real", reason: `${c.name}: Text/Aktion fehlt` });
  }
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: "tmp/r19-tv-state.json" });
  const page = await ctx.newPage();
  const checks = [{ name: "TV ohne Kopplung", url: "/tv/koppeln", must: ["Noch kein Handy gekoppelt"] }];
  for (const c of checks) {
    await page.goto(BASE + c.url, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(600);
    const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
    const ok = c.must.every((m) => text.includes(m));
    report.real.push({ label: "TV", name: c.name, url: c.url, ok, must: c.must });
    console.log(`${ok ? "OK  " : "FAIL"} ${c.name}: ${c.url} (${ok ? "Text vorhanden" : "fehlt: " + c.must.filter((m) => !text.includes(m)).join(", ")})`);
    if (!ok) report.failures.push({ label: "TV", route: c.url, state: "real", reason: `${c.name}: Text fehlt` });
  }
  await ctx.close();
}

const mOk = report.mobile.filter((r) => r.ok).length;
const tOk = report.tv.filter((r) => r.ok).length;
const mStates = report.mobile.reduce((n, r) => n + r.zustaende, 0);
const tStates = report.tv.reduce((n, r) => n + r.zustaende, 0);
fs.writeFileSync("tmp/r24-design-t.json", JSON.stringify(report, null, 2));
console.log("\n=== Ergebnis ===");
if (report.failures.length) {
  for (const f of report.failures) console.log(`FAIL ${f.label} ${f.route} [${f.state}]: ${f.reason}`);
}
console.log(
  `Handy ${mOk}/${report.mobile.length} Seiten OK · ${mStates}/${report.mobile.length * ZUSTAENDE.length} Zustände · ` +
    `TV ${tOk}/${report.tv.length} Bühnen OK · ${tStates}/${report.tv.length * ZUSTAENDE.length} Zustände · Fehler ${report.failures.length}`,
);
if (report.failures.length === 0) console.log("Alle Seiten und Zustände bestanden.");
await browser.close();
process.exit(report.failures.length ? 1 : 0);
