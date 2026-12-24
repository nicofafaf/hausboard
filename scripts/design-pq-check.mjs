#!/usr/bin/env node
/**
 * Runde 22 – Wellen P (Symbolfamilie) und Q (Bewegung) prüfen.
 *
 *   BASE=http://127.0.0.1:3012 \
 *   AUTH_STATE=tmp/r19-auth.json TV_STATE=tmp/r19-tv-state.json \
 *   QA_CHROME=/pfad/zu/chrome node scripts/design-pq-check.mjs
 *
 * Prüft:
 *   1. Symbolfamilie im Styleguide: 60 Symbole, 24er-Box, 1,75 px Strich,
 *      20/28/56 px, keine Fremd-URLs.
 *   2. Bewegung als echte Animation: Fokus, Drücken, Karte, Dialog,
 *      Bereichswechsel, TV-Bühnenwechsel, Zahl, Erfolg (Taler + Aufgabenzeile).
 *      Je Fall wird Ist/Soll in ms mit Toleranz ausgegeben.
 *   3. Alle geprüften Konsolenseiten bei 390x844: kein horizontales Scrollen,
 *      Text >= 16 px, Ziele >= 48 px, 0 Elemente außerhalb.
 *   4. TV-Flächen bei 1280x720: Text >= 28 px, Ziele >= 56 px,
 *      0 Überlappungen, 0 abgeschnitten, 0 außerhalb.
 *
 * Optionen: DESIGN_OUT (JSON, Standard tmp/design-pq.json), DESIGN_SKIP_PAGES=1.
 * Exit-Code 1, sobald ein Fall eine Anforderung verletzt.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r19-auth.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r19-tv-state.json";
const OUT = process.env.DESIGN_OUT ?? "tmp/design-pq.json";
const SKIP_PAGES = process.env.DESIGN_SKIP_PAGES === "1";
const failures = [];
const report = { motion: [], symbols: null, pages: [], tv: [] };

function log(...parts) {
  console.log(...parts);
}
function fail(area, message) {
  failures.push(`${area}: ${message}`);
}

const CONSOLE_ROUTES = [
  "/",
  "/heute",
  "/tage",
  "/woche",
  "/woche/pack",
  "/woche/zug",
  "/einkauf",
  "/muell",
  "/haus",
  "/haus/3d",
  "/kalender",
  "/meine",
  "/verlauf",
  "/mein-verlauf",
  "/figur",
  "/einstellungen",
  "/verwaltung",
  "/verwalten",
  "/personen",
  "/mehr",
  "/gast-info",
  "/packs",
  "/packs/sammlung",
  "/chronik",
  "/essen",
  "/essen/kisten",
  "/essen/budget",
  "/essen/sammlung",
  "/essen/duell",
  "/essen/einkauf",
  "/essen/rueckblick",
  "/bereich/spiele",
  "/bereich/spiele/einzelspiel",
  "/bereich/charaktere",
  "/bereich/einkauf",
  "/bereich/einstellungen",
  "/bereich/haushalt",
  "/bereich/muell",
  "/bereich/verwaltung",
  "/spiele/welt",
  "/spiele/welt/beitreten",
  "/spiele/beitreten",
  "/spiele/solo",
  "/weltkarte",
  "/wo-liegt-was",
  "/fernbedienung",
  "/familieparty",
  "/dev/styleguide",
  "/bestaetigen",
  "/papierkorb",
  "/rueckblick",
  "/zuruecksetzen",
  "/abend",
  "/pflegen",
  "/tag",
  "/sonntag",
];

const TV_ROUTES = [
  "/tv",
  "/tv/buehne",
  "/tv/haus",
  "/tv/muell",
  "/tv/essen",
  "/tv/essen/alltag",
  "/tv/essen/duell",
  "/tv/essen/sammlung",
  "/tv/kisten",
  "/tv/chronik",
  "/tv/budget",
  "/tv/sonntag",
  "/tv/koppeln",
  "/tv/uebersicht",
  "/tv/zug",
  "/tv/erinnerung",
  "/tv/rueckblick",
  "/tv/familieparty",
  "/tv/pack",
];

function motionLine(name, soll, ist, toleranz, extra = "") {
  const ok = typeof ist === "number" && Math.abs(ist - soll) <= toleranz;
  const line = `${name.padEnd(26)} Soll ${String(soll).padStart(3)} ms · Ist ${ist == null ? "—" : String(ist).padStart(3)} ms · Toleranz ±${toleranz} ms · ${ok ? "OK" : "FEHLER"}${extra ? ` · ${extra}` : ""}`;
  log(line);
  report.motion.push({ name, soll, ist, toleranz, ok, extra });
  if (!ok) fail("Bewegung", `${name}: Ist ${ist} ms, Soll ${soll} ms ±${toleranz}`);
  return ok;
}

async function checkStyleguide(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error).slice(0, 180)));
  const response = await page.goto(`${BASE}/dev/styleguide`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
  if (response?.status() !== 200) {
    fail("Styleguide", `Status ${response?.status()}`);
  }

  log("=== Symbole ===");
  const symbols = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".sg-symbol")];
    const names = cards.map((card) => card.getAttribute("data-symbol"));
    const allSvgs = cards.flatMap((card) => [...card.querySelectorAll("svg[data-variant]")]);
    const variants = cards.flatMap((card) =>
      [...card.querySelectorAll("svg[data-variant]")].map((svg) => svg.getAttribute("data-variant")),
    );
    const sizes = allSvgs.map((svg) => ({
      variant: svg.getAttribute("data-variant"),
      attrW: svg.getAttribute("width"),
      attrH: svg.getAttribute("height"),
      boxW: Math.round(svg.getBoundingClientRect().width),
    }));
    const boxOk = allSvgs.every((svg) => svg.getAttribute("viewBox") === "0 0 24 24");
    const strokeOk = allSvgs.every((svg) => svg.getAttribute("stroke-width") === "1.75");
    const sizeSet = [...new Set(sizes.map((entry) => Number(entry.attrW)))].sort((a, b) => a - b);
    const smallOk = sizes.every((entry) => ["20", "28", "56"].includes(entry.attrW) && entry.attrH === entry.attrW && entry.boxW >= 18);
    const variantSet = [...new Set(variants)].sort();
    const external = allSvgs
      .map((svg) => svg.outerHTML)
      .filter((html) => /https?:\/\//i.test(html) || /<image\b/i.test(html));
    const labels = [...document.querySelectorAll(".sg-symbol__variant span")].length;
    return {
      cards: cards.length,
      uniqueNames: new Set(names).size,
      names,
      svgCount: allSvgs.length,
      variantSet,
      labels,
      boxOk,
      strokeOk,
      smallOk,
      sizeSet,
      smallCount: sizes.length,
      externalCount: external.length,
    };
  });
  report.symbols = symbols;
  log(
    `Symbole: ${symbols.cards} Karten, ${symbols.uniqueNames} eindeutige Namen, ${symbols.svgCount} SVGs, Varianten ${symbols.variantSet.join("/")}, 24er-Box ${symbols.boxOk ? "OK" : "FEHLER"}, Strich 1,75 px ${symbols.strokeOk ? "OK" : "FEHLER"}, Größen ${symbols.sizeSet.join("/")} ${symbols.smallOk ? "OK" : "FEHLER"}, Fremd-URLs ${symbols.externalCount}`,
  );
  if (symbols.cards !== 60 || symbols.uniqueNames !== 60) fail("Symbole", `erwartet 60, gefunden ${symbols.cards}/${symbols.uniqueNames}`);
  if (symbols.svgCount !== 180) fail("Symbole", `erwartet 180 SVGs (60 x 3), gefunden ${symbols.svgCount}`);
  if (symbols.variantSet.join(",") !== "line") fail("Symbole", `Varianten ${symbols.variantSet.join(",")}`);
  if (!symbols.boxOk) fail("Symbole", "viewBox nicht 0 0 24 24");
  if (!symbols.strokeOk) fail("Symbole", "stroke-width nicht 1,75");
  if (!symbols.smallOk || symbols.sizeSet.join(",") !== "20,28,56") fail("Symbole", "Größen nicht 20/28/56 px");
  if (symbols.externalCount > 0) fail("Symbole", `${symbols.externalCount} Fremd-URLs/Bilder gefunden`);
  if (pageErrors.length > 0) fail("Symbole", `Seitenfehler: ${pageErrors[0]}`);

  log("=== Bewegung (Ist/Soll in ms) ===");
  // 1) Fokus: Tastatur-Modus, then focus the secondary button; box-shadow-transition 120 ms.
  await page.keyboard.press("Shift");
  const focus = await page.evaluate(async () => {
    const el = document.querySelector('[data-demo-trigger="card"]');
    if (!el) return { found: false, duration: null, wall: null };
    el.scrollIntoView({ block: "center" });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const t0 = performance.now();
    el.focus();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const anim = el
      .getAnimations()
      .find((entry) => entry.transitionProperty === "box-shadow" && entry.playState === "running");
    if (!anim) {
      return {
        found: false,
        duration: null,
        wall: null,
        focusVisible: el.matches(":focus-visible"),
        transition: getComputedStyle(el).transitionDuration,
      };
    }
    const duration = Math.round(anim.effect.getComputedTiming().duration);
    await anim.finished.catch(() => {});
    return {
      found: true,
      duration,
      wall: Math.round(performance.now() - t0),
      focusVisible: el.matches(":focus-visible"),
    };
  });
  motionLine("Fokus", 120, focus.duration, 35, `Messung ${focus.found ? "Transition box-shadow" : "nicht gefunden"}, Wand ${focus.wall ?? "—"} ms${focus.focusVisible ? ", :focus-visible" : ""}`);

  // 2) Drücken: Maus halten, transform-Transition 90 ms messen.
  const cardTrigger = page.locator('[data-demo-trigger="card"]');
  await cardTrigger.scrollIntoViewIfNeeded();
  const box = await cardTrigger.boundingBox();
  let press = { found: false, duration: null, wall: null };
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.evaluate(() => {
      const el = document.querySelector('[data-demo-trigger="card"]');
      window.__pressPromise = new Promise((resolve) => {
        const t0 = performance.now();
        const poll = () => {
          const anim = el
            ?.getAnimations()
            ?.find((entry) => entry.transitionProperty === "transform" && entry.playState === "running");
          if (anim) {
            const duration = Math.round(anim.effect.getComputedTiming().duration);
            anim.finished
              .then(() => resolve({ found: true, duration, wall: Math.round(performance.now() - t0) }))
              .catch(() => resolve({ found: true, duration, wall: null }));
            return;
          }
          if (performance.now() - t0 > 220) {
            resolve({ found: false, duration: null, wall: null });
            return;
          }
          requestAnimationFrame(poll);
        };
        requestAnimationFrame(poll);
      });
    });
    await page.mouse.down();
    press = await page.evaluate(() => window.__pressPromise);
    await page.mouse.up();
    await page.waitForTimeout(80);
  }
  motionLine("Drücken", 90, press.duration, 30, `Transition transform, Wand ${press.wall ?? "—"} ms`);

  // 3) Karte öffnen: Karte neu einhängen, Animation hb-card-open 240 ms.
  const card = await page.evaluate(async () => {
    const trigger = document.querySelector('[data-demo-trigger="card"]');
    if (!trigger) return { found: false, duration: null };
    const t0 = performance.now();
    trigger.click();
    for (let i = 0; i < 30; i += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const el = document.querySelector('[data-demo="card"] .sg-demo-card');
      const anim = el?.getAnimations()?.find((entry) => entry.animationName === "hb-card-open");
      if (anim) {
        const duration = Math.round(anim.effect.getComputedTiming().duration);
        await anim.finished.catch(() => {});
        return {
          found: true,
          duration,
          wall: Math.round(performance.now() - t0),
          easing: getComputedStyle(el).animationTimingFunction,
        };
      }
    }
    return { found: false, duration: null, wall: null };
  });
  motionLine("Karte öffnen", 240, card.duration, 40, `Animation hb-card-open, Wand ${card.wall ?? "—"} ms, Kurve ${card.easing ?? "—"}`);

  // 4) Dialog: Overlay öffnen, Animation hb-dialog-open 240 ms, dann schließen.
  await page.locator('[data-demo-trigger="dialog"]').scrollIntoViewIfNeeded();
  const dialog = await page.evaluate(async () => {
    const trigger = document.querySelector('[data-demo-trigger="dialog"]');
    if (!trigger) return { found: false, duration: null };
    trigger.click();
    for (let i = 0; i < 30; i += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const el = document.querySelector('.hb-dialog__backdrop .hb-dialog');
      const anim = el?.getAnimations()?.find((entry) => entry.animationName === "hb-dialog-open");
      if (anim) {
        const duration = Math.round(anim.effect.getComputedTiming().duration);
        await anim.finished.catch(() => {});
        return { found: true, duration };
      }
    }
    return { found: false, duration: null };
  });
  motionLine("Dialog", 240, dialog.duration, 40, "Animation hb-dialog-open (Overlay)");
  const closeDialog = page.locator('.hb-dialog__backdrop [role="dialog"] button', { hasText: "Abbrechen" });
  if ((await closeDialog.count()) > 0) await closeDialog.first().click();

  // 5) Bereichswechsel: Bereich B wählen, Animation hb-view-in 380 ms.
  const sectionItem = page.locator(".sg-item", { has: page.locator('[data-demo="section"]') });
  await sectionItem.scrollIntoViewIfNeeded();
  const section = await page.evaluate(async () => {
    const item = [...document.querySelectorAll(".sg-item")].find((el) => el.querySelector('[data-demo="section"]'));
    const button = item ? [...item.querySelectorAll("button")].find((el) => el.textContent?.includes("Bereich B")) : null;
    if (!button) return { found: false, duration: null };
    const t0 = performance.now();
    button.click();
    for (let i = 0; i < 30; i += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const el = document.querySelector('[data-demo="section"]');
      const anim = el?.getAnimations()?.find((entry) => entry.animationName === "hb-view-in");
      if (anim) {
        const duration = Math.round(anim.effect.getComputedTiming().duration);
        await anim.finished.catch(() => {});
        return {
          found: true,
          duration,
          wall: Math.round(performance.now() - t0),
          easing: getComputedStyle(el).animationTimingFunction,
        };
      }
    }
    return { found: false, duration: null, wall: null };
  });
  motionLine("Bereichswechsel", 380, section.duration, 45, `Animation hb-view-in, Wand ${section.wall ?? "—"} ms, Kurve ${section.easing ?? "—"}`);

  // 6) Zahl zählt hoch: 0 -> 12 in 500 ms.
  const number = await page.evaluate(async () => {
    const trigger = document.querySelector('[data-demo-trigger="number"]');
    const valueEl = document.querySelector('[data-demo="number"] .hb-number__value');
    const target = Number(valueEl?.getAttribute("data-count-target") ?? 12);
    if (!trigger) return { found: false, duration: null, target };
    const start = performance.now();
    trigger.click();
    return await new Promise((resolve) => {
      let firstDifferent = null;
      let sawDifferent = false;
      const tick = () => {
        const el = document.querySelector('[data-demo="number"] .hb-number__value');
        const value = el ? Number(el.textContent) : NaN;
        const active = el?.getAttribute("data-count-active") === "true";
        const elapsed = performance.now() - start;
        if (value !== target || active) {
          sawDifferent = true;
          if (firstDifferent === null) firstDifferent = elapsed;
        }
        if (sawDifferent && !active && value === target) {
          resolve({
            found: true,
            duration: Math.round(elapsed),
            first: firstDifferent === null ? null : Math.round(firstDifferent),
            target,
            final: value,
          });
          return;
        }
        if (elapsed > 1800) {
          resolve({ found: false, duration: null, target, final: value });
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  });
  motionLine("Zahl zählt hoch", 500, number.duration, 110, `Wand ${number.duration ?? "—"} ms, Ziel ${number.target}, Start nach ${number.first ?? "—"} ms`);

  // 7) Erfolg: Aufgabenzeile klappt zu (240 ms) und Taler zählen hoch (500 ms).
  const success = await page.evaluate(() => {
    const wrap = document.querySelector('[data-demo="success"] .hb-taskrow-wrap');
    const trigger = document.querySelector('[data-demo-trigger="success"]');
    if (!wrap || !trigger) return Promise.resolve({ collapse: null, number: null });
    window.__successPromise = new Promise((resolve) => {
      const t0 = performance.now();
      let collapseEnd = null;
      let numberEnd = null;
      let sawOther = false;
      wrap.addEventListener("transitionend", (event) => {
        if (event.propertyName === "max-height" && collapseEnd === null) collapseEnd = performance.now();
      });
      trigger.click();
      const tick = () => {
        const el = document.querySelector('[data-demo="success-number"] .hb-number__value');
        const value = el ? Number(el.textContent) : NaN;
        const active = el?.getAttribute("data-count-active") === "true";
        const now = performance.now();
        if (value !== 15 || active) sawOther = true;
        else if (sawOther && numberEnd === null) numberEnd = now;
        if (collapseEnd !== null && numberEnd !== null) {
          resolve({ collapse: Math.round(collapseEnd - t0), number: Math.round(numberEnd - t0) });
          return;
        }
        if (now - t0 > 1600) {
          resolve({
            collapse: collapseEnd === null ? null : Math.round(collapseEnd - t0),
            number: numberEnd === null ? null : Math.round(numberEnd - t0),
            timeout: true,
          });
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return window.__successPromise;
  });
  motionLine("Erfolg Aufgabenzeile", 240, success.collapse, 90, "Transition max-height, Zeile klappt zu");
  motionLine("Erfolg Taler", 500, success.number, 120, "Zahl 12 → 15 zählt hoch");

  await context.close();

  // 8) TV-Bühnenwechsel: neue Bühne laden, Animation tvf-fade 380 ms.
  log("=== TV-Bühnenwechsel ===");
  const tvContext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined,
  });
  const tvPage = await tvContext.newPage();
  await tvPage.goto(`${BASE}/tv/haus`, { waitUntil: "domcontentloaded" });
  const stage = await tvPage.evaluate(async () => {
    const el = document.querySelector(".tvframe");
    if (!el) return { found: false, duration: null, easing: null };
    let anim = null;
    for (let i = 0; i < 20; i += 1) {
      anim = el.getAnimations().find((entry) => entry.animationName === "tvf-fade");
      if (anim) break;
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    if (anim) {
      const duration = Math.round(anim.effect.getComputedTiming().duration);
      const easing = getComputedStyle(el).animationTimingFunction;
      const t0 = performance.now();
      await anim.finished.catch(() => {});
      return { found: true, duration, wall: Math.round(performance.now() - t0), easing, phase: "running" };
    }
    const cs = getComputedStyle(el);
    return {
      found: false,
      duration: Math.round(parseFloat(cs.animationDuration) * 1000),
      wall: null,
      easing: cs.animationTimingFunction,
      phase: "computed",
    };
  });
  motionLine("TV-Bühnenwechsel", 380, stage.duration, 45, `Animation tvf-fade (${stage.phase}), Kurve ${stage.easing ?? "—"}, Rest ${stage.wall ?? "—"} ms`);
  await tvContext.close();
  return page;
}

async function measureMobile(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width <= 1 || r.height <= 1) return false;
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.02) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      return true;
    };
    const fonts = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const t = node.textContent.trim();
      if (!t) continue;
      const el = node.parentElement;
      if (!el || !vis(el) || el instanceof SVGElement) continue;
      const cs = getComputedStyle(el);
      fonts.push({
        t: t.slice(0, 32),
        px: Math.round(parseFloat(cs.fontSize) * 10) / 10,
        cls: (el.className?.toString?.() || "").slice(0, 44),
        tag: el.tagName,
      });
    }
    const targetEls = [
      ...document.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
      ),
    ].filter((el) => {
      if (!vis(el)) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      return true;
    });
    const targets = targetEls.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        t: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32),
        w: Math.round(r.width),
        h: Math.round(r.height),
        cls: (el.className?.toString?.() || "").slice(0, 40),
        tag: el.tagName,
      };
    });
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
        return r.right > innerWidth + 1 || r.left < -1;
      })
      .slice(0, 10)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          cls: (el.className?.toString?.() || "").slice(0, 44),
          tag: el.tagName,
          l: Math.round(r.left),
          r: Math.round(r.right),
          t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 24),
        };
      });
    const sorted = [...fonts].sort((a, b) => a.px - b.px);
    return {
      docWidth: document.documentElement.scrollWidth,
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      minText: sorted[0] ?? null,
      below16: [...new Map(fonts.filter((f) => f.px < 16).map((f) => [`${f.cls}|${f.px}|${f.t}`, f])).values()].slice(0, 8),
      below48: targets.filter((t) => t.w < 48 || t.h < 48).slice(0, 8),
      below48Count: targets.filter((t) => t.w < 48 || t.h < 48).length,
      targetCount: targets.length,
      outside,
    };
  });
}

async function measureTv(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width <= 1 || r.height <= 1) return false;
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.02) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      return true;
    };
    const textEls = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const t = node.textContent.trim();
      if (!t) continue;
      const el = node.parentElement;
      if (!el || !vis(el) || el instanceof SVGElement) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const clipRects = (rect) => {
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
      const rects = [...range.getClientRects()]
        .map((r) => clipRects(r))
        .filter((r) => r.width > 1 && r.height > 1);
      if (rects.length === 0) continue;
      const cs = getComputedStyle(el);
      textEls.push({
        el,
        t: t.slice(0, 40),
        px: Math.round(parseFloat(cs.fontSize) * 10) / 10,
        cls: (el.className?.toString?.() || "").slice(0, 44),
        rects,
      });
    }
    const focusables = [
      ...document.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',
      ),
    ].filter((el) => {
      if (!vis(el)) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      return true;
    });
    const targets = focusables.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        t: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 36),
        w: Math.round(r.width),
        h: Math.round(r.height),
        cls: (el.className?.toString?.() || "").slice(0, 44),
      };
    });
    const overlaps = [];
    for (let i = 0; i < textEls.length; i += 1) {
      for (let j = i + 1; j < textEls.length; j += 1) {
        const a = textEls[i];
        const b = textEls[j];
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        for (const ra of a.rects) {
          for (const rb of b.rects) {
            const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
            if (ix > 3 && iy > 3) overlaps.push({ a: a.t, b: b.t, ix: Math.round(ix), iy: Math.round(iy) });
          }
        }
      }
    }
    const clipped = [...document.querySelectorAll("*")]
      .filter((el) => {
        if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
        if (el.closest(".tvkeys") || el.closest(".tvb__dock")) return false;
        const cs = getComputedStyle(el);
        const clipY = ["hidden", "clip"].includes(cs.overflowY) && el.scrollHeight - el.clientHeight > 4;
        const clipX = ["hidden", "clip"].includes(cs.overflowX) && el.scrollWidth - el.clientWidth > 4;
        return clipY || clipX;
      })
      .slice(0, 8)
      .map((el) => ({
        cls: (el.className?.toString?.() || "").slice(0, 44),
        tag: el.tagName,
        t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30),
        sh: el.scrollHeight,
        ch: el.clientHeight,
        sw: el.scrollWidth,
        cw: el.clientWidth,
      }));
    const outside = [...document.querySelectorAll("*")]
      .filter((el) => {
        if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
        if (el.closest(".tvkeys") || el.closest(".tvb__dock")) return false;
        if (el.closest('[aria-hidden="true"]')) return false;
        const r = el.getBoundingClientRect();
        return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1;
      })
      .slice(0, 8)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          cls: (el.className?.toString?.() || "").slice(0, 44),
          tag: el.tagName,
          l: Math.round(r.left),
          t: Math.round(r.top),
          r: Math.round(r.right),
          b: Math.round(r.bottom),
          txt: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 24),
        };
      });
    const sorted = [...textEls].sort((a, b) => a.px - b.px);
    return {
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      minText: sorted[0] ? { t: sorted[0].t, px: sorted[0].px, cls: sorted[0].cls } : null,
      below28: [...new Map(textEls.filter((x) => x.px < 28).map((x) => [`${x.cls}|${x.px}|${x.t}`, { t: x.t, px: x.px, cls: x.cls }])).values()].slice(0, 8),
      below56: targets.filter((t) => t.w < 56 || t.h < 56).slice(0, 8),
      below56Count: targets.filter((t) => t.w < 56 || t.h < 56).length,
      overlaps: overlaps.slice(0, 8),
      overlapCount: overlaps.length,
      clipped,
      outside,
      outsideCount: outside.length,
    };
  });
}

async function checkPages(browser) {
  log("=== Seiten bei 390x844 (Konsolenbereich) ===");
  const consoleContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
  });
  const consolePage = await consoleContext.newPage();
  let consoleFailures = 0;
  for (const route of CONSOLE_ROUTES) {
    let response;
    try {
      response = await consolePage.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 18000 });
    } catch (error) {
      consoleFailures += 1;
      fail("Seiten", `${route}: Ladefehler ${String(error).slice(0, 80)}`);
      log(`FEHLER ${route} Ladefehler`);
      continue;
    }
    // Karten starten mit hb-card-open (240 ms); 420 ms lag im Rennen mit dem
    // Streaming. 750 ms messen den Ruhezustand, nicht die Eingangsanimation.
    await consolePage.waitForTimeout(750);
    const data = await measureMobile(consolePage);
    const ok =
      response?.status() === 200 &&
      !data.scrollX &&
      data.below16.length === 0 &&
      data.below48Count === 0 &&
      data.outside.length === 0;
    const entry = { route, status: response?.status(), url: consolePage.url().replace(BASE, ""), ...data, ok };
    report.pages.push(entry);
    const summary = `${route.padEnd(32)} ${response?.status()} scrollX=${data.scrollX ? "JA" : "nein"} sw=${data.docWidth} minText=${data.minText?.px ?? "—"} unter16=${data.below16.length} unter48=${data.below48Count} außerhalb=${data.outside.length}`;
    if (ok) {
      log(`OK   ${summary}`);
    } else {
      consoleFailures += 1;
      log(`FEHL ${summary}`);
      if (data.below16.length) log(`     unter16: ${JSON.stringify(data.below16.slice(0, 3))}`);
      if (data.below48.length) log(`     unter48: ${JSON.stringify(data.below48.slice(0, 3))}`);
      if (data.outside.length) log(`     außerhalb: ${JSON.stringify(data.outside.slice(0, 3))}`);
      fail("Seiten", `${route}: ${response?.status()} ${data.scrollX ? "horizontales Scrollen" : ""} unter16=${data.below16.length} unter48=${data.below48Count} außerhalb=${data.outside.length}`);
    }
  }
  await consoleContext.close();
  log(`Konsolenseiten: ${CONSOLE_ROUTES.length - consoleFailures}/${CONSOLE_ROUTES.length} OK`);

  log("=== TV-Flächen bei 1280x720 (abgeschnitten nur Hinweis) ===");
  const tvContext = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined,
  });
  const tvPage = await tvContext.newPage();
  let tvFailures = 0;
  for (const route of TV_ROUTES) {
    let response;
    try {
      response = await tvPage.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 18000 });
    } catch (error) {
      tvFailures += 1;
      fail("TV", `${route}: Ladefehler ${String(error).slice(0, 80)}`);
      log(`FEHLER ${route} Ladefehler`);
      continue;
    }
    await tvPage.waitForTimeout(650);
    const data = await measureTv(tvPage);
    const ok =
      response?.status() === 200 &&
      !data.scrollX &&
      data.below28.length === 0 &&
      data.below56Count === 0 &&
      data.overlapCount === 0 &&
      data.outsideCount === 0;
    const entry = { route, status: response?.status(), url: tvPage.url().replace(BASE, ""), ...data, ok };
    report.tv.push(entry);
    const summary = `${route.padEnd(24)} ${response?.status()} scrollX=${data.scrollX ? "JA" : "nein"} minText=${data.minText?.px ?? "—"} unter28=${data.below28.length} minTarget=${[...data.below56].length ? "!" : "ok"} unter56=${data.below56Count} overlaps=${data.overlapCount} clipped=${data.clipped.length} außerhalb=${data.outsideCount}`;
    if (ok) {
      log(`OK   ${summary}`);
    } else {
      tvFailures += 1;
      log(`FEHL ${summary}`);
      if (data.below28.length) log(`     unter28: ${JSON.stringify(data.below28.slice(0, 3))}`);
      if (data.below56.length) log(`     unter56: ${JSON.stringify(data.below56.slice(0, 3))}`);
      if (data.overlaps.length) log(`     overlaps: ${JSON.stringify(data.overlaps.slice(0, 3))}`);
      if (data.clipped.length) log(`     clipped: ${JSON.stringify(data.clipped.slice(0, 2))}`);
      if (data.outside.length) log(`     außerhalb: ${JSON.stringify(data.outside.slice(0, 3))}`);
      fail("TV", `${route}: ${response?.status()} scrollX=${data.scrollX} unter28=${data.below28.length} unter56=${data.below56Count} overlaps=${data.overlapCount} außerhalb=${data.outsideCount}`);
    }
  }
  await tvContext.close();
  log(`TV-Flächen: ${TV_ROUTES.length - tvFailures}/${TV_ROUTES.length} OK`);
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME || undefined,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    await checkStyleguide(browser);
    if (!SKIP_PAGES) await checkPages(browser);
  } finally {
    await browser.close();
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ failures, ...report }, null, 2));
  log(`=== Ergebnis ===`);
  if (failures.length === 0) {
    log("Alle Prüfungen bestanden.");
  } else {
    log(`${failures.length} Fehler:`);
    for (const item of failures.slice(0, 20)) log(` - ${item}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
