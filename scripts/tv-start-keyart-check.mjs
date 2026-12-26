#!/usr/bin/env node
/**
 * TV-Start mit Keyart (/tv): vollflächiges Bild, Titelblock links, unten fünf
 * 16:9-Karten. Prüft bei 1920 × 1080 und 1280 × 720 alle fünf Karten per
 * Pfeiltaste, misst Schrift, Ziele, Kontrast, Überlauf und Bildwechsel und
 * legt Screenshots + Messwerte unter screenshots/tv-start-keyart ab.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3017 TV_STATE=/tmp/tv-state.json \
 *     node scripts/tv-start-keyart-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const OUT = path.join(process.cwd(), "screenshots", "tv-start-keyart");

const KARTEN = [
  {
    slug: "heute",
    titel: "Heute",
    status: "Der Tag ist geordnet.",
    feld: "2 Aufgaben offen",
    art: "/art/keyart/start/heute.jpg",
  },
  {
    slug: "essen",
    titel: "Essen",
    status: "Wochenplan und Einkauf.",
    feld: "Einkauf offen",
    art: "/art/keyart/start/essen.jpg",
  },
  {
    slug: "haus",
    titel: "Haus",
    status: "Räume, Müll und Aufgaben.",
    feld: "Müll ansteht",
    art: "/art/keyart/start/haus.jpg",
  },
  {
    slug: "tv",
    titel: "TV",
    status: "Fernsehen und Bild spiegeln.",
    feld: "Fernseher bereit",
    art: "/art/keyart/start/tv.jpg",
  },
  {
    slug: "spiele",
    titel: "Spiele",
    status: "Eine Runde ist offen.",
    feld: "Runde offen",
    art: "/art/keyart/start/spiele.jpg",
  },
];

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};

const measure = () => {
  const root = document.querySelector("[data-tvka-root]");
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

  const cards = [...root.querySelectorAll("[data-tvs-card]")];
  const active = root.querySelector(".tvs__card.is-active");
  const activeFrame = active?.querySelector(".tvs__frame");
  const activeFc = activeFrame ? getComputedStyle(activeFrame) : null;
  const activeCardCs = active ? getComputedStyle(active) : null;
  const activeImg = active?.querySelector(".tvs__img");
  const activeLabel = active?.querySelector(".tvs__label");
  const other = cards.find((c) => c !== active);
  const otherImg = other?.querySelector(".tvs__img");
  const otherFrame = other?.querySelector(".tvs__frame");
  const activeBg = root.querySelector('[data-tvka-bg="true"]');
  const bgImg = activeBg?.querySelector("img");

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

  const activeR = active ? rect(active) : null;
  const frameR = activeFrame ? rect(activeFrame) : null;
  const bgR = bgImg ? rect(bgImg) : null;

  return {
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute("data-tvs-card")),
    titles: cards.map((c) => c.querySelector(".tvs__label")?.textContent),
    activeSlug: active ? active.getAttribute("data-tvs-card") : null,
    activeCount: root.querySelectorAll(".tvs__card.is-active").length,
    focused: document.activeElement?.getAttribute?.("data-tvs-card") ?? null,
    title: root.querySelector("[data-tvka-title]")?.textContent ?? null,
    status: root.querySelector("[data-tvka-status]")?.textContent ?? null,
    pill: root.querySelector("[data-tvka-field]")?.textContent ?? null,
    clock: root.querySelector(".tvka__clock")?.textContent ?? null,
    wordmark: root.querySelector(".tvka__word")?.textContent ?? null,
    date: root.querySelector(".tvka__date")?.textContent ?? null,
    bgSrc: bgImg?.getAttribute("src") ?? null,
    bgOpacity: activeBg ? getComputedStyle(activeBg).opacity : null,
    bgRects: [...root.querySelectorAll(".tvka__bg")].map((b) => ({
      slug: b.getAttribute("data-tvka-bg-card"),
      opacity: getComputedStyle(b).opacity,
    })),
    bgRect: bgR,
    activeWidth: activeR?.w ?? null,
    inactiveWidth: other ? Math.round(other.getBoundingClientRect().width) : null,
    activeRect: activeR,
    inactiveRect: other ? rect(other) : null,
    frameRatio: frameR ? Number((frameR.w / frameR.h).toFixed(3)) : null,
    activeFrameBorder: activeFc ? activeFc.borderTopColor : null,
    activeFrameBorderW: activeFc ? activeFc.borderTopWidth : null,
    inactiveFrameBorder: otherFrame ? getComputedStyle(otherFrame).borderTopColor : null,
    activeLabelColor: activeLabel ? getComputedStyle(activeLabel).color : null,
    inactiveLabelColor: other ? getComputedStyle(other.querySelector(".tvs__label")).color : null,
    activeImgFilter: activeImg ? getComputedStyle(activeImg).filter : null,
    inactiveImgFilter: otherImg ? getComputedStyle(otherImg).filter : null,
    outline: activeCardCs ? activeCardCs.outlineStyle + " " + activeCardCs.outlineWidth : null,
    outlineStyle: activeCardCs ? activeCardCs.outlineStyle : null,
    boxShadow: activeCardCs ? activeCardCs.boxShadow : null,
    activeCardTransition: activeCardCs ? activeCardCs.transitionDuration : null,
    kbd: root.querySelectorAll("kbd").length,
    navLinks: root.querySelectorAll("nav a").length,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    textInfo,
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast,
    smallTargets,
    minTarget,
    cut,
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
};

fs.mkdirSync(OUT, { recursive: true });
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
// Lokale Prüfumgebung: Systembibliotheken liegen unter /tmp/chromedeps.
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  const libPath = ["/tmp/chromedeps/usr/lib/x86_64-linux-gnu", "/tmp/chromedeps/lib/x86_64-linux-gnu"];
  if (fs.existsSync("/tmp/chromedeps/etc/fonts")) libPath.push("/tmp/chromedeps/etc/fonts");
  LAUNCH.env = { ...process.env, LD_LIBRARY_PATH: libPath.slice(0, 2).join(":"), FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts" };
}
const storageState = fs.existsSync(TV_STATE) ? TV_STATE : undefined;

try {
  for (const [breite, hoehe] of [
    [1920, 1080],
    [1280, 720],
  ]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, karten: [], checks: {}, werte: null, tastatur: null };
    const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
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
      .waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvs-card"), null, { timeout: 10000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    const m = await page.evaluate(measure);
    if (m.missing) {
      fail(`${breite}-fehlt`, m);
      await ctx.close();
      await browser.close().catch(() => {});
      continue;
    }

    // Durch alle fünf Karten per Pfeiltaste, je Karte messen + Screenshot.
    const startIdx = KARTEN.findIndex((k) => k.slug === m.activeSlug);
    const startKarte = startIdx >= 0 ? KARTEN[startIdx] : null;
    const erste = await page.evaluate(measure);
    // Sicher auf Karte 1 gehen (falls der Server-Fokus abweicht).
    for (let i = 0; i < KARTEN.length; i++) {
      const s = await page.evaluate(measure);
      if (s.activeSlug === "heute") break;
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(300);
    }
    await page.waitForTimeout(250);

    const schritte = [];
    for (let i = 0; i < KARTEN.length; i++) {
      if (i > 0) {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(700);
      }
      const s = await page.evaluate(measure);
      const k = KARTEN[i];
      const stepOk =
        s.activeSlug === k.slug &&
        s.focused === k.slug &&
        s.title === k.titel &&
        s.status === k.status &&
        s.pill === k.feld &&
        s.bgSrc === k.art;
      schritte.push({
        taste: i === 0 ? "Start" : "ArrowRight",
        erwartet: k.slug,
        aktiv: s.activeSlug,
        titel: s.title,
        status: s.status,
        feld: s.pill,
        bg: s.bgSrc,
        ok: stepOk,
      });
      eintrag.karten.push({ slug: k.slug, ...s });
      await page.screenshot({ path: path.join(OUT, `tv-start-${breite}x${hoehe}-${k.slug}.png`) });
    }
    // Umlauf: rechts von Spiele -> Heute, links -> Spiele, oben -> TV, unten -> Spiele.
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(420);
    const wrapRechts = await page.evaluate(() => document.querySelector(".tvs__card.is-active")?.getAttribute("data-tvs-card"));
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(420);
    const wrapLinks = await page.evaluate(() => document.querySelector(".tvs__card.is-active")?.getAttribute("data-tvs-card"));
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(420);
    const hoch = await page.evaluate(() => document.querySelector(".tvs__card.is-active")?.getAttribute("data-tvs-card"));
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(420);
    const runter = await page.evaluate(() => document.querySelector(".tvs__card.is-active")?.getAttribute("data-tvs-card"));
    const tastaturOk =
      schritte.every((s) => s.ok) && wrapRechts === "heute" && wrapLinks === "spiele" && hoch === "tv" && runter === "spiele";
    eintrag.tastatur = { schritte, wrapRechts, wrapLinks, hoch, runter, ok: tastaturOk };

    // Messwerte der Startansicht (Karte Heute).
    const check = {
      status200: res?.status() === 200 && page.url().replace(BASE, "") === "/tv",
      fuenfKarten: m.cardCount === 5,
      reihenfolge: KARTEN.every((k, i) => m.slugs[i] === k.slug && m.titles[i] === k.titel),
      wortzeichen: m.wordmark === "HAUSBOARD",
      uhr: /^\d{2}:\d{2}$/.test(m.clock ?? ""),
      datum: (m.date ?? "").length > 5,
      einFokus: m.activeCount === 1 && m.focused === m.activeSlug,
      hintergrundDeckt: m.bgRect?.x === 0 && m.bgRect?.y === 0 && m.bgRect?.w === m.innerW && m.bgRect?.h === m.innerH,
      hintergrundWechselt: schritte.every((s) => s.bg === KARTEN.find((k) => k.slug === s.aktiv)?.art),
      titelStatusFeldWechseln: new Set(eintrag.karten.map((s) => s.status)).size === 5 && new Set(eintrag.karten.map((s) => s.pill)).size === 5,
      aktiveGroesser: m.activeWidth >= m.inactiveWidth * 1.07 && m.activeWidth <= m.inactiveWidth * 1.09,
      aktiveHoeher: m.activeRect.y < m.inactiveRect.y,
      karten16zu9: Math.abs((m.frameRatio ?? 0) - 16 / 9) < 0.01,
      messingrand2: m.activeFrameBorder === "rgb(201, 162, 39)" && m.activeFrameBorderW === "2px",
      messingname: m.activeLabelColor === "rgb(201, 162, 39)" && m.inactiveLabelColor === "rgb(154, 163, 173)",
      bildHell: m.activeImgFilter !== m.inactiveImgFilter && /brightness\(1\)/.test(m.activeImgFilter ?? ""),
      keinLeuchtschein: m.boxShadow === "none" && m.outlineStyle === "none",
      keineTastenhinweise: m.kbd === 0,
      keineEmojis: !m.hasEmoji,
      farben: m.badColors.length === 0,
      kontrast: m.lowContrast.length === 0,
      schrift28: m.minFont >= 28,
      ziele56: m.smallTargets.length === 0,
      nichtsAngeschnitten: m.cut.length === 0,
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
      karten: m.cards,
      aktiveKarte: m.activeRect,
      inaktiveKarte: m.inactiveRect,
      aktiveBreite: m.activeWidth,
      inaktiveBreite: m.inactiveWidth,
      skala: Number((m.activeWidth / m.inactiveWidth).toFixed(3)),
      frameVerhaeltnis: m.frameRatio,
      minSchrift: m.minFont,
      minSchriftText: m.minFontText,
      minZiel: m.minTarget,
      kontrastMin: Math.min(...m.textInfo.map((t) => t.contrast)),
      farben: m.badColors,
      scroll: `doc ${m.docScrollW}x${m.docScrollH} / view ${m.innerW}x${m.innerH} · wurzel ${m.rootScrollW}x${m.rootScrollH} / ${m.rootClientW}x${m.rootClientH}`,
      hintergrund: { src: m.bgSrc, rect: m.bgRect, opacities: m.bgRects },
      fokus: {
        outline: m.outline,
        shadow: m.boxShadow,
        rahmen: `${m.activeFrameBorder} ${m.activeFrameBorderW}`,
        titelFarbe: m.activeLabelColor,
        aktivFilter: m.activeImgFilter,
        inaktivFilter: m.inactiveImgFilter,
      },
      kopf: { wortzeichen: m.wordmark, uhr: m.clock, datum: m.date },
    };

    // prefers-reduced-motion: Übergänge aus.
    const rmCtx = await browser.newContext({
      viewport: { width: breite, height: hoehe },
      storageState,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
    await rmPage.waitForSelector("[data-tvka-root]", { timeout: 30000 });
    await rmPage.waitForTimeout(300);
    const rm = await rmPage.evaluate(() => {
      const card = document.querySelector(".tvs__card.is-active");
      const bg = document.querySelector(".tvka__bg.is-active");
      return {
        card: card ? getComputedStyle(card).transitionDuration : null,
        bg: bg ? getComputedStyle(bg).transitionDuration : null,
      };
    });
    eintrag.reduziert = rm;
    const dauerOk = (v) => parseFloat(String(v).replace("s", "")) <= 0.001;
    if (!dauerOk(rm.card) || !dauerOk(rm.bg)) {
      eintrag.ok = false;
      fail(`${breite}-reduziert`, rm);
    }
    await rmCtx.close();
    await ctx.close();

    // OK/Enter öffnet die aktive Karte.
    const eb = await chromium.launch(LAUNCH);
    const c = await eb.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    let enterZiel = "";
    let enterKarte = "";
    const ziele = { heute: "/tv/buehne", essen: "/tv/essen", haus: "/tv/haus", tv: "/tv/uebersicht", spiele: "/tv/spiele" };
    try {
      const p = await c.newPage();
      await p.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("[data-tvka-root]", { timeout: 30000 });
      await p.waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvs-card"), null, { timeout: 10000 }).catch(() => {});
      await p.waitForTimeout(800);
      enterKarte = await p.evaluate(() => document.activeElement?.getAttribute?.("data-tvs-card") ?? "");
      await p.keyboard.press("Enter");
      await p.waitForURL((u) => u.pathname === ziele[enterKarte], { timeout: 15000 });
      enterZiel = new URL(p.url()).pathname;
    } catch {
      enterZiel = "fehler";
    }
    eintrag.enter = { karte: enterKarte, ziel: ziele[enterKarte], ist: enterZiel, ok: enterZiel === ziele[enterKarte] };
    if (!eintrag.enter.ok) {
      eintrag.ok = false;
      fail(`${breite}-enter`, eintrag.enter);
    }
    await eb.close().catch(() => {});

    await browser.close().catch(() => {});
    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `karten=${m.cardCount} aktiv=${m.activeSlug} skala=${(m.activeWidth / m.inactiveWidth).toFixed(2)}`,
      `schrift=${m.minFont}(${m.minFontText}) ziel=${m.minTarget.w}x${m.minTarget.h}`,
      `kontrast=${eintrag.werte.kontrastMin} scroll=${m.docScrollW}x${m.docScrollH}/${m.innerW}x${m.innerH}`,
      `reduziert=${rm.card}/${rm.bg}`,
    );
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
if (!report.ok) process.exit(1);
