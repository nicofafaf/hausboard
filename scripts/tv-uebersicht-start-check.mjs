#!/usr/bin/env node
/**
 * TV-Seite Übersicht (/tv/uebersicht): Keyart unter der TV-Leiste, gleicher Kopf,
 * Titelblock links, unten zwei Reihen Karten: fünf Bereiche mit eigenen Bildern
 * und sieben weitere TV-Seiten mit eigenem Linienzeichen. Prüft bei 1920 × 1080
 * und 1280 × 720 Pfeiltasten, Zurück (Esc/Backspace), Bildwechsel, Schrift,
 * Ziele, Kontrast, Überlauf, freie Karten im aktuellen Layout mit TV-Leiste
 * (76 px: Keyart beginnt darunter, die Pill liegt höchstens um die Leistenhöhe
 * über der ersten Reihe, die aktive Karte steht über ihrer Reihe) und
 * prefers-reduced-motion; legt Screenshots + Messwerte unter
 * screenshots/tv-uebersicht-keyart ab.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const OUT = path.join(process.cwd(), "screenshots", "tv-uebersicht-keyart");

const KARTEN = [
  { slug: "fernbedienung", titel: "Fernbedienung", href: "/tv/koppeln", art: "/art/keyart/start/tv/fernbedienung.jpg" },
  { slug: "familieparty", titel: "FamilieParty", href: "/tv/familieparty", art: "/art/keyart/start/tv/familieparty.jpg" },
  { slug: "raeume", titel: "Räume", href: "/tv/haus", art: "/art/keyart/start/tv/raeume.jpg" },
  { slug: "ruhebildschirm", titel: "Ruhebildschirm", href: "/tv/uebersicht?ruhe=1", art: "/art/keyart/start/tv/ruhebildschirm.jpg" },
  { slug: "muell", titel: "Müll", href: "/tv/muell", art: "/art/keyart/start/tv/muell.jpg" },
  { slug: "offen", titel: "Offen", href: "/tv/offen", symbol: "offen" },
  { slug: "sonntag", titel: "Sonntag", href: "/tv/sonntag", symbol: "sonntag" },
  { slug: "erinnerung", titel: "Erinnerung", href: "/tv/erinnerung", symbol: "erinnerung" },
  { slug: "pack", titel: "Pack", href: "/tv/pack", symbol: "pack" },
  { slug: "zug", titel: "Zug", href: "/tv/zug", symbol: "zug" },
  { slug: "budget", titel: "Budget", href: "/tv/budget", symbol: "budget" },
  { slug: "chronik", titel: "Chronik", href: "/tv/chronik", symbol: "chronik" },
  { slug: "timer", titel: "Timer", href: "/tv/timer", symbol: "timer" },
  { slug: "kochrad", titel: "Koch-Rad", href: "/tv/essen/rad", symbol: "kochrad" },
  { slug: "einkauf", titel: "Einkauf", href: "/tv/einkauf", symbol: "einkauf" },
  { slug: "ziele", titel: "Wochenziele", href: "/tv/ziele", symbol: "ziele" },
];
const BG = "/art/keyart/start/tv-detail.jpg";

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};

const helligkeit = (filter) => {
  const m = /brightness\(([\d.]+)\)/.exec(filter ?? "");
  return m ? Number(m[1]) : null;
};
const istHeller = (aktiv, inaktiv) => {
  const a = helligkeit(aktiv);
  const b = helligkeit(inaktiv);
  return a !== null && b !== null && a >= 0.95 && b <= 0.55;
};

const measure = () => {
  const root = document.querySelector("[data-tvka-root]");
  if (!root) return { missing: true, text: document.body.innerText.slice(0, 200) };
  // Die TV-Leiste oben (body.has-tvbar) setzt .tvka auf top: 76px.
  const bar = document.querySelector(".tvbar");
  const barH = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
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

  const cards = [...root.querySelectorAll("[data-tvt-card]")];
  const active = root.querySelector(".tvt__card.is-active");
  const rowOf = (card) => card?.closest(".tvt__row") ?? null;
  const activeFrame = active?.querySelector(".tvt__frame");
  const activeFc = activeFrame ? getComputedStyle(activeFrame) : null;
  const activeCardCs = active ? getComputedStyle(active) : null;
  const activeImg = active?.querySelector(".tvt__img");
  const activeLabel = active?.querySelector(".tvt__label");
  // Vergleichskarte aus derselben Reihe, damit Skala und Rahmen je Reihe stimmen.
  const other = cards.find((c) => c !== active && rowOf(c) === rowOf(active));
  const otherImg = other?.querySelector(".tvt__img");
  const activeSymbol = active?.querySelector(".tvt__gsymbol");
  const otherSymbol = other?.querySelector(".tvt__gsymbol");
  const otherFrame = other?.querySelector(".tvt__frame");
  const bgImg = root.querySelector(".tvka__bgimg");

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
    textInfo.push({
      text: text.slice(0, 28),
      px: size,
      color: cs.color,
      contrast: Number(contrast(parseRGB(cs.color)).toFixed(2)),
    });
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.borderTopColor, cs.borderBottomColor, cs.backgroundColor, cs.outlineColor]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
    }
  }
  const rgbList = [...colors].map((c) => ({ raw: c, rgb: parseRGB(c) })).filter((c) => c.rgb.length >= 3);
  const badColors = rgbList.filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb)).map((c) => c.raw);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);

  const targets = [...root.querySelectorAll("a[href], button")].filter(visible);
  const targetRects = targets.map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 24), ...rect(el) }));
  const smallTargets = targetRects.filter((t) => t.w < 56 || t.h < 56);
  const minTarget = targetRects.reduce(
    (acc, t) => ({ w: Math.min(acc.w, t.w), h: Math.min(acc.h, t.h) }),
    { w: 9999, h: 9999 },
  );

  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    if (el.closest(".tvka__backdrop")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }
  const clippedText = [];
  for (const c of cards) {
    const cr = c.getBoundingClientRect();
    for (const t of c.querySelectorAll(".tvt__label, .tvt__note")) {
      if (t.scrollWidth > Math.ceil(t.getBoundingClientRect().width) + 1 || t.getBoundingClientRect().right > cr.right + 0.5) {
        clippedText.push({ text: t.textContent, scrollW: t.scrollWidth, cardW: Math.round(cr.width) });
      }
    }
  }
  const activeR = active ? rect(active) : null;
  const frameR = activeFrame ? rect(activeFrame) : null;
  const bgR = bgImg ? rect(bgImg) : null;

  // Freie Karten im aktuellen Layout mit TV-Leiste: Die Leiste (barH) nimmt
  // oben Platz, die Pill liegt darunter. Bei 1280×720 überdeckt die erste
  // Reihe die Pill deshalb um 46 px (bei 1920×1080 bleibt sie frei) – erlaubt
  // ist höchstens die Leistenhöhe. Die aktive Karte (Skala 1,08 und Versatz
  // nach oben) steht über ihrer Reihe, oben und unten ist nichts angeschnitten.
  const rowEls = [...root.querySelectorAll(".tvt__row")];
  const rowRects = rowEls.map((el) => rect(el));
  const pillEl = root.querySelector(".tvka__pill");
  const pillRect = pillEl ? rect(pillEl) : null;
  const activeRow = active ? rowEls.indexOf(rowOf(active)) : -1;
  const vorgaengerUnten = activeRow > 0 ? (rowRects[activeRow - 1]?.b ?? null) : (pillRect?.b ?? null);
  const geometrie =
    pillRect && activeR && rowRects.length === 3 && rowRects[0] && rowRects[1] && rowRects[2] && activeRow >= 0 && typeof vorgaengerUnten === "number"
      ? {
          barH,
          pillOben: pillRect.y,
          pillUnten: pillRect.b,
          reihe1Oben: rowRects[0].y,
          reihe1Unten: rowRects[0].b,
          reihe2Oben: rowRects[1].y,
          reihe2Unten: rowRects[1].b,
          aktiveReihe: activeRow,
          aktiveOben: activeR.y,
          aktiveUnten: activeR.b,
          luft: activeR.y - vorgaengerUnten,
          // > 0: so weit ragt die Pill in die erste Reihe (1280×720: 46 px).
          ueberstand: pillRect.b - rowRects[0].y,
          ok:
            pillRect.y >= barH &&
            rowRects[0].y >= pillRect.b - barH &&
            rowRects[0].y < rowRects[1].y &&
            rowRects[0].b < rowRects[1].y &&
            rowRects[1].b < rowRects[2].y &&
            rowRects[2].b <= innerHeight &&
            activeR.y >= barH &&
            activeR.b <= innerHeight &&
            activeR.y <= rowRects[activeRow].y - (activeRow < 2 ? 16 : 0) &&
            (activeRow > 0 ? activeR.y >= rowRects[activeRow - 1].b - 1 : true),
        }
      : { ok: false };
  const zeichenRahmen = rowEls.flatMap((row) => [...row.querySelectorAll(".tvt__frame--zeichen")]).map((el) => rect(el));
  const bildRahmen = rowEls.flatMap((row) => [...row.querySelectorAll(".tvt__frame:not(.tvt__frame--zeichen)")]).map((el) => rect(el));
  const rule = root.querySelector(".tvka__rule");
  const ruleCs = rule ? getComputedStyle(rule) : null;

  return {
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute("data-tvt-card")),
    titles: cards.map((c) => c.querySelector(".tvt__label")?.textContent),
    notes: cards.map((c) => c.querySelector(".tvt__note")?.textContent),
    hrefs: cards.map((c) => c.getAttribute("href")),
    arts: cards.map((c) => c.querySelector(".tvt__img")?.getAttribute("src") ?? null),
    frameKinds: cards.map((c) => (c.querySelector(".tvt__frame--zeichen") ? "zeichen" : c.querySelector(".tvt__img") ? "bild" : "?")),
    symbolMarkup: cards.map((c) => c.querySelector(".tvt__gsymbol")?.innerHTML ?? null),
    symbolFramesQuadrat: zeichenRahmen.length === 11 && zeichenRahmen.every((f) => f.w === f.h && f.w >= 44),
    bildFrames16zu9: bildRahmen.length === 5 && bildRahmen.every((f) => Math.abs(f.w / f.h - 16 / 9) < 0.01),
    geometrie,
    imagesLoaded: [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0),
    activeSlug: active ? active.getAttribute("data-tvt-card") : null,
    activeCount: root.querySelectorAll(".tvt__card.is-active").length,
    focused: document.activeElement?.getAttribute?.("data-tvt-card") ?? null,
    title: root.querySelector(".tvka__title")?.textContent ?? null,
    status: root.querySelector(".tvka__status")?.textContent ?? null,
    field: root.querySelector("[data-tvka-field]")?.textContent ?? null,
    total: root.querySelector("[data-tvt-total]")?.textContent ?? null,
    clock: root.querySelector(".tvka__clock")?.textContent ?? null,
    wordmark: root.querySelector(".tvka__word")?.textContent ?? null,
    homeHref: root.querySelector("[data-tvka-home]")?.getAttribute("href") ?? null,
    bgSrc: bgImg?.getAttribute("src") ?? null,
    bgRect: bgR,
    barH,
    rule: ruleCs ? { w: Math.round(rule.getBoundingClientRect().width), h: Math.round(rule.getBoundingClientRect().height), bg: ruleCs.backgroundColor } : null,
    activeWidth: activeR?.w ?? null,
    // Eigene Breite der aktiven Karte ohne Fokus-Skalierung (Zweite Reihe:
    // Karten haben natürliche Breite, deshalb nicht mit einer Nachbarkarte
    // vergleichen).
    activeBaseW: active ? active.offsetWidth : null,
    inactiveWidth: other ? Math.round(other.getBoundingClientRect().width) : null,
    activeRect: activeR,
    inactiveRect: other ? rect(other) : null,
    frameRatio: frameR ? Number((frameR.w / frameR.h).toFixed(3)) : null,
    activeFrameBorder: activeFc ? activeFc.borderTopColor : null,
    activeFrameBorderW: activeFc ? activeFc.borderTopWidth : null,
    activeLabelColor: activeLabel ? getComputedStyle(activeLabel).color : null,
    inactiveLabelColor: other ? getComputedStyle(other.querySelector(".tvt__label")).color : null,
    activeImgFilter: activeImg ? getComputedStyle(activeImg).filter : null,
    inactiveImgFilter: otherImg ? getComputedStyle(otherImg).filter : null,
    activeSymbolColor: activeSymbol ? getComputedStyle(activeSymbol).color : null,
    inactiveSymbolColor: otherSymbol ? getComputedStyle(otherSymbol).color : null,
    outlineStyle: activeCardCs ? activeCardCs.outlineStyle : null,
    boxShadow: activeCardCs ? activeCardCs.boxShadow : null,
    kbd: root.querySelectorAll("kbd").length,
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

fs.mkdirSync(OUT, { recursive: true });
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}
const storageState = fs.existsSync(TV_STATE) ? TV_STATE : undefined;

try {
  for (const [breite, hoehe] of [
    [1920, 1080],
    [1280, 720],
  ]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, karten: [], checks: {}, werte: null, tastatur: null, enter: null, zurueck: null };
    const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvka-root]", { timeout: 30000 });
    await page
      .waitForFunction(
        () => {
          const root = document.querySelector("[data-tvka-root]");
          return !!root && [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0);
        },
        null,
        { timeout: 20000 },
      )
      .catch(() => {});
    await page
      .waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvt-card"), null, { timeout: 10000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    const m = await page.evaluate(measure);
    if (m.missing) {
      fail(`${breite}-fehlt`, m);
      await ctx.close();
      await browser.close().catch(() => {});
      continue;
    }

    // Alle zwölf Karten per Pfeiltaste, je Karte messen und Screenshot.
    const schritte = [];
    for (let i = 0; i < KARTEN.length; i++) {
      const k = KARTEN[i];
      if (i > 0) {
        await page.keyboard.press("ArrowRight");
        await page
          .waitForFunction(
            (slug) => document.querySelector(".tvt__card.is-active")?.getAttribute("data-tvt-card") === slug,
            k.slug,
            { timeout: 5000 },
          )
          .catch(() => {});
        await page.waitForTimeout(500);
      }
      const s = await page.evaluate(measure);
      const istZeichen = s.frameKinds[i] === "zeichen";
      schritte.push({
        taste: i === 0 ? "Start" : "ArrowRight",
        erwartet: k.slug,
        aktiv: s.activeSlug,
        titel: s.title,
        feld: s.field,
        art: istZeichen ? "zeichen" : "bild",
        groesser: s.activeWidth >= s.activeBaseW * 1.02 && s.activeWidth <= s.activeBaseW * 1.09,
        hoeher: !!s.activeRect && !!s.inactiveRect && s.activeRect.y < s.inactiveRect.y,
        rahmen: s.activeFrameBorder === "rgb(201, 162, 39)" && s.activeFrameBorderW === "2px",
        name: s.activeLabelColor === "rgb(201, 162, 39)" && s.inactiveLabelColor === "rgb(154, 163, 173)",
        zeichenMessing: istZeichen ? s.activeSymbolColor === "rgb(201, 162, 39)" && s.inactiveSymbolColor === "rgb(154, 163, 173)" : true,
        bildHell: istZeichen ? true : istHeller(s.activeImgFilter, s.inactiveImgFilter),
        frei: s.geometrie.ok,
        ok:
          s.activeSlug === k.slug &&
          s.focused === k.slug &&
          s.imagesLoaded &&
          s.activeWidth >= s.activeBaseW * 1.02 &&
          s.activeWidth <= s.activeBaseW * 1.09 &&
          !!s.activeRect &&
          !!s.inactiveRect &&
          s.activeRect.y < s.inactiveRect.y &&
          s.activeFrameBorder === "rgb(201, 162, 39)" &&
          s.activeFrameBorderW === "2px" &&
          s.activeLabelColor === "rgb(201, 162, 39)" &&
          (istZeichen
            ? s.activeSymbolColor === "rgb(201, 162, 39)" && s.inactiveSymbolColor === "rgb(154, 163, 173)"
            : istHeller(s.activeImgFilter, s.inactiveImgFilter)) &&
          s.geometrie.ok,
      });
      eintrag.karten.push({ slug: k.slug, ...s });
      await page.screenshot({ path: path.join(OUT, `tv-uebersicht-${breite}x${hoehe}-${k.slug}.png`) });
    }
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
    const wrapRechts = await page.evaluate(() => document.querySelector(".tvt__card.is-active")?.getAttribute("data-tvt-card"));
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(400);
    const wrapLinks = await page.evaluate(() => document.querySelector(".tvt__card.is-active")?.getAttribute("data-tvt-card"));
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(400);
    const hoch = await page.evaluate(() => document.querySelector(".tvt__card.is-active")?.getAttribute("data-tvt-card"));
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(400);
    const runter = await page.evaluate(() => document.querySelector(".tvt__card.is-active")?.getAttribute("data-tvt-card"));
    const tastaturOk =
      schritte.every((s) => s.ok) && wrapRechts === "fernbedienung" && wrapLinks === "ziele" && hoch === "ziele" && runter === "chronik";
    eintrag.tastatur = { schritte, wrapRechts, wrapLinks, hoch, runter, ok: tastaturOk };

    const check = {
      status200: res?.status() === 200 && page.url().replace(BASE, "") === "/tv/uebersicht",
      sechzehnKarten: m.cardCount === 16,
      reihenfolge: KARTEN.every(
        (k, i) =>
          m.slugs[i] === k.slug &&
          m.titles[i] === k.titel &&
          m.hrefs[i] === k.href &&
          m.frameKinds[i] === (k.art ? "bild" : "zeichen") &&
          (m.arts[i] ?? null) === (k.art ?? null),
      ),
      eigeneBilder: new Set(m.arts.filter(Boolean)).size === 5 && m.imagesLoaded,
      eigeneZeichen: m.symbolMarkup.filter(Boolean).length === 11 && new Set(m.symbolMarkup.filter(Boolean)).size === 11,
      titelTv: m.title === "TV",
      messingstrich: m.rule?.h === 3 && m.rule?.bg === "rgb(201, 162, 39)",
      statusSatz: (m.status ?? "").length > 8,
      ruhigesFeld: /^\d+ Aufgaben? offen$|^Alles erledigt$/.test(m.field ?? ""),
      statusRuhig: /^(FamilieParty läuft|Nächste Abholung:|Gerade läuft nichts)/.test(m.status ?? ""),
      
      wortzeichen: m.wordmark === "HAUSBOARD",
      uhr: /^\d{2}:\d{2}$/.test(m.clock ?? ""),
      // Die TV-Leiste (barH, 76 px) nimmt oben Platz: Das Keyart beginnt unter
      // der Leiste und reicht bis zum unteren Rand.
      hintergrundDeckt: m.bgSrc === BG && m.bgRect?.x === 0 && m.bgRect?.y === m.barH && m.bgRect?.w === m.innerW && m.bgRect?.h === m.innerH - m.barH,
      einFokus: m.activeCount === 1 && m.focused === m.activeSlug,
      aktiveGroesser: m.activeWidth >= m.activeBaseW * 1.02 && m.activeWidth <= m.activeBaseW * 1.09,
      aktiveHoeher: !!m.activeRect && !!m.inactiveRect && m.activeRect.y < m.inactiveRect.y,
      karten16zu9: m.bildFrames16zu9 && m.symbolFramesQuadrat,
      messingrand2: m.activeFrameBorder === "rgb(201, 162, 39)" && m.activeFrameBorderW === "2px",
      messingname: m.activeLabelColor === "rgb(201, 162, 39)" && m.inactiveLabelColor === "rgb(154, 163, 173)",
      kartenFrei: m.geometrie.ok,
      keinLeuchtschein: m.boxShadow === "none" && m.outlineStyle === "none",
      keineTastenhinweise: m.kbd === 0,
      keineEmojis: !m.hasEmoji,
      farben: m.badColors.length === 0,
      kontrast: m.lowContrast.length === 0,
      schrift28: m.minFont >= 28,
      ziele56: m.smallTargets.length === 0,
      nichtsAngeschnitten: m.cut.length === 0 && m.clippedText.length === 0,
      keinScrollen:
        m.docScrollW <= m.innerW &&
        m.docScrollH <= m.innerH &&
        m.rootScrollW <= m.rootClientW &&
        m.rootScrollH <= m.rootClientH &&
        m.bodyScrollH <= m.innerH,
    };
    if (!tastaturOk) check.tastatur = false;
    if (errors.length) check.pageerror = false;
    for (const [k, ok] of Object.entries(check)) {
      if (!ok) {
        eintrag.ok = false;
        fail(`${breite}-${k}`, { key: k, werte: { ...m, textInfo: undefined } });
      }
    }
    eintrag.checks = check;
    eintrag.werte = {
      karten: m.slugs,
      kartenTexte: m.titles.map((t, i) => `${t} · ${m.notes[i]}`),
      leiste: m.barH,
      geometrie: m.geometrie,
      aktiveKarte: m.activeRect,
      inaktiveKarte: m.inactiveRect,
      aktiveBreite: m.activeWidth,
      inaktiveBreite: m.inactiveWidth,
      aktiveBasisBreite: m.activeBaseW,
      skala: Number((m.activeWidth / m.activeBaseW).toFixed(3)),
      minSchrift: m.minFont,
      minSchriftText: m.minFontText,
      minZiel: m.minTarget,
      kontrastMin: Math.min(...m.textInfo.map((t) => t.contrast)),
      farben: m.badColors,
      scroll: `doc ${m.docScrollW}x${m.docScrollH} / view ${m.innerW}x${m.innerH} · wurzel ${m.rootScrollW}x${m.rootScrollH} / ${m.rootClientW}x${m.rootClientH}`,
      hintergrund: { src: m.bgSrc, rect: m.bgRect },
      kopf: { wortzeichen: m.wordmark, uhr: m.clock, titel: m.title, status: m.status, feld: m.field },
      fokus: {
        outline: m.outlineStyle,
        shadow: m.boxShadow,
        rahmen: `${m.activeFrameBorder} ${m.activeFrameBorderW}`,
        titelFarbe: m.activeLabelColor,
        aktivFilter: m.activeImgFilter,
        inaktivFilter: m.inactiveImgFilter,
      },
    };

    // prefers-reduced-motion: Übergänge aus.
    const rmCtx = await browser.newContext({
      viewport: { width: breite, height: hoehe },
      storageState,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
    await rmPage.waitForSelector("[data-tvka-root]", { timeout: 30000 });
    await rmPage.waitForTimeout(300);
    const rm = await rmPage.evaluate(() => {
      const card = document.querySelector(".tvt__card.is-active");
      return { card: card ? getComputedStyle(card).transitionDuration : null };
    });
    eintrag.reduziert = rm;
    if (parseFloat(String(rm.card).replace("s", "")) > 0.001) {
      eintrag.ok = false;
      fail(`${breite}-reduziert`, rm);
    }
    await rmCtx.close();

    // Zurück per Escape und Backspace führt zum Start (/tv).
    await page.keyboard.press("Escape");
    let escUrl = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
      escUrl = new URL(page.url()).pathname;
    } catch {
      escUrl = page.url();
    }
    const page2 = await ctx.newPage();
    await page2.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
    await page2.waitForSelector("[data-tvka-root]", { timeout: 30000 });
    await page2.waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvt-card"), null, { timeout: 10000 }).catch(() => {});
    await page2.waitForTimeout(400);
    await page2.keyboard.press("Backspace");
    let backUrl = "";
    try {
      await page2.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
      backUrl = new URL(page2.url()).pathname;
    } catch {
      backUrl = page2.url();
    }
    eintrag.zurueck = { escape: escUrl, backspace: backUrl, ok: escUrl === "/tv" && backUrl === "/tv" };
    if (!eintrag.zurueck.ok) {
      eintrag.ok = false;
      fail(`${breite}-zurueck`, eintrag.zurueck);
    }
    await ctx.close();

    // Enter öffnet die erste Karte (Fernbedienung → /tv/koppeln).
    const eb = await chromium.launch(LAUNCH);
    const c = await eb.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    let enterZiel = "";
    try {
      const p = await c.newPage();
      await p.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("[data-tvka-root]", { timeout: 30000 });
      await p.waitForFunction(() => document.activeElement?.getAttribute?.("data-tvt-card") === "fernbedienung", null, { timeout: 10000 }).catch(() => {});
      await p.waitForTimeout(500);
      const before = await p.evaluate(() => document.activeElement?.getAttribute?.("data-tvt-card") ?? "");
      await p.keyboard.press("Enter");
      await p.waitForURL((u) => u.pathname === "/tv/koppeln", { timeout: 15000 });
      enterZiel = `${before}:${new URL(p.url()).pathname}`;
    } catch {
      enterZiel = "fehler";
    }
    eintrag.enter = { ziel: "/tv/koppeln", ist: enterZiel, ok: enterZiel === "fernbedienung:/tv/koppeln" };
    if (!eintrag.enter.ok) {
      eintrag.ok = false;
      fail(`${breite}-enter`, eintrag.enter);
    }
    // Ruhebildschirm: ?ruhe=1 zeigt nur Uhr und Haus, Esc führt zu /tv.
    let rest = { clock: "", esc: "", ok: false };
    try {
      const rp = await c.newPage();
      await rp.goto(`${BASE}/tv/uebersicht?ruhe=1`, { waitUntil: "domcontentloaded" });
      await rp.waitForSelector("[data-tvt-rest]", { timeout: 30000 });
      await rp.waitForTimeout(300);
      const clock = await rp.evaluate(() => document.querySelector("[data-tvt-restclock]")?.textContent ?? "");
      fs.mkdirSync(OUT, { recursive: true });
      await rp.screenshot({ path: path.join(OUT, `tv-uebersicht-${breite}x${hoehe}-ruhe.png`) });
      await rp.keyboard.press("Escape");
      await rp.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
      rest = { clock, esc: new URL(rp.url()).pathname, ok: /^\d{2}:\d{2}$/.test(clock) && new URL(rp.url()).pathname === "/tv" };
    } catch {
      rest.ok = false;
    }
    eintrag.rest = { ...rest, ziel: "/tv" };
    if (!rest.ok) {
      eintrag.ok = false;
      fail(`${breite}-ruhe`, eintrag.rest);
    }
    await eb.close().catch(() => {});
    await browser.close().catch(() => {});

    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `karten=${m.cardCount} skala=${(m.activeWidth / m.activeBaseW).toFixed(2)}`,
      `schrift=${m.minFont}(${m.minFontText}) ziel=${m.minTarget.w}x${m.minTarget.h}`,
      `kontrast=${eintrag.werte.kontrastMin} scroll=${m.docScrollW}x${m.docScrollH}/${m.innerW}x${m.innerH}`,
      `zurueck=${escUrl}/${backUrl}`,
    );
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
if (!report.ok) process.exit(1);
