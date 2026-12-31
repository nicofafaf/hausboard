#!/usr/bin/env node
/**
 * Welle W-B – A1 Zielvorschau und Schlusszug-Bühne, A5 Begriff in der Pause
 * auflösen, F2 Album-Sammlung.
 *
 * Playwright-Belege im Muster „Wenn ich …, und …, dann …“:
 *   1. Wenn Karten im Album liegen, und ich den TV-Start FamilieParty öffne,
 *      dann steht dort „Album: … X von 30“ je Person ohne Scrollen
 *      (1920×1080 und 1280×720, Text ≥ 28 px, kein Emoji).
 *   2. Wenn Karten im Album liegen, und ich das Ruhmesregal am Handy öffne,
 *      dann zeigt es je Person „X von 30 Karten“ und die 30 Karten als Raster
 *      (gefüllt und offen), mit Weg zur Chronik (Text ≥ 16 px, Ziele ≥ 44 px,
 *      kein waagerechtes Scrollen).
 *   3. Wenn eine Team-Partie in der Lobby steht, und ich den TV und das Handy
 *      öffne, dann zeigen beide Ziel, Siegpunkte und letzten Zug; der
 *      Schalter „Begriff in der Pause“ ist Standard an und lässt sich in der
 *      Lobby aus- und wieder einschalten.
 *   4. Wenn der Zug abgelaufen ist, und ich in der Pause auf TV und Handy
 *      schaue, dann steht dort der gesuchte Begriff mit einer Zeile, wie er
 *      gezeigt wurde – vorher und danach nicht.
 *   5. Wenn die Partie mit der Zielpunktzahl endet, und ich die Schlussbühne
 *      öffne, dann nennt sie Sieger und letzten Zug in einer ruhigen Zeile
 *      (TV ≥ 28 px, kein Scrollen, kein Countdown, kein Emoji; Handy ≥ 16 px).
 *
 * Die Schreibwege und die reinen Regeln prüfen die Vitest-Dateien
 * (lib/activity/buehne.test.ts, lib/activity/pause.test.ts,
 * lib/spiele/album.test.ts); hier wird die sichtbare Wirkung belegt. Die
 * Albumeinträge (Personen „wb-…“) werden am Ende wieder entfernt.
 *
 * Aufruf über `npm run check:tv -- --only=welle-wb-check`.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";

const BASE = (process.env.BASE ?? "http://127.0.0.1:3017").replace(/\/$/, "");
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const AUTH_STATE = process.env.AUTH_STATE ?? "/tmp/auth-state.json";
const OUT = path.join(process.cwd(), "screenshots", "welle-wb");

const prisma = new PrismaClient();
const report = { generatedAt: new Date().toISOString(), base: BASE, ok: true, failures: [], checks: {} };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};
const check = (key, ok, detail = "") => {
  report.checks[key] = { ok, detail };
  console.log(`${ok ? "OK  " : "FEHL"} ${key}${detail ? ` · ${detail}` : ""}`);
  if (!ok) fail(key, detail);
};
const schlaf = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const SIGNATUR = "wb-";
async function aufraeumen() {
  await prisma.albumCard.deleteMany({ where: { personId: { startsWith: SIGNATUR } } });
}

async function seedAlbum(now) {
  await prisma.albumCard.createMany({
    data: [
      {
        cardId: "karte-01-hafen-blitz",
        personId: "wb-nico",
        personName: "Nico",
        count: 2,
        firstAt: new Date(now.getTime() - 24 * 3600_000),
        lastAt: now,
      },
      {
        cardId: "karte-13-neckarsteg-doppelpass",
        personId: "wb-nico",
        personName: "Nico",
        count: 1,
        firstAt: now,
        lastAt: now,
      },
      {
        cardId: "karte-30-wartberg-gipfelduell",
        personId: "wb-selina",
        personName: "Selina",
        count: 1,
        firstAt: now,
        lastAt: now,
      },
    ],
  });
}

/** Messung einer TV-Seite mit TvKeyart (Palette, Schrift, Ziele, Scrollen). */
const messungTv = () => {
  const root = document.querySelector("[data-tvka-root]");
  if (!root) return { missing: true };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const palette = [
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
  ];
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  let minFont = 999;
  let minFontText = "";
  const colors = [];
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
    colors.push(cs.color);
  }
  const status = root.querySelector("[data-tvka-status]");
  const smallTargets = [...root.querySelectorAll("a[href], button")]
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((t) => t.w < 56 || t.h < 56);
  return {
    status: status?.textContent ?? null,
    statusClipped: status ? status.scrollWidth > status.clientWidth + 1 : true,
    minFont,
    minFontText,
    badColors: [...new Set(colors)].filter((c) => !inPalette(parseRGB(c))),
    smallTargets,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
  };
};

/** Messung eines sichtbaren Bereichs (Pause, Schlussbühne, Handkarte). */
const messungBereich = (selector) => {
  const root = document.querySelector(selector);
  if (!root) return { missing: true };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const palette = [
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
    [192, 96, 74],
  ];
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  let minFont = 999;
  let minFontText = "";
  const colors = [];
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
    colors.push(cs.color);
  }
  return {
    text: root.innerText,
    minFont,
    minFontText,
    badColors: [...new Set(colors)].filter((c) => !inPalette(parseRGB(c))),
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
  };
};

/** Messung des Albums im Ruhmesregal am Handy. */
const messungAlbum = () => {
  const block = document.querySelector("[data-ehren-album]");
  if (!block) return { missing: true };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const personen = [...block.querySelectorAll("[data-album-person]")].map((el) => ({
    id: el.getAttribute("data-album-person"),
    anzahl: Number(el.getAttribute("data-album-anzahl") ?? 0),
    text: el.innerText,
    raster: el.querySelectorAll("[data-album-raster] > [data-album-karte]").length,
    gespielt: [...el.querySelectorAll('[data-album-karte][data-album-gespielt="true"]')].map((k) =>
      k.getAttribute("data-album-karte"),
    ),
    erster: el.querySelector('[data-album-karte="karte-01-hafen-blitz"]')?.getAttribute("data-album-gespielt"),
    zweiter: el.querySelector('[data-album-karte="karte-02-zahlenjagd-campus"]')?.getAttribute("data-album-gespielt"),
  }));
  let minFont = 999;
  let minFontText = "";
  const seen = new Set();
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
  }
  const smallTargets = [...block.querySelectorAll("a[href], button")]
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((t) => t.w < 44 || t.h < 44);
  const link = block.querySelector("[data-album-chronik]");
  const linkRect = link ? link.getBoundingClientRect() : null;
  return {
    personen,
    minFont,
    minFontText,
    smallTargets,
    chronikHref: link?.getAttribute("href") ?? null,
    chronikH: linkRect ? Math.round(linkRect.height) : 0,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(block.innerText + block.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  };
};

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  await aufraeumen();
  const browser = await chromium.launch(LAUNCH);
  const pageerrors = [];
  let offen = null;
  try {
    // ================= F2: Album-Sammlung ==================================
    await seedAlbum(new Date());

    for (const [breite, hoehe] of [
      [1920, 1080],
      [1280, 720],
    ]) {
      const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState: TV_STATE });
      const page = await ctx.newPage();
      const res = await page.goto(`${BASE}/tv/familieparty`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector("[data-tvka-root]", { timeout: 30000 });
      await page.waitForTimeout(500);
      const m = await page.evaluate(messungTv);
      await page.screenshot({ path: path.join(OUT, `tv-familieparty-album-${breite}x${hoehe}.png`) });
      const status = (m.status ?? "").trim();
      check(
        `1-wenn-album-gefuellt-und-tv-start-offen-${breite}-dann-x-von-30`,
        res?.status() === 200 &&
          status === "Album: Nico 2 von 30 · Selina 1 von 30." &&
          !m.statusClipped &&
          m.minFont >= 28 &&
          m.smallTargets.length === 0 &&
          m.badColors.length === 0 &&
          !m.hasEmoji &&
          m.docScrollW <= m.innerW &&
          m.docScrollH <= m.innerH,
        `status=${JSON.stringify(status)} schrift=${m.minFont}(${m.minFontText}) farben=${(m.badColors ?? []).join(",")} ziele=${JSON.stringify(m.smallTargets ?? [])} scroll=${m.docScrollW}x${m.docScrollH}/${m.innerW}x${m.innerH}`,
      );
      await ctx.close();
    }

    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: AUTH_STATE });
      const page = await ctx.newPage();
      const res = await page.goto(`${BASE}/spiele/ehren`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector("[data-ehren-root]", { timeout: 30000 });
      const m = await page.evaluate(messungAlbum);
      await page.screenshot({ path: path.join(OUT, "ehren-album-390x844.png"), fullPage: true });
      const nico = (m.personen ?? []).find((p) => p.id === "wb-nico");
      const selina = (m.personen ?? []).find((p) => p.id === "wb-selina");
      check(
        "2-wenn-album-gefuellt-und-regal-offen-dann-raster-je-person",
        res?.status() === 200 &&
        !m.missing &&
        Boolean(nico) &&
        nico.anzahl === 2 &&
        nico.raster === 30 &&
        nico.text.includes("Nico · 2 von 30 Karten") &&
        nico.gespielt.length === 2 &&
        nico.gespielt.includes("karte-01-hafen-blitz") &&
        nico.gespielt.includes("karte-13-neckarsteg-doppelpass") &&
        nico.erster === "true" &&
        nico.zweiter === "false" &&
        Boolean(selina) &&
        selina.anzahl === 1 &&
        selina.text.includes("Selina · 1 von 30 Karten") &&
        selina.gespielt.length === 1 &&
        selina.gespielt[0] === "karte-30-wartberg-gipfelduell" &&
        m.chronikHref === "/verlauf" &&
        m.chronikH >= 44 &&
        m.minFont >= 16 &&
        m.smallTargets.length === 0 &&
        !m.hasEmoji &&
        m.docScrollW <= m.innerW,
        `personen=${(m.personen ?? []).map((p) => `${p.id}:${p.anzahl}/${p.raster}`).join(",")} schrift=${m.minFont}(${m.minFontText}) ziele=${JSON.stringify(m.smallTargets ?? [])} chronik=${m.chronikHref}/${m.chronikH} scroll=${m.docScrollW}/${m.innerW}`,
      );
      await ctx.close();
    }

    // ================= A1 + A5: Activity Team-Partie =======================
    const ctxTv = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: TV_STATE,
      locale: "de-DE",
    });
    const tv = await ctxTv.newPage();
    tv.on("pageerror", (e) => pageerrors.push(`TV: ${String(e).slice(0, 140)}`));
    const handy = async (storage, gast) => {
      const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
        ...(storage ? { storageState: storage } : {}),
        locale: "de-DE",
      });
      await c.addInitScript((n) => {
        try {
          window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
          if (n) window.localStorage.setItem("hausboard_guest_name", n);
        } catch {}
      }, gast ?? "");
      return c;
    };
    const ctxA = await handy(AUTH_STATE, "");
    const ctxB = await handy(null, "Clara");
    const a = await ctxA.newPage();
    const b = await ctxB.newPage();
    a.on("pageerror", (e) => pageerrors.push(`Handy A: ${String(e).slice(0, 140)}`));
    b.on("pageerror", (e) => pageerrors.push(`Handy B: ${String(e).slice(0, 140)}`));
    try {
      const hole = async (code) =>
        tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), code);

      // Lobby öffnen
      await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await tv.waitForSelector("[data-act-menu='neu']", { timeout: 30000 });
      await schlaf(350);
      await tv.locator("[data-act-menu='neu']").focus();
      await tv.keyboard.press("Enter");
      await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
      await schlaf(400);
      const code = ((await tv.locator("[data-act-lobby-code-value]").innerText()) || "").trim();
      offen = { tv, code };

      // Bewohner und Gast treten bei
      const waehle = async (phone, figur, farbe) => {
        await phone.locator(`[data-act-figur-option="${figur}"]`).click();
        await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
        await phone.locator("[data-act-figur-fertig]").click();
        await phone.waitForFunction(
          () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
          null,
          { timeout: 10000 },
        );
      };
      await a.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await a.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await a.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      await waehle(a, "feder", "messing");
      await b.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      const endeB = Date.now() + 20000;
      while (Date.now() < endeB && !b.url().includes("/activity/")) {
        if (await b.locator("[data-verbinden-name-input]").isVisible().catch(() => false)) {
          await b.locator("[data-verbinden-name-input]").fill("Clara");
          await b.locator("[data-verbinden-name-submit]").click();
        }
        await schlaf(200);
      }
      await b.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      await waehle(b, "laterne", "moos");
      await b.locator('[data-act-team-option="t2"]').click();
      await tv.waitForFunction(
        (c) => document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`).length === 2,
        code,
        { timeout: 20000 },
      );
      await schlaf(300);

      // A1 + A5: Zielvorschau und Schalter in der Lobby
      const vorschauTv = await tv.evaluate(() => {
        const el = document.querySelector("[data-act-party-vorschau]");
        const schalter = document.querySelector("[data-act-pause-aufloesung]");
        return {
          text: el ? el.innerText.replace(/\s+/g, " ").trim() : null,
          font: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
          schalterText: schalter ? schalter.innerText.replace(/\s+/g, " ").trim() : null,
          schalterAn: schalter?.getAttribute("aria-pressed") ?? null,
          scrollW: document.documentElement.scrollWidth,
          scrollH: document.documentElement.scrollHeight,
        };
      });
      const vorschauHand = await a.evaluate(() => {
        const el = document.querySelector("[data-act-hand-vorschau]");
        return {
          text: el ? el.innerText.replace(/\s+/g, " ").trim() : null,
          font: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        };
      });
      const erwartetVorschau = "Ziel: 15 Punkte · Sieg: Wer zuerst die Zielpunkte holt · Letzter Zug: Team B";
      await tv.setViewportSize({ width: 1280, height: 720 });
      await tv.waitForTimeout(250);
      const lobbyKlein = await tv.evaluate(() => ({
        w: document.documentElement.scrollWidth,
        h: document.documentElement.scrollHeight,
      }));
      await tv.setViewportSize({ width: 1920, height: 1080 });
      await tv.waitForTimeout(250);
      await tv.screenshot({ path: path.join(OUT, "activity-lobby-vorschau-1920x1080.png") });
      await a.screenshot({ path: path.join(OUT, "activity-handy-lobby-390x844.png"), fullPage: true });
      check(
        "3-wenn-lobby-steht-und-tv-handy-offen-dann-zielvorschau",
        vorschauTv.text === erwartetVorschau &&
          vorschauHand.text === erwartetVorschau &&
          vorschauTv.font >= 28 &&
          vorschauHand.font >= 16 &&
          vorschauTv.scrollW <= 1920 &&
          vorschauTv.scrollH <= 1080 &&
          lobbyKlein.w <= 1280 &&
          lobbyKlein.h <= 720 &&
          vorschauHand.scrollW <= vorschauHand.innerW,
        `tv=${JSON.stringify(vorschauTv)} handy=${JSON.stringify(vorschauHand)} klein=${JSON.stringify(lobbyKlein)}`,
      );

      // Schalter: Standard an, aus, wieder an
      await tv.locator("[data-act-pause-aufloesung]").click();
      await tv.waitForFunction(
        () => document.querySelector("[data-act-pause-aufloesung]")?.getAttribute("aria-pressed") === "false",
        null,
        { timeout: 6000 },
      );
      const aus = await hole(code);
      const ausText = ((await tv.locator("[data-act-pause-aufloesung]").innerText()) || "").trim();
      await tv.locator("[data-act-pause-aufloesung]").click();
      await tv.waitForFunction(
        () => document.querySelector("[data-act-pause-aufloesung]")?.getAttribute("aria-pressed") === "true",
        null,
        { timeout: 6000 },
      );
      const wiederAn = await hole(code);
      check(
        "4-wenn-gruppe-will-und-schalter-aus-dann-keine-pausenauflösung",
        vorschauTv.schalterAn === "true" &&
          /An$/.test(vorschauTv.schalterText ?? "") &&
          aus.pauseAufloesung === false &&
          /Aus$/.test(ausText) &&
          wiederAn.pauseAufloesung === true,
        `an=${vorschauTv.schalterAn} text=${vorschauTv.schalterText} aus=${aus.pauseAufloesung}/${ausText} wieder=${wiederAn.pauseAufloesung}`,
      );

      // Zugzeit auf 30 s (kürzeste Wahl), dann Start
      await tv.evaluate(async (c) => {
        const res = await fetch("/api/lobby/control", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code: c, action: "turnMs", turnMs: 30 }),
          cache: "no-store",
        });
        return res.ok;
      }, code);
      await tv.waitForFunction(
        async (c) => (await (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json()).turnMs === 30000,
        code,
        { timeout: 6000 },
      );
      await tv.locator("[data-act-lobby-start]").click();
      await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
      const [pa, pb] = await Promise.all([
        a.locator("[data-act-card]").waitFor({ state: "visible", timeout: 15000 }).then(() => a).catch(() => null),
        b.locator("[data-act-card]").waitFor({ state: "visible", timeout: 15000 }).then(() => b).catch(() => null),
      ]);
      const p = pa ?? pb;
      const term1 = p
        ? ((await p.locator("[data-act-term]").innerText()) || "").replace(/\s+/g, "").trim()
        : "";
      const vorPause = await tv.evaluate(() => ({
        phase: document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? null,
        aufloesung: Boolean(document.querySelector("[data-act-tv-aufloesung]")),
        text: (document.querySelector(".act-tv--spiel")?.innerText ?? "").replace(/\s+/g, " ").trim(),
      }));

      // Pause: Begriff wird aufgelöst (Zug läuft nach 30 s ab)
      await tv.waitForSelector("[data-act-tv-aufloesung]", { timeout: 50000 });
      const pausenWort = ((await tv.locator("[data-act-tv-aufloesung-wort]").innerText()) || "").trim();
      const pausenText = ((await tv.locator("[data-act-tv-aufloesung-text]").innerText()) || "").trim();
      const pauseTv = await tv.evaluate(messungBereich, "[data-act-tv-phase='zug_ende']");
      await tv.screenshot({ path: path.join(OUT, "activity-pause-tv-1920x1080.png") });
      await tv.setViewportSize({ width: 1280, height: 720 });
      await tv.waitForTimeout(200);
      const pauseKlein = await tv.evaluate(() => ({
        w: document.documentElement.scrollWidth,
        h: document.documentElement.scrollHeight,
      }));
      await tv.setViewportSize({ width: 1920, height: 1080 });
      const pauseHand = await p.evaluate(messungBereich, "[data-act-hand-aufloesung]");
      const pausenWortHand = ((await p.locator("[data-act-hand-aufloesung-wort]").innerText()) || "").trim();
      const pausenTextHand = ((await p.locator("[data-act-hand-aufloesung-text]").innerText()) || "").trim();
      await p.screenshot({ path: path.join(OUT, "activity-pause-handy-390x844.png"), fullPage: true });
      const pauseOk =
        Boolean(p) &&
        term1.length >= 2 &&
        vorPause.phase === "spiel" &&
        !vorPause.aufloesung &&
        !vorPause.text.replace(/\s+/g, "").includes(term1) &&
        pausenWort.replace(/\s+/g, "") === `„${term1}“` &&
        pausenText.replace(/\s+/g, "").startsWith(`Gesuchtwar„${term1}“–`) &&
        pausenText.endsWith(".") &&
        pausenWortHand.replace(/\s+/g, "") === `„${term1}“` &&
        pausenTextHand === pausenText &&
        pauseTv.minFont >= 28 &&
        pauseTv.badColors.length === 0 &&
        !pauseTv.hasEmoji &&
        pauseTv.docScrollW <= 1920 &&
        pauseTv.docScrollH <= 1080 &&
        pauseKlein.w <= 1280 &&
        pauseKlein.h <= 720 &&
        pauseHand.minFont >= 16 &&
        pauseHand.docScrollW <= pauseHand.innerW;
      check(
        "5-wenn-zug-ablaeuft-und-pause-offen-dann-begriff-mit-einer-zeile",
        pauseOk,
        `term=${JSON.stringify(term1)} tv=${JSON.stringify(pausenWort)}/${JSON.stringify(pausenText)} vorher=${JSON.stringify(vorPause).slice(0, 160)} schrift=${pauseTv.minFont}(${pauseTv.minFontText}) handy=${JSON.stringify(pausenTextHand).slice(0, 80)}/${pauseHand.minFont} scroll=${pauseTv.docScrollW}x${pauseTv.docScrollH}/${pauseKlein.w}x${pauseKlein.h}`,
      );

      // Nächster Zug (Team B), dann zwei Treffer bis zur Zielpunktzahl 2
      await b.locator("[data-act-card]").waitFor({ state: "visible", timeout: 30000 });
      const term2 = ((await b.locator("[data-act-term]").innerText()) || "").replace(/\s+/g, " ").trim();
      await b.locator("[data-act-answer-richtig]").click();
      await b.waitForFunction(
        (alt) => {
          const el = document.querySelector("[data-act-term]");
          return !!el && (el.textContent || "").trim() !== alt && (el.textContent || "").trim().length >= 2;
        },
        term2,
        { timeout: 8000 },
      );
      await b.locator("[data-act-answer-richtig]").click();
      await tv.waitForSelector("[data-act-team-sieg]", { timeout: 15000 });

      const sieg = await tv.evaluate(() => {
        const text = document.body.innerText;
        return {
          sieger: (document.querySelector("[data-act-team-winner]")?.textContent || "").trim(),
          schluss: (document.querySelector("[data-act-team-schlusszug]")?.textContent || "").trim(),
          countdown: /noch \d+ (Sekunden?|Minuten?|Tage?|Stunden?)|\d+ (Sekunden?|Minuten?) übrig|\b\d{1,2}:\d{2}:\d{2}\b/i.test(text),
        };
      });
      const siegMass = await tv.evaluate(messungBereich, "[data-act-team-sieg]");
      await tv.screenshot({ path: path.join(OUT, "activity-schlussbuehne-tv-1920x1080.png") });
      await tv.setViewportSize({ width: 1280, height: 720 });
      await tv.waitForTimeout(200);
      const siegKlein = await tv.evaluate(() => ({
        w: document.documentElement.scrollWidth,
        h: document.documentElement.scrollHeight,
      }));
      await tv.setViewportSize({ width: 1920, height: 1080 });
      const handErgebnis = await b.evaluate(() => {
        const el = document.querySelector("[data-act-hand-schlusszug]");
        return {
          text: el ? el.innerText.replace(/\s+/g, " ").trim() : null,
          font: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        };
      });
      await b.screenshot({ path: path.join(OUT, "activity-schlussbuehne-handy-390x844.png"), fullPage: true });
      check(
        "6-wenn-partie-endet-und-schlussbuehne-offen-dann-sieger-und-letzter-zug",
        sieg.sieger === "Team B" &&
          sieg.schluss === "Letzter Zug: Team B holte 2 Punkte." &&
          !sieg.countdown &&
          siegMass.minFont >= 28 &&
          siegMass.badColors.length === 0 &&
          !siegMass.hasEmoji &&
          siegMass.docScrollW <= 1920 &&
          siegMass.docScrollH <= 1080 &&
          siegKlein.w <= 1280 &&
          siegKlein.h <= 720 &&
          handErgebnis.text === sieg.schluss &&
          handErgebnis.font >= 16 &&
          handErgebnis.scrollW <= handErgebnis.innerW,
        `sieger=${JSON.stringify(sieg.sieger)} schluss=${JSON.stringify(sieg.schluss)} countdown=${sieg.countdown} schrift=${siegMass.minFont}(${siegMass.minFontText}) handy=${JSON.stringify(handErgebnis)} klein=${JSON.stringify(siegKlein)}`,
      );

      await tv.locator("[data-act-sieg-close]").click();
      await tv.waitForSelector("[data-act-menu='neu']", { timeout: 10000 }).catch(() => {});
      offen = null;
    } finally {
      await ctxA.close().catch(() => {});
      await ctxB.close().catch(() => {});
      await ctxTv.close().catch(() => {});
    }
    check("7-activity: keine Seitenfehler", pageerrors.length === 0, pageerrors.slice(0, 5).join(" | "));
  } finally {
    if (offen) {
      await offen.tv
        .evaluate(async (c) => {
          await fetch("/api/lobby/control", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ code: c, action: "close" }),
            cache: "no-store",
          });
        }, offen.code)
        .catch(() => {});
    }
    await browser.close().catch(() => {});
    await aufraeumen().catch(() => {});
    await prisma.$disconnect().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
  if (!report.ok) process.exit(1);
}

main().catch((error) => {
  console.error("FEHLER", error);
  process.exit(1);
});
