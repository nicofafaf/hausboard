#!/usr/bin/env node
/**
 * Endprüfung für die neu gebaute TV-Startseite /tv.
 *
 * Prüft bei 1280 × 720 und 1920 × 1080:
 * 1. Genau eine Navigation: fünf Karten (Heute, Alltag, Küche, Spiele, Haus),
 *    keine zweite Bereichsleiste, jeder Name nur einmal als Karte beschriftet.
 * 2. „Lobby öffnen“ ist ein echter Knopf im Layout, ≥ 56 px hoch, sichtbar,
 *    ohne Überlappung mit Text oder Karten.
 * 3. Keine zwei überlappenden Rechtecke der sichtbaren Bedienelemente.
 * 4. Eigener Fokusring in warmem Licht/Messing, kein blauer Browserrahmen.
 * 5. Kein Scrollen, Text ≥ 28 px, Kontrast ≥ 4,5:1, nur die vier Farben.
 * 6. Pfeiltasten wechseln die Karte, Enter öffnet Karte bzw. Lobby.
 * 7. prefers-reduced-motion schaltet Übergänge ab.
 * Legt Screenshots und Messwerte unter screenshots/tv-start-final ab.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const OUT = path.join(process.cwd(), "screenshots", "tv-start-final");
const KARTEN = [
  { slug: "heute", titel: "Heute" },
  { slug: "alltag", titel: "Alltag" },
  { slug: "kueche", titel: "Küche" },
  { slug: "spiele", titel: "Spiele" },
  { slug: "haus", titel: "Haus" },
];

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 900));
};

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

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
    rgb.length >= 3 && palette.some((p) => Math.abs(p[0] - rgb[0]) <= 1 && Math.abs(p[1] - rgb[1]) <= 1 && Math.abs(p[2] - rgb[2]) <= 1);
  const blueish = (rgb) => rgb.length >= 3 && rgb[2] > rgb[0] + 24 && rgb[2] > rgb[1] + 24;
  const lum = (rgb) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const contrastWith = (rgb, bgRgb) => {
    const a = lum(rgb);
    const b = lum(bgRgb);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  const eigeneFlaeche = (el) => {
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const raw = cs.backgroundColor;
      const rgb = parseRGB(raw);
      if (rgb.length >= 3 && (rgb[3] ?? 1) > 0.85 && raw !== "rgba(0, 0, 0, 0)") return rgb;
      cur = cur.parentElement;
    }
    return [11, 13, 16];
  };
  const sichtbar = (el) => {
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
  const lobby = root.querySelector("[data-tv-lobby-open]");
  const label = (sel) => root.querySelector(sel)?.textContent?.trim() ?? null;

  // Genau eine Navigation: keine zweite Bereichsleiste, keine doppelten Namen.
  const namen = ["Heute", "Alltag", "Küche", "Spiele", "Haus"];
  const alleLinks = [...document.querySelectorAll("a[href]")].filter(sichtbar);
  const navLinks = alleLinks.filter((a) => namen.includes((a.textContent ?? "").trim()));
  const doppelte = navLinks
    .map((a) => (a.textContent ?? "").trim())
    .filter((t, i, arr) => arr.indexOf(t) !== i);
  const navRows = [...document.querySelectorAll(".tvbar, .bp__tabs, [data-tvs-tabs], nav")].filter(sichtbar).length;

  // Rechtecke der sichtbaren Blöcke (Blattknoten, keine Eltern-Kinder).
  const boxAus = (el) => (el && sichtbar(el) ? rect(el) : null);
  const bloecke = [];
  const add = (name, el) => {
    const b = boxAus(el);
    if (b) bloecke.push({ name, ...b });
  };
  add("brand", root.querySelector(".tvs__brand"));
  add("clock", root.querySelector(".tvs__clock"));
  add("date", root.querySelector(".tvs__date"));
  add("title", root.querySelector(".tvs__title"));
  add("rule", root.querySelector(".tvs__rule"));
  add("status", root.querySelector(".tvs__status"));
  add("meta", root.querySelector(".tvs__meta"));
  cards.forEach((c) => {
    add(`frame:${c.getAttribute("data-tvs-card")}`, c.querySelector(".tvs__frame"));
    add(`label:${c.getAttribute("data-tvs-card")}`, c.querySelector(".tvs__label"));
  });
  add("lobby", lobby);
  const ueberlappungen = [];
  for (let i = 0; i < bloecke.length; i++) {
    for (let j = i + 1; j < bloecke.length; j++) {
      const a = bloecke[i];
      const b = bloecke[j];
      const ox = Math.min(a.r, b.r) - Math.max(a.x, b.x);
      const oy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
      if (ox > 0.5 && oy > 0.5) {
        ueberlappungen.push({ a: a.name, b: b.name, ox: Math.round(ox * 10) / 10, oy: Math.round(oy * 10) / 10 });
      }
    }
  }

  // Farben, Schrift, Kontrast.
  let minFont = 999;
  let minFontText = "";
  const textInfo = [];
  const colors = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !sichtbar(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
    const rgb = parseRGB(cs.color);
    colors.push({ rolle: "text", text: text.slice(0, 20), raw: cs.color, rgb });
    textInfo.push({ text: text.slice(0, 24), px: size, color: cs.color, bg: `rgb(${eigeneFlaeche(el).slice(0, 3).join(", ")})`, contrast: Number(contrastWith(rgb, eigeneFlaeche(el)).toFixed(2)) });
  }
  for (const el of root.querySelectorAll("*")) {
    if (!sichtbar(el)) continue;
    const cs = getComputedStyle(el);
    const cls = String(el.className || el.tagName).slice(0, 30);
    for (const [rolle, c] of [
      ["border", cs.borderTopColor],
      ["border", cs.borderBottomColor],
      ["border", cs.borderLeftColor],
      ["border", cs.borderRightColor],
      ["bg", cs.backgroundColor],
      ["outline", cs.outlineColor],
    ]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.push({ rolle, el: cls, raw: c, rgb: parseRGB(c) });
    }
  }
  const badColors = colors.filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb)).map((c) => `${c.rolle}:${c.el ?? c.text ?? ""}:${c.raw}`);
  const blueColors = colors.filter((c) => (c.rgb[3] ?? 1) > 0.05 && blueish(c.rgb)).map((c) => `${c.rolle}:${c.el ?? c.text ?? ""}:${c.raw}`);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);

  // Fokus: jeder Link im Start bekommt einen eigenen Ring, nie Blau.
  const fokusProben = [];
  for (const el of [root.querySelector(".tvs__brand"), ...cards, lobby].filter(Boolean)) {
    el.focus({ preventScroll: true });
    const cs = getComputedStyle(el);
    fokusProben.push({
      name: el.getAttribute("data-tvs-card") ?? (el === lobby ? "lobby" : "brand"),
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineColor: cs.outlineColor,
      boxShadow: cs.boxShadow,
      blue: blueish(parseRGB(cs.outlineColor)),
    });
  }
  // Fokus zurück auf die aktive Karte.
  active?.focus({ preventScroll: true });
  const activeFokus = active ? getComputedStyle(active) : null;

  // Sichtbarer Rahmen: nichts wird angeschnitten.
  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!sichtbar(el)) continue;
    if (el.closest(".tvs__backdrop")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }

  const lobbyR = lobby ? rect(lobby) : null;
  const bgAktiv = root.querySelector(".tvs__bg.is-active");
  return {
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute("data-tvs-card")),
    titles: cards.map((c) => c.querySelector(".tvs__label")?.textContent?.trim()),
    activeSlug: active?.getAttribute("data-tvs-card") ?? null,
    activeCount: root.querySelectorAll(".tvs__card.is-active").length,
    focused: document.activeElement?.getAttribute?.("data-tvs-card") ?? null,
    title: label("[data-tvka-title]"),
    status: label("[data-tvka-status]"),
    field: label("[data-tvka-field]"),
    clock: label(".tvs__clock"),
    wordmark: label(".tvs__word"),
    date: label(".tvs__date"),
    bgSrc: bgAktiv?.querySelector("img")?.getAttribute("src") ?? null,
    navRows,
    navLinks: navLinks.length,
    doppelte,
    lobby: lobbyR,
    lobbyText: lobby?.textContent?.trim() ?? null,
    lobbyVisible: lobby ? sichtbar(lobby) : false,
    bloecke,
    ueberlappungen,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    contrastMin: textInfo.length ? Math.min(...textInfo.map((t) => t.contrast)) : 0,
    lowContrast,
    badColors: [...new Set(badColors)].slice(0, 8),
    blueColors: [...new Set(blueColors)].slice(0, 8),
    fokusProben,
    activeOutline: activeFokus ? `${activeFokus.outlineStyle} ${activeFokus.outlineWidth} ${activeFokus.outlineColor}` : null,
    activeBoxShadow: activeFokus ? activeFokus.boxShadow : null,
    activeBorder: active ? getComputedStyle(active.querySelector(".tvs__frame")).borderTopColor : null,
    activeLabelColor: active ? getComputedStyle(active.querySelector(".tvs__label")).color : null,
    cut,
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
    scrollY: window.scrollY,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    cssHas: [...document.styleSheets].some((s) => {
      try {
        return [...s.cssRules].some((r) => /:has\(|color-mix\(/.test(r.cssText));
      } catch {
        return false;
      }
    }),
  };
};

fs.mkdirSync(OUT, { recursive: true });

try {
  for (const [breite, hoehe] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, checks: {}, werte: null };
    const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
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

    const m = await page.evaluate(measure);
    if (m.missing) {
      fail(`${breite}-fehlt`, m);
      await ctx.close();
      await browser.close().catch(() => {});
      continue;
    }

    const check = {
      status200: res?.status() === 200 && new URL(page.url()).pathname === "/tv",
      eineNavigation: m.navRows === 0 && m.navLinks === 5 && m.doppelte.length === 0 && m.cardCount === 5,
      kartenReihenfolge: KARTEN.every((k, i) => m.slugs[i] === k.slug && m.titles[i] === k.titel),
      namenEinmal: new Set(m.titles).size === 5,
      kopf: m.wordmark === "HAUSBOARD" && /^\d{2}:\d{2}$/.test(m.clock ?? "") && (m.date ?? "").length > 5 && !!m.title,
      lobbySichtbar: m.lobbyVisible && !!m.lobby && m.lobby.w >= 56 && m.lobby.h >= 56 && m.lobby.h >= 56 && m.lobbyText === "Lobby öffnen",
      lobbyImBild: !!m.lobby && m.lobby.x >= 0 && m.lobby.y >= 0 && m.lobby.r <= m.innerW && m.lobby.b <= m.innerH,
      keineUeberlappung: m.ueberlappungen.length === 0,
      einFokus: m.activeCount === 1 && m.focused === m.activeSlug,
      fokusEigen: m.fokusProben.every(
        (p) => p.outlineStyle === "solid" && parseFloat(p.outlineWidth) >= 3 && !p.blue && p.boxShadow === "none" && /rgb\(242, 239, 233\)|rgb\(201, 162, 39\)/.test(p.outlineColor),
      ),
      auswahlMessing: m.activeBorder === "rgb(201, 162, 39)" && m.activeLabelColor === "rgb(201, 162, 39)",
      keineBlauenFarben: m.blueColors.length === 0,
      farben: m.badColors.length === 0,
      kontrast: m.lowContrast.length === 0,
      schrift28: m.minFont >= 28,
      keineEmojis: !m.hasEmoji,
      keinHas: !m.cssHas,
      nichtsAngeschnitten: m.cut.length === 0,
      keinScrollen:
        m.docScrollW <= m.innerW &&
        m.docScrollH <= m.innerH &&
        m.bodyScrollW <= m.innerW &&
        m.bodyScrollH <= m.innerH &&
        m.rootScrollW <= m.rootClientW &&
        m.rootScrollH <= m.rootClientH &&
        m.scrollY === 0,
      keineSeitenfehler: errors.length === 0,
    };
    for (const [k, ok] of Object.entries(check)) {
      if (!ok) {
        eintrag.ok = false;
        fail(`${breite}-${k}`, { key: k, werte: { ...m, textInfo: undefined, bloecke: undefined, fokusProben: undefined } });
      }
    }

    // Screenshots: Start (Heute), nach zwei Pfeiltasten (Küche), Lobby im Fokus.
    await page.screenshot({ path: path.join(OUT, `tv-start-${breite}x${hoehe}-heute.png`) });
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(120);
    const s1 = await page.evaluate(() => ({
      slug: document.activeElement?.getAttribute?.("data-tvs-card") ?? null,
      aktiv: document.querySelector(".tvs__card.is-active")?.getAttribute("data-tvs-card") ?? null,
      titel: document.querySelector(".tvs__title")?.textContent?.trim() ?? null,
      status: document.querySelector("[data-tvka-status]")?.textContent?.trim() ?? null,
      feld: document.querySelector("[data-tvka-field]")?.textContent?.trim() ?? null,
      bg: document.querySelector(".tvs__bg.is-active img")?.getAttribute("src") ?? null,
      scrollY: window.scrollY,
    }));
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(450);
    const s2 = await page.evaluate(() => ({
      slug: document.activeElement?.getAttribute?.("data-tvs-card") ?? null,
      aktiv: document.querySelector(".tvs__card.is-active")?.getAttribute("data-tvs-card") ?? null,
      titel: document.querySelector(".tvs__title")?.textContent?.trim() ?? null,
      status: document.querySelector("[data-tvka-status]")?.textContent?.trim() ?? null,
      feld: document.querySelector("[data-tvka-field]")?.textContent?.trim() ?? null,
      bg: document.querySelector(".tvs__bg.is-active img")?.getAttribute("src") ?? null,
      scrollY: window.scrollY,
    }));
    await page.screenshot({ path: path.join(OUT, `tv-start-${breite}x${hoehe}-kueche.png`) });

    // Umlauf und Lobby-Fokus.
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(150);
    const wrap = await page.evaluate(() => document.querySelector(".tvs__card.is-active")?.getAttribute("data-tvs-card") ?? null);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(150);
    const lobbyFokus = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        istLobby: el.hasAttribute("data-tv-lobby-open"),
        text: el.textContent?.trim(),
        outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
        boxShadow: cs.boxShadow,
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      };
    });
    await page.screenshot({ path: path.join(OUT, `tv-start-${breite}x${hoehe}-lobby.png`) });
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(100);
    const zurueckKarte = await page.evaluate(() => document.activeElement?.getAttribute?.("data-tvs-card") ?? null);

    const tastatur = {
      rechts1: s1,
      rechts2: s2,
      umlauf: wrap,
      lobbyFokus,
      zurueckKarte,
      ok:
        s1.slug === "alltag" &&
        s1.aktiv === "alltag" &&
        s1.titel === "Alltag" &&
        s1.scrollY === 0 &&
        s2.slug === "kueche" &&
        s2.aktiv === "kueche" &&
        s2.titel === "Küche" &&
        s2.bg !== s1.bg &&
        s2.status !== s1.status &&
        s2.feld !== s1.feld &&
        s2.scrollY === 0 &&
        wrap === "spiele" &&
        !!lobbyFokus &&
        lobbyFokus.istLobby &&
        lobbyFokus.text === "Lobby öffnen" &&
        lobbyFokus.outline.startsWith("solid") &&
        !/rgb\(0, 0, 238\)|rgb\(0, 95, 204\)/.test(lobbyFokus.outline) &&
        lobbyFokus.boxShadow === "none" &&
        zurueckKarte === "spiele",
    };
    if (!tastatur.ok) {
      eintrag.ok = false;
      fail(`${breite}-tastatur`, tastatur);
    }
    eintrag.tastatur = tastatur;

    // prefers-reduced-motion.
    const rmCtx = await browser.newContext({ viewport: { width: breite, height: hoehe }, reducedMotion: "reduce", deviceScaleFactor: 1 });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await rmPage.waitForSelector("[data-tvs-root]", { timeout: 30000 });
    await rmPage.waitForTimeout(250);
    const rm = await rmPage.evaluate(() => {
      const d = (el) => (el ? getComputedStyle(el).transitionDuration : null);
      return {
        card: d(document.querySelector(".tvs__card.is-active")),
        bg: d(document.querySelector(".tvs__bg.is-active")),
        lobby: d(document.querySelector("[data-tv-lobby-open]")),
      };
    });
    const dauerOk = (v) => parseFloat(String(v).replace("s", "")) <= 0.001;
    if (!dauerOk(rm.card) || !dauerOk(rm.bg) || !dauerOk(rm.lobby)) {
      eintrag.ok = false;
      fail(`${breite}-reduziert`, rm);
    }
    eintrag.reduziert = rm;
    await rmCtx.close();
    await ctx.close();
    await browser.close().catch(() => {});

    // Enter öffnet Karte (Heute -> /tv/buehne) und Lobby (runter + Enter -> /tv/lobby).
    const eb = await chromium.launch(LAUNCH);
    const c = await eb.newContext({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: 1 });
    const ziel = { karte: "Heute", kartenZiel: "/tv/buehne", lobbyZiel: "/tv/lobby", ist: [], ok: false };
    try {
      const p = await c.newPage();
      await p.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await p.waitForSelector("[data-tvs-root]", { timeout: 30000 });
      await p.waitForTimeout(700);
      await p.keyboard.press("Enter");
      await p.waitForURL((u) => u.pathname === ziel.kartenZiel, { timeout: 15000 });
      ziel.ist.push(new URL(p.url()).pathname);

      const p2 = await c.newPage();
      await p2.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await p2.waitForSelector("[data-tvs-root]", { timeout: 30000 });
      await p2.waitForTimeout(700);
      await p2.keyboard.press("ArrowDown");
      await p2.waitForTimeout(150);
      await p2.keyboard.press("Enter");
      await p2.waitForURL((u) => u.pathname === ziel.lobbyZiel, { timeout: 15000 });
      ziel.ist.push(new URL(p2.url()).pathname);
      ziel.ok = ziel.ist[0] === ziel.kartenZiel && ziel.ist[1] === ziel.lobbyZiel;
    } catch (error) {
      ziel.fehler = String(error).slice(0, 300);
    }
    await eb.close().catch(() => {});
    if (!ziel.ok) {
      eintrag.ok = false;
      fail(`${breite}-enter`, ziel);
    }
    eintrag.enter = ziel;

    eintrag.checks = check;
    eintrag.werte = {
      minSchrift: m.minFont,
      minSchriftText: m.minFontText,
      kontrastMin: m.contrastMin,
      lobby: m.lobby,
      ueberlappungen: m.ueberlappungen.length,
      scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH} · wurzel ${m.rootScrollW}x${m.rootScrollH} / ${m.rootClientW}x${m.rootClientH}`,
      fokus: m.fokusProben,
      activeOutline: m.activeOutline,
      activeBorder: m.activeBorder,
      activeLabelColor: m.activeLabelColor,
    };
    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `karten=${m.cardCount} nav=${m.navLinks}/${m.navRows} lobby=${m.lobby?.w}x${m.lobby?.h}@${m.lobby?.x},${m.lobby?.y}`,
      `ueberlappung=${m.ueberlappungen.length} schrift=${m.minFont} kontrastMin=${m.contrastMin}`,
      `scroll=${m.docScrollW}x${m.docScrollH}/${m.innerW}x${m.innerH}`,
    );
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key), enter: report.breiten.map((b) => b.enter) }, null, 2));
if (!report.ok) process.exit(1);
