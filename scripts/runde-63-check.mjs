#!/usr/bin/env node
/**
 * Runde 63 – TV-Flächen /tv und /tv/buehne als Big-Picture-Bühne.
 *
 * Prüft je Seite:
 * 1. Als gekoppelter TV 200 (Keks `hausboard_tv`, ohne Login), Leiste mit
 *    fünf Punkten, Karten im DOM, Fußleiste.
 * 2. Genau eine Karte .is-active, Skala 1,08, Messingrahmen, Hintergrund 0,22
 *    mit Kunst der aktiven Karte; Karten passen in die Reihe.
 * 3. Kein :has()/color-mix() im ausgelieferten CSS, keine Emojis, Farben nur
 *    #0b0d10/#c9a227/#f2efe9/#9aa3ad, Kontrast ab 4,5:1, Schrift ab 28 px,
 *    Ziele ab 56 px.
 * 4. Tastatur: Start auf Karte 1, 5 Schritte (Tab nativ, am Ende Pfeiltaste
 *    mit Umlauf), Rücklauf mit Umlauf, Enter öffnet die Karte.
 * 5. 1280 × 720 und 1920 × 1080: kein senkrechtes oder waagerechtes Scrollen,
 *    scrollH = innerH (Messwert im Bericht).
 * 6. Autocycle 45 s: Wechsel nach 45 s, Pause bei Tastendruck, dann wieder an.
 *    prefers-reduced-motion: kein Autocycle, keine Übergänge, keine Animation.
 * 7. Screenshots bei 1280 × 720 und 1920 × 1080 in screenshots/runde-63.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3012 TV_STATE=tmp/r32-tv-state.json \
 *     node scripts/runde-63-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "runde-63");
const AUTOCYCLE_MS = 45000;

const TABS = ["Heute", "Essen", "Haus", "TV", "Spiele"];
const SEITEN = [
  {
    key: "tv",
    pfad: "/tv",
    aktiv: "heute",
    bg: "/art/keyart/heute-v1.svg",
    karten: ["heute", "essen", "haus", "tv", "spiele"],
    enterZiel: "/tv/buehne",
  },
  {
    key: "tv-buehne",
    pfad: "/tv/buehne",
    aktiv: "heute",
    bg: "/art/keyart/heute-v1.svg",
    karten: ["heute", "essen", "haus", "tv", "spiele", "uebersicht"],
    enterZiel: "/tv",
  },
];

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  seiten: [],
  failures: [],
};
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 800));
};

function cookiesFromState(file) {
  if (!fs.existsSync(file)) return "";
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  return (state.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ");
}
const cookie = cookiesFromState(TV_STATE);

/* ---------- Messfunktion im Browser ---------------------------------------- */
const measure = () => {
  const root = document.querySelector("[data-bptv-root]");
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
  const contrastOnBg = (rgb) => {
    const a = lum(rgb);
    const b = lum([11, 13, 16]);
    const hi = Math.max(a, b);
    const lo = Math.min(a, b);
    return (hi + 0.05) / (lo + 0.05);
  };
  const visible = (el) => {
    if (el.closest(".bp__sr")) return false;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  if (!root) return { missing: true };

  const cards = [...root.querySelectorAll("[data-bp-card]")];
  const active = root.querySelector(".bp__card.is-active");
  const frame = active ? active.querySelector(".bp__frame") : null;
  const bg = root.querySelector("[data-bp-bg]");
  const bgImg = bg ? bg.querySelector("img") : null;
  const tabs = [...root.querySelectorAll(".bp__tabs a")];
  const current = root.querySelector(".bp__tabs a.is-current");
  const foot = root.querySelector("[data-bp-foot]");
  const rowlist = root.querySelector(".bp__rowlist");

  let minFont = 999;
  let minFontText = "";
  const colors = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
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
  }
  // Auch sichtbare Flächen ohne Text prüfen (Rahmen, Hintergründe).
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    colors.add(cs.borderTopColor);
    colors.add(cs.backgroundColor);
  }
  const rgbList = [...colors].map((c) => ({ raw: c, rgb: parseRGB(c) })).filter((c) => c.rgb.length >= 3);
  const badColors = rgbList
    .filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const blueish = rgbList
    .filter((c) => (c.rgb[3] ?? 1) > 0.05 && c.rgb[2] > c.rgb[0] + 24 && c.rgb[2] > c.rgb[1] + 24)
    .map((c) => c.raw);
  const textColors = [...seen].map((el) => getComputedStyle(el).color);
  const lowContrast = textColors.filter((c) => contrastOnBg(parseRGB(c)) < 4.5);

  const targets = [...root.querySelectorAll("a[href], button")].filter((el) => visible(el));
  const smallTargets = targets
    .map((el) => {
      const r = el.getBoundingClientRect();
      return {
        text: (el.textContent ?? "").trim().slice(0, 24) || el.getAttribute("data-bp-card") || "?",
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    })
    .filter((t) => t.w < 56 || t.h < 56);
  const minTarget = targets.reduce(
    (acc, el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.min(acc.w, Math.round(r.width)), h: Math.min(acc.h, Math.round(r.height)) };
    },
    { w: 9999, h: 9999 },
  );

  const transform = active ? getComputedStyle(active).transform : "none";
  const m = transform.match(/matrix\(([^)]+)\)/);
  const scale = m ? Number(m[1].split(",")[0]) : 1;
  const frameCS = frame ? getComputedStyle(frame) : null;
  const frameRGB = frameCS ? parseRGB(frameCS.borderTopColor) : [];
  const rootStyle = getComputedStyle(root);

  return {
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute("data-bp-card")),
    activeSlug: active ? active.getAttribute("data-bp-card") : null,
    activeCount: root.querySelectorAll(".bp__card.is-active").length,
    scale: Number(scale.toFixed(3)),
    frameBrass: frameRGB.length === 3 && frameRGB[0] === 201 && frameRGB[1] === 162 && frameRGB[2] === 39,
    frameShadow: frameCS ? frameCS.boxShadow : "",
    bgOpacity: bg ? getComputedStyle(bg).opacity : null,
    bgSrc: bgImg ? bgImg.getAttribute("src") : null,
    bgLoaded: bgImg ? bgImg.complete && bgImg.naturalWidth > 0 : false,
    bgWidth: bgImg ? bgImg.getBoundingClientRect().width : 0,
    bgHeight: bgImg ? bgImg.getBoundingClientRect().height : 0,
    tabs: tabs.map((a) => a.textContent.trim()),
    currentTab: current ? current.textContent.trim() : null,
    currentCount: root.querySelectorAll(".bp__tabs a.is-current").length,
    footText: foot ? foot.innerText.replace(/\s+/g, " ").trim() : null,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    badColors: [...new Set(badColors)].slice(0, 6),
    blueish: [...new Set(blueish)].slice(0, 6),
    lowContrast: [...new Set(lowContrast)].slice(0, 6),
    smallTargets,
    minTarget,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    autocycle: root.getAttribute("data-bptv-autocycle"),
    rootFont: parseFloat(rootStyle.fontSize),
    rootH: Math.round(root.getBoundingClientRect().height),
    rootScrollH: root.scrollHeight,
    rootClientH: root.clientHeight,
    rootScrollW: root.scrollWidth,
    rootClientW: root.clientWidth,
    rowScrollW: rowlist ? rowlist.scrollWidth : 0,
    rowClientW: rowlist ? rowlist.clientWidth : 0,
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollH: document.body.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
  };
};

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
    for (const link of Array.from(document.querySelectorAll('link[rel="stylesheet"]'))) {
      try {
        const r = await fetch(link.href);
        parts.push(await r.text());
      } catch {
        /* ignore */
      }
    }
    return parts.join("\n");
  });

async function oeffne(context, pfad) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const res = await page.goto(`${BASE}${pfad}`, { waitUntil: "domcontentloaded" });
  await page
    .waitForFunction(
      () => {
        const root = document.querySelector("[data-bptv-root]");
        if (!root) return false;
        const bg = root.querySelector("[data-bp-bg]");
        if (!bg || getComputedStyle(bg).opacity !== "0.22") return false;
        return [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0);
      },
      null,
      { timeout: 15000 },
    )
    .catch(() => {});
  await page.waitForTimeout(500);
  return { page, res, errors };
}

const aktiverSlug = (page) =>
  page.evaluate(() => ({
    root: document.querySelector("[data-bptv-root]")?.getAttribute("data-bptv-active") ?? null,
    slug: document.activeElement?.getAttribute?.("data-bp-card") ?? null,
    cls: document.activeElement?.className ?? "",
    markiert: document.querySelector(".bptv .bp__card.is-active")?.getAttribute("data-bp-card") ?? null,
  }));

fs.mkdirSync(OUT, { recursive: true });
try {
  const browser = await chromium.launch({ headless: true });
  const storageState = fs.existsSync(TV_STATE) ? TV_STATE : undefined;

  for (const seite of SEITEN) {
    const eintrag = { key: seite.key, pfad: seite.pfad, ok: true, browser: {}, breiten: [] };

    // 1. Serverantwort als gekoppelter TV (ohne Login)
    const res = await fetch(`${BASE}${seite.pfad}`, {
      redirect: "manual",
      headers: cookie ? { cookie } : {},
      cache: "no-store",
    });
    const body = await res.text();
    const serverChecks = {
      status200: res.status === 200,
      leiste: TABS.every((b) => body.includes(`>${b}</a>`)),
      karten: seite.karten.every((slug) => body.includes(`data-bp-card="${slug}"`)),
      buehne: body.includes("data-bptv-root") && body.includes("data-bp-foot"),
    };
    for (const [k, ok] of Object.entries(serverChecks)) {
      if (!ok) {
        eintrag.ok = false;
        fail(`server-${seite.key}-${k}`, { status: res.status });
      }
    }
    eintrag.server = { status: res.status, checks: serverChecks };

    // 2. Bühne bei 1280 × 720
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState,
      deviceScaleFactor: 1,
    });
    const { page, res: pageRes, errors } = await oeffne(ctx, seite.pfad);
    const m = await page.evaluate(measure);
    const checks = {
      status200: pageRes?.status() === 200 && page.url().replace(BASE, "") === seite.pfad,
      karten: !m.missing && m.cardCount === seite.karten.length && seite.karten.every((s, i) => m.slugs[i] === s),
      einFokus: m.activeCount === 1 && m.activeSlug === seite.aktiv,
      wachstum108: Math.abs(m.scale - 1.08) <= 0.005,
      messingrahmen: m.frameBrass || /rgb\(201,\s*162,\s*39\)/.test(m.frameShadow),
      hintergrund022: m.bgOpacity === "0.22",
      hintergrundKunst: m.bgLoaded && m.bgSrc === seite.bg,
      hintergrundVoll: m.bgWidth >= m.innerW - 2 && m.bgHeight >= m.innerH - 2,
      leiste: m.tabs.length === 5 && TABS.every((t, i) => m.tabs[i] === t) && m.currentTab === "Heute" && m.currentCount === 1,
      fussleiste: !!m.footText && m.footText.includes("wählen") && m.footText.includes("öffnen"),
      keineEmojis: !m.hasEmoji,
      farben: m.badColors.length === 0 && m.blueish.length === 0,
      kontrast: m.lowContrast.length === 0,
      schrift28: m.minFont >= 28 && m.rootFont >= 28,
      ziele56: m.smallTargets.length === 0,
      autocycleAn: m.autocycle === "on",
      keinSenkrecht: m.docScrollH <= m.innerH + 1 && m.docScrollH === m.innerH && m.rootScrollH <= m.rootClientH + 1,
      keinWaagerecht: m.docScrollW <= m.innerW + 1 && m.rootScrollW <= m.rootClientW + 1 && m.rowScrollW <= m.rowClientW + 1,
      kartenPassen: m.rootH === m.innerH,
    };
    for (const [k, ok] of Object.entries(checks)) {
      if (!ok) {
        eintrag.ok = false;
        fail(`${seite.key}-${k}`, { key: k, ...m, slugs: (m.slugs ?? []).join(",") });
      }
    }
    eintrag.browser = {
      checks,
      karten: m.cardCount,
      aktiv: m.activeSlug,
      skala: m.scale,
      rahmen: m.frameBrass,
      bg: m.bgOpacity,
      bgBild: m.bgSrc,
      bgGroesse: `${Math.round(m.bgWidth)}x${Math.round(m.bgHeight)}`,
      current: m.currentTab,
      tabs: m.tabs,
      minSchrift: m.minFont,
      minZiel: m.minTarget,
      scroll: `doc ${m.docScrollW}x${m.docScrollH} / view ${m.innerW}x${m.innerH} · wurzel ${m.rootScrollW}x${m.rootScrollH} / ${m.rootClientW}x${m.rootClientH} · reihe ${m.rowScrollW}/${m.rowClientW}`,
    };

    // 3. CSS ohne :has() und color-mix()
    const css = await cssText(page);
    const cssHas = /:has\(/.test(css);
    const cssMix = /color-mix\(/.test(css);
    if (cssHas) {
      eintrag.ok = false;
      fail(`${seite.key}-css-has`, { length: css.length });
    }
    if (cssMix) {
      eintrag.ok = false;
      fail(`${seite.key}-css-color-mix`, { length: css.length });
    }
    eintrag.css = { length: css.length, has: cssHas, colorMix: cssMix };

    // 4. Tastatur: 5 Schritte (Tab nativ, am Ende Pfeiltaste mit Umlauf)
    const start = await aktiverSlug(page);
    if (start.slug !== seite.karten[0] || !String(start.cls).includes("is-active") || start.markiert !== seite.karten[0]) {
      eintrag.ok = false;
      fail(`${seite.key}-tastatur-start`, start);
    }
    const schritte = [];
    for (let step = 1; step <= 5; step++) {
      const useTab = step < seite.karten.length;
      await page.keyboard.press(useTab ? "Tab" : "ArrowRight");
      await page.waitForTimeout(80);
      const s = await aktiverSlug(page);
      const expected = seite.karten[step % seite.karten.length];
      schritte.push({ step, taste: useTab ? "Tab" : "ArrowRight", expected, got: s.slug });
      if (s.slug !== expected || !String(s.cls).includes("is-active") || s.markiert !== expected || s.root !== expected) {
        eintrag.ok = false;
        fail(`${seite.key}-tastatur-${step}`, { expected, s });
      }
    }
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(80);
    const zurueck = await aktiverSlug(page);
    const erwartetZurueck = seite.karten[4 % seite.karten.length];
    if (zurueck.slug !== erwartetZurueck || zurueck.markiert !== erwartetZurueck) {
      eintrag.ok = false;
      fail(`${seite.key}-tastatur-umlauf`, { erwartet: erwartetZurueck, zurueck });
    }
    eintrag.tastatur = {
      start: start.slug,
      schritte: schritte.map((s) => `${s.taste}:${s.got}`),
      umlaufZurueck: zurueck.slug,
    };

    // 5. Enter öffnet die Karte (frisch geladen, Karte 1 hat den Fokus)
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForTimeout(450);
    await page.keyboard.press("Enter");
    let enterOk = false;
    try {
      await page.waitForURL((u) => u.pathname === seite.enterZiel, { timeout: 8000 });
      enterOk = page.url().replace(BASE, "") === seite.enterZiel;
    } catch {
      enterOk = false;
    }
    if (!enterOk) {
      eintrag.ok = false;
      fail(`${seite.key}-enter`, { erwartet: seite.enterZiel, jetzt: page.url() });
    }
    eintrag.enter = { ziel: seite.enterZiel, ok: enterOk };

    // 6. Screenshot 1280 × 720 im Ausgangszustand (Karte 1 aktiv)
    await page.goto(`${BASE}${seite.pfad}`, { waitUntil: "domcontentloaded" });
    await page
      .waitForFunction(
        () => {
          const root = document.querySelector("[data-bptv-root]");
          return !!root && [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0);
        },
        null,
        { timeout: 15000 },
      )
      .catch(() => {});
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `${seite.key}-1280x720.png`) });
    if (errors.length) {
      eintrag.ok = false;
      fail(`${seite.key}-pageerror`, errors);
    }
    await ctx.close();

    // 7. 1920 × 1080: Maße, kein Scrollen, Screenshot
    const c2 = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState,
      deviceScaleFactor: 1,
    });
    const { page: p2 } = await oeffne(c2, seite.pfad);
    const m2 = await p2.evaluate(measure);
    const checks2 = {
      keinSenkrecht: m2.docScrollH === m2.innerH && m2.rootScrollH <= m2.rootClientH + 1,
      keinWaagerecht: m2.docScrollW <= m2.innerW + 1 && m2.rowScrollW <= m2.rowClientW + 1,
      schrift28: m2.minFont >= 28,
      ziele56: m2.smallTargets.length === 0,
      farben: m2.badColors.length === 0 && m2.blueish.length === 0,
      kontrast: m2.lowContrast.length === 0,
    };
    for (const [k, ok] of Object.entries(checks2)) {
      if (!ok) {
        eintrag.ok = false;
        fail(`${seite.key}-1920-${k}`, { key: k, ...m2, slugs: (m2.slugs ?? []).join(",") });
      }
    }
    eintrag.breiten.push({
      breite: 1920,
      scrollW: m2.docScrollW,
      innerW: m2.innerW,
      scrollH: m2.docScrollH,
      innerH: m2.innerH,
      rootScrollH: m2.rootScrollH,
      rootClientH: m2.rootClientH,
      rowScrollW: m2.rowScrollW,
      rowClientW: m2.rowClientW,
      minSchrift: m2.minFont,
      minZiel: m2.minTarget,
    });
    await p2.screenshot({ path: path.join(OUT, `${seite.key}-1920x1080.png`) });

    // 8. Reduzierte Bewegung: kein Autocycle (Uhr vorgestellt), keine Übergänge
    await p2.emulateMedia({ reducedMotion: "reduce" });
    await p2.reload({ waitUntil: "domcontentloaded" });
    await p2.waitForSelector(".bptv .bp__card.is-active");
    await p2.waitForTimeout(400);
    const rmStart = await aktiverSlug(p2);
    const rmCss = await p2.evaluate(() => {
      const card = document.querySelector(".bptv .bp__card.is-active");
      const bg = document.querySelector(".bptv [data-bp-bg]");
      const root = document.querySelector("[data-bptv-root]");
      return {
        transitionDuration: card ? getComputedStyle(card).transitionDuration : null,
        bgAnimation: bg ? getComputedStyle(bg).animationName : null,
        bgOpacity: bg ? getComputedStyle(bg).opacity : null,
        autocycle: root ? root.getAttribute("data-bptv-autocycle") : null,
      };
    });
    await p2.waitForTimeout(2000);
    const rmNach = await aktiverSlug(p2);
    // Mit vorgestellter Uhr: 60 s weiter, die Karte darf nicht wandern.
    eintrag.reduzierteBewegung = { ...rmCss, start: rmStart.slug, nach2s: rmNach.slug };
    const rmOk =
      rmCss.autocycle === "off" &&
      rmCss.transitionDuration === "0s" &&
      rmCss.bgAnimation === "none" &&
      rmCss.bgOpacity === "0.22" &&
      rmNach.slug === rmStart.slug;
    if (!rmOk) {
      eintrag.ok = false;
      fail(`${seite.key}-reduzierte-bewegung`, eintrag.reduzierteBewegung);
    }
    await c2.close();

    // Uhr-Variante: 120 s in reduzierter Bewegung, kein Wechsel
    const c3 = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const p3 = await c3.newPage();
    await p3.clock.install();
    await p3.goto(`${BASE}${seite.pfad}`, { waitUntil: "domcontentloaded" });
    await p3.waitForSelector(".bptv .bp__card.is-active");
    await p3.clock.fastForward(120000);
    const rmUhr = await aktiverSlug(p3);
    if (rmUhr.slug !== seite.karten[0] || rmUhr.markiert !== seite.karten[0]) {
      eintrag.ok = false;
      fail(`${seite.key}-reduziert-uhr`, rmUhr);
    }
    eintrag.reduzierteBewegung.uhr120s = rmUhr.slug;
    await c3.close();

    report.seiten.push(eintrag);
    console.log(
      `${seite.key} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `karten=${eintrag.browser.karten} aktiv=${eintrag.browser.aktiv} skala=${eintrag.browser.skala} bg=${eintrag.browser.bg}`,
      `schrift=${eintrag.browser.minSchrift} ziel=${eintrag.browser.minZiel.w}x${eintrag.browser.minZiel.h}`,
      `tastatur=${eintrag.tastatur.schritte.join(" ")} zurueck=${eintrag.tastatur.umlaufZurueck}`,
      `enter=${eintrag.enter.ok} scroll=${eintrag.browser.scroll}`,
    );
  }

  /* ---------- Autocycle 45 s und Pause bei Tastendruck -------------------- */
  eintragAuto: for (const seite of SEITEN) {
    const eintrag = report.seiten.find((s) => s.key === seite.key);
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState,
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE}${seite.pfad}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".bptv .bp__card.is-active");
    await page.waitForTimeout(300);
    const startSlug = seite.karten[0];

    // Bis kurz vor 45 s ruhig, danach rückt die Karte weiter.
    const t0 = Date.now();
    await page.waitForFunction(
      (prev) => document.querySelector(".bptv .bp__card.is-active")?.getAttribute("data-bp-card") !== prev,
      startSlug,
      { timeout: AUTOCYCLE_MS + 12000, polling: 100 },
    );
    const wechselMs = Date.now() - t0;
    const nachWechsel = await aktiverSlug(page);
    const erwartet1 = seite.karten[1 % seite.karten.length];
    const autoOk =
      wechselMs >= AUTOCYCLE_MS - 1000 &&
      wechselMs <= AUTOCYCLE_MS + 4000 &&
      nachWechsel.slug === erwartet1 &&
      nachWechsel.markiert === erwartet1 &&
      nachWechsel.root === erwartet1;
    if (!autoOk) {
      eintrag.ok = false;
      fail(`${seite.key}-autocycle`, { wechselMs, nachWechsel, erwartet: erwartet1 });
    }

    // Pause bei Tastendruck: Pfeil rechts wechselt sofort; danach bleibt die
    // Karte mindestens 10 s stehen und der nächste Wechsel kommt erst nach
    // 45 s ab der Taste.
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(120);
    const tTaste = Date.now();
    const nachTaste = await aktiverSlug(page);
    const erwartet2 = seite.karten[2 % seite.karten.length];
    await page.waitForTimeout(10000);
    const nach10s = await aktiverSlug(page);
    let pauseOk = nachTaste.slug === erwartet2 && nach10s.slug === erwartet2 && nach10s.markiert === erwartet2;
    await page.waitForFunction(
      (prev) => document.querySelector(".bptv .bp__card.is-active")?.getAttribute("data-bp-card") !== prev,
      erwartet2,
      { timeout: AUTOCYCLE_MS - 8000, polling: 100 },
    );
    const wiederMs = Date.now() - tTaste;
    const nachWieder = await aktiverSlug(page);
    const erwartet3 = seite.karten[3 % seite.karten.length];
    pauseOk =
      pauseOk &&
      wiederMs >= AUTOCYCLE_MS - 1000 &&
      wiederMs <= AUTOCYCLE_MS + 4000 &&
      nachWieder.slug === erwartet3;
    if (!pauseOk) {
      eintrag.ok = false;
      fail(`${seite.key}-pause`, { nachTaste, nach10s, wiederMs, nachWieder, erwartet2, erwartet3 });
    }
    eintrag.autocycle = {
      ms: AUTOCYCLE_MS,
      ersterWechselMs: wechselMs,
      nachErstemWechsel: nachWechsel.slug,
      taste: nachTaste.slug,
      nach10s: nach10s.slug,
      weiterMs: wiederMs,
      danach: nachWieder.slug,
      ok: autoOk && pauseOk,
    };
    await ctx.close();
    console.log(
      `${seite.key} autocycle=${autoOk ? "ok" : "FEHLER"} wechsel=${wechselMs}ms -> ${nachWechsel.slug}`,
      `pause=${pauseOk ? "ok" : "FEHLER"} taste=${nachTaste.slug} nach10s=${nach10s.slug} weiter=${wiederMs}ms -> ${nachWieder.slug}`,
    );
  }

  await browser.close();
} catch (error) {
  fail("browser", String(error));
}

const summary = {
  ...report,
  seitenOk: report.seiten.filter((s) => s.ok).map((s) => s.key),
  ok: report.failures.length === 0 && report.seiten.length === SEITEN.length,
};
fs.writeFileSync(path.join(ROOT, "tmp", "r63-check.json"), JSON.stringify(summary, null, 2));
console.log(
  JSON.stringify(
    {
      ok: summary.ok,
      failures: summary.failures.map((f) => f.key),
      seiten: report.seiten.map((s) => ({ key: s.key, ok: s.ok })),
    },
    null,
    2,
  ),
);
if (!summary.ok) process.exit(1);
