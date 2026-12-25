#!/usr/bin/env node
/**
 * TV-Startbildschirm /tv (Hauptmenü, eine Reihe, ein Fokus).
 *
 * Prüft bei 1920 × 1080 und 1280 × 720:
 * 1. /tv antwortet 200, zeigt genau eine Reihe mit fünf Karten, keine Reiterleiste.
 * 2. Kein senkrechtes oder waagerechtes Scrollen, nichts wird angeschnitten.
 * 3. Schrift ab 28 px, Ziele ab 56 px, Farben nur #0b0d10/#c9a227/#f2efe9/#9aa3ad,
 *    kein Blau, Kontrast ab 4,5:1, keine Emojis.
 * 4. Genau ein Fokus: die aktive Karte ist deutlich breiter und heller als
 *    die übrigen, mit Messingkante und Messing-Titel, ohne Leuchtschein.
 * 5. Pfeiltasten laufen durch alle Karten (rechts/links mit Umlauf, oben/unten),
 *    OK/Enter öffnet die jeweilige Seite.
 * 6. Screenshots und Messwerte in screenshots/tv-start.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3017 TV_STATE=tmp/tvstart-state.json \
 *     node scripts/runde-tv-start-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "tmp/tvstart-state.json";
const OUT = path.join(process.cwd(), "screenshots", "tv-start");

const SEITE = {
  pfad: "/tv",
  karten: [
    { slug: "heute", titel: "Heute", hinweis: "Übersicht", ziel: "/tv/buehne" },
    { slug: "essen", titel: "Essen", hinweis: "Was es gibt", ziel: "/tv/essen" },
    { slug: "haus", titel: "Haus", hinweis: "Was ansteht", ziel: "/tv/haus" },
    { slug: "tv", titel: "TV", hinweis: "Steuern", ziel: "/tv/uebersicht" },
    { slug: "spiele", titel: "Spiele", hinweis: "Runde läuft", ziel: "/tv/spiele" },
  ],
};

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};

const measure = () => {
  const root = document.querySelector("[data-tvs-root]");
  if (!root) return { missing: true, text: document.body.innerText.slice(0, 200) };
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const palette = [
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
  ];
  const inPalette = (rgb) =>
    rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  const lum = (rgb) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const contrast = (rgb) => {
    const a = lum(rgb);
    const b = lum([11, 13, 16]);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) };
  };

  const cards = [...root.querySelectorAll("[data-tvs-card]")];
  const active = root.querySelector(".tvs__card.is-active");
  const activeFrame = active?.querySelector(".tvs__frame");
  const activeFc = activeFrame ? getComputedStyle(activeFrame) : null;
  const activeCardCs = active ? getComputedStyle(active) : null;
  const activeImg = active?.querySelector(".tvs__img");
  const other = cards.find((c) => c !== active);
  const otherImg = other?.querySelector(".tvs__img");

  let minFont = 999;
  let minFontText = "";
  const colors = new Set();
  const textInfo = [];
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
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
    colors.add(cs.color);
    textInfo.push({ text: text.slice(0, 24), px: size, color: cs.color, contrast: Number(contrast(parseRGB(cs.color)).toFixed(2)) });
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    colors.add(cs.borderTopColor);
    colors.add(cs.backgroundColor);
  }
  const rgbList = [...colors].map((c) => ({ raw: c, rgb: parseRGB(c) })).filter((c) => c.rgb.length >= 3);
  const badColors = rgbList.filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb)).map((c) => c.raw);
  const blueish = rgbList
    .filter((c) => (c.rgb[3] ?? 1) > 0.05 && c.rgb[2] > c.rgb[0] + 24 && c.rgb[2] > c.rgb[1] + 24)
    .map((c) => c.raw);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);

  const targets = [...root.querySelectorAll("a[href], button")].filter(visible);
  const targetRects = targets.map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 24), ...rect(el) }));
  const smallTargets = targetRects.filter((t) => t.w < 56 || t.h < 56);
  const minTarget = targetRects.reduce(
    (acc, t) => ({ w: Math.min(acc.w, t.w), h: Math.min(acc.h, t.h) }),
    { w: 9999, h: 9999 },
  );

  // Alles Sichtbare muss innerhalb des Schirms liegen, mit Sicherheitsrand.
  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    // Der dekorative Hintergrund wird vom Scrim bewusst beschnitten.
    if (el.closest(".tvs__backdrop")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }
  const stage = root.querySelector(".tvs__stage");
  const stageR = stage ? rect(stage) : null;
  const stageOverflow = [];
  if (stage) {
    for (const el of stage.querySelectorAll("*")) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.top < stageR.y - 0.5 || r.bottom > stageR.b - 0.5 || r.left < stageR.x - 0.5 || r.right > stageR.r - 0.5) {
        stageOverflow.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
      }
    }
  }

  // Labelbreite: kein Text darf breiter sein als seine Karte (kein Abschneiden).
  const clippedText = [];
  for (const c of cards) {
    const cr = c.getBoundingClientRect();
    for (const t of c.querySelectorAll(".tvs__title, .tvs__hint")) {
      const tr = t.getBoundingClientRect();
      if (tr.right > cr.right + 0.5 || tr.left < cr.left - 0.5 || t.scrollWidth > Math.ceil(tr.width) + 1) {
        clippedText.push({ text: t.textContent, card: Math.round(cr.width), textW: Math.round(tr.width), scrollW: t.scrollWidth });
      }
    }
  }

  const rows = [...root.querySelectorAll(".tvs__row")];
  const rowRects = rows.map(rect);
  const activeR = active ? rect(active) : null;
  const activeFrameR = activeFrame ? rect(activeFrame) : null;
  const inactive = cards.filter((c) => c !== active);
  const inactiveFrame = inactive[0]?.querySelector(".tvs__frame");
  const activeLabel = active?.querySelector(".tvs__label");
  const values = {
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute("data-tvs-card")),
    titles: cards.map((c) => c.querySelector(".tvs__title")?.textContent),
    activeSlug: active ? active.getAttribute("data-tvs-card") : null,
    activeCount: root.querySelectorAll(".tvs__card.is-active").length,
    rowCount: rows.length,
    tabs: root.querySelectorAll(".bp__tabs, .tvs__tabs, nav a").length,
    kbd: root.querySelectorAll("kbd").length,
    focused: document.activeElement?.getAttribute?.("data-tvs-card") ?? null,
    activeWidth: activeR?.w ?? null,
    inactiveWidth: inactive[0] ? Math.round(inactive[0].getBoundingClientRect().width) : null,
    activeFrameH: activeFrameR?.h ?? null,
    inactiveFrameH: inactiveFrame ? Math.round(inactiveFrame.getBoundingClientRect().height) : null,
    activeTitlePx: active ? parseFloat(getComputedStyle(active.querySelector(".tvs__title")).fontSize) : null,
    inactiveTitlePx: inactive[0] ? parseFloat(getComputedStyle(inactive[0].querySelector(".tvs__title")).fontSize) : null,
    activeTitleColor: active ? getComputedStyle(active.querySelector(".tvs__title")).color : null,
    activeFrameBorder: activeFc ? activeFc.borderTopColor : null,
    activeFrameBorderW: activeFc ? activeFc.borderTopWidth : null,
    outline: activeCardCs ? activeCardCs.outlineStyle + " " + activeCardCs.outlineWidth : null,
    outlineOffset: activeCardCs ? activeCardCs.outlineOffset : null,
    boxShadow: activeCardCs ? activeCardCs.boxShadow : null,
    activeImgFilter: activeImg ? getComputedStyle(activeImg).filter : null,
    inactiveImgFilter: otherImg ? getComputedStyle(otherImg).filter : null,
    bgOpacity: (() => {
      const bg = root.querySelector("[data-tvs-bg]");
      return bg ? getComputedStyle(bg).opacity : null;
    })(),
    bgSrc: root.querySelector("[data-tvs-bg] img")?.getAttribute("src") ?? null,
    bgFilter: (() => {
      const img = root.querySelector("[data-tvs-bg] img");
      return img ? getComputedStyle(img).filter : null;
    })(),
    footText: root.querySelector("[data-tvs-foot]")?.innerText.replace(/\s+/g, " ").trim() ?? null,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    textInfo,
    badColors: [...new Set(badColors)].slice(0, 6),
    blueish: [...new Set(blueish)].slice(0, 6),
    lowContrast,
    smallTargets,
    minTarget,
    cut,
    stageOverflow,
    clippedText,
    rows: rowRects,
    cards: cards.map(rect),
    activeRect: activeR,
    activeLabelRect: activeLabel ? rect(activeLabel) : null,
    stage: stageR,
    foot: (() => {
      const f = root.querySelector("[data-tvs-foot]");
      return f ? rect(f) : null;
    })(),
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollW: document.body.scrollWidth,
    bodyScrollH: document.body.scrollHeight,
    rootScrollW: root.scrollWidth,
    rootScrollH: root.scrollHeight,
    rootClientW: root.clientWidth,
    rootClientH: root.clientHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
  };
  return values;
};

async function oeffne(context) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const res = await page.goto(`${BASE}${SEITE.pfad}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-tvs-root]", { timeout: 30000 });
  await page
    .waitForFunction(
      () => {
        const root = document.querySelector("[data-tvs-root]");
        return !!root && [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0);
      },
      null,
      { timeout: 20000 },
    )
    .catch(() => {});
  await page
    .waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvs-card"), null, { timeout: 10000 })
    .catch(() => {});
  await page.waitForTimeout(500);
  return { page, res, errors };
}

const cssText = async (page) =>
  page.evaluate(async () => {
    const parts = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        if (sheet.ownerNode && sheet.ownerNode.textContent) parts.push(sheet.ownerNode.textContent);
      } catch {
        /* ignore */
      }
    }
    return parts.join("\n");
  });

fs.mkdirSync(OUT, { recursive: true });
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };

try {
  const storageState = fs.existsSync(TV_STATE) ? TV_STATE : undefined;

  for (const [breite, hoehe] of [
    [1920, 1080],
    [1280, 720],
  ]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, checks: {}, werte: null, tastatur: null, enter: [] };
    const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    const { page, res, errors } = await oeffne(ctx);
    const m = await page.evaluate(measure);
    if (m.missing) {
      fail(`${breite}-fehlt`, m);
      await ctx.close();
      continue;
    }
    const check = {
      status200: res?.status() === 200 && page.url().replace(BASE, "") === SEITE.pfad,
      eineReihe: m.rowCount === 1 && m.cardCount === 5,
      kartenReihenfolge: SEITE.karten.every((k, i) => m.slugs[i] === k.slug && m.titles[i] === k.titel),
      keineReiter: m.tabs === 0,
      keineTastenkuerzel: m.kbd === 0 && !/Enter|←|→/.test(m.footText ?? ""),
      einFokus: m.activeCount === 1 && m.activeSlug === "heute" && m.focused === "heute",
      aktiveGroesser: m.activeWidth >= m.inactiveWidth * 1.4 && m.activeFrameH >= m.inactiveFrameH * 1.4,
      fokusMessing: m.activeFrameBorder === "rgb(201, 162, 39)" && m.activeTitleColor === "rgb(201, 162, 39)",
      fokusDeutlich: m.activeTitlePx >= 36 && m.activeImgFilter !== m.inactiveImgFilter,
      keinLeuchtrahmen: m.boxShadow === "none" && m.outline === "none 3px",
      hintergrundRuhig: m.bgOpacity === "0.16" && /saturate\(0\.55\)/.test(m.bgFilter ?? ""),
      fußHinweisFernbedienung: /Pfeiltasten/.test(m.footText ?? "") && /OK/.test(m.footText ?? ""),
      keineEmojis: !m.hasEmoji,
      farben: m.badColors.length === 0 && m.blueish.length === 0,
      kontrast: m.lowContrast.length === 0,
      schrift28: m.minFont >= 28,
      ziele56: m.smallTargets.length === 0,
      nichtsAngeschnitten: m.cut.length === 0 && m.stageOverflow.length === 0 && m.clippedText.length === 0,
      keinScrollen: m.docScrollW <= m.innerW && m.docScrollH <= m.innerH && m.rootScrollW <= m.rootClientW && m.rootScrollH <= m.rootClientH && m.bodyScrollH <= m.innerH,
    };
    for (const [k, ok] of Object.entries(check)) {
      if (!ok) {
        eintrag.ok = false;
        fail(`${breite}-${k}`, { key: k, m: { ...m, textInfo: undefined } });
      }
    }
    eintrag.checks = check;
    eintrag.werte = {
      karten: m.cards,
      aktiveKarte: m.activeRect,
      aktiveBreite: m.activeWidth,
      inaktiveBreite: m.inactiveWidth,
      aktiveBildHoehe: m.activeFrameH,
      inaktiveBildHoehe: m.inactiveFrameH,
      aktiverTitelPx: m.activeTitlePx,
      inaktiverTitelPx: m.inactiveTitlePx,
      minSchrift: m.minFont,
      minSchriftText: m.minFontText,
      minZiel: m.minTarget,
      kontrastMin: Math.min(...m.textInfo.map((t) => t.contrast)),
      farben: { badColors: m.badColors, blueish: m.blueish },
      scroll: `doc ${m.docScrollW}x${m.docScrollH} / view ${m.innerW}x${m.innerH} · wurzel ${m.rootScrollW}x${m.rootScrollH} / ${m.rootClientW}x${m.rootClientH}`,
      hintergrund: { opacity: m.bgOpacity, filter: m.bgFilter, src: m.bgSrc },
      fokus: { outline: m.outline, offset: m.outlineOffset, shadow: m.boxShadow, rahmen: m.activeFrameBorder + " " + m.activeFrameBorderW, titelFarbe: m.activeTitleColor, titelPx: m.activeTitlePx },
      sichtRand: { stage: m.stage, aktiveKarte: m.activeRect, label: m.activeLabelRect, fuss: m.foot },
    };

    // Screenshots: Karte 1 und eine mittlere Karte aktiv.
    await page.screenshot({ path: path.join(OUT, `tv-start-${breite}x${hoehe}-heute.png`) });
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, `tv-start-${breite}x${hoehe}-haus.png`) });

    // Pfeiltasten: durch alle Karten, mit Umlauf.
    const fokus = () => page.evaluate(() => ({
      slug: document.activeElement?.getAttribute?.("data-tvs-card") ?? null,
      aktiv: document.querySelector(".tvs__card.is-active")?.getAttribute("data-tvs-card") ?? null,
      markiert: document.querySelector(".tvs__item.is-active .tvs__card")?.getAttribute("data-tvs-card") ?? null,
    }));
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvs-root]");
    await page.waitForTimeout(500);
    const schritte = [];
    for (let i = 1; i <= 5; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(80);
      const s = await fokus();
      const erwartet = SEITE.karten[i % SEITE.karten.length].slug;
      schritte.push({ taste: "ArrowRight", erwartet, ist: s.slug, ok: s.slug === erwartet && s.aktiv === erwartet && s.markiert === erwartet });
    }
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(80);
    const zurueck = await fokus();
    const zurueckOk = zurueck.slug === SEITE.karten[4].slug && zurueck.aktiv === SEITE.karten[4].slug;
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(80);
    const hoch = await fokus();
    const hochOk = hoch.slug === SEITE.karten[3].slug && hoch.aktiv === SEITE.karten[3].slug;
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(80);
    const runter = await fokus();
    const runterOk = runter.slug === SEITE.karten[4].slug;
    const tastaturOk = schritte.every((s) => s.ok) && zurueckOk && hochOk && runterOk;
    eintrag.tastatur = { schritte: schritte.map((s) => `${s.taste}->${s.ist}${s.ok ? "" : "!"}`), linksZurueck: zurueck.slug, hoch: hoch.slug, runter: runter.slug, ok: tastaturOk };
    if (!tastaturOk) {
      eintrag.ok = false;
      fail(`${breite}-tastatur`, eintrag.tastatur);
    }

    // CSS: kein :has(), kein color-mix().
    const css = await cssText(page);
    const cssHas = /:has\(/.test(css);
    const cssMix = /color-mix\(/.test(css);
    if (cssHas || cssMix) {
      eintrag.ok = false;
      fail(`${breite}-css`, { cssHas, cssMix });
    }
    eintrag.css = { has: cssHas, colorMix: cssMix };

    if (errors.length) {
      eintrag.ok = false;
      fail(`${breite}-pageerror`, errors);
    }
    await ctx.close();
    await browser.close().catch(() => {});

    // OK/Enter öffnet jede Karte (eigener Browser und Kontext je Karte,
    // damit ein Absturz der Zielseite die übrigen Prüfungen nicht beendet).
    if (breite === 1280) {
      for (let i = 0; i < SEITE.karten.length; i++) {
        const k = SEITE.karten[i];
        const eb = await chromium.launch(LAUNCH);
        const c = await eb.newContext({ viewport: { width: 1280, height: 720 }, storageState, deviceScaleFactor: 1 });
        let ist = "";
        let ok = false;
        try {
          const { page: p } = await oeffne(c);
          for (let n = 0; n < i; n++) {
            await p.keyboard.press("ArrowRight");
            await p.waitForTimeout(100);
          }
          await p.waitForTimeout(120);
          await p.keyboard.press("Enter");
          await p.waitForURL((u) => u.pathname === k.ziel, { timeout: 15000 });
          ist = new URL(p.url()).pathname;
          ok = ist === k.ziel;
        } catch {
          ok = false;
        }
        eintrag.enter.push({ karte: k.slug, ziel: k.ziel, ist, ok });
        if (!ok) {
          eintrag.ok = false;
          fail(`enter-${k.slug}`, { ziel: k.ziel, ist });
        }
        await eb.close().catch(() => {});
      }
    }

    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `karten=${m.cardCount} reihen=${m.rowCount} aktiv=${m.activeSlug} breite=${m.activeWidth}/${m.inactiveWidth}`,
      `schrift=${m.minFont} ziel=${m.minTarget.w}x${m.minTarget.h}`,
      `tastatur=${tastaturOk ? "ok" : "FEHLER"} scroll=${m.docScrollW}x${m.docScrollH}/${m.innerW}x${m.innerH}`,
    );
  }

} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key), enter: report.breiten[report.breiten.length - 1]?.enter }, null, 2));
if (!report.ok) process.exit(1);
