#!/usr/bin/env node
/**
 * Runde 62 – Bereichsseiten als Big-Picture-Bühnen.
 *
 * Prüft je Seite (/bereich/spiele, /fernbedienung, /mehr). /essen und /haus sind
 * seit Runde 63 Handy-Seiten (HandyPage) und keine Bühnen mehr; die Keyarts und
 * Kartenmotive sind seit dem 2026-12-26 die neuen KI-Bilder (docs/asset-herkunft.md).
 * 1. Als Admin 200, Leiste sichtbar, die Seite ist current (Messinglinie),
 *    Kartenreihe im DOM mit den erwarteten Karten.
 * 2. Genau eine Karte mit .is-active, Skala 1,08, Messingrahmen am Bild;
 *    Hintergrundebene mit 0,22 Deckkraft und Kunst der aktiven Karte; Fußzeile.
 * 3. Kein :has()/color-mix() im ausgelieferten CSS, keine Emojis, Schrift ab
 *    16 px, Ziele ab 44 px.
 * 4. Tastatur: Start auf Karte 1, 5 Schritte (Tab nativ, am Ende Pfeiltaste mit
 *    Umlauf), Fokus und aktive Klasse folgen.
 * 5. Kein waagerechter Überlauf bei 390, 768 und 1920; kein senkrechtes
 *    Scrollen, wenn die Reihe passt (Messwert im Bericht).
 * 6. prefers-reduced-motion: keine Übergänge, keine Hintergrund-Animation.
 * 7. Screenshots je Seite bei 1920 × 1080 und 390 × 844 in screenshots/runde-62.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     node scripts/runde-62-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const kit = await startTvCheck({ stateSpecs: { AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const AUTH_STATE = kit.states.AUTH_STATE;
const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "runde-62");

const SEITEN = [
  {
    key: "spiele",
    pfad: "/bereich/spiele",
    tab: "Spiele",
    bg: "/art/keyart/start/spiele-bereich-detail.jpg",
    karten: ["familieparty", "activity", "solo", "partie", "bestenliste"],
  },
  {
    // Neu seit der Ruhe-Runde: /fernbedienung ist die Koppelseite am Handy.
    key: "tv",
    pfad: "/fernbedienung",
    tab: "Fernbedienung",
    modus: "koppel",
  },
  {
    key: "mehr",
    pfad: "/mehr",
    tab: "Mehr",
    bg: "/art/keyart/start/mehr-detail.jpg",
    karten: ["woche", "verlauf", "einkauf", "muell", "verwalten", "einstellungen"],
  },
];

// Die Begrüßung beim ersten Öffnen legt #hb-app still; für die Prüfung gilt
// der Zustand „schon gesehen“.
const WELCOME_SEEN = () => {
  try {
    window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
  } catch {
    /* ohne Speicher bleibt der Zustand lokal */
  }
};

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  seiten: [],
  failures: [],
};
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};

function cookiesFromState(file) {
  if (!fs.existsSync(file)) return "";
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  return (state.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ");
}
const cookie = cookiesFromState(AUTH_STATE);

/* ---------- Messfunktion im Browser ---------------------------------------- */
const measure = () => {
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const cards = [...document.querySelectorAll("[data-bp-card]")];
  const active = document.querySelector(".bp__card.is-active");
  const frame = active ? active.querySelector(".bp__frame") : null;
  const bg = document.querySelector("[data-bp-bg]");
  const bgImg = bg ? bg.querySelector("img") : null;
  const tabs = [...document.querySelectorAll(".bp__tabs a")];
  const current = document.querySelector(".bp__tabs a.is-current");
  const foot = document.querySelector("[data-bp-foot]");

  let minFont = 999;
  let minFontText = "";
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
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

  const targets = [...document.querySelectorAll("a, button")].filter((el) => visible(el) && !el.closest(".bp__backdrop"));
  const smallTargets = targets
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? "").trim().slice(0, 24) || el.getAttribute("data-bp-card") || "?", w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((t) => t.w < 44 || t.h < 44);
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
  return {
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute("data-bp-card")),
    activeSlug: active ? active.getAttribute("data-bp-card") : null,
    activeCount: document.querySelectorAll(".bp__card.is-active").length,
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
    currentCount: document.querySelectorAll(".bp__tabs a.is-current").length,
    footText: foot ? foot.innerText.replace(/\s+/g, " ").trim() : null,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    smallTargets,
    minTarget,
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    docScrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(document.body.innerText + document.body.innerHTML),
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
  const res = await page.goto(`${BASE}${pfad}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(600);
  return { page, res, errors };
}

/* ---------- Prüfung je Seite ------------------------------------------------ */
fs.mkdirSync(OUT, { recursive: true });
try {
  const browser = await chromium.launch({ headless: true });

  for (const seite of SEITEN) {
    const eintrag = { key: seite.key, pfad: seite.pfad, ok: true, browser: {}, breiten: [] };

    // 1. Serverantwort als Admin
    const res = await fetch(`${BASE}${seite.pfad}`, {
      redirect: "manual",
      headers: cookie ? { cookie } : {},
      cache: "no-store",
    });
    const body = await res.text();
    const serverChecks =
      seite.modus === "koppel"
        ? {
            status200: res.status === 200,
            kopf: body.includes('class="koppel__brand"') && body.includes("Mit dem TV verbinden"),
            form: body.includes('class="koppel__input"') && body.includes('class="koppel__go"') && body.includes("Verbinden"),
            hinweis: body.includes("Gib den 4-stelligen Code vom TV ein."),
          }
        : {
            status200: res.status === 200,
            leiste: ["Heute", "Alltag", "Küche", "Spiele", "Haus", ...(seite.key === "mehr" ? ["Mehr"] : [])].every((b) => body.includes(`>${b}</a>`)),
            karten: seite.karten.every((slug) => body.includes(`data-bp-card="${slug}"`)),
            fusszeile: body.includes("data-bp-foot") && body.includes("wählen") && body.includes("öffnen"),
          };
    for (const [k, ok] of Object.entries(serverChecks)) {
      if (!ok) {
        eintrag.ok = false;
        fail(`server-${seite.key}-${k}`, { status: res.status });
      }
    }
    eintrag.server = { status: res.status, checks: serverChecks };

    if (seite.modus === "koppel") {
      // Neue Koppelseite: kein alter Bühnenaufbau, aber dieselben Messungen
      // (Status, Schrift, Ziele, Überlauf, Fokus, reduzierte Bewegung, CSS).
      const ctx = await browser.newContext({
        viewport: { width: 1920, height: 1080 },
        storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
        reducedMotion: "reduce",
        deviceScaleFactor: 1,
      });
      await ctx.addInitScript(WELCOME_SEEN);
      const { page, res: pageRes, errors } = await oeffne(ctx, seite.pfad);
      const k = await page.evaluate(() => {
        const visible = (el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
        };
        const root = document.querySelector("main.koppel");
        const input = root?.querySelector(".koppel__input");
        const btn = root?.querySelector(".koppel__go");
        const title = root?.querySelector(".koppel__title");
        const fonts = [];
        const walker = document.createTreeWalker(root ?? document.body, NodeFilter.SHOW_TEXT);
        const seen = new Set();
        while (walker.nextNode()) {
          const t = walker.currentNode;
          const text = (t.textContent ?? "").trim();
          if (!text) continue;
          const el = t.parentElement;
          if (!el || seen.has(el) || el.closest(".tvlive") || !visible(el)) continue;
          seen.add(el);
          const r = el.getBoundingClientRect();
          if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
          fonts.push({ size: parseFloat(getComputedStyle(el).fontSize), text: text.slice(0, 30) });
        }
        const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
        const targets = [...root.querySelectorAll("a[href], button, [role='button'], input")]
          .filter((el) => visible(el) && !el.closest(".tvlive"))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
          });
        const smallTargets = targets.filter((t) => t.w < 44 || t.h < 44);
        const minTarget = targets.reduce((a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }), { w: 9999, h: 9999 });
        const csRoot = root ? getComputedStyle(root) : null;
        const csBtn = btn ? getComputedStyle(btn) : null;
        return {
          root: !!root,
          keinAlterAufbau: !document.querySelector("[data-bp-root], [data-bp-card], [data-bp-bg]"),
          titel: title ? (title.textContent ?? "").trim() : "",
          inputMax: input ? input.maxLength : 0,
          inputH: input ? Math.round(input.getBoundingClientRect().height) : 0,
          btnH: btn ? Math.round(btn.getBoundingClientRect().height) : 0,
          bg: csRoot ? csRoot.backgroundColor : "",
          btnBg: csBtn ? csBtn.backgroundColor : "",
          btnColor: csBtn ? csBtn.color : "",
          autoFocus: document.activeElement === input,
          minFont: Number(minFont.toFixed(2)),
          minFontText: fonts.find((f) => f.size === minFont)?.text ?? "",
          smallTargets,
          minTarget,
          targetCount: targets.length,
          docScrollW: document.documentElement.scrollWidth,
          innerW: innerWidth,
          docScrollH: document.documentElement.scrollHeight,
          innerH: innerHeight,
          hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(document.body.innerText + document.body.innerHTML),
        };
      });
      const checks = {
        status200: pageRes?.status() === 200 && page.url().replace(BASE, "") === seite.pfad,
        keinAlterAufbau: k.keinAlterAufbau,
        kopf: k.root && k.titel === "Mit dem TV verbinden",
        form: k.inputMax === 4 && k.inputH >= 44 && k.btnH >= 44,
        hintergrund: k.bg === "rgb(11, 13, 16)",
        messingKnopf: k.btnBg === "rgb(201, 162, 39)" && k.btnColor === "rgb(11, 13, 16)",
        fokusStart: k.autoFocus,
        keineEmojis: !k.hasEmoji,
        schrift16: k.minFont >= 16,
        ziele44: k.smallTargets.length === 0,
        keinUeberlauf: k.docScrollW <= k.innerW + 1,
        keinSenkrechtScrollen: k.docScrollH <= k.innerH + 1,
      };
      for (const [ck, ok] of Object.entries(checks)) {
        if (!ok) {
          eintrag.ok = false;
          fail(`${seite.key}-${ck}`, { key: ck, ...k, smallTargets: k.smallTargets.slice(0, 4) });
        }
      }
      eintrag.browser = {
        checks,
        karten: 0,
        aktiv: null,
        skala: 1,
        rahmen: checks.messingKnopf,
        bg: null,
        bgBild: null,
        bgGroesse: "0x0",
        current: "Fernbedienung",
        leiste: [],
        minSchrift: k.minFont,
        minZiel: k.minTarget,
        scroll: `${k.docScrollW}x${k.docScrollH} / ${k.innerW}x${k.innerH}`,
      };
      const css = await cssText(page);
      const cssHas = /:has\(/.test(css);
      const cssMix = /color-mix\(/.test(css);
      if (cssHas) { eintrag.ok = false; fail(`${seite.key}-css-has`, { length: css.length }); }
      if (cssMix) { eintrag.ok = false; fail(`${seite.key}-css-color-mix`, { length: css.length }); }
      eintrag.css = { length: css.length, has: cssHas, colorMix: cssMix };

      const startFocus = await page.evaluate(() => ({ cls: document.activeElement?.className ?? "" }));
      await page.keyboard.press("Tab");
      await page.waitForTimeout(70);
      const tabFocus = await page.evaluate(() => {
        const el = document.activeElement;
        const cs = el ? getComputedStyle(el) : null;
        return { cls: el?.className ?? "", tag: el?.tagName ?? "", outlineColor: cs?.outlineColor ?? "" };
      });
      await page.keyboard.press("Shift+Tab");
      await page.waitForTimeout(70);
      await page.keyboard.type("12");
      const afterType = await page.evaluate(() => ({ cls: document.activeElement?.className ?? "", value: document.querySelector(".koppel__input")?.value ?? "" }));
      const tastaturOk =
        startFocus.cls.includes("koppel__input") &&
        tabFocus.cls.includes("koppel__go") &&
        tabFocus.tag === "BUTTON" &&
        afterType.cls.includes("koppel__input") &&
        afterType.value === "12";
      if (!tastaturOk) { eintrag.ok = false; fail(`${seite.key}-tastatur`, { startFocus, tabFocus, afterType }); }
      eintrag.tastatur = { start: "koppel__input", schritte: [`Tab:${tabFocus.cls}`, "Shift+Tab:koppel__input", "Tippen:12"], umlaufZurueck: "koppel__input" };
      eintrag.tastaturFokus = tabFocus;

      await page.reload({ waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT, `${seite.key}-1920x1080.png`) });
      if (errors.length) { eintrag.ok = false; fail(`${seite.key}-pageerror`, errors); }
      const rm = await page.evaluate(() => {
        const btn = document.querySelector(".koppel__go");
        const input = document.querySelector(".koppel__input");
        return {
          transitionDuration: btn ? getComputedStyle(btn).transitionDuration : null,
          inputDuration: input ? getComputedStyle(input).transitionDuration : null,
        };
      });
      const rmOk = rm.transitionDuration === "0s" && rm.inputDuration === "0s";
      if (!rmOk) { eintrag.ok = false; fail(`${seite.key}-reduzierte-bewegung`, rm); }
      eintrag.reduzierteBewegung = { ...rm, ok: rmOk };
      await ctx.close();

      for (const [w, h] of [[390, 844], [768, 1024], [1920, 1080]]) {
        const c = await browser.newContext({
          viewport: { width: w, height: h },
          storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
          deviceScaleFactor: 1,
        });
        await c.addInitScript(WELCOME_SEEN);
        const p = await c.newPage();
        await p.goto(`${BASE}${seite.pfad}`, { waitUntil: "networkidle" });
        await p.waitForTimeout(550);
        const mm = await p.evaluate(() => {
          const visible = (el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
          };
          const root = document.querySelector("main.koppel");
          const fonts = [];
          const walker = document.createTreeWalker(root ?? document.body, NodeFilter.SHOW_TEXT);
          const seen = new Set();
          while (walker.nextNode()) {
            const t = walker.currentNode;
            const text = (t.textContent ?? "").trim();
            if (!text) continue;
            const el = t.parentElement;
            if (!el || seen.has(el) || el.closest(".tvlive") || !visible(el)) continue;
            seen.add(el);
            const r = el.getBoundingClientRect();
            if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
            fonts.push({ size: parseFloat(getComputedStyle(el).fontSize), text: text.slice(0, 30) });
          }
          const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
          const targets = [...root.querySelectorAll("a[href], button, [role='button'], input")]
            .filter((el) => visible(el) && !el.closest(".tvlive"))
            .map((el) => {
              const r = el.getBoundingClientRect();
              return { label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
            });
          const smallTargets = targets.filter((t) => t.w < 44 || t.h < 44);
          const minTarget = targets.reduce((a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }), { w: 9999, h: 9999 });
          return {
            minFont,
            minFontText: fonts.find((f) => f.size === minFont)?.text ?? "",
            smallTargets,
            minTarget,
            docScrollW: document.documentElement.scrollWidth,
            innerW: innerWidth,
            docScrollH: document.documentElement.scrollHeight,
            innerH: innerHeight,
          };
        });
        if (mm.docScrollW > mm.innerW + 1) { eintrag.ok = false; fail(`${seite.key}-ueberlauf-${w}`, { scrollW: mm.docScrollW, innerW: mm.innerW }); }
        if (mm.docScrollH > mm.innerH + 1) { eintrag.ok = false; fail(`${seite.key}-senkrecht-${w}`, { scrollH: mm.docScrollH, innerH: mm.innerH }); }
        if (mm.minFont < 16) { eintrag.ok = false; fail(`${seite.key}-schrift-${w}`, { minFont: mm.minFont, text: mm.minFontText }); }
        if (mm.smallTargets.length) { eintrag.ok = false; fail(`${seite.key}-ziele-${w}`, mm.smallTargets.slice(0, 4)); }
        eintrag.breiten.push({ breite: w, scrollW: mm.docScrollW, innerW: mm.innerW, scrollH: mm.docScrollH, innerH: mm.innerH, minSchrift: mm.minFont, minZiel: mm.minTarget });
        if (w === 390) await p.screenshot({ path: path.join(OUT, `${seite.key}-390x844.png`) });
        await c.close();
      }
      report.seiten.push(eintrag);
      console.log(
        `tv ${eintrag.ok ? "ok" : "FEHLER"}`,
        `koppel form=${k.inputH}/${k.btnH} schrift=${k.minFont} ziel=${k.minTarget.w}x${k.minTarget.h}`,
        `tastatur=${eintrag.tastatur.schritte.join(" ")} scroll=${eintrag.browser.scroll}`,
      );
      continue;
    }

    // 2. Bühne bei 1920 × 1080
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
      deviceScaleFactor: 1,
    });
    await ctx.addInitScript(WELCOME_SEEN);
    const { page, res: pageRes, errors } = await oeffne(ctx, seite.pfad);
    const m = await page.evaluate(measure);
    const checks = {
      status200: pageRes?.status() === 200 && page.url().replace(BASE, "") === seite.pfad,
      karten: m.cardCount === seite.karten.length && seite.karten.every((s, i) => m.slugs[i] === s),
      einFokus: m.activeCount === 1 && m.activeSlug === seite.karten[0],
      wachstum108: Math.abs(m.scale - 1.08) <= 0.005,
      messingrahmen: m.frameBrass || /rgb\(201,\s*162,\s*39\)/.test(m.frameShadow),
      hintergrund022: m.bgOpacity === "0.22",
      hintergrundKunst: m.bgLoaded && m.bgSrc === seite.bg,
      hintergrundGross: m.bgWidth >= 1800 && m.bgHeight >= 1000,
      leisteCurrent: m.currentTab === seite.tab && m.currentCount === 1 && m.tabs.includes("Heute"),
      fusszeile: !!m.footText && m.footText.includes("wählen") && m.footText.includes("öffnen"),
      keineEmojis: !m.hasEmoji,
      schrift16: m.minFont >= 16,
      ziele44: m.smallTargets.length === 0,
      keinUeberlauf: m.docScrollW <= m.innerW + 1,
      keinSenkrechtScrollen: m.docScrollH <= m.innerH + 1,
    };
    for (const [k, ok] of Object.entries(checks)) {
      if (!ok) {
        eintrag.ok = false;
        fail(`${seite.key}-${k}`, { key: k, ...m, slugs: m.slugs.join(",") });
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
      leiste: m.tabs,
      minSchrift: m.minFont,
      minZiel: m.minTarget,
      scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH}`,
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
    const startFocus = await page.evaluate(() => ({
      slug: document.activeElement?.getAttribute?.("data-bp-card") ?? null,
      cls: document.activeElement?.className ?? "",
    }));
    if (startFocus.slug !== seite.karten[0] || !String(startFocus.cls).includes("is-active")) {
      eintrag.ok = false;
      fail(`${seite.key}-tastatur-start`, startFocus);
    }
    const schritte = [];
    for (let step = 1; step <= 5; step++) {
      const useTab = step < seite.karten.length;
      await page.keyboard.press(useTab ? "Tab" : "ArrowRight");
      await page.waitForTimeout(70);
      const s = await page.evaluate(() => ({
        slug: document.activeElement?.getAttribute?.("data-bp-card") ?? null,
        cls: document.activeElement?.className ?? "",
        markiert: document.querySelector(".bp__card.is-active")?.getAttribute("data-bp-card") ?? null,
      }));
      const expected = seite.karten[step % seite.karten.length];
      schritte.push({ step, taste: useTab ? "Tab" : "ArrowRight", expected, got: s.slug });
      if (s.slug !== expected || !String(s.cls).includes("is-active") || s.markiert !== expected) {
        eintrag.ok = false;
        fail(`${seite.key}-tastatur-${step}`, { expected, s });
      }
    }
    // Umlauf rückwärts prüfen: von Karte 1 mit Pfeil links auf die letzte Karte
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(70);
    const zurueck = await page.evaluate(() => ({
      slug: document.activeElement?.getAttribute?.("data-bp-card") ?? null,
      markiert: document.querySelector(".bp__card.is-active")?.getAttribute?.("data-bp-card") ?? null,
    }));
    const erwartetZurueck = seite.karten[(5 - 1 + seite.karten.length) % seite.karten.length];
    if (zurueck.slug !== erwartetZurueck || zurueck.markiert !== erwartetZurueck) {
      eintrag.ok = false;
      fail(`${seite.key}-tastatur-umlauf`, { erwartet: erwartetZurueck, zurueck });
    }
    eintrag.tastatur = {
      start: startFocus.slug,
      schritte: schritte.map((s) => `${s.taste}:${s.got}`),
      umlaufZurueck: zurueck.slug,
    };

    // 5. Screenshot 1920 × 1080 im Ausgangszustand (Karte 1 aktiv, links)
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT, `${seite.key}-1920x1080.png`) });
    if (errors.length) {
      eintrag.ok = false;
      fail(`${seite.key}-pageerror`, errors);
    }

    // 6. reduced motion
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(100);
    const rm = await page.evaluate(() => {
      const card = document.querySelector(".bp__card.is-active");
      const bg = document.querySelector("[data-bp-bg]");
      const cs = card ? getComputedStyle(card) : null;
      return {
        transitionDuration: cs ? cs.transitionDuration : null,
        bgAnimation: bg ? getComputedStyle(bg).animationName : null,
        bgOpacity: bg ? getComputedStyle(bg).opacity : null,
      };
    });
    const rmOk = rm.transitionDuration === "0s" && rm.bgAnimation === "none" && rm.bgOpacity === "0.22";
    if (!rmOk) {
      eintrag.ok = false;
      fail(`${seite.key}-reduzierte-bewegung`, rm);
    }
    eintrag.reduzierteBewegung = { ...rm, ok: rmOk };
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await ctx.close();

    // 7. Breiten 390, 768, 1920: kein Überlauf, Maße, Screenshot 390
    for (const [w, h] of [[390, 844], [768, 1024], [1920, 1080]]) {
      const c = await browser.newContext({
        viewport: { width: w, height: h },
        storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
        deviceScaleFactor: 1,
      });
      await c.addInitScript(WELCOME_SEEN);
      const p = await c.newPage();
      await p.goto(`${BASE}${seite.pfad}`, { waitUntil: "networkidle" });
      await p.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(550);
      const mm = await p.evaluate(measure);
      const overflow = mm.docScrollW > mm.innerW + 1;
      const vertikal = mm.docScrollH > mm.innerH + 1;
      if (overflow) {
        eintrag.ok = false;
        fail(`${seite.key}-ueberlauf-${w}`, { scrollW: mm.docScrollW, innerW: mm.innerW });
      }
      if (vertikal) {
        eintrag.ok = false;
        fail(`${seite.key}-senkrecht-${w}`, { scrollH: mm.docScrollH, innerH: mm.innerH });
      }
      if (mm.minFont < 16) {
        eintrag.ok = false;
        fail(`${seite.key}-schrift-${w}`, { minFont: mm.minFont, text: mm.minFontText });
      }
      if (mm.smallTargets.length) {
        eintrag.ok = false;
        fail(`${seite.key}-ziele-${w}`, mm.smallTargets.slice(0, 4));
      }
      eintrag.breiten.push({
        breite: w,
        scrollW: mm.docScrollW,
        innerW: mm.innerW,
        scrollH: mm.docScrollH,
        innerH: mm.innerH,
        minSchrift: mm.minFont,
        minZiel: mm.minTarget,
      });
      if (w === 390) {
        await p.screenshot({ path: path.join(OUT, `${seite.key}-390x844.png`) });
      }
      await c.close();
    }

    report.seiten.push(eintrag);
    console.log(
      `${seite.key} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `karten=${eintrag.browser.karten} aktiv=${eintrag.browser.aktiv} skala=${eintrag.browser.skala} bg=${eintrag.browser.bg}`,
      `current=${eintrag.browser.current} schrift=${eintrag.browser.minSchrift} ziel=${eintrag.browser.minZiel.w}x${eintrag.browser.minZiel.h}`,
      `tastatur=${eintrag.tastatur.schritte.join(" ")} umlauf=${eintrag.tastatur.umlaufZurueck}`,
      `scroll=${eintrag.browser.scroll}`,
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
fs.writeFileSync(path.join(ROOT, "tmp", "r62-check.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, failures: summary.failures, seiten: report.seiten.map((s) => ({ key: s.key, ok: s.ok })) }, null, 2));
if (!summary.ok) process.exit(1);
