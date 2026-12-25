#!/usr/bin/env node
/**
 * Handy-Seiten Tag (/tag), Essen (/essen), Haus (/haus) im Aufbau des neuen
 * Handy-Starts: prüft bei 390 × 844 und 360 × 800 je Seite Schrift ab 16 px,
 * Ziele ab 44 px, Kontrast ab 4,5:1, nur die vier Palettefarben, kein
 * horizontales oder vertikales Scrollen, keine angeschnittenen Texte, keine
 * Emojis und keine Tastenhinweise. Dazu die Kette Start → Tag → Essen → Haus
 * mit „Zurück“/„Start“ sowie prefers-reduced-motion. Legt Screenshots und
 * Messwerte unter screenshots/handy-seiten ab.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const STATE = process.env.HANDY_STATE ?? "/tmp/handy-state.json";
const CODE = process.env.HANDY_CODE ?? "00222";
const OUT = path.join(process.cwd(), "screenshots", "handy-seiten");
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const PALETTE = [
  [11, 13, 16],
  [201, 162, 39],
  [242, 239, 233],
  [154, 163, 173],
];
const inPalette = (rgb) => rgb.length >= 3 && PALETTE.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);

const SEITEN = {
  start: { pfad: "/", root: "[data-hstart]", titel: "Heute" },
  tag: { pfad: "/tag", root: "[data-hpage='tag']", titel: "Dein Tag" },
  essen: { pfad: "/essen", root: "[data-hpage='essen']", titel: "Essen" },
  haus: { pfad: "/haus", root: "[data-hpage='haus']", titel: "Haus" },
};

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 800));
};
fs.mkdirSync(OUT, { recursive: true });

async function loginIfNeeded(browser) {
  if (fs.existsSync(STATE)) return;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(800);
  if (await page.$(".firstvisit__action")) {
    await page.click(".firstvisit__action");
    await page.waitForTimeout(400);
  }
  await page.click('[data-person-id="nico"]');
  await page.waitForSelector('[data-login-step="code"]', { timeout: 10000 });
  for (const digit of CODE) await page.click(`button[aria-label="Ziffer ${digit}"]`);
  await page.click("button.login__key--go");
  await page.waitForTimeout(2500);
  if (new URL(page.url()).pathname === "/willkommen") {
    const skip = page.locator("button", { hasText: "Später" }).first();
    if (await skip.count()) await skip.click();
    await page.waitForTimeout(1500);
  }
  await page.waitForSelector("[data-hstart]", { timeout: 15000 });
  await ctx.storageState({ path: STATE });
  await ctx.close();
}

const measure = (rootSel) => {
  const root = document.querySelector(rootSel);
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
  const contrast = (rgb, bg = [11, 13, 16]) => {
    const a = lum(rgb);
    const b = lum(bg);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  const backgroundOf = (el) => {
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const rgb = parseRGB(cs.backgroundColor);
      if (rgb.length >= 3 && (rgb[3] ?? 1) > 0.5) return rgb;
      if (cs.backgroundImage && cs.backgroundImage !== "none") return [11, 13, 16];
      cur = cur.parentElement;
    }
    return [11, 13, 16];
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return {
      x: Math.round(r.x),
      y: Math.round(r.y),
      w: Math.round(r.width),
      h: Math.round(r.height),
      r: Math.round(r.right),
      b: Math.round(r.bottom),
    };
  };

  let minFont = 999;
  let minFontText = "";
  const colors = new Set();
  const textInfo = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = (node.textContent ?? "").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
    colors.add(cs.color);
    const bg = backgroundOf(el);
    textInfo.push({
      text: text.slice(0, 28),
      px: size,
      color: cs.color,
      bg: `rgb(${bg.slice(0, 3).join(", ")})`,
      contrast: Number(contrast(parseRGB(cs.color), bg).toFixed(2)),
    });
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.borderTopColor, cs.borderBottomColor, cs.backgroundColor, cs.outlineColor]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
    }
  }
  const rgbList = [...colors]
    .map((c) => ({ raw: c, rgb: parseRGB(c) }))
    .filter((c) => c.rgb.length >= 3);
  const badColors = rgbList
    .filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);

  const targets = [...root.querySelectorAll('a[href], button, [role="button"], [tabindex="0"]')].filter(visible);
  const targetRects = targets.map((el) => ({
    text: (el.textContent ?? "").trim().slice(0, 24),
    ...rect(el),
  }));
  const smallTargets = targetRects.filter((t) => t.w < 44 || t.h < 44);
  const minTarget = targetRects.reduce(
    (acc, t) => ({ w: Math.min(acc.w, t.w), h: Math.min(acc.h, t.h) }),
    { w: 9999, h: 9999 },
  );

  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    if (el.closest(".hstart__backdrop")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }
  const clippedText = [];
  const textSelectors = [
    ".hstart__date",
    ".hstart__title",
    ".hstart__status",
    ".hstart__pill",
    ".hstart__label",
    ".hstart__word",
    ".hstart__clock",
    ".hpage__zeile",
    ".hpage__link",
    ".htag__title",
    ".htag__points",
    ".htag__done",
    ".htag__rest",
    ".htag__empty",
    ".htag__note",
  ].join(", ");
  for (const el of root.querySelectorAll(textSelectors)) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (el.scrollWidth > Math.ceil(r.width) + 1 && cs.overflow !== "visible") {
      clippedText.push({ text: (el.textContent ?? "").slice(0, 30), scrollW: el.scrollWidth, w: Math.round(r.width) });
    }
    if (el.scrollWidth > Math.ceil(r.width) + 1 && !el.classList.contains("htag__title")) {
      clippedText.push({ text: (el.textContent ?? "").slice(0, 30), scrollW: el.scrollWidth, w: Math.round(r.width) });
    }
  }

  const cards = [...root.querySelectorAll("[data-hstart-card], [data-hcard]")].map((c) => ({
    slug: c.getAttribute("data-hstart-card") ?? c.getAttribute("data-hcard"),
    titel: c.querySelector(".hstart__label")?.textContent ?? null,
    href: c.getAttribute("href"),
    art: c.querySelector(".hstart__img")?.getAttribute("src") ?? null,
    rect: rect(c),
    aktiv: c.getAttribute("data-active") === "true" || c.classList.contains("is-active"),
  }));
  const titleEl = root.querySelector(".hstart__title");
  const dateEl = root.querySelector(".hstart__date");
  const statusEl = root.querySelector(".hstart__status");
  const feldEl = root.querySelector(".hstart__pill");

  return {
    seite: root.getAttribute("data-hpage") ?? "start",
    titel: titleEl?.textContent ?? null,
    datum: dateEl?.textContent ?? null,
    status: statusEl?.textContent ?? null,
    feld: feldEl?.textContent ?? null,
    feldHref: feldEl?.getAttribute("href") ?? null,
    feldTag: feldEl?.tagName?.toLowerCase() ?? null,
    titelStil: titleEl ? getComputedStyle(titleEl).fontFamily : null,
    titelGroesse: titleEl ? parseFloat(getComputedStyle(titleEl).fontSize) : null,
    datumFarbe: dateEl ? getComputedStyle(dateEl).color : null,
    strich: (() => {
      const rule = root.querySelector(".hstart__rule");
      if (!rule) return null;
      const cs = getComputedStyle(rule);
      const r = rule.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor };
    })(),
    pillKante: (() => {
      if (!feldEl) return null;
      const cs = getComputedStyle(feldEl);
      return { border: cs.borderTopWidth, color: cs.borderTopColor, radius: cs.borderTopLeftRadius };
    })(),
    wortzeichen: root.querySelector(".hstart__word")?.textContent ?? null,
    marke: (() => {
      const mark = root.querySelector(".hstart__mark");
      if (!mark) return null;
      return getComputedStyle(mark).backgroundColor;
    })(),
    uhr: root.querySelector(".hstart__clock")?.textContent ?? null,
    hintergrund: (() => {
      const img = root.querySelector(".hstart__bgimg");
      if (!img) return null;
      const r = img.getBoundingClientRect();
      return {
        src: img.getAttribute("src"),
        geladen: img.complete && img.naturalWidth > 0,
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    })(),
    karten: cards,
    symbole: root.querySelectorAll("svg").length,
    aufgaben: [...root.querySelectorAll("[data-htag-task]")].map((t) => ({
      text: (t.textContent ?? "").trim(),
      rect: rect(t),
      aktiv: t.classList.contains("is-active"),
      gedrueckt: t.getAttribute("aria-pressed"),
    })),
    erledigtKnopf: (() => {
      const el = root.querySelector("[data-htag-done]");
      return el ? { text: (el.textContent ?? "").trim(), rect: rect(el), sichtbar: visible(el) } : null;
    })(),
    zeilen: [...root.querySelectorAll(".hpage__zeile")].map((el) => (el.textContent ?? "").trim()),
    links: [...root.querySelectorAll(".hpage__link")].map((el) => ({
      text: (el.textContent ?? "").trim(),
      href: el.getAttribute("href"),
      rect: rect(el),
    })),
    ziele: targetRects,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    textInfo,
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast,
    smallTargets,
    minTarget,
    cut,
    clippedText,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    kbd: root.querySelectorAll("kbd").length,
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollH: document.body.scrollHeight,
    rootScrollW: root.scrollWidth,
    rootScrollH: root.scrollHeight,
    rootClientW: root.clientWidth,
    rootClientH: root.clientHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
  };
};

async function pruefeSeite(page, key, viewportName) {
  const def = SEITEN[key];
  await page.waitForSelector(def.root, { timeout: 30000 });
  await page.waitForFunction(
    (sel) => {
      const root = document.querySelector(sel);
      return !!root && [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0);
    },
    def.root,
    { timeout: 20000 },
  ).catch(() => {});
  await page.waitForTimeout(700);
  const m = await page.evaluate(measure, def.root);
  if (m.missing) {
    fail(`${viewportName}-${key}-fehlt`, m);
    return { m, checks: { vorhanden: false }, ok: false };
  }
  const checks = {
    titel: m.titel === def.titel,
    datum: /^\w+, (\d{2}\.\d{2}\.|\d{1,2}\. \w+)$/.test(m.datum ?? ""),
    wortzeichen: m.wortzeichen === "HAUSBOARD",
    markeMessing: m.marke === "rgb(201, 162, 39)",
    uhr: /^\d{2}:\d{2}$/.test(m.uhr ?? ""),
    titelSerif: /Iowan|Palatino|Book Antiqua|Georgia|Liberation Serif|DejaVu Serif|Times/i.test(m.titelStil ?? ""),
    datumMessing: m.datumFarbe === "rgb(201, 162, 39)",
    strich: m.strich?.h === 2 && m.strich?.bg === "rgb(201, 162, 39)",
    pillKante:
      m.pillKante?.border === "1px" &&
      inPalette(m.pillKante?.color?.match(/[\d.]+/g)?.map(Number) ?? []) &&
      (m.pillKante?.color?.match(/[\d.]+/g)?.map(Number) ?? [])[0] === 201,
    hintergrund: m.hintergrund?.geladen === true && m.hintergrund?.x === 0 && m.hintergrund?.y === 0 && m.hintergrund?.w === m.innerW && m.hintergrund?.h === m.innerH,
    farben: m.badColors.length === 0,
    kontrast: m.lowContrast.length === 0,
    schrift16: m.minFont >= 16,
    ziele44: m.smallTargets.length === 0,
    nichtsAngeschnitten: m.cut.length === 0 && m.clippedText.length === 0,
    keinScrollen:
      m.docScrollW <= m.innerW &&
      m.docScrollH <= m.innerH &&
      m.rootScrollW <= m.rootClientW &&
      m.rootScrollH <= m.rootClientH &&
      m.bodyScrollH <= m.innerH,
    keineEmojis: !m.hasEmoji,
    keineTastenhinweise: m.kbd === 0,
  };
  for (const [k, ok] of Object.entries(checks)) if (!ok) fail(`${viewportName}-${key}-${k}`, { key: k, werte: { ...m, textInfo: undefined, ziele: undefined } });
  return { m, checks, ok: Object.values(checks).every(Boolean) };
}

try {
  {
    const tmpBrowser = await chromium.launch(LAUNCH);
    await loginIfNeeded(tmpBrowser);
    await tmpBrowser.close();
  }
  for (const [breite, hoehe] of [
    [390, 844],
    [360, 800],
  ]) {
    const vp = `${breite}x${hoehe}`;
    const browser = await chromium.launch(LAUNCH);
    const ctx = await browser.newContext({
      viewport: { width: breite, height: hoehe },
      storageState: STATE,
      deviceScaleFactor: 1,
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const eintrag = { viewport: vp, ok: true, seiten: {}, kette: [], startZiele: {} };

    // Start: Ausgangsbild, Karten und das ruhige Feld als Weg zu „Dein Tag“.
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    const start = await pruefeSeite(page, "start", vp);
    await page.screenshot({ path: path.join(OUT, `start-${vp}.png`) });
    eintrag.seiten.start = { checks: start.checks, werte: start.m };
    const startZiele = Object.fromEntries(start.m.karten.map((k) => [k.slug, k.href]));
    eintrag.startZiele = { karten: startZiele, feldHref: start.m.feldHref };
    const startKartenOk =
      start.m.karten.length === 5 &&
      startZiele.heute === "/" &&
      startZiele.essen === "/essen" &&
      startZiele.haus === "/haus" &&
      startZiele.tv === "/fernbedienung" &&
      startZiele.spiele === "/bereich/spiele" &&
      start.m.feldHref === "/tag";
    if (!startKartenOk) fail(`${vp}-start-ziele`, eintrag.startZiele);

    // Start → Tag, zurück mit „Zurück“.
    await page.click("[data-hstart-field]");
    await page.waitForURL((u) => u.pathname === "/tag", { timeout: 15000 });
    const tag = await pruefeSeite(page, "tag", vp);
    await page.screenshot({ path: path.join(OUT, `tag-${vp}.png`) });
    const tagSpezifisch = {
      aufgaben: tag.m.aufgaben.length > 0 || (tag.m.cut.length === 0 && /nichts offen|erledigt/i.test(tag.m.status ?? "")),
      aufgabeAktiv: tag.m.aufgaben.length === 0 || tag.m.aufgaben.filter((a) => a.aktiv).length === 1,
      erledigtFlaeche: tag.m.erledigtKnopf === null || tag.m.erledigtKnopf.rect.h >= 44,
      rotation: tag.m.zeilen.some((z) => /^Rotation.*Gerät diese Woche: /.test(z)),
      muell: tag.m.zeilen.some((z) => /^Müll/.test(z)),
    };
    for (const [k, ok] of Object.entries(tagSpezifisch)) if (!ok) fail(`${vp}-tag-${k}`, { key: k, aufgaben: tag.m.aufgaben, zeilen: tag.m.zeilen, knopf: tag.m.erledigtKnopf });
    eintrag.seiten.tag = { checks: tag.checks, werte: tag.m, spezifisch: tagSpezifisch };

    // Zweite Aufgabe wählen (keine Punkte, nur Auswahl) und prüfen, dass der Fokus wandert.
    let auswahlOk = true;
    if (tag.m.aufgaben.length > 1) {
      await page.locator("[data-htag-task]").nth(1).click();
      await page.waitForTimeout(250);
      auswahlOk = await page.evaluate(() => {
        const aktiv = [...document.querySelectorAll("[data-htag-task]")].filter((t) => t.classList.contains("is-active"));
        return aktiv.length === 1 && aktiv[0] === document.querySelectorAll("[data-htag-task]")[1];
      });
    }
    if (!auswahlOk) fail(`${vp}-tag-auswahl`, { auswahlOk });
    await page.click(".hstart__navbtn--back");
    await page.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
    await page.waitForSelector("[data-hstart]", { timeout: 15000 });
    eintrag.kette.push({ von: "/", nach: "/tag", zurueck: "Zurück", ist: "/", ok: true });

    // Start → Essen, zurück mit „Start“.
    await page.click('[data-hstart-card="essen"]');
    await page.waitForURL((u) => u.pathname === "/essen", { timeout: 15000 });
    const essen = await pruefeSeite(page, "essen", vp);
    await page.screenshot({ path: path.join(OUT, `essen-${vp}.png`) });
    const essenErwartet = [
      ["wochenpack", "Wochenpack", "/woche"],
      ["kisten", "Kisten", "/essen/kisten"],
      ["einkauf", "Einkauf", "/einkauf"],
      ["budget", "Budget", "/essen/budget"],
      ["sammlung", "Sammlung", "/essen/sammlung"],
    ];
    const essenKartenOk =
      essen.m.karten.length === 5 &&
      essenErwartet.every(([slug, titel, href], i) => {
        const k = essen.m.karten[i];
        return k.slug === slug && k.titel === titel && k.href === href && /^\/art\/keyart\/start\//.test(k.art ?? "");
      }) &&
      new Set(essen.m.karten.map((k) => k.art)).size === 5 &&
      essen.m.karten.filter((k) => k.aktiv).length === 1;
    const essenSpezifisch = {
      karten: essenKartenOk,
      status: /^In KW \d+ sind \d+ Gerichte? aufgedeckt\.$|^Für KW \d+ sind noch \d+ Züge offen\.$|^In KW \d+ ist die Woche voll\.$/.test(essen.m.status ?? ""),
      feld: /^Nächste Kiste in \d+ Tagen?$/.test(essen.m.feld ?? ""),
    };
    for (const [k, ok] of Object.entries(essenSpezifisch)) if (!ok) fail(`${vp}-essen-${k}`, { key: k, karten: essen.m.karten, status: essen.m.status, feld: essen.m.feld });
    eintrag.seiten.essen = { checks: essen.checks, werte: essen.m, spezifisch: essenSpezifisch };
    await page.click(".hstart__navbtn--start");
    await page.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
    await page.waitForSelector("[data-hstart]", { timeout: 15000 });
    eintrag.kette.push({ von: "/", nach: "/essen", zurueck: "Start", ist: "/", ok: true });

    // Start → Haus, zurück mit „Zurück“.
    await page.click('[data-hstart-card="haus"]');
    await page.waitForURL((u) => u.pathname === "/haus", { timeout: 15000 });
    const haus = await pruefeSeite(page, "haus", vp);
    await page.screenshot({ path: path.join(OUT, `haus-${vp}.png`) });
    const raeume = [
      ["kueche", "Küche", "/haus/kueche"],
      ["wohnzimmer", "Wohnzimmer", "/haus/wohnzimmer"],
      ["bad", "Bad", "/haus/bad_ug"],
      ["flur", "Flur", "/haus/flur"],
      ["terrasse", "Terrasse", "/haus/garten"],
    ];
    const hausKartenOk =
      haus.m.karten.length === 5 &&
      raeume.every(([slug, titel, href], i) => {
        const k = haus.m.karten[i];
        return k.slug === slug && k.titel === titel && k.href === href && /^\/art\/keyart\/start\/haus\//.test(k.art ?? "");
      }) &&
      new Set(haus.m.karten.map((k) => k.art)).size === 5 &&
      haus.m.karten.filter((k) => k.aktiv).length === 1;
    const hausLinksOk =
      haus.m.links.length === 3 &&
      haus.m.links[0].href === "/haus/3d" &&
      haus.m.links[1].href === "/personen" &&
      haus.m.links[2].href === "/verlauf";
    const hausSpezifisch = {
      karten: hausKartenOk,
      links: hausLinksOk,
      status: /^In diesen Räumen sind (keine Aufgaben|1 Aufgabe|\d+ Aufgaben) offen\.$/.test(haus.m.status ?? ""),
      feld: haus.m.feld === "5 Räume",
    };
    for (const [k, ok] of Object.entries(hausSpezifisch)) if (!ok) fail(`${vp}-haus-${k}`, { key: k, karten: haus.m.karten, links: haus.m.links, status: haus.m.status, feld: haus.m.feld });
    eintrag.seiten.haus = { checks: haus.checks, werte: haus.m, spezifisch: hausSpezifisch };
    await page.click(".hstart__navbtn--back");
    await page.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
    await page.waitForSelector("[data-hstart]", { timeout: 15000 });
    eintrag.kette.push({ von: "/", nach: "/haus", zurueck: "Zurück", ist: "/", ok: true });

    if (errors.length) {
      eintrag.ok = false;
      fail(`${vp}-pageerror`, errors);
    }
    eintrag.ok =
      eintrag.ok &&
      start.ok &&
      startKartenOk &&
      tag.ok &&
      Object.values(tagSpezifisch).every(Boolean) &&
      auswahlOk &&
      essen.ok &&
      Object.values(essenSpezifisch).every(Boolean) &&
      haus.ok &&
      Object.values(hausSpezifisch).every(Boolean);
    eintrag.werte = {
      start: { schrift: start.m.minFont, ziel: start.m.minTarget, kontrast: Math.min(...start.m.textInfo.map((t) => t.contrast)), scroll: `${start.m.docScrollW}x${start.m.docScrollH}` },
      tag: { schrift: tag.m.minFont, ziel: tag.m.minTarget, kontrast: Math.min(...tag.m.textInfo.map((t) => t.contrast)), scroll: `${tag.m.docScrollW}x${tag.m.docScrollH}` },
      essen: { schrift: essen.m.minFont, ziel: essen.m.minTarget, kontrast: Math.min(...essen.m.textInfo.map((t) => t.contrast)), scroll: `${essen.m.docScrollW}x${essen.m.docScrollH}` },
      haus: { schrift: haus.m.minFont, ziel: haus.m.minTarget, kontrast: Math.min(...haus.m.textInfo.map((t) => t.contrast)), scroll: `${haus.m.docScrollW}x${haus.m.docScrollH}` },
    };
    await ctx.close();

    // prefers-reduced-motion: Karten und Aufgaben ohne Übergang.
    const rmCtx = await browser.newContext({
      viewport: { width: breite, height: hoehe },
      storageState: STATE,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(BASE + "/essen", { waitUntil: "domcontentloaded" });
    await rmPage.waitForSelector("[data-hpage='essen']", { timeout: 20000 });
    await rmPage.waitForTimeout(400);
    const rmEssen = await rmPage.evaluate(() => {
      const card = document.querySelector(".hstart__card.is-active");
      return { card: card ? getComputedStyle(card).transitionDuration : null };
    });
    await rmPage.goto(BASE + "/tag", { waitUntil: "domcontentloaded" });
    await rmPage.waitForSelector("[data-hpage='tag']", { timeout: 20000 });
    await rmPage.waitForTimeout(400);
    const rmTag = await rmPage.evaluate(() => {
      const task = document.querySelector("[data-htag-task]");
      return { task: task ? getComputedStyle(task).transitionDuration : null };
    });
    eintrag.reduziert = { essen: rmEssen.card, tag: rmTag.task };
    const rmOk =
      parseFloat(String(rmEssen.card).replace("s", "")) <= 0.001 &&
      (rmTag.task === null || parseFloat(String(rmTag.task).replace("s", "")) <= 0.001);
    if (!rmOk) {
      eintrag.ok = false;
      fail(`${vp}-reduziert`, eintrag.reduziert);
    }
    await rmCtx.close();
    await browser.close().catch(() => {});
    report.breiten.push(eintrag);
    console.log(
      `${vp} ${eintrag.ok ? "ok" : "FEHLER"}`,
      Object.entries(eintrag.werte)
        .map(([k, v]) => `${k}: schrift=${v.schrift} ziel=${v.ziel.w}x${v.ziel.h} kontrast=${v.kontrast} scroll=${v.scroll}`)
        .join(" | "),
    );
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
if (!report.ok) process.exit(1);
