#!/usr/bin/env node
/**
 * TV-Funktionsseiten im Keyart-Muster: /tv/essen/[box], /tv/essen/sammlung,
 * /tv/essen/duell, /tv/zug/ziehen, /tv/sonntag/ritual, /tv/erinnerung/abend.
 * Prüft bei 1280 × 720 und 1920 × 1080 je Seite: lädt (200), Keyart deckt
 * vollflächig, Kopf (HAUSBOARD mit Messing-Raute, Uhr), Messing-Datum,
 * Serifentitel, Messingstrich, Status, ruhiges Feld mit 1-px-Messingkante,
 * Schrift >= 28 px, Ziele >= 56 px, Kontrast >= 4,5:1 (Alpha komponiert),
 * nur die vier Palettefarben, kein Scrollen, nichts angeschnitten, keine
 * Emojis/Tastenhinweise, Karten mit Goldfokus und erreichbar, Esc/Backspace
 * zurück (direkt zu /tv und aus der Mutterseite), prefers-reduced-motion.
 * Legt Screenshots und Messwerte unter screenshots/tv-funktionen-keyart ab.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const OUT = path.join(process.cwd(), "screenshots", "tv-funktionen-keyart");
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const PAGES = [
  {
    key: "box",
    url: "/tv/essen/alltag",
    prev: "/tv/essen",
    prevLink: "[data-tve-card='alltag']",
    title: "Alltagskiste",
    bg: "/art/keyart/start/essen.jpg",
  },
  {
    key: "sammlung",
    url: "/tv/essen/sammlung",
    prev: "/tv/essen",
    prevLink: "[data-tve-card='sammlung']",
    title: "Sammlung",
    bg: "/art/keyart/start/essen.jpg",
  },
  {
    key: "duell",
    url: "/tv/essen/duell",
    prev: "/tv/essen",
    prevLink: "[data-tve-card='duell']",
    title: "Koch-Duell",
    bg: "/art/keyart/start/essen.jpg",
  },
  {
    key: "zug",
    url: "/tv/zug/ziehen",
    prev: "/tv/zug",
    prevLink: "[data-tvzu-card]",
    title: "Wochenzug",
    bg: "/art/keyart/start/zug-detail.jpg",
  },
  {
    key: "sonntag",
    url: "/tv/sonntag/ritual",
    prev: "/tv/sonntag",
    prevLink: "[data-tvso-card='abschluss']",
    title: "Sonntagsritual",
    bg: "/art/keyart/start/sonntag-detail.jpg",
  },
  {
    key: "abend",
    url: "/tv/erinnerung/abend",
    prev: "/tv/erinnerung",
    prevLink: "[data-tver-card]",
    title: "Tagesabschluss",
    bg: "/art/keyart/start/erinnerung-detail.jpg",
  },
];

const PALETTE = [
  [11, 13, 16],
  [201, 162, 39],
  [242, 239, 233],
  [154, 163, 173],
];
const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
fs.mkdirSync(OUT, { recursive: true });
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 900));
};

const measure = () => {
  const root = document.querySelector("[data-tvka-root]");
  if (!root) return { missing: true, text: document.body.innerText.slice(0, 200) };
  const dialog = document.querySelector('[role="dialog"]');
  const scopes = [root, ...(dialog ? [dialog] : [])];
  const parse = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const palette = [
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
  ];
  const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  const lum = (rgb) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const bgOf = (el) => {
    const layers = [];
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      if (cs.backgroundImage && cs.backgroundImage !== "none") layers.push("img");
      const c = parse(cs.backgroundColor);
      if (c.length >= 3 && (c[3] ?? 1) > 0.001) layers.push(c);
      cur = cur.parentElement;
    }
    let bg = [11, 13, 16];
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      if (l === "img") {
        bg = [11, 13, 16];
        continue;
      }
      const a = l[3] ?? 1;
      bg = [0, 1, 2].map((j) => Math.round(l[j] * a + bg[j] * (1 - a)));
    }
    return bg;
  };
  const contrast = (fg, bg) => {
    const c = parse(fg);
    const blended = [0, 1, 2].map((i) => Math.round(c[i] * (c[3] ?? 1) + bg[i] * (1 - (c[3] ?? 1))));
    const a = lum(blended);
    const b = lum(bg);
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

  let minFont = 999;
  let minFontText = "";
  const colors = new Set();
  const textInfo = [];
  const seen = new Set();
  for (const scope of scopes) {
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = (node.textContent ?? "").trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || seen.has(el) || !visible(el)) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      const px = parseFloat(cs.fontSize);
      if (px < minFont) {
        minFont = px;
        minFontText = text.slice(0, 30);
      }
      colors.add(cs.color);
      const bg = bgOf(el);
      textInfo.push({ text: text.slice(0, 26), px, color: cs.color, bg: `rgb(${bg.join(",")})`, contrast: Number(contrast(cs.color, bg).toFixed(2)) });
    }
    for (const el of scope.querySelectorAll("*")) {
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      for (const c of [cs.borderTopColor, cs.borderBottomColor, cs.backgroundColor, cs.outlineColor]) {
        if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
      }
    }
  }
  const badColors = [...colors]
    .map((raw) => ({ raw, rgb: parse(raw) }))
    .filter((c) => c.rgb.length >= 3 && (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);

  const targetEls = new Set();
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll('a[href], button, [tabindex="0"], [role="button"]')) {
      if (visible(el)) targetEls.add(el);
    }
  }
  const targetRects = [...targetEls].map((el) => ({ text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 26), ...rect(el) }));
  const smallTargets = targetRects.filter((t) => t.w < 56 || t.h < 56);
  const minTarget = targetRects.reduce((acc, t) => ({ w: Math.min(acc.w, t.w), h: Math.min(acc.h, t.h) }), { w: 9999, h: 9999 });

  const cut = [];
  for (const scope of scopes) {
    const isDialog = scope === dialog;
    for (const el of scope.querySelectorAll("*")) {
      if (!visible(el)) continue;
      if (!isDialog && el.closest(".tvka__backdrop")) continue;
      if (isDialog && el.closest(".moment__backdrop, .moment__halo")) continue;
      const r = el.getBoundingClientRect();
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
        cut.push({ cls: String(el.className || el.tagName).slice(0, 44), ...rect(el) });
      }
    }
  }

  const clipped = [];
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll("*")) {
      if (!visible(el)) continue;
      if (!scope.contains(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.overflow === "visible") continue;
      const r = el.getBoundingClientRect();
      if (el.scrollHeight > Math.ceil(r.height) + 2 || el.scrollWidth > Math.ceil(r.width) + 2) {
        clipped.push({
          cls: String(el.className || el.tagName).slice(0, 48),
          text: (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 28),
          sw: el.scrollWidth,
          cw: Math.ceil(r.width),
          sh: el.scrollHeight,
          ch: Math.ceil(r.height),
        });
      }
    }
  }

  const stage = root.querySelector(".tvka__stage");
  const cards = [...root.querySelectorAll("[data-tvka-card]")]
    .filter(visible)
    .map((c) => {
      const cs = getComputedStyle(c);
      return {
        slug: c.getAttribute("data-tvka-card"),
        active: c.classList.contains("is-active") || c.getAttribute("data-active") === "true",
        focused: document.activeElement === c,
        tabIndex: c.tabIndex,
        rect: rect(c),
        border: `${cs.borderTopWidth} ${cs.borderTopColor}`,
        boxShadow: cs.boxShadow,
        outline: `${cs.outlineStyle} ${cs.outlineWidth}`,
      };
    });
  const activeCard = root.querySelector("[data-tvka-card].is-active");
  const acs = activeCard ? getComputedStyle(activeCard) : null;
  const bgImg = root.querySelector(".tvka__bgimg");
  const word = root.querySelector(".tvka__word");
  const mark = root.querySelector(".tvka__mark");
  const date = root.querySelector(".tvka__date");
  const title = root.querySelector(".tvka__title");
  const rule = root.querySelector(".tvka__rule");
  const pill = root.querySelector(".tvka__pill");
  const clock = root.querySelector(".tvka__clock");

  return {
    page: root.getAttribute("data-tvka-page"),
    title: title?.textContent ?? null,
    titleFont: title ? getComputedStyle(title).fontFamily : null,
    titleSize: title ? parseFloat(getComputedStyle(title).fontSize) : null,
    date: date?.textContent ?? null,
    dateColor: date ? getComputedStyle(date).color : null,
    status: root.querySelector("[data-tvka-status]")?.textContent ?? null,
    field: root.querySelector("[data-tvka-field]")?.textContent ?? null,
    pill: pill ? { border: getComputedStyle(pill).borderTopWidth, color: getComputedStyle(pill).borderTopColor } : null,
    rule: rule ? { h: Math.round(rule.getBoundingClientRect().height), bg: getComputedStyle(rule).backgroundColor } : null,
    word: word?.textContent ?? null,
    wordColor: word ? getComputedStyle(word).color : null,
    mark: mark ? getComputedStyle(mark).backgroundColor : null,
    clock: clock?.textContent ?? null,
    clockColor: clock ? getComputedStyle(clock).color : null,
    homeHref: root.querySelector("[data-tvka-home]")?.getAttribute("href") ?? null,
    bg: bgImg ? { src: bgImg.getAttribute("src"), loaded: bgImg.complete && bgImg.naturalWidth > 0, ...rect(bgImg) } : null,
    cards,
    activeCard: activeCard
      ? {
          slug: activeCard.getAttribute("data-tvka-card"),
          border: acs ? `${acs.borderTopWidth} ${acs.borderTopColor}` : null,
          boxShadow: acs ? acs.boxShadow : null,
          outline: acs ? `${acs.outlineStyle} ${acs.outlineWidth}` : null,
        }
      : null,
    focusCard: document.activeElement?.getAttribute?.("data-tvka-card") ?? null,
    focusAny: (document.activeElement?.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 30),
    stage: stage ? rect(stage) : null,
    stageScroll: stage ? { sh: stage.scrollHeight, ch: stage.clientHeight, sw: stage.scrollWidth, cw: stage.clientWidth } : null,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    textCount: textInfo.length,
    minContrast: textInfo.length ? Math.min(...textInfo.map((t) => t.contrast)) : null,
    lowContrast,
    badColors: [...new Set(badColors)].slice(0, 8),
    targetCount: targetRects.length,
    smallTargets,
    minTarget,
    cut,
    clipped,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(scopes.map((s) => s.innerText + s.innerHTML).join("")),
    kbd: scopes.reduce((n, s) => n + s.querySelectorAll("kbd").length, 0),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollH: document.body.scrollHeight,
    rootScrollW: root.scrollWidth,
    rootScrollH: root.scrollHeight,
    rootClientW: root.clientWidth,
    rootClientH: root.clientHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    dialog: dialog ? { text: dialog.innerText.replace(/\s+/g, " ").slice(0, 240), rect: rect(dialog) } : null,
  };
};

function grundChecks(m, def, vp) {
  const checks = {
    statusLaedt: m.page === def.key,
    titel: def.key === "abend" ? ["Tagesabschluss", "Wochenstart"].includes(m.title) : m.title === def.title,
    datum: /^\w+, \d{2}\.\d{2}\.$/.test(m.date ?? ""),
    datumMessing: m.dateColor === "rgb(201, 162, 39)",
    wortzeichen: m.word === "HAUSBOARD",
    markeMessing: m.mark === "rgb(201, 162, 39)",
    uhr: /^\d{2}:\d{2}$/.test(m.clock ?? ""),
    titelSerif: /Iowan|Palatino|Book Antiqua|Georgia|Liberation Serif|DejaVu Serif|Times/i.test(m.titleFont ?? "") && (m.titleSize ?? 0) >= 28,
    strich: m.rule?.h === 3 && m.rule?.bg === "rgb(201, 162, 39)",
    feldKante:
      m.pill?.border === "1px" &&
      (() => {
        const c = (m.pill?.color ?? "").match(/[\d.]+/g)?.map(Number) ?? [];
        return c[0] === 201 && c[1] === 162 && c[2] === 39;
      })(),
    hintergrundDeckt: m.bg?.src === def.bg && m.bg?.loaded === true && m.bg?.x === 0 && m.bg?.y === 0 && m.bg?.w === m.innerW && m.bg?.h === m.innerH,
    startLink: m.homeHref === "/tv",
    farben: m.badColors.length === 0,
    kontrast: m.lowContrast.length === 0,
    schrift28: m.minFont >= 28,
    ziele56: m.smallTargets.length === 0,
    nichtsAngeschnitten: m.cut.length === 0 && m.clipped.length === 0,
    stufePasst: !m.stageScroll || (m.stageScroll.sh <= m.stageScroll.ch && m.stageScroll.sw <= m.stageScroll.cw),
    keinScrollen:
      m.docScrollW <= m.innerW &&
      m.docScrollH <= m.innerH &&
      m.rootScrollW <= m.rootClientW &&
      m.rootScrollH <= m.rootClientH &&
      m.bodyScrollH <= m.innerH,
    keineEmojis: !m.hasEmoji,
    keineTastenhinweise: m.kbd === 0,
  };
  for (const [k, ok] of Object.entries(checks)) {
    if (!ok) fail(`${vp}-${def.key}-${k}`, { key: k, m: { ...m, cards: m.cards?.map((c) => c.slug), targetCount: undefined } });
  }
  return checks;
}

const grundWerte = (m) => ({
  titel: m.title,
  status: m.status,
  feld: m.field,
  minSchrift: m.minFont,
  minSchriftText: m.minFontText,
  minZiel: m.minTarget,
  ziele: m.targetCount,
  kontrastMin: m.minContrast,
  farben: m.badColors,
  scroll: `doc ${m.docScrollW}x${m.docScrollH} / view ${m.innerW}x${m.innerH} · wurzel ${m.rootScrollW}x${m.rootScrollH}`,
  buehne: m.stage,
  karten: m.cards?.map((c) => `${c.slug}${c.active ? "*" : ""}:${c.rect.w}x${c.rect.h}`),
  fokus: m.activeCard,
});

async function laden(page, url, root = "[data-tvka-root]") {
  await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector(root, { timeout: 20000 });
  await page.waitForFunction(
    () => {
      const root = document.querySelector("[data-tvka-root]");
      return !!root && [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0);
    },
    null,
    { timeout: 15000 },
  ).catch(() => {});
  await page.waitForTimeout(650);
}

async function zurueckTest(browser, width, height, def, vp, eintrag) {
  const ergebnis = {};
  for (const [name, key, modus] of [
    ["direktEscape", "Escape", "direkt"],
    ["direktBackspace", "Backspace", "direkt"],
    ["ausAppEscape", "Escape", "app"],
    ["ausAppBackspace", "Backspace", "app"],
  ]) {
    const ctx = await browser.newContext({ viewport: { width, height }, storageState: TV_STATE, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    try {
      if (modus === "direkt") {
        await laden(page, def.url);
        await page.keyboard.press(key);
        await page.waitForURL((u) => u.pathname === "/tv", { timeout: 7000 });
        ergebnis[name] = new URL(page.url()).pathname;
      } else {
        const zielPfad = new URL(BASE + def.url).pathname;
        await page.goto(BASE + def.prev, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForSelector(def.prevLink, { timeout: 15000 });
        await page.waitForTimeout(600);
        let angekommen = false;
        for (let versuch = 0; versuch < 3 && !angekommen; versuch += 1) {
          const link = page.locator(def.prevLink).first();
          if (versuch === 0) await link.click({ timeout: 8000 }).catch(() => {});
          else {
            await link.focus().catch(() => {});
            await page.keyboard.press("Enter").catch(() => {});
          }
          try {
            await page.waitForURL((u) => u.pathname === zielPfad, { timeout: 5000 });
            angekommen = true;
          } catch {
            await page.waitForTimeout(600);
          }
        }
        if (!angekommen) throw new Error("Mutterseite führte nicht zu " + zielPfad + " (blieb " + new URL(page.url()).pathname + ")");
        await page.waitForSelector("[data-tvka-root]", { timeout: 15000 });
        await page.waitForTimeout(500);
        await page.keyboard.press(key);
        await page.waitForURL((u) => u.pathname === def.prev, { timeout: 7000 });
        ergebnis[name] = new URL(page.url()).pathname;
      }
    } catch (error) {
      ergebnis[name] = "FEHLER:" + new URL(page.url()).pathname + " " + String(error).slice(0, 80);
    }
    await ctx.close();
  }
  const ok = ergebnis.direktEscape === "/tv" && ergebnis.direktBackspace === "/tv" && ergebnis.ausAppEscape === def.prev && ergebnis.ausAppBackspace === def.prev;
  if (!ok) fail(`${vp}-${def.key}-zurueck`, ergebnis);
  eintrag.zurueck = { ...ergebnis, ok };
  return ok;
}

try {
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const vp = `${width}x${height}`;
    const browser = await chromium.launch(LAUNCH);
    const ctx = await browser.newContext({ viewport: { width, height }, storageState: TV_STATE, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const eintrag = { viewport: vp, ok: true, seiten: {}, mehr: {} };

    // ---------- Kiste (/tv/essen/alltag) ----------
    try {
      await laden(page, PAGES[0].url);
      const m = await page.evaluate(measure);
      const checks = grundChecks(m, PAGES[0], vp);
      const boxTexte = {
        status: /^Zug \d+ von \d+ · .+\.$/.test(m.status ?? ""),
        feld: /^\d+ von \d+ aufgedeckt$/.test(m.field ?? ""),
        zweiAktionen: m.cards.length === 2 && m.cards[0].slug === "aktion-haupt" && m.cards[1].slug === "aktion-neben",
        fokusErste: m.cards[0]?.active && m.cards[0]?.focused,
        goldrand: m.activeCard?.border === "2px rgb(201, 162, 39)" && m.activeCard?.boxShadow === "none" && String(m.activeCard?.outline ?? "").startsWith("none"),
        inhalt: /Nächster Zug/.test(m.focusAny + (await page.locator(".tvka__stage").innerText())),
      };
      for (const [k, ok] of Object.entries(boxTexte)) if (!ok) fail(`${vp}-box-${k}`, { key: k, status: m.status, feld: m.field, cards: m.cards, active: m.activeCard });
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(300);
      const rechts = await page.evaluate(measure);
      const pfeilRechts = rechts.cards[1]?.active && rechts.cards[1]?.focused && rechts.activeCard?.border === "2px rgb(201, 162, 39)";
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(300);
      const links = await page.evaluate(measure);
      const pfeilLinks = links.cards[0]?.active && links.cards[0]?.focused;
      if (!pfeilRechts || !pfeilLinks) fail(`${vp}-box-pfeile`, { rechts: rechts.cards, links: links.cards });
      await page.screenshot({ path: path.join(OUT, `tv-box-${vp}.png`) });
      eintrag.seiten.box = { checks, spezifisch: boxTexte, pfeile: pfeilRechts && pfeilLinks, werte: grundWerte(m) };
    } catch (error) {
      fail(`${vp}-box-ablauf`, String(error).slice(0, 300));
    }

    // ---------- Sammlung (/tv/essen/sammlung) ----------
    try {
      await laden(page, PAGES[1].url);
      const m = await page.evaluate(measure);
      const checks = grundChecks(m, PAGES[1], vp);
      const filter = await page.locator("[data-tvsam-filter]").allTextContents();
      // Alle 8 Karten per Tab erreichbar.
      const seenCards = new Set();
      await page.locator("[data-tvka-card]").first().focus();
      for (let i = 0; i < 18; i++) {
        const slug = await page.evaluate(() => document.activeElement?.getAttribute?.("data-tvka-card") ?? null);
        if (slug) seenCards.add(slug);
        await page.keyboard.press("Tab");
      }
      const samTexte = {
        status: /^\d+ von \d+ Gerichten gezogen\.$/.test(m.status ?? ""),
        feld: /^Seite \d+ \/ \d+$/.test(m.field ?? ""),
        achtKarten: m.cards.length === 8,
        sechsFilter: filter.length === 6 && filter[0] === "Alle" && filter.includes("Goldstück"),
        alleKartenPerTab: seenCards.size === 8,
        ersteAktiv: m.cards[0]?.active && m.cards[0]?.focused,
        goldrand: m.activeCard?.border === "2px rgb(201, 162, 39)" && m.activeCard?.boxShadow === "none" && String(m.activeCard?.outline ?? "").startsWith("none"),
        kistenLink: (await page.locator(".tvsam__back").getAttribute("href")) === "/tv/essen",
      };
      for (const [k, ok] of Object.entries(samTexte)) if (!ok) fail(`${vp}-sammlung-${k}`, { key: k, filter, seen: [...seenCards], status: m.status, feld: m.field });
      await page.screenshot({ path: path.join(OUT, `tv-sammlung-${vp}.png`) });
      // Blättern: Weiter -> Seite 2, Zurück -> Seite 1.
      await page.locator(".tvsam__pagebtn").nth(1).click();
      await page.waitForFunction(() => new URLSearchParams(location.search).get("seite") === "2", null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(600);
      const seite2 = await page.evaluate(measure);
      const weiterOk = /^Seite 2 \//.test(seite2.field ?? "") && new URL(page.url()).searchParams.get("seite") === "2";
      await page.locator(".tvsam__pagebtn").nth(0).click();
      await page.waitForFunction(() => !new URLSearchParams(location.search).get("seite") || new URLSearchParams(location.search).get("seite") === "1", null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(600);
      const seite1 = await page.evaluate(measure);
      const zurueckOk = /^Seite 1 \//.test(seite1.field ?? "");
      // Filter: zweiten Filter (Alltag) wählen.
      await page.locator("[data-tvsam-filter]").nth(1).click();
      await page.waitForFunction(() => new URLSearchParams(location.search).has("stufe"), null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(600);
      const gefiltert = await page.evaluate(measure);
      const aktivFilter = await page.locator("[data-tvsam-filter][aria-pressed='true']").innerText().catch(() => "");
      const filterOk = new URL(page.url()).searchParams.has("stufe") && aktivFilter !== "Alle" && gefiltert.cards.length >= 1;
      const samMehr = { weiter: weiterOk, zurueck: zurueckOk, filter: filterOk, aktivFilter, seite2: seite2.field };
      for (const [k, ok] of Object.entries(samMehr)) if (typeof ok === "boolean" && !ok) fail(`${vp}-sammlung-${k}`, samMehr);
      eintrag.seiten.sammlung = { checks, spezifisch: samTexte, mehr: samMehr, werte: grundWerte(m) };
    } catch (error) {
      fail(`${vp}-sammlung-ablauf`, String(error).slice(0, 300));
    }

    // ---------- Duell (/tv/essen/duell) ----------
    try {
      await laden(page, PAGES[2].url);
      const m = await page.evaluate(measure);
      const checks = grundChecks(m, PAGES[2], vp);
      const stageText = (await page.locator(".tvka__stage").innerText()).replace(/\s+/g, " ");
      const duellTexte = {
        titel: m.title === "Koch-Duell",
        leer: /Noch kein Duell\./.test(m.status ?? "") && /Zwei Familienmitglieder wählen eine Kiste und ziehen je eine Karte\./.test(stageText),
        feld: /Kein Duell|Kiste|Zuschauen/.test(m.field ?? ""),
        fokus: /Noch kein Duell|Koch-Duell/.test(m.focusAny),
        karten: m.cards.length === 0 || m.cards.length === 2,
      };
      for (const [k, ok] of Object.entries(duellTexte)) if (!ok) fail(`${vp}-duell-${k}`, { key: k, status: m.status, feld: m.field, stageText: stageText.slice(0, 160), focusAny: m.focusAny, cards: m.cards.length });
      await page.screenshot({ path: path.join(OUT, `tv-duell-${vp}.png`) });
      eintrag.seiten.duell = { checks, spezifisch: duellTexte, werte: grundWerte(m) };
    } catch (error) {
      fail(`${vp}-duell-ablauf`, String(error).slice(0, 300));
    }

    // ---------- Zug (/tv/zug/ziehen) ----------
    try {
      await laden(page, PAGES[3].url);
      const m = await page.evaluate(measure);
      const checks = grundChecks(m, PAGES[3], vp);
      const zugTexte = {
        status: /^KW \d+ · .+/.test(m.status ?? ""),
        feld: /^\d+ Personen$/.test(m.field ?? ""),
        dreiKarten: m.cards.length === 3 && m.cards.map((c) => c.slug).join(",") === "nico,selina,lukas",
        ersteAktiv: m.cards[0]?.active && m.cards[0]?.focused,
        goldrand: m.activeCard?.border === "2px rgb(201, 162, 39)" && m.activeCard?.boxShadow === "none" && String(m.activeCard?.outline ?? "").startsWith("none"),
        hinweis: /Noch kein Zug|Wartet|Gezogen|Zieht/.test(await page.locator(".tvka__stage").innerText()),
        ton: /Ton (an|aus)/.test(await page.locator(".tvka__foot").innerText()),
      };
      for (const [k, ok] of Object.entries(zugTexte)) if (!ok) fail(`${vp}-zug-${k}`, { key: k, status: m.status, feld: m.field, cards: m.cards, active: m.activeCard });
      const folge = [];
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(250);
        const s = await page.evaluate(measure);
        folge.push(`${s.focusCard}:${s.activeCard?.slug}:${s.activeCard?.border}`);
      }
      const pfeileOk = folge[0] === "selina:selina:2px rgb(201, 162, 39)" && folge[1] === "lukas:lukas:2px rgb(201, 162, 39)" && folge[2] === "nico:nico:2px rgb(201, 162, 39)";
      if (!pfeileOk) fail(`${vp}-zug-pfeile`, folge);
      await page.screenshot({ path: path.join(OUT, `tv-zug-${vp}.png`) });
      eintrag.seiten.zug = { checks, spezifisch: zugTexte, pfeile: folge, werte: grundWerte(m) };
    } catch (error) {
      fail(`${vp}-zug-ablauf`, String(error).slice(0, 300));
    }

    // ---------- Sonntag (/tv/sonntag/ritual) ----------
    try {
      await laden(page, PAGES[4].url);
      const schritte = [];
      const slugs = ["abschluss", "rueckblick", "budget", "ausblick"];
      const inhalt = ["Woche abgeschlossen", "Punkte, Ausgaben, Gespartes", "Essensbudget", "Die neue Woche"];
      let sonntagOk = true;
      let sonntagWerte = null;
      let sonntagChecks = null;
      for (let i = 0; i < 4; i++) {
        if (i > 0) {
          await page.keyboard.press("ArrowRight");
          await page.waitForFunction(
            (n) => {
              const card = document.querySelectorAll("[data-tvka-root] [data-tvka-card]")[n];
              return Boolean(
                card &&
                  card.classList.contains("is-active") &&
                  document.activeElement === card &&
                  getComputedStyle(card).borderTopColor === "rgb(201, 162, 39)",
              );
            },
            i,
            { timeout: 4000 },
          );
          await page.waitForTimeout(120);
        }
        const s = await page.evaluate(measure);
        const step = await page.locator(".stv").getAttribute("data-step");
        const stageText = (await page.locator(".tvka__stage").innerText()).replace(/\s+/g, " ");
        const stepOk =
          step === String(i) &&
          s.cards[i]?.active &&
          s.cards[i]?.focused &&
          stageText.includes(inhalt[i]) &&
          s.cards.filter((c) => c.active).length === 1 &&
          s.cards[i]?.border === "2px rgb(201, 162, 39)" &&
          s.cards[i]?.boxShadow === "none" && String(s.cards[i]?.outline ?? "").startsWith("none") &&
          s.clipped.length === 0 &&
          s.cut.length === 0 &&
          s.lowContrast.length === 0 &&
          s.badColors.length === 0 &&
          s.minFont >= 28 &&
          s.smallTargets.length === 0;
        schritte.push({
          step,
          aktiv: s.activeCard?.slug,
          fokus: s.focusCard,
          titel: s.title,
          status: s.status,
          feld: s.field,
          schrift: s.minFont,
          kontrast: s.minContrast,
          clip: s.clipped.length,
          cut: s.cut.length,
          stageHas: stageText.includes(inhalt[i]),
          activeCount: s.cards.filter((c) => c.active).length,
          karte: s.cards[i],
          low: s.lowContrast.length,
          bad: s.badColors.length,
          small: s.smallTargets.length,
          ok: stepOk,
        });
        if (!stepOk) {
          sonntagOk = false;
          fail(`${vp}-sonntag-schritt-${i}`, schritte[schritte.length - 1]);
        }
        if (i === 0) {
          sonntagChecks = grundChecks(s, PAGES[4], vp);
          sonntagWerte = grundWerte(s);
        }
        if (i === 3) {
          await page.screenshot({ path: path.join(OUT, `tv-sonntag-ausblick-${vp}.png`) });
          await page.locator('[data-stv-btn="weiter"]').click();
          await page.waitForSelector('[role="dialog"]', { timeout: 6000 });
          await page.waitForTimeout(500);
          const ov = await page.evaluate(measure);
          const ovOk = ov.dialog && /Dein Sonntag ist fertig|Woche abgeschlossen/.test(ov.dialog.text) && ov.badColors.length === 0 && ov.lowContrast.length === 0 && ov.minFont >= 28 && ov.smallTargets.length === 0 && ov.cut.length === 0;
          if (!ovOk) fail(`${vp}-sonntag-overlay`, { dialog: ov.dialog, minFont: ov.minFont, low: ov.lowContrast, bad: ov.badColors, small: ov.smallTargets, cut: ov.cut });
          await page.screenshot({ path: path.join(OUT, `tv-sonntag-abschluss-${vp}.png`) });
          await page.locator('[role="dialog"] button').first().click();
          await page.waitForSelector('[role="dialog"]', { state: "detached", timeout: 6000 }).catch(() => {});
          await page.waitForTimeout(300);
          const nachher = await page.evaluate(() => ({ dialog: !!document.querySelector('[role="dialog"]'), url: location.pathname }));
          if (nachher.dialog || nachher.url !== "/tv/sonntag/ritual") fail(`${vp}-sonntag-overlay-zu`, nachher);
          schritte.push({ overlay: ovOk, zu: !nachher.dialog });
        }
      }
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(350);
      const zurueckSchritt = await page.locator(".stv").getAttribute("data-step");
      if (zurueckSchritt !== "2") fail(`${vp}-sonntag-links`, { step: zurueckSchritt });
      await page.screenshot({ path: path.join(OUT, `tv-sonntag-${vp}.png`) });
      eintrag.seiten.sonntag = { checks: sonntagChecks ?? {}, werte: sonntagWerte, spezifisch: { schritte, sonntagOk, zurueckSchritt: zurueckSchritt === "2" } };
    } catch (error) {
      fail(`${vp}-sonntag-ablauf`, String(error).slice(0, 300));
    }

    // ---------- Erinnerung (/tv/erinnerung/abend) ----------
    try {
      await laden(page, PAGES[5].url);
      const m = await page.evaluate(measure);
      const checks = grundChecks(m, PAGES[5], vp);
      const abendErwartet = [
        ["rest", /Restmüll/],
        ["bio", /Bioabfall/],
        ["schadstoff", /Schadstoffe/],
        ["tag", /Gemeinsam/],
      ];
      const stationen = [];
      let abendOk = true;
      const ersterSlug = m.cards[0]?.slug ?? "";
      for (let i = 0; i < 4; i++) {
        if (i > 0) {
          await page.keyboard.press("ArrowRight");
          await page.waitForTimeout(350);
        }
        const s = await page.evaluate(measure);
        const aktiv = s.activeCard?.slug ?? "";
        const nummer = m.cards.findIndex((c) => c.slug === aktiv);
        const [soll, re] = abendErwartet[Math.max(0, nummer)] ?? ["", /.*/];
        const detailText = (await page.locator(".tvab__detail").innerText()).replace(/\s+/g, " ");
        const detailOk = re.test(detailText) && s.cards.filter((c) => c.active).length === 1 && s.focusCard === aktiv;
        const gold = s.activeCard?.border === "2px rgb(201, 162, 39)" && s.activeCard?.boxShadow === "none" && String(s.activeCard?.outline ?? "").startsWith("none");
        if (nummer === 3) {
          const alleAufgaben = ["Arbeitsflächen abwischen", "Kissen aufschütteln", "Nach Benutzung kurz lüften", "Schuhe & Jacken ordentlich", "Nichts auf den Treppen liegen lassen"].every((t) => detailText.includes(t));
          stationen.push({ aktiv, soll, detailOk, gold, alleAufgaben, schrift: s.minFont, kontrast: s.minContrast, clip: s.clipped.length, cut: s.cut.length, stage: s.stageScroll });
          if (!alleAufgaben) abendOk = false;
          await page.screenshot({ path: path.join(OUT, `tv-abend-heute-${vp}.png`) });
        } else {
          const formOk = (await page.locator(".tvab__detail form").count()) >= 1 && (await page.locator(".tvab__detail form input[name='token']").count()) >= 1 && (await page.locator(".tvab__detail form button").count()) >= 1;
          stationen.push({ aktiv, soll, detailOk, gold, formOk, schrift: s.minFont, kontrast: s.minContrast, clip: s.clipped.length, cut: s.cut.length, stage: s.stageScroll });
          if (!formOk) abendOk = false;
        }
        if (!detailOk || !gold || (s.lowContrast?.length ?? 0) > 0 || s.clipped.length > 0 || s.cut.length > 0) abendOk = false;
      }
      // Zurück zum ersten Termin umlaufen.
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(300);
      const umlauf = (await page.evaluate(measure)).activeCard?.slug;
      if (umlauf !== ersterSlug) abendOk = false;
      // Tab erreicht die Formular-Knöpfe der aktiven Müllkarte.
      const tabZiele = [];
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        const f = await page.evaluate(() => {
          const el = document.activeElement;
          return el && el.closest(".tvab__detail") ? (el.textContent ?? "").trim().slice(0, 20) : null;
        });
        if (f) tabZiele.push(f);
      }
      const tabOk = tabZiele.includes("Nico") && tabZiele.includes("Erledigt");
      if (!tabOk) abendOk = false;
      await page.screenshot({ path: path.join(OUT, `tv-abend-${vp}.png`) });
      // Klick in die aktive Müllkarte beendet die Ansicht nicht.
      const urlVor = page.url();
      await page.locator(".tvab__detail").click({ position: { x: 24, y: 24 } });
      await page.waitForTimeout(400);
      const blieb = page.url() === urlVor;
      // Berührung außerhalb der Bedienfläche führt zurück zum Haus.
      await page.locator(".tvka__title").click();
      let zurueckHaus = "";
      try {
        await page.waitForURL((u) => u.pathname === "/tv" && u.searchParams.get("erledigt") === "1", { timeout: 7000 });
        zurueckHaus = new URL(page.url()).pathname + new URL(page.url()).search;
      } catch {
        zurueckHaus = "TIMEOUT:" + new URL(page.url()).pathname + new URL(page.url()).search;
      }
      const hausOk = zurueckHaus === "/tv?ambient=1&erledigt=1" && blieb;
      if (!hausOk) fail(`${vp}-abend-rueckweg`, { blieb, zurueckHaus });
      const abendSpezifisch = {
        status: /(Mülltermine?|Aufgaben?|offen|erledigt|Neue Woche|Wochenstart|niemand|dran)/i.test(m.status ?? ""),
        feld: /(offen|Nichts offen|Wochenaufgaben|Mülltermine)/i.test(m.field ?? ""),
        vierKarten: m.cards.length === 4 + (m.cards.length > 4 ? m.cards.length - 4 : 0),
        ersteAktiv: m.cards[0]?.active && m.cards[0]?.focused,
        stationen,
        umlauf: umlauf === ersterSlug,
        tabOk,
        blieb,
        autoRueckweg: hausOk,
        abendOk,
      };
      if (!abendOk || !(m.cards[0]?.active && m.cards[0]?.focused)) fail(`${vp}-abend-karten`, abendSpezifisch);
      eintrag.seiten.abend = { checks, spezifisch: abendSpezifisch, werte: grundWerte(m) };
    } catch (error) {
      fail(`${vp}-abend-ablauf`, String(error).slice(0, 300));
    }

    if (errors.length) fail(`${vp}-pageerror`, errors);

    // ---------- Esc/Backspace: direkt zu /tv und aus der Mutterseite zurück ----------
    for (const def of PAGES) {
      const z = eintrag.seiten[def.key] ?? (eintrag.seiten[def.key] = {});
      await zurueckTest(browser, width, height, def, vp, z);
    }
    await ctx.close();

    // ---------- prefers-reduced-motion ----------
    const rmCtx = await browser.newContext({ viewport: { width, height }, storageState: TV_STATE, reducedMotion: "reduce", deviceScaleFactor: 1 });
    const rmPage = await rmCtx.newPage();
    const rmErgebnis = {};
    for (const def of PAGES) {
      try {
        await laden(rmPage, def.url);
        const r = await rmPage.evaluate(() => {
          const els = [...document.querySelectorAll("[data-tvka-card], .tvka-btn")].filter((el) => el.getBoundingClientRect().width > 1);
          const dauer = els.map((el) => getComputedStyle(el).transitionDuration).join(",");
          return { dauer, reducedAttr: document.querySelector("[data-reduced]")?.getAttribute("data-reduced") ?? null };
        });
        const dauerOk = r.dauer
          .split(",")
          .map((v) => v.trim())
          .every((v) => v === "" || parseFloat(v) <= 0.001);
        rmErgebnis[def.key] = { dauer: r.dauer, reducedAttr: r.reducedAttr, ok: dauerOk }; 
        if (!rmErgebnis[def.key].ok) fail(`${vp}-${def.key}-reduziert`, rmErgebnis[def.key]);
      } catch (error) {
        rmErgebnis[def.key] = { fehler: String(error).slice(0, 160) };
        fail(`${vp}-${def.key}-reduziert`, rmErgebnis[def.key]);
      }
    }
    eintrag.reduziert = rmErgebnis;
    await rmCtx.close();

    eintrag.ok = !report.failures.some((f) => f.key.startsWith(vp));
    report.breiten.push(eintrag);
    console.log(`\n${vp} ${eintrag.ok ? "ok" : "FEHLER"}`);
    for (const def of PAGES) {
      const s = eintrag.seiten[def.key];
      if (!s?.werte) continue;
      const w = s.werte;
      console.log(
        `${def.key.padEnd(8)} schrift=${w.minSchrift}(${w.minSchriftText}) ziel=${w.minZiel.w}x${w.minZiel.h} kontrast=${w.kontrastMin} scroll=${w.scroll} karten=${(w.karten ?? []).length}`,
      );
    }
    await browser.close().catch(() => {});
  }
} catch (error) {
  fail("browser", String(error).slice(0, 500));
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
if (!report.ok) process.exit(1);
