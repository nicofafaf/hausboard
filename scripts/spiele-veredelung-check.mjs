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
    const figur = li.querySelector("[data-figur]");
    const bild = figur?.querySelector("img.jfig__bild") ?? null;
    const siegel = li.querySelector("[data-siegel]");
    return {
      slug: li.getAttribute("data-salon-platz"),
      figur: li.getAttribute("data-salon-figur"),
      zustand: figur ? figur.getAttribute("data-figur-zustand") : null,
      figurDa: Boolean(figur),
      bild: bild ? bild.getAttribute("src") : "",
      bildGeladen: Boolean(bild && bild.complete && bild.naturalWidth > 0),
      hoehe: figur ? Math.round(figur.getBoundingClientRect().height) : 0,
      siegel: siegel ? siegel.getAttribute("data-siegel") : null,
      aktiv: card ? card.classList.contains("is-active") : false,
      fokussiert: card ? document.activeElement === card : false,
      href: card ? card.getAttribute("href") : null,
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
  const smallTargets = [...document.querySelectorAll("[data-tvs-card]")]
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { slug: el.getAttribute("data-tvs-card"), w: Math.round(r.width), h: Math.round(r.height) };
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
  const text = document.body.innerText;
  return {
    plaetze,
    anzahl: plaetze.length,
    minFont,
    smallTargets,
    blue,
    emoji: /\p{Extended_Pictographic}|\uFE0F/u.test(text),
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    innerW: innerWidth,
    innerH: innerHeight,
    animationen: document.getAnimations().filter((a) => a.playState === "running").length,
    vorhang: Boolean(document.querySelector("[data-salon-vorhang]")),
    funken: document.querySelectorAll("[data-funken] .jfunken__t").length,
    goldstaub: document.querySelectorAll('[data-funken="goldstaub"] .jfunken__t').length,
    siegZustand: document.querySelector('[data-salon-platz] [data-figur-zustand="SIEG_FREUDE"]') !== null,
    aktivZustand: [...document.querySelectorAll('[data-figur-zustand="AKTIV_BEREIT"]')].length,
    idleZustand: [...document.querySelectorAll('[data-figur-zustand="IDLE"]')].length,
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
  // ---------- 1 + 2: TV-Salon ----------
  for (const [w, h] of [
    [1920, 1080],
    [1280, 720],
  ]) {
    const { ctx, page, errors } = await mitKontext(browser, { width: w, height: h, state: TV_STATE });
    const res = await page.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await page.waitForFunction(() => {
      const bilder = [...document.querySelectorAll("[data-figur] img.jfig__bild")];
      return bilder.length >= 6 && bilder.every((i) => i.complete && i.naturalWidth > 0);
    }, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
    const m = await page.evaluate(messeTv);
    await page.screenshot({ path: path.join(OUT, `tv-salon-${w}x${h}.png`) });
    const slugs = m.plaetze?.map((p) => p.slug) ?? [];
    const figuren = new Set((m.plaetze ?? []).map((p) => p.figur).filter(Boolean));
    const aktiv = m.plaetze?.find((p) => p.aktiv);
    const ok1 =
      res?.status() === 200 &&
      !m.missing &&
      m.anzahl === 7 &&
      slugs.join(",") === "familieparty,activity,kopfgeld,nullstunde,schwarzmarkt,kistenstaffel,rueckblick" &&
      figuren.size === 6 &&
      m.plaetze.every(
        (p) =>
          p.figurDa &&
          Boolean(p.siegel) &&
          String(p.bild).includes("/art/salon/figur-") &&
          p.bildGeladen === true &&
          p.hoehe >= 76 &&
          p.hoehe <= 122,
      ) &&
      aktiv?.slug === "familieparty" &&
      aktiv?.fokussiert === true &&
      aktiv?.zustand === "AKTIV_BEREIT" &&
      m.aktivZustand === 1 &&
      m.idleZustand === 6 &&
      m.minFont >= 28 &&
      m.smallTargets.length === 0 &&
      m.blue.length === 0 &&
      !m.emoji &&
      m.scrollW <= w &&
      m.scrollH <= h &&
      errors.length === 0;
    check(
      `Wenn ich /tv/spiele bei ${w}×${h} öffne, und ich die Plätze messe, dann stehen dort sieben Plätze in fester Reihenfolge mit sechs Figuren und Siegeln, Fokus auf FamilieParty in AKTIV_BEREIT, Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen, kein Blau, keine Emojis.`,
      ok1,
      {
        status: res?.status(),
        anzahl: m.anzahl,
        slugs,
        figuren: [...figuren],
        bilder: m.plaetze?.map((p) => ({ slug: p.slug, bild: p.bild, geladen: p.bildGeladen, hoehe: p.hoehe })),
        aktiv,
        aktivZustand: m.aktivZustand,
        idleZustand: m.idleZustand,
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
    await p2.waitForTimeout(300);
    const m2 = await p2.evaluate(messeTv);
    const akt2 = m2.plaetze?.find((p) => p.aktiv);
    const fokusOk =
      akt2?.slug === "activity" && akt2?.figur === "kleine-flamme" && akt2?.zustand === "AKTIV_BEREIT" && akt2?.fokussiert === true;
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
      `Wenn ich bei ${w}×${h} mit den Pfeiltasten zu Activity gehe, und ich OK drücke, dann steht Activity in AKTIV_BEREIT, der Übergang zeigt die Kleine Flamme mit Siegel, und /tv/activity öffnet.`,
      fokusOk && uebergangOk && uebergangDetail?.name === "Kleine Flamme" && uebergangDetail?.titel === "Activity" && zielOk && zweiter.errors.length === 0,
      { fokusOk, akt2, uebergangOk, uebergangDetail, zielOk, errors: zweiter.errors.slice(0, 3) },
    );
    await zweiter.ctx.close();
  }

  // ---------- 2b: Fire-TV-Fix – niedrige Viewports ohne Überlappung ----------
  const messeEnge = () => {
    const stage = document.querySelector(".tvka__stage");
    const hero = document.querySelector(".tvka__hero");
    const karten = [...document.querySelectorAll("[data-tvs-card]")];
    const labels = [...document.querySelectorAll(".tvs__label")];
    const noten = [...document.querySelectorAll(".tvs__note")];
    const figuren = [...document.querySelectorAll(".tvs__figur")];
    const rahmen = [...document.querySelectorAll(".tvs__frame")];
    const sr = stage?.getBoundingClientRect();
    const hr = hero?.getBoundingClientRect();
    return {
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      innerW: innerWidth,
      innerH: innerHeight,
      stageTop: sr ? Math.round(sr.top) : -1,
      heroUnten: hr ? Math.round(hr.bottom) : -1,
      stageUeberHero: Boolean(sr && hr && sr.top < hr.bottom - 1),
      karten: karten.map((k) => {
        const r = k.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) };
      }),
      labels: labels.map((l) => Math.round(l.getBoundingClientRect().height)),
      noten: noten.map((n) => Math.round(n.getBoundingClientRect().height)),
      figuren: figuren.map((f) => Math.round(f.getBoundingClientRect().height)),
      rahmen: rahmen.map((r) => Math.round(r.getBoundingClientRect().height)),
    };
  };
  for (const [w, h] of [[1280, 600], [1366, 650], [1920, 900]]) {
    const { ctx, page, errors } = await mitKontext(browser, { width: w, height: h, state: TV_STATE });
    await page.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await page.waitForFunction(() => {
      const bilder = [...document.querySelectorAll("[data-figur] img.jfig__bild")];
      return bilder.length >= 6 && bilder.every((i) => i.complete && i.naturalWidth > 0);
    }, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(900);
    const e = await page.evaluate(messeEnge);
    await page.screenshot({ path: path.join(OUT, `tv-salon-${w}x${h}.png`) });
    const alleDrin = e.karten.length === 7 && e.karten.every((k) => k.top >= 0 && k.bottom <= h && k.left >= 0 && k.right <= w && k.w > 40 && k.h > 60);
    const keineUeberlappung = e.stageUeberHero === false && e.karten.every((k) => k.top >= e.stageTop - 1);
    const textDa = e.labels.length === 7 && e.labels.every((x) => x >= 28) && e.noten.length === 7 && e.noten.every((x) => x >= 28);
    const figurenPassen =
      e.figuren.length === 7 &&
      e.rahmen.length === 7 &&
      e.figuren.every((x, i) => x >= 76 && x <= 122 && x <= e.rahmen[i] - 4) &&
      e.rahmen.every((x) => x >= 40);
    check(
      `Wenn ich /tv/spiele am Fire TV mit niedriger Höhe (${w}×${h}) öffne, und ich Bühne, Rahmen, Figuren und Beschriftung messe, dann überlappt nichts den Titelblock, alle sieben Karten samt Text passen ins Bild, kein Scrollen, und die Figuren sind 78 bis 120 px hoch.`,
      alleDrin && keineUeberlappung && textDa && figurenPassen && e.scrollW <= w && e.scrollH <= h && errors.length === 0,
      { ...e, errors: errors.slice(0, 3) },
    );
    await ctx.close();
  }

  // ---------- 3: Sieg-Moment ----------
  {
    const { ctx, page, errors } = await mitKontext(browser, { width: 1920, height: 1080, state: TV_STATE });
    await page.goto(`${BASE}/tv/spiele?sieg=wettmeister`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await page.waitForSelector('[data-salon-platz="familieparty"] [data-figur-zustand="SIEG_FREUDE"]', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(120);
    const m = await page.evaluate(messeTv);
    await page.screenshot({ path: path.join(OUT, "tv-sieg-1920x1080.png") });
    await page.waitForTimeout(1900);
    const danach = await page.evaluate(messeTv);
    const plaetzeAktiv = danach.plaetze?.find((p) => p.aktiv);
    check(
      "Wenn ich /tv/spiele?sieg=wettmeister öffne, und ich den Sieg-Moment sehe, dann steht der Wettmeister in SIEG_FREUDE mit Goldstaub (höchstens 24 Teilchen), und danach steht der Platz wieder ruhig in AKTIV_BEREIT.",
      m.siegZustand === true &&
        m.goldstaub >= 6 &&
        m.goldstaub <= 24 &&
        danach.siegZustand === false &&
        plaetzeAktiv?.zustand === "AKTIV_BEREIT" &&
        errors.length === 0,
      {
        siegZustand: m.siegZustand,
        goldstaub: m.goldstaub,
        danachSieg: danach.siegZustand,
        danachZustand: plaetzeAktiv?.zustand,
        errors,
      },
    );
    await ctx.close();
  }

  // ---------- 4: Reduzierte Bewegung am TV ----------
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
    await page.goto(`${BASE}/tv/spiele?sieg=kleine-flamme`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 });
    await page.waitForSelector('[data-salon-platz="activity"] [data-figur-zustand="SIEG_FREUDE"]', { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(100);
    const m = await page.evaluate(messeTv);
    await page.screenshot({ path: path.join(OUT, `tv-ruhig-${w}x${h}.png`) });
    check(
      `Wenn ich bevorzugte reduzierte Bewegung einschalte, und ich /tv/spiele?sieg=kleine-flamme bei ${w}×${h} öffne, dann laufen 0 Animationen, kein Vorhang und keine Funken, und der Sieg-Zustand bleibt als Standbild sichtbar.`,
      m.animationen === 0 && m.vorhang === false && m.funken === 0 && m.siegZustand === true && errors.length === 0,
      { animationen: m.animationen, vorhang: m.vorhang, funken: m.funken, siegZustand: m.siegZustand, errors },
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
      `Wenn ich ${pfad} bei ${w}×${h} öffne, und ich die Idle-Animationen 3 Sekunden messe, dann laufen die Animationen mit mindestens 30 fps, keine Haupt-Thread-Aufgabe dauert länger als 250 ms, und es gibt keine Skriptfehler.`,
      m.animationen >= 1 && m.fps >= 30 && m.longMaxMs < 250 && errors.length === 0,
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
