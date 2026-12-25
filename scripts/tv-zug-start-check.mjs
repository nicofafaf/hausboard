#!/usr/bin/env node
/**
 * TV-Seite Wochenzug (/tv/zug): Keyart als Vollbild, gleicher Kopf, Titelblock
 * links, unten die Personen des Wochenzugs (aus loadZugView) als Karten mit
 * eigenem Zeichen (nach Gerätedienst), Name und Zustand. Prüft bei
 * 1920 × 1080 und 1280 × 720 Pfeiltasten mit Umlauf, Enter (öffnet die
 * Ziehung unter /tv/zug/ziehen), Zurück (Esc/Backspace) direkt zu /tv und über
 * TvBackMemory zum vorherigen Ort (aus der Bühne per Fernbedienungsbefehl
 * „Zug“), Schrift, Ziele, Kontrast, Überlauf und prefers-reduced-motion; legt
 * Screenshots + Messwerte unter screenshots/tv-zug-keyart ab. Die Personen
 * sind die lokalen Bewohner (Nico, Selina, Lukas); der Zustand ist je Woche
 * „Noch nicht gezogen“ oder „N Punkte“ plus Gerätedienst.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const OUT = path.join(process.cwd(), "screenshots", "tv-zug-keyart");

const KARTEN = [
  { slug: "nico", titel: "Nico" },
  { slug: "selina", titel: "Selina" },
  { slug: "lukas", titel: "Lukas" },
];
const BG = "/art/keyart/start/zug-detail.jpg";
const ZIEL = "/tv/zug/ziehen";
const ZUSTAND = /^(\d+ (Punkt|Punkte)|Noch nicht gezogen) · (Spülmaschine|Waschmaschine|Frei)$/;

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};

const measure = () => {
  const root = document.querySelector("[data-tvzu-root]");
  if (!root) return { missing: true, text: document.body.innerText.slice(0, 200) };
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

  const cards = [...root.querySelectorAll("[data-tvzu-card]")];
  const active = root.querySelector(".tvzu__card.is-active");
  const activeCardCs = active ? getComputedStyle(active) : null;
  const activeLabel = active?.querySelector(".tvzu__label");
  const activeStand = active?.querySelector(".tvzu__stand");
  const activeSymbol = active?.querySelector(".tvzu__symbol");
  const other = cards.find((c) => c !== active);
  const bgImg = root.querySelector(".tvzu__bgimg");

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
    if (el.closest(".tvzu__backdrop")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }
  const clippedText = [];
  for (const c of cards) {
    const cr = c.getBoundingClientRect();
    for (const t of c.querySelectorAll(".tvzu__label, .tvzu__stand")) {
      const tr = t.getBoundingClientRect();
      if (
        t.scrollWidth > Math.ceil(tr.width) + 1 ||
        t.scrollHeight > Math.ceil(tr.height) + 1 ||
        tr.right > cr.right + 0.5
      ) {
        clippedText.push({ text: t.textContent, scrollW: t.scrollWidth, scrollH: t.scrollHeight, rect: rect(t) });
      }
    }
  }
  const activeR = active ? rect(active) : null;
  const bgR = bgImg ? rect(bgImg) : null;
  const rule = root.querySelector(".tvzu__rule");
  const ruleCs = rule ? getComputedStyle(rule) : null;

  return {
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute("data-tvzu-card")),
    titles: cards.map((c) => c.querySelector(".tvzu__label")?.textContent),
    staende: cards.map((c) => c.querySelector(".tvzu__stand")?.textContent),
    hrefs: cards.map((c) => c.getAttribute("href")),
    symbols: cards.map((c) => c.querySelectorAll("svg.tvzu__symbol").length),
    bgLoaded: !!bgImg && bgImg.complete && bgImg.naturalWidth > 0,
    activeSlug: active ? active.getAttribute("data-tvzu-card") : null,
    activeCount: root.querySelectorAll(".tvzu__card.is-active").length,
    focused: document.activeElement?.getAttribute?.("data-tvzu-card") ?? null,
    title: root.querySelector(".tvzu__title")?.textContent ?? null,
    status: root.querySelector("[data-tvzu-status]")?.textContent ?? null,
    field: root.querySelector("[data-tvzu-field]")?.textContent ?? null,
    clock: root.querySelector(".tvzu__clock")?.textContent ?? null,
    wordmark: root.querySelector(".tvzu__word")?.textContent ?? null,
    homeHref: root.querySelector("[data-tvzu-home]")?.getAttribute("href") ?? null,
    bgSrc: bgImg?.getAttribute("src") ?? null,
    bgRect: bgR,
    rule: ruleCs ? { w: Math.round(rule.getBoundingClientRect().width), h: Math.round(rule.getBoundingClientRect().height), bg: ruleCs.backgroundColor } : null,
    activeWidth: activeR?.w ?? null,
    inactiveWidth: other ? Math.round(other.getBoundingClientRect().width) : null,
    activeRect: activeR,
    inactiveRect: other ? rect(other) : null,
    activeBorder: activeCardCs ? activeCardCs.borderTopColor : null,
    activeBorderW: activeCardCs ? activeCardCs.borderTopWidth : null,
    activeLabelColor: activeLabel ? getComputedStyle(activeLabel).color : null,
    inactiveLabelColor: other ? getComputedStyle(other.querySelector(".tvzu__label")).color : null,
    activeStandColor: activeStand ? getComputedStyle(activeStand).color : null,
    inactiveStandColor: other ? getComputedStyle(other.querySelector(".tvzu__stand")).color : null,
    activeSymbolColor: activeSymbol ? getComputedStyle(activeSymbol).color : null,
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
const remoteKey = async (page, area) =>
  page.evaluate(async (id) => {
    const res = await fetch("/api/tv/key", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ command: { kind: "area", area: id } }),
    });
    return res.status;
  }, area);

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
    const res = await page.goto(`${BASE}/tv/zug`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvzu-root]", { timeout: 30000 });
    await page
      .waitForFunction(
        () => {
          const root = document.querySelector("[data-tvzu-root]");
          return !!root && [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0);
        },
        null,
        { timeout: 20000 },
      )
      .catch(() => {});
    await page
      .waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvzu-card"), null, { timeout: 10000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    const m = await page.evaluate(measure);
    if (m.missing) {
      fail(`${breite}-fehlt`, m);
      await ctx.close();
      await browser.close().catch(() => {});
      continue;
    }

    // Alle Karten per Pfeiltaste, je Karte messen und Screenshot.
    const schritte = [];
    for (let i = 0; i < KARTEN.length; i++) {
      if (i > 0) {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(350);
      }
      const s = await page.evaluate(measure);
      const k = KARTEN[i];
      schritte.push({
        taste: i === 0 ? "Start" : "ArrowRight",
        erwartet: k.slug,
        aktiv: s.activeSlug,
        titel: s.title,
        feld: s.field,
        ok: s.activeSlug === k.slug && s.focused === k.slug && s.bgLoaded,
      });
      eintrag.karten.push({ slug: k.slug, ...s });
      await page.screenshot({ path: path.join(OUT, `tv-zug-${breite}x${hoehe}-${k.slug}.png`) });
    }
    // Umlauf: nach der letzten Karte wieder zur ersten, links zurück zur letzten.
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
    const wrapRechts = await page.evaluate(() => document.querySelector(".tvzu__card.is-active")?.getAttribute("data-tvzu-card"));
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(400);
    const wrapLinks = await page.evaluate(() => document.querySelector(".tvzu__card.is-active")?.getAttribute("data-tvzu-card"));
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(400);
    const hoch = await page.evaluate(() => document.querySelector(".tvzu__card.is-active")?.getAttribute("data-tvzu-card"));
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(400);
    const runter = await page.evaluate(() => document.querySelector(".tvzu__card.is-active")?.getAttribute("data-tvzu-card"));
    const tastaturOk =
      schritte.every((s) => s.ok) && wrapRechts === "nico" && wrapLinks === "lukas" && hoch === "selina" && runter === "lukas";
    eintrag.tastatur = { schritte, wrapRechts, wrapLinks, hoch, runter, ok: tastaturOk };

    const dienste = new Set((m.staende ?? []).map((s) => String(s).split(" · ").pop()));

    const check = {
      status200: res?.status() === 200 && page.url().replace(BASE, "") === "/tv/zug",
      dreiKarten: m.cardCount === 3,
      reihenfolge: KARTEN.every((k, i) => m.slugs[i] === k.slug && m.titles[i] === k.titel),
      zielZiehung: m.hrefs.every((h) => h === ZIEL),
      zeichenJeKarte: m.symbols.every((c) => c === 1),
      zustaende: m.staende.every((t) => ZUSTAND.test(t ?? "")),
      diensteVollstaendig: dienste.size === 3 && dienste.has("Spülmaschine") && dienste.has("Waschmaschine") && dienste.has("Frei"),
      titelWochenzug: m.title === "Wochenzug",
      messingstrich: m.rule?.h === 3 && m.rule?.bg === "rgb(201, 162, 39)",
      statusSatz: /^KW \d{2} · (Noch kein Zug|Gezogen, Lauf \d+) · Spülmaschine: (Nico|Selina|Lukas), Waschmaschine: (Nico|Selina|Lukas)\.$/.test(m.status ?? ""),
      ruhigesFeld: /^3 Personen$/.test(m.field ?? ""),
      wortzeichen: m.wordmark === "HAUSBOARD",
      uhr: /^\d{2}:\d{2}$/.test(m.clock ?? ""),
      hintergrundDeckt: m.bgSrc === BG && m.bgRect?.x === 0 && m.bgRect?.y === 0 && m.bgRect?.w === m.innerW && m.bgRect?.h === m.innerH,
      einFokus: m.activeCount === 1 && m.focused === m.activeSlug,
      aktiveGroesser: m.activeWidth >= m.inactiveWidth * 1.07 && m.activeWidth <= m.inactiveWidth * 1.09,
      aktiveHoeher: m.activeRect.y < m.inactiveRect.y,
      messingrand2: m.activeBorder === "rgb(201, 162, 39)" && m.activeBorderW === "2px",
      messingzeichen: m.activeSymbolColor === "rgb(201, 162, 39)",
      messingname: m.activeLabelColor === "rgb(201, 162, 39)" && m.inactiveLabelColor === "rgb(154, 163, 173)",
      textHellAktiv: m.activeStandColor === "rgb(242, 239, 233)" && m.inactiveStandColor === "rgb(154, 163, 173)",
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
      karten: m.titles.map((t, i) => `${t} · ${m.staende[i]} · ${m.hrefs[i]}`),
      aktiveKarte: m.activeRect,
      inaktiveKarte: m.inactiveRect,
      aktiveBreite: m.activeWidth,
      inaktiveBreite: m.inactiveWidth,
      skala: Number((m.activeWidth / m.inactiveWidth).toFixed(3)),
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
        rahmen: `${m.activeBorder} ${m.activeBorderW}`,
        zeichenFarbe: m.activeSymbolColor,
        nameFarbe: m.activeLabelColor,
        standFarbe: m.activeStandColor,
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
    await rmPage.goto(`${BASE}/tv/zug`, { waitUntil: "domcontentloaded" });
    await rmPage.waitForSelector("[data-tvzu-root]", { timeout: 30000 });
    await rmPage.waitForTimeout(300);
    const rm = await rmPage.evaluate(() => {
      const card = document.querySelector(".tvzu__card.is-active");
      return { card: card ? getComputedStyle(card).transitionDuration : null };
    });
    eintrag.reduziert = rm;
    if (parseFloat(String(rm.card).replace("s", "")) > 0.001) {
      eintrag.ok = false;
      fail(`${breite}-reduziert`, rm);
    }
    await rmCtx.close();

    // Direkt geladen: Escape und Backspace führen zum Start (/tv).
    await page.keyboard.press("Escape");
    let escUrl = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
      escUrl = new URL(page.url()).pathname;
    } catch {
      escUrl = page.url();
    }
    const page2 = await ctx.newPage();
    await page2.goto(`${BASE}/tv/zug`, { waitUntil: "domcontentloaded" });
    await page2.waitForSelector("[data-tvzu-root]", { timeout: 30000 });
    await page2.waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvzu-card"), null, { timeout: 10000 }).catch(() => {});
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

    // Vorheriger Ort über TvBackMemory: aus der Bühne per Bereichsbefehl „Zug“
    // auf den Wochenzug, Escape führt zurück zur Bühne.
    let vorher = "";
    try {
      const pb = await ctx.newPage();
      await pb.goto(`${BASE}/tv/buehne`, { waitUntil: "domcontentloaded" });
      await pb.waitForSelector("[data-tvbh-root]", { timeout: 30000 });
      // Ruhiger Ausgangspunkt: Bühne steht auf Heute, dann neu laden, damit
      // die Seite diesen Stand als Basis liest.
      await remoteKey(pb, "heute");
      await pb.waitForTimeout(500);
      await pb.reload({ waitUntil: "domcontentloaded" });
      await pb.waitForSelector("[data-tvbh-root]", { timeout: 30000 });
      await pb.waitForTimeout(700);
      const keyStatus = await remoteKey(pb, "zug");
      if (keyStatus !== 200) throw new Error(`Bereichsbefehl Status ${keyStatus}`);
      await pb.waitForURL((u) => u.pathname === "/tv/zug", { timeout: 15000 });
      await pb.waitForSelector("[data-tvzu-root]", { timeout: 30000 });
      await pb.waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvzu-card"), null, { timeout: 10000 }).catch(() => {});
      await pb.waitForTimeout(400);
      await pb.keyboard.press("Escape");
      try {
        await pb.waitForURL((u) => u.pathname === "/tv/buehne", { timeout: 15000 });
        vorher = new URL(pb.url()).pathname;
      } catch {
        vorher = new URL(pb.url()).pathname;
      }
      // Bühnenstand wieder auf Heute setzen, damit nichts liegen bleibt.
      await pb.waitForSelector("[data-tvbh-root]", { timeout: 15000 }).catch(() => {});
      await pb.waitForTimeout(300);
      await remoteKey(pb, "heute").catch(() => {});
    } catch (error) {
      vorher = `fehler:${String(error).slice(0, 80)}`;
    }
    eintrag.vorherigerOrt = { erwartet: "/tv/buehne", ist: vorher, ok: vorher === "/tv/buehne" };
    if (!eintrag.vorherigerOrt.ok) {
      eintrag.ok = false;
      fail(`${breite}-vorherigerOrt`, eintrag.vorherigerOrt);
    }
    await ctx.close();

    // Enter öffnet die erste Karte (Nico → /tv/zug/ziehen, die Ziehung).
    const eb = await chromium.launch(LAUNCH);
    const c = await eb.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    let enterZiel = "";
    try {
      const p = await c.newPage();
      await p.goto(`${BASE}/tv/zug`, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("[data-tvzu-root]", { timeout: 30000 });
      await p.waitForFunction(() => document.activeElement?.getAttribute?.("data-tvzu-card") === "nico", null, { timeout: 10000 }).catch(() => {});
      await p.waitForTimeout(500);
      const before = await p.evaluate(() => document.activeElement?.getAttribute?.("data-tvzu-card") ?? "");
      await p.keyboard.press("Enter");
      await p.waitForURL((u) => u.pathname === ZIEL, { timeout: 15000 });
      await p.waitForSelector(".tvzug", { timeout: 15000 });
      enterZiel = `${before}:${new URL(p.url()).pathname}`;
    } catch {
      enterZiel = "fehler";
    }
    eintrag.enter = { ziel: ZIEL, ist: enterZiel, ok: enterZiel === `nico:${ZIEL}` };
    if (!eintrag.enter.ok) {
      eintrag.ok = false;
      fail(`${breite}-enter`, eintrag.enter);
    }
    await eb.close().catch(() => {});
    await browser.close().catch(() => {});

    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `karten=${m.cardCount} skala=${(m.activeWidth / m.inactiveWidth).toFixed(2)}`,
      `schrift=${m.minFont}(${m.minFontText}) ziel=${m.minTarget.w}x${m.minTarget.h}`,
      `kontrast=${eintrag.werte.kontrastMin} scroll=${m.docScrollW}x${m.docScrollH}/${m.innerW}x${m.innerH}`,
      `zurueck=${escUrl}/${backUrl} vorher=${vorher}`,
    );
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
if (!report.ok) process.exit(1);
