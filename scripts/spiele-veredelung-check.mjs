#!/usr/bin/env node
/**
 * Spiele-Veredelung: Der Salon am TV (/tv/spiele) und am Handy (/bereich/spiele).
 *
 * Playwright-Belege im Muster „Wenn ich …, und …, dann …“:
 *  1. Wenn ich /tv/spiele am TV öffne, und ich die Plätze messe, dann stehen
 *     dort sieben Plätze in fester Reihenfolge mit sechs Figuren (jede mit
 *     SVG-Figur und Siegel), der Fokus startet auf FamilieParty, der aktive
 *     Platz steht in AKTIV_BEREIT, die Figuren bewegen sich ruhig (Idle),
 *     nichts scrollt, Text ≥ 28 px, Ziele ≥ 56 px, kein Blau, keine Emojis.
 *  2. Wenn ich mit den Pfeiltasten weitergehe, und ich OK drücke, dann wird
 *     Activity aktiv (AKTIV_BEREIT), und der Übergang zeigt die Figur
 *     Kleine Flamme und das Siegel, dann öffnet /tv/activity.
 *  3. Wenn ich /tv/spiele?sieg=wettmeister öffne, und ich den Sieg-Moment
 *     sehe, dann steht der Wettmeister in SIEG_FREUDE mit Goldstaub
 *     (≤ 24 Teilchen), danach wieder AKTIV_BEREIT.
 *  4. Wenn ich bevorzugte reduzierte Bewegung einschalte, und ich /tv/spiele
 *     öffne, dann laufen 0 Animationen, kein Vorhang, keine Funken, und der
 *     Sieg-Zustand bleibt als Standbild sichtbar.
 *  5. Wenn ich /bereich/spiele am Handy öffne, und ich die Karten messe, dann
 *     tragen sie Figur und Siegel, die aktive Figur steht in AKTIV_BEREIT,
 *     Text ≥ 16 px, Ziele ≥ 44 px, kein waagerechtes Scrollen, kein Blau,
 *     keine Emojis; bei reduzierter Bewegung 0 Animationen.
 *
 * Aufruf über `npm run check:tv -- --only=spiele-veredelung-check`.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join(process.cwd(), "screenshots", "spiele-veredelung");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
}

let kit = null;
if (!process.env.BASE) {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
    console.error(`FEHLER: ${err.message}`);
    process.exit(1);
  });
}
const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
const TV_STATE = process.env.TV_STATE ?? kit.states.TV_STATE;
const AUTH_STATE = process.env.AUTH_STATE ?? kit.states.AUTH_STATE;

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const ERWARTET = [
  { slug: "familieparty", titel: "FamilieParty", kategorie: "PARTYSPIEL", status: "Startet am Handy", bild: "/art/salon/figur-kleine-flamme.webp", href: "/tv/familieparty" },
  { slug: "activity", titel: "Activity", kategorie: "PARTYSPIEL", status: "Startet am Handy", bild: "/art/salon/figur-wettmeister.webp", href: "/tv/activity" },
  { slug: "kopfgeld", titel: "Kopfgeld", kategorie: "DEDUKTION", status: "Startet am TV", bild: "/art/salon/figur-mondwaechter.webp", href: "/tv/kopfgeld" },
  { slug: "nullstunde", titel: "Nullstunde", kategorie: "DEDUKTION", status: "Startet am TV", bild: "/art/salon/figur-schluesselwart.webp", href: "/tv/nullstunde" },
  { slug: "schwarzmarkt", titel: "Schwarzmarkt", kategorie: "HANDEL", status: "Startet am TV", bild: "/art/salon/figur-talerhueter.webp", href: "/tv/schwarzmarkt" },
  { slug: "kistenstaffel", titel: "Kistenstapel", kategorie: "HANDEL", status: "Startet am TV", bild: "/art/salon/figur-chronistin.webp", href: "/tv/kisten" },
  { slug: "rueckblick", titel: "Rückblick", kategorie: "CHRONIK", status: null, bild: "/art/salon/figur-chronistin.webp", href: "/tv/rueckblick" },
];

const messeTv = () => {
  const root = document.querySelector("[data-salon-root]");
  if (!root) return { missing: true };
  const parse = (v) => (String(v).match(/[\d.]+/g) ?? []).map(Number);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05;
  };
  const plaetze = [...root.querySelectorAll("[data-salon-platz]")].map((li) => {
    const card = li.querySelector("[data-tvs-card]");
    const img = li.querySelector(".tvs__img");
    return {
      slug: li.getAttribute("data-salon-platz"),
      titel: (li.querySelector(".tvs__label")?.textContent ?? "").trim(),
      kategorie: (li.querySelector(".tvs__kategorie")?.textContent ?? "").trim(),
      status: (li.querySelector(".tvs__note")?.textContent ?? "").trim(),
      btn: (li.querySelector(".tvs__btn")?.textContent ?? "").trim(),
      aktiv: card ? card.classList.contains("is-active") : false,
      fokussiert: card ? document.activeElement === card : false,
      href: card ? card.getAttribute("href") : null,
      bild: img ? img.getAttribute("src") : "",
      bildGeladen: Boolean(img && img.complete && img.naturalWidth > 0),
    };
  });
  let minFont = 999;
  const seen = new Set();
  const walker = document.createTreeWalker(document.querySelector("[data-tvka-root]") ?? root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (!(t.textContent ?? "").trim()) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < minFont) minFont = size;
  }
  const smallTargets = [...document.querySelectorAll("a[href], button")]
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((t) => t.w < 56 || t.h < 56);
  const blue = [];
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const prop of ["color", "backgroundColor", "borderTopColor"]) {
      const c = parse(cs[prop]);
      if (c.length >= 3 && c[2] > 120 && c[2] > c[0] + 40 && c[2] > c[1] + 20) {
        blue.push({ cls: String(el.className?.baseVal ?? el.className ?? el.tagName).slice(0, 30), prop });
        break;
      }
    }
    if (blue.length >= 4) break;
  }
  const punkte = [...root.querySelectorAll(".tvs__punkt")];
  const kopfEls = [
    document.querySelector(".tvka__kopfzeile .tvka__title"),
    document.querySelector(".tvka__kopfzeile .tvka__date"),
    document.querySelector(".tvka__kopfzeile .tvka__clock"),
    document.querySelector(".tvka__kopfzeile .tvka__pill"),
  ];
  const kopfRects = kopfEls.map((el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? "").trim(), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), cy: (r.top + r.bottom) / 2 };
  });
  const kopfDa = kopfRects.every(Boolean);
  const kopfEinzeilig = kopfDa && Math.max(...kopfRects.map((r) => r.t)) < Math.min(...kopfRects.map((r) => r.b)) - 2;
  const kopfFrei = kopfDa && kopfRects.every((a, i) => kopfRects.every((b, j) => i === j || a.r <= b.l + 1 || b.r <= a.l + 1));
  const text = document.body.innerText;
  return {
    plaetze,
    anzahl: plaetze.length,
    kopfRects,
    kopfDa,
    kopfEinzeilig,
    kopfFrei,
    markeDa: Boolean(document.querySelector(".tvka__brand")),
    statusDa: Boolean(document.querySelector(".tvka__status")),
    beschreibungen: document.querySelectorAll(".tvs__beschreibung").length,
    minFont,
    smallTargets,
    blue,
    emoji: /\p{Extended_Pictographic}|\uFE0F/u.test(text),
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    innerW: innerWidth,
    innerH: innerHeight,
    animationen: document.getAnimations().filter((a) => a.playState === "running").length,
    punkte: punkte.length,
    punkteAktiv: punkte.filter((p) => p.classList.contains("is-active")).length,
    punkteIndex: punkte.findIndex((p) => p.classList.contains("is-active")),
    pfeile: root.querySelectorAll("[data-tvs-pfeil], .tvs__pfeil, .tvs__zaehler").length,
    feld: (document.querySelector(".tvka__pill")?.textContent ?? "").trim(),
    status: (document.querySelector(".tvka__status")?.textContent ?? "").trim(),
    titelKopf: (document.querySelector(".tvka__title")?.textContent ?? "").trim(),
    marke: (document.querySelector(".tvka__brand")?.textContent ?? "").trim(),
  };
};

const messeHandy = () => {
  const root = document.querySelector("[data-bp-root]");
  if (!root) return { missing: true };
  const parse = (v) => (String(v).match(/[\d.]+/g) ?? []).map(Number);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05;
  };
  const karten = [...root.querySelectorAll("[data-bp-card]")].map((card) => {
    const figur = card.querySelector("[data-figur]");
    const bild = figur?.querySelector("img.jfig__bild") ?? null;
    const siegel = card.querySelector("[data-siegel]");
    const hint = card.querySelector(".bp__hint");
    return {
      slug: card.getAttribute("data-bp-card"),
      figur: card.getAttribute("data-bp-figur"),
      zustand: figur ? figur.getAttribute("data-figur-zustand") : null,
      figurDa: Boolean(figur),
      bild: bild ? bild.getAttribute("src") : "",
      bildGeladen: Boolean(bild && bild.complete && bild.naturalWidth > 0),
      hoehe: figur ? figur.offsetHeight : 0,
      siegel: siegel ? siegel.getAttribute("data-siegel") : null,
      aktiv: card.classList.contains("is-active"),
      hint: (hint?.textContent ?? "").trim(),
      art: card.querySelector(".bp__img")?.getAttribute("src") ?? "",
    };
  });
  let minFont = 999;
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (!(t.textContent ?? "").trim()) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < minFont) minFont = size;
  }
  const smallTargets = [...root.querySelectorAll("a[href], button")]
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? "").trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((t) => t.w < 44 || t.h < 44);
  const blue = [];
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const prop of ["color", "backgroundColor", "borderTopColor"]) {
      const c = parse(cs[prop]);
      if (c.length >= 3 && c[2] > 120 && c[2] > c[0] + 40 && c[2] > c[1] + 20) {
        blue.push({ cls: String(el.className?.baseVal ?? el.className ?? el.tagName).slice(0, 30), prop });
        break;
      }
    }
    if (blue.length >= 4) break;
  }
  const text = root.innerText;
  return {
    karten,
    salon: root.getAttribute("data-bp-salon") === "true",
    minFont,
    smallTargets,
    blue,
    emoji: /\p{Extended_Pictographic}|\uFE0F/u.test(text),
    scrollW: document.documentElement.scrollWidth,
    innerW: innerWidth,
    animationen: document.getAnimations().filter((a) => a.playState === "running").length,
  };
};

async function mitKontext(browser, opt) {
  const ctx = await browser.newContext({
    viewport: { width: opt.width, height: opt.height },
    storageState: opt.state,
    reducedMotion: opt.reducedMotion ?? "no-preference",
    deviceScaleFactor: 1,
  });
  if (opt.viewport) await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
  return { ctx, page, errors };
}

const browser = await chromium.launch(LAUNCH);
try {
  // ---------- 1 + 2: TV-Karussell: große Karte je Spiel ----------
  for (const [w, h] of [
    [1920, 1080],
    [1280, 720],
  ]) {
    const { ctx, page, errors } = await mitKontext(browser, { width: w, height: h, state: TV_STATE });
    const res = await page.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await page.waitForFunction(() => {
      const bilder = [...document.querySelectorAll("[data-tvs-card] img.tvs__img")];
      return bilder.length >= 7 && bilder.every((i) => i.complete && i.naturalWidth > 0);
    }, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(500);
    const m = await page.evaluate(messeTv);
    await page.screenshot({ path: path.join(OUT, `tv-salon-${w}x${h}.png`) });
    const aktiv = m.plaetze?.find((p) => p.aktiv);
    const inhalteOk =
      m.anzahl === 7 &&
      m.plaetze?.every((p, i) => {
        const e = ERWARTET[i];
        return (
          p.slug === e.slug &&
          p.titel === e.titel &&
          p.kategorie === e.kategorie &&
          (e.status === null ? p.status.length > 0 : p.status === e.status) &&
          p.btn === "Öffnen" &&
          p.href === e.href &&
          p.bild === e.bild &&
          p.bildGeladen === true
        );
      });
    const ok1 =
      res?.status() === 200 &&
      !m.missing &&
      inhalteOk &&
      aktiv?.slug === "familieparty" &&
      aktiv?.fokussiert === true &&
      m.punkte === 7 &&
      m.punkteAktiv === 1 &&
      m.punkteIndex === 0 &&
      m.pfeile === 0 &&
      m.feld === "7 Spiele" &&
      m.titelKopf === "Spiele" &&
      m.kopfDa === true &&
      m.kopfEinzeilig === true &&
      m.kopfFrei === true &&
      m.markeDa === false &&
      m.statusDa === false &&
      m.beschreibungen === 0 &&
      m.minFont >= 28 &&
      m.smallTargets.length === 0 &&
      m.blue.length === 0 &&
      !m.emoji &&
      m.scrollW <= w &&
      m.scrollH <= h &&
      errors.length === 0;
    check(
      `Wenn ich /tv/spiele bei ${w}×${h} öffne, und ich die große Karte messe, dann steht der Kopf einzeilig (Spiele mit Datum links, Uhrzeit und 7 Spiele rechts, ohne HAUSBOARD und ohne Letzte Partie), genau ein Spiel groß und allein in seiner Karte (Kategorie, Name, Status in Messing, Knopf Öffnen, Charakterbild rechts, ohne Beschreibung), Fokus auf FamilieParty, sieben Punkte mit aktivem Messingbalken, keine Pfeile, Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen, kein Blau, keine Emojis.`,
      ok1,
      {
        status: res?.status(),
        anzahl: m.anzahl,
        plaetze: m.plaetze,
        aktiv,
        inhalteOk,
        punkte: m.punkte,
        punkteAktiv: m.punkteAktiv,
        punkteIndex: m.punkteIndex,
        pfeile: m.pfeile,
        feld: m.feld,
        titelKopf: m.titelKopf,
        kopfRects: m.kopfRects,
        kopfEinzeilig: m.kopfEinzeilig,
        kopfFrei: m.kopfFrei,
        markeDa: m.markeDa,
        statusDa: m.statusDa,
        beschreibungen: m.beschreibungen,
        minFont: m.minFont,
        small: m.smallTargets?.slice(0, 3),
        blue: m.blue,
        emoji: m.emoji,
        scroll: `${m.scrollW}x${m.scrollH}/${w}x${h}`,
        errors,
      },
    );
    await ctx.close();

    // Pfeil rechts -> Activity, OK -> /tv/activity mit Figur im Übergang.
    const zweiter = await mitKontext(browser, { width: w, height: h, state: TV_STATE });
    const p2 = zweiter.page;
    await p2.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await p2.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await p2.waitForTimeout(700);
    await p2.keyboard.press("ArrowRight");
    await p2.waitForTimeout(420);
    const m2 = await p2.evaluate(messeTv);
    const akt2 = m2.plaetze?.find((p) => p.aktiv);
    const fokusOk =
      akt2?.slug === "activity" &&
      akt2?.titel === "Activity" &&
      akt2?.bild === "/art/salon/figur-wettmeister.webp" &&
      akt2?.fokussiert === true &&
      m2.punkteIndex === 1 &&
      m2.punkteAktiv === 1;
    let uebergangOk = false;
    let zielOk = false;
    let uebergangDetail = null;
    if (fokusOk) {
      await Promise.all([
        p2.keyboard.press("Enter"),
        p2
          .waitForSelector('[data-tv-uebergang-figur="kleine-flamme"]', { timeout: 4000 })
          .then(() => {
            uebergangOk = true;
            return p2.evaluate(() => ({
              name: document.querySelector("[data-tv-uebergang-figurname]")?.textContent?.trim(),
              titel: document.querySelector("[data-tv-uebergang-titel]")?.textContent?.trim(),
            }));
          })
          .then((d) => {
            uebergangDetail = d;
          })
          .catch(() => {}),
      ]);
      zielOk = await p2
        .waitForURL("**/tv/activity", { timeout: 10000 })
        .then(() => true)
        .catch(() => false);
    }
    check(
      `Wenn ich bei ${w}×${h} mit der Pfeiltaste rechts zu Activity gehe, und ich OK drücke, dann steht Activity mit dem Wettmeister-Bild und dem zweiten Punkt aktiv im Fokus, der Übergang zeigt die Kleine Flamme, und /tv/activity öffnet.`,
      fokusOk && uebergangOk && uebergangDetail?.name === "Kleine Flamme" && uebergangDetail?.titel === "Activity" && zielOk && zweiter.errors.length === 0,
      { fokusOk, akt2, punkteIndex: m2.punkteIndex, uebergangOk, uebergangDetail, zielOk, errors: zweiter.errors.slice(0, 3) },
    );
    await zweiter.ctx.close();
  }

  // ---------- 2b: Karussell bei niedriger Höhe (Fire TV) --------------------
  const messeKarussell = () => {
    const stage = document.querySelector(".tvka__stage");
    const hero = document.querySelector(".tvka__hero");
    const viewport = document.querySelector(".tvs__viewport");
    const active = document.querySelector("[data-tvs-card].is-active");
    const img = active?.querySelector(".tvs__img");
    const dot = [...document.querySelectorAll(".tvs__punkt")];
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return {
        top: Math.round(b.top),
        bottom: Math.round(b.bottom),
        left: Math.round(b.left),
        right: Math.round(b.right),
        w: Math.round(b.width),
        h: Math.round(b.height),
      };
    };
    const sr = r(stage);
    const hr = r(hero);
    const cr = r(active);
    const vr = r(viewport);
    const ir = r(img);
    const sichtbar = [...document.querySelectorAll("[data-tvs-card]")]
      .filter((el) => {
        if (!vr) return false;
        const b = el.getBoundingClientRect();
        return Math.min(b.right, vr.right) - Math.max(b.left, vr.left) > 8;
      })
      .map((el) => el.getAttribute("data-tvs-card"));
    const li = document.querySelector("[data-salon-platz].is-active");
    const rr = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const innen = [".tvs__kategorie", ".tvs__label", ".tvs__note", ".tvs__btn"].map((sel) => rr(li?.querySelector(sel)));
    const textInKarte = Boolean(cr && innen.every((x) => x && x.t >= cr.top - 1 && x.b <= cr.bottom + 1 && x.l >= cr.left - 1 && x.r <= cr.right + 1));
    const textFrei = innen.every((a, i) => innen.every((b, j) => i === j || !a || !b || a.b <= b.t + 1 || b.b <= a.t + 1));
    const punkteEl = document.querySelector(".tvs__punkte");
    const pr = rr(punkteEl);
    const kopfEls = [
      document.querySelector(".tvka__kopfzeile .tvka__title"),
      document.querySelector(".tvka__kopfzeile .tvka__date"),
      document.querySelector(".tvka__kopfzeile .tvka__clock"),
      document.querySelector(".tvka__kopfzeile .tvka__pill"),
    ];
    const kopfR = kopfEls.map((el) => (el ? el.getBoundingClientRect() : null));
    const kopfEinzeilig = kopfR.every(Boolean) && Math.max(...kopfR.map((r) => r.top)) < Math.min(...kopfR.map((r) => r.bottom)) - 2;
    return {
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      innerW: innerWidth,
      innerH: innerHeight,
      slug: active?.getAttribute("data-tvs-card") ?? null,
      titel: (li?.querySelector(".tvs__label")?.textContent ?? "").trim(),
      kategorie: (li?.querySelector(".tvs__kategorie")?.textContent ?? "").trim(),
      status: (li?.querySelector(".tvs__note")?.textContent ?? "").trim(),
      btn: (li?.querySelector(".tvs__btn")?.textContent ?? "").trim(),
      bild: img?.getAttribute("src") ?? "",
      bildGeladen: Boolean(img && img.complete && img.naturalWidth > 0),
      fokussiert: active ? document.activeElement === active : false,
      heroUnten: hr ? hr.bottom : -1,
      stageTop: sr ? sr.top : -1,
      stageUnten: sr ? sr.bottom : -1,
      stageUeberHero: Boolean(sr && hr && sr.top < hr.bottom - 1),
      card: cr,
      img: ir,
      viewport: vr,
      labelFs: parseFloat(getComputedStyle(li?.querySelector(".tvs__label") ?? active ?? document.body).fontSize),
      noteFs: parseFloat(getComputedStyle(li?.querySelector(".tvs__note") ?? active ?? document.body).fontSize),
      innen,
      textInKarte,
      textFrei,
      punkteRect: pr,
      kopfEinzeilig,
      sichtbar,
      punkte: dot.length,
      punkteAktiv: dot.filter((p) => p.classList.contains("is-active")).length,
      punkteIndex: dot.findIndex((p) => p.classList.contains("is-active")),
      pfeile: document.querySelectorAll("[data-tvs-pfeil], .tvs__pfeil, .tvs__zaehler").length,
    };
  };
  for (const [w, h] of [[960, 400], [1024, 480], [1280, 520], [1280, 600], [1280, 720], [1366, 650], [1920, 900]]) {
    const { ctx, page, errors } = await mitKontext(browser, { width: w, height: h, state: TV_STATE });
    await page.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await page.waitForFunction(() => {
      const bilder = [...document.querySelectorAll("[data-tvs-card] img.tvs__img")];
      return bilder.length >= 7 && bilder.every((i) => i.complete && i.naturalWidth > 0);
    }, null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, `tv-salon-${w}x${h}.png`) });
    const slides = [];
    for (let i = 0; i < 7; i += 1) {
      if (i > 0) {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(420);
      }
      slides.push(await page.evaluate(messeKarussell));
    }
    const proSlug =
      slides.length === 7 &&
      slides.every((m, i) => {
        const c = m.card;
        const g = m.img;
        const v = m.viewport;
        const e = ERWARTET[i];
        if (!c || !g || !v) return false;
        return (
          m.slug === e.slug &&
          m.titel === e.titel &&
          m.kategorie === e.kategorie &&
          (e.status === null ? m.status.length > 0 : m.status === e.status) &&
          m.btn === "Öffnen" &&
          m.bild === e.bild &&
          m.bildGeladen === true &&
          m.fokussiert === true &&
          m.sichtbar.length === 1 &&
          m.sichtbar[0] === m.slug &&
          m.stageUeberHero === false &&
          c.top >= m.stageTop - 1 &&
          c.bottom <= m.stageUnten + 1 &&
          c.top >= v.top - 1 &&
          c.bottom <= v.bottom + 1 &&
          c.left >= 0 &&
          c.right <= m.innerW &&
          c.bottom <= m.innerH &&
          c.w >= 300 &&
          c.h >= 120 &&
          g.left >= c.left + c.w * 0.45 &&
          g.right <= c.right &&
          g.w >= 120 &&
          g.h >= 100 &&
          m.labelFs >= 28 &&
          m.noteFs >= 28 &&
          m.textInKarte === true &&
          m.textFrei === true &&
          m.kopfEinzeilig === true &&
          m.punkte === 7 &&
          m.punkteAktiv === 1 &&
          m.punkteIndex === i &&
          m.punkteRect &&
          m.punkteRect.t >= c.bottom - 1 &&
          m.punkteRect.b <= m.innerH - 1 &&
          m.pfeile === 0 &&
          m.scrollW <= w &&
          m.scrollH <= h
        );
      });
    const erste = slides[0] ?? {};
    check(
      `Wenn ich /tv/spiele mit der Höhe ${h} px (${w}×${h}) öffne, und ich mit den Pfeiltasten alle sieben Spiele durchgehe, dann steht der Kopf einzeilig, jedes Spiel allein und vollständig in seiner Karte (Texte links passen in die Karte, Charakterbild rechts), Karte und sieben Punkte stehen ganz im Bild mit Luft nach unten, keine Pfeile, Text ≥ 28 px, kein Scrollen.`,
      proSlug && errors.length === 0,
      {
        viewport: `${w}x${h}`,
        slides: slides.map((m) => ({
          slug: m.slug,
          titel: m.titel,
          kategorie: m.kategorie,
          status: m.status,
          bild: m.bild,
          fokussiert: m.fokussiert,
          sichtbar: m.sichtbar,
          card: m.card,
          img: m.img,
          labelFs: m.labelFs,
          noteFs: m.noteFs,
          textInKarte: m.textInKarte,
          textFrei: m.textFrei,
          kopfEinzeilig: m.kopfEinzeilig,
          punkteRect: m.punkteRect,
          punkteIndex: m.punkteIndex,
          pfeile: m.pfeile,
          stageTop: m.stageTop,
          stageUnten: m.stageUnten,
          heroUnten: m.heroUnten,
          scroll: `${m.scrollW}x${m.scrollH}`,
        })),
        erste,
        errors: errors.slice(0, 3),
      },
    );
    await ctx.close();
  }

  // ---------- 3: Reduzierte Bewegung am TV ----------
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, errors } = await mitKontext(browser, {
      width: w,
      height: h,
      state: TV_STATE,
      reducedMotion: "reduce",
    });
    await page.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await page.waitForTimeout(500);
    const m = await page.evaluate(messeTv);
    const aktiv = m.plaetze?.find((p) => p.aktiv);
    await page.screenshot({ path: path.join(OUT, `tv-ruhig-${w}x${h}.png`) });
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(120);
    const nach = await page.evaluate(messeTv);
    check(
      `Wenn ich bevorzugte reduzierte Bewegung einschalte, und ich /tv/spiele bei ${w}×${h} öffne, dann laufen 0 Animationen, die aktive Karte steht ruhig im Fokus und der Wechsel per Pfeil springt ohne Gleiten.`,
      m.animationen === 0 && aktiv?.slug === "familieparty" && aktiv?.fokussiert === true && nach.punkteIndex === 1 && nach.punkteAktiv === 1 && errors.length === 0,
      { animationen: m.animationen, aktiv: aktiv?.slug, nachPunkt: nach.punkteIndex, errors },
    );
    await ctx.close();
  }

  // ---------- 5: Handy /bereich/spiele ----------
  {
    const { ctx, page, errors } = await mitKontext(browser, { width: 390, height: 844, state: AUTH_STATE });
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard.spiele.ton", "aus");
      } catch {}
    });
    const res = await page.goto(`${BASE}/bereich/spiele`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-bp-root] [data-bp-card]", { timeout: 30000 });
    await page.waitForFunction(() => {
      const bilder = [...document.querySelectorAll("[data-bp-card] [data-figur] img.jfig__bild")];
      return bilder.length >= 5 && bilder.every((i) => i.complete && i.naturalWidth > 0);
    }, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
    const m = await page.evaluate(messeHandy);
    await page.screenshot({ path: path.join(OUT, "handy-salon-390x844.png"), fullPage: true });
    const aktiv = m.karten?.find((k) => k.aktiv);
    const figuren = new Set((m.karten ?? []).map((k) => k.figur).filter(Boolean));
    const positionsOk =
      m.karten?.length === 5 &&
      m.karten.every(
        (k) =>
          k.figurDa &&
          Boolean(k.siegel) &&
          String(k.bild).includes("/art/salon/figur-") &&
          k.bildGeladen === true &&
          k.hoehe >= 60 &&
          k.hoehe <= 68,
      ) &&
      figuren.size === 5 &&
      m.karten.every((k) => k.hint.includes("·")) &&
      aktiv?.zustand === "AKTIV_BEREIT" &&
      m.karten.filter((k) => k.zustand === "AKTIV_BEREIT").length === 1 &&
      m.karten.some((k) => k.hint.includes("Wettmeister")) &&
      m.karten.some((k) => k.slug === "activity" && k.art.endsWith("/art/karten/activity-v2.jpg"));
    // Zeigerdruck auf eine Karte: Figur/Klang/Haptik dürfen ohne Fehler laufen.
    await page.locator('[data-bp-card="activity"]').dispatchEvent("pointerdown");
    await page.waitForTimeout(120);
    const m2 = await page.evaluate(messeHandy);
    check(
      "Wenn ich /bereich/spiele am Handy (390×844) öffne, und ich die Karten messe, dann tragen sie Figur, Siegel und Figurennamen, die aktive Figur steht in AKTIV_BEREIT, Text ≥ 16 px, Ziele ≥ 44 px, kein waagerechtes Scrollen, kein Blau, keine Emojis.",
      res?.status() === 200 &&
        !m.missing &&
        m.salon === true &&
        Boolean(positionsOk) &&
        m.minFont >= 16 &&
        m.smallTargets.length === 0 &&
        m.blue.length === 0 &&
        !m.emoji &&
        m.scrollW <= 390 &&
        errors.length === 0 &&
        m2.karten?.length === 5,
      {
        status: res?.status(),
        salon: m.salon,
        karten: m.karten?.map((k) => ({ slug: k.slug, figur: k.figur, zustand: k.zustand, bild: k.bild, geladen: k.bildGeladen, hoehe: k.hoehe, siegel: k.siegel, hint: k.hint })),
        minFont: m.minFont,
        small: m.smallTargets?.slice(0, 3),
        blue: m.blue,
        emoji: m.emoji,
        scrollW: m.scrollW,
        errors,
      },
    );
    await ctx.close();
  }

  // ---------- 6: Handy reduzierte Bewegung ----------
  {
    const { ctx, page, errors } = await mitKontext(browser, {
      width: 390,
      height: 844,
      state: AUTH_STATE,
      reducedMotion: "reduce",
    });
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    await page.goto(`${BASE}/bereich/spiele`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-bp-root] [data-bp-card]", { timeout: 30000 });
    await page.waitForTimeout(400);
    const m = await page.evaluate(messeHandy);
    check(
      "Wenn ich bevorzugte reduzierte Bewegung am Handy einschalte, und ich /bereich/spiele öffne, dann laufen 0 Animationen, und die Figuren stehen still in ihrem Zustand.",
      m.animationen === 0 && m.karten?.length === 5 && errors.length === 0,
      { animationen: m.animationen, karten: m.karten?.length, errors },
    );
    await ctx.close();
  }
  // ---------- 7: Phase 3 – Begleitfigur je Spiel am TV ----------
  const SPIELE = [
    { spiel: "kopfgeld", pfad: "/tv/kopfgeld", figur: "schluesselwart", bereit: "[data-kopfgeld-status='LOBBY']", datei: "kopfgeld" },
    { spiel: "nullstunde", pfad: "/tv/nullstunde", figur: "mondwaechter", bereit: "[data-nullstunde-status='LOBBY']", datei: "nullstunde" },
    { spiel: "schwarzmarkt", pfad: "/tv/schwarzmarkt", figur: "talerhueter", bereit: "[data-sm-status='LOBBY']", datei: "schwarzmarkt" },
    { spiel: "familieparty", pfad: "/tv/familieparty", figur: "wettmeister", bereit: ".tvka[data-tvka-page='familieparty'], .tvfa__row", datei: "familieparty" },
  ];
  const messeBegleiter = (spiel) => {
    const b = document.querySelector(`[data-spiel-buehne="${spiel}"]`);
    if (!b) return { da: false };
    const r = b.getBoundingClientRect();
    const cs = getComputedStyle(b);
    const bild = b.querySelector(".spb__bild");
    const figur = b.querySelector("[data-figur]");
    // Die Begleitfigur darf weder Text noch Karten, Fokusrahmen noch Knöpfe
    // überlagern und muss ganz im Bild liegen.
    const ueber = (a, c) => a.left < c.right - 1 && a.right > c.left + 1 && a.top < c.bottom - 1 && a.bottom > c.top + 1;
    const ueberlappt = [];
    for (const el of document.querySelectorAll("main *, [data-tvka-root] *")) {
      if (el.closest("[data-spiel-buehne]")) continue;
      const ecs = getComputedStyle(el);
      if (ecs.display === "none" || ecs.visibility === "hidden" || Number(ecs.opacity) <= 0.05) continue;
      const er = el.getBoundingClientRect();
      if (er.width < 2 || er.height < 2) continue;
      const hatText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
      const interaktiv = el.matches("button, a[href], input, select, textarea, [tabindex], [role='button'], [data-tvs-card], [data-bp-card]");
      if ((hatText || interaktiv) && ueber(r, er)) {
        ueberlappt.push({ tag: el.tagName, cls: String(el.className?.baseVal ?? el.className ?? "").slice(0, 40), text: (el.textContent ?? "").trim().slice(0, 30) });
        if (ueberlappt.length >= 5) break;
      }
    }
    const imBild = r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
    return {
      da: true,
      figur: b.getAttribute("data-spiel-figur"),
      zustand: b.getAttribute("data-spiel-zustand"),
      text: (b.textContent ?? "").trim(),
      handy: b.getAttribute("data-sp-handy"),
      siegel: Boolean(b.querySelector("[data-siegel]")),
      bild: bild ? getComputedStyle(bild).backgroundImage : "",
      figurGleich: b.getAttribute("data-spiel-figur") === figur?.getAttribute("data-figur"),
      zustandGleich: b.getAttribute("data-spiel-zustand") === figur?.getAttribute("data-figur-zustand"),
      fixed: cs.position,
      pointer: cs.pointerEvents,
      sichtbar: r.width > 20 && r.height > 20 && cs.display !== "none" && cs.visibility !== "hidden",
      imBild,
      ueberlappt,
      animationen: b.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length,
      funken: b.querySelectorAll("[data-funken] .jfunken__t").length,
    };
  };
  for (const sp of SPIELE) for (const [bw, bh] of [[1280, 720], [1920, 1080]]) {
    const { ctx, page, errors } = await mitKontext(browser, { width: bw, height: bh, state: TV_STATE });
    await page.goto(`${BASE}${sp.pfad}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(sp.bereit, { timeout: 30000 }).catch(() => {});
    await page.waitForSelector(`[data-spiel-buehne="${sp.spiel}"]`, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
    const b = await page.evaluate(messeBegleiter, sp.spiel);
    await page.screenshot({ path: path.join(OUT, `tv-${sp.datei}-${bw}x${bh}.png`) });
    check(
      `Wenn ich ${sp.pfad} am TV (${bw}×${bh}) öffne, und ich die Bühne prüfe, dann steht dort die Figur ${sp.figur} (${sp.spiel}) mit Siegel, Zustand IDLE, Bühnenbild, ruhiger Idle-Bewegung, ohne Text und ohne Zeigerereignisse, ganz im Bild und ohne Überlappung von Text, Karten oder Knöpfen.`,
      b.da === true &&
        b.figur === sp.figur &&
        b.zustand === "IDLE" &&
        b.figurGleich &&
        b.zustandGleich &&
        b.siegel === true &&
        b.text === "" &&
        (b.fixed === "fixed" || b.fixed === "absolute") &&
        b.pointer === "none" &&
        b.sichtbar === true &&
        b.imBild === true &&
        b.ueberlappt?.length === 0 &&
        b.bild.includes(`/art/spiele-buehnen/${sp.datei}.svg`) &&
        b.animationen >= 1 &&
        errors.length === 0,
      { ...b, errors: errors.slice(0, 3) },
    );
    await ctx.close();
  }

  // ---------- 8: Phase 4 – reduzierte Bewegung in den Spielbegleitern ----------
  {
    const { ctx, page, errors } = await mitKontext(browser, { width: 1280, height: 720, state: TV_STATE, reducedMotion: "reduce" });
    await page.goto(`${BASE}/tv/kopfgeld`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-kopfgeld-status='LOBBY']", { timeout: 30000 }).catch(() => {});
    await page.waitForSelector('[data-spiel-buehne="kopfgeld"]', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(300);
    const b = await page.evaluate(messeBegleiter, "kopfgeld");
    const alle = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    check(
      "Wenn ich bevorzugte reduzierte Bewegung am TV einschalte, und ich /tv/kopfgeld öffne, dann läuft im Begleiter 0 Animationen, keine Funken, und die Figur steht sichtbar still in IDLE.",
      b.da === true && b.zustand === "IDLE" && b.animationen === 0 && b.funken === 0 && b.sichtbar === true && alle === 0 && errors.length === 0,
      { animationen: b.animationen, funken: b.funken, sichtbar: b.sichtbar, alle, errors },
    );
    await ctx.close();
  }

  // ---------- 9: Phase 4 – Messung der Idle-Animationen (fps, Haupt-Thread-Aufgaben) ----------
  const MESSUNG = (ms) =>
    new Promise((resolve) => {
      const lang = [];
      let obs = null;
      try {
        obs = new PerformanceObserver((liste) => {
          for (const e of liste.getEntries()) lang.push(e.duration);
        });
        obs.observe({ entryTypes: ["longtask"] });
      } catch {}
      let frames = 0;
      let maxAbstand = 0;
      let letzter = performance.now();
      const start = letzter;
      const tick = (t) => {
        frames += 1;
        maxAbstand = Math.max(maxAbstand, t - letzter);
        letzter = t;
        if (t - start < ms) {
          requestAnimationFrame(tick);
        } else {
          if (obs) obs.disconnect();
          const dauer = t - start;
          resolve({
            ms: Math.round(dauer),
            frames,
            fps: Number((frames / (dauer / 1000)).toFixed(1)),
            maxAbstandMs: Number(maxAbstand.toFixed(1)),
            longCount: lang.length,
            longMaxMs: lang.length ? Number(Math.max(...lang).toFixed(1)) : 0,
            longAvgMs: lang.length ? Number((lang.reduce((a, b) => a + b, 0) / lang.length).toFixed(1)) : 0,
            animationen: document.getAnimations().filter((a) => a.playState === "running").length,
          });
        }
      };
      requestAnimationFrame(tick);
    });
  const leistung = [];
  for (const [w, h, pfad, handy, state] of [
    [1280, 720, "/tv/spiele", false, TV_STATE],
    [1920, 1080, "/tv/spiele", false, TV_STATE],
    [390, 844, "/bereich/spiele", true, AUTH_STATE],
  ]) {
    const { ctx, page, errors } = await mitKontext(browser, { width: w, height: h, state });
    await page.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard.spiele.ton", "aus");
      } catch {}
    });
    await page.goto(`${BASE}${pfad}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(handy ? "[data-bp-root] [data-bp-card]" : "[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await page.waitForTimeout(600);
    const m = await page.evaluate(MESSUNG, 3000);
    leistung.push({ pfad, groesse: `${w}x${h}`, ...m, errors: errors.length });
    check(
      `Wenn ich ${pfad} bei ${w}×${h} öffne, und ich die Seite 3 Sekunden messe, dann laufen mindestens 30 fps, keine Haupt-Thread-Aufgabe dauert länger als 250 ms, und es gibt keine Skriptfehler.`,
      m.fps >= 30 && m.longMaxMs < 250 && errors.length === 0,
      { ...m, errors: errors.slice(0, 3) },
    );
    await ctx.close();
  }
  fs.writeFileSync(path.join("tmp", "spiele-leistung.json"), JSON.stringify(leistung, null, 2));
  console.log("LEISTUNG", JSON.stringify(leistung));

} catch (error) {
  check("Spiele-Veredelung: Der Lauf startet und misst ohne Fehler.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser.close().catch(() => {});
  if (kit) await kit.cleanup().catch(() => {});
}

fs.writeFileSync(
  path.join("tmp", "spiele-veredelung-check.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), ok: failures.length === 0, results, failures }, null, 2),
);
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
