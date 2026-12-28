#!/usr/bin/env node
/**
 * Runde Ruhe 2: /muell, /woche, /fernbedienung, Fehlerzustand und die fünf
 * Fernbedienungs-Bereiche – alles in einer Playwright-Prüfung.
 *
 * Der Fehlerzustand wird über einen echten Laufzeitfehler in der Seite
 * ausgelöst: /fernbedienung?testfehler=1 wirft nur dann, wenn der Server mit
 * HAUSBOARD_FERNBED_TESTFEHLER=1 gestartet wurde. Ohne diese Variable bleibt
 * der Parameter wirkungslos.
 *
 * Geprüft wird:
 *  - /muell und /woche bei 1280×720, 1920×1080 und 390×844
 *  - /fernbedienung ohne WebGL: Koppelseite mit 56-px-Kopf-Link am Handy
 *  - /fernbedienung?testfehler=1: gestaltete Fehlerseite, Text ab 28 px am TV,
 *    56-px-Ziele am Handy, kein pageerror, keine Absturzkaskade
 *  - die fünf Bereiche /tv/buehne, /tv/muell, /tv/essen, /tv/spiele, /tv/haus
 *    in der Reihenfolge der TV-Leiste
 *  - TV: kein Scrollen, Schrift ab 28 px, Ziele ab 56 px; Handy: Schrift ab
 *    16 px, Ziele ab 44 px, kein waagerechtes Scrollen
 *  - keine Emojis, keine blauen Farbwerte, laufende Animationen: 0 bei
 *    prefers-reduced-motion
 *  - Screenshots unter screenshots/runde-ruhe2/
 *
 * Aufruf (baut Datenbank, Build, Server mit HAUSBOARD_FERNBED_TESTFEHLER=1,
 * Anmeldezustände und Chromium selbst auf und räumt alles wieder auf):
 *   node scripts/runde-ruhe2-check.mjs
 * oder alle TV-Prüfungen zusammen:
 *   npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const kit = await startTvCheck({
  testfehler: true,
  stateSpecs: { AUTH_STATE: "admin", TV_STATE: "tv" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const AUTH_STATE = kit.states.AUTH_STATE;
const TV_STATE = kit.states.TV_STATE;
const OUT = path.join("screenshots", "runde-ruhe2");
fs.mkdirSync(OUT, { recursive: true });

const BRASS = "rgb(201, 162, 39)";
const AREA_LABELS = ["Heute", "Alltag", "Küche", "Spiele", "Haus"];
const AREA_HREFS = ["/tv/buehne", "/tv/muell", "/tv/essen", "/tv/spiele", "/tv/haus"];
const results = [];
const failures = [];
const screenshots = [];

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

function blueIn(value) {
  if (!value) return false;
  const m = String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return false;
  const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return b > 120 && b > r + 40 && b > g + 20;
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-webgl",
      "--disable-webgl2",
      "--disable-gpu",
      "--disable-software-rasterizer",
    ],
    env: {
      ...process.env,
      LD_LIBRARY_PATH:
        process.env.LD_LIBRARY_PATH ||
        "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
      FONTCONFIG_PATH: process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts",
    },
  });

  const stateFor = (file) => (file && fs.existsSync(file) ? file : undefined);

  async function open(route, width, height, { state = AUTH_STATE } = {}) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      storageState: stateFor(state),
      reducedMotion: "reduce",
    });
    await ctx.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    const page = await ctx.newPage();
    const pageerrors = [];
    const consoleErrors = [];
    let crashed = false;
    page.on("pageerror", (e) => pageerrors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(m.text().slice(0, 180));
    });
    page.on("crash", () => {
      crashed = true;
    });
    const res = await page.goto(`${BASE}${route}`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    }).catch((e) => {
      pageerrors.push(String(e));
      return null;
    });
    await page.waitForTimeout(700);
    return { ctx, page, res, pageerrors, consoleErrors, crashed };
  }

  async function analyse(page, rootSel) {
    return page.evaluate(
      ({ rootSel, brass }) => {
        const root = document.querySelector(rootSel) || (rootSel === "main" ? document.body : null);
        if (!root) return { missing: true };
        const visible = (el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return (
            r.width > 1 &&
            r.height > 1 &&
            cs.display !== "none" &&
            cs.visibility !== "hidden" &&
            Number(cs.opacity) > 0
          );
        };
        const fonts = [];
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const seen = new Set();
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const text = (node.textContent || "").trim();
          if (!text) continue;
          const el = node.parentElement;
          if (!el || seen.has(el) || el.closest(".tvlive") || !visible(el)) continue;
          seen.add(el);
          fonts.push({ text: text.slice(0, 34), size: parseFloat(getComputedStyle(el).fontSize) });
        }
        const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
        const minFontText = fonts.find((f) => f.size === minFont)?.text || "";
        const targets = [...root.querySelectorAll("a[href], button, [role='button'], input, select, textarea")]
          .filter((el) => visible(el) && !el.closest(".tvlive"))
          .map((el) => {
            const r = el.getBoundingClientRect();
            return {
              label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 28),
              w: Math.round(r.width),
              h: Math.round(r.height),
            };
          });
        const minTarget = targets.reduce(
          (a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }),
          { w: 9999, h: 9999 },
        );
        const blue = [];
        for (const el of [root, ...root.querySelectorAll("*")]) {
          if (!visible(el)) continue;
          const cs = getComputedStyle(el);
          for (const prop of ["color", "backgroundColor", "borderTopColor", "borderLeftColor", "outlineColor"]) {
            if (prop === "outlineColor" && cs.outlineStyle === "none") continue;
            if (prop.startsWith("border") && cs.borderTopWidth === "0px" && cs.borderLeftWidth === "0px") continue;
            if (/\b(blue)\b/.test(cs[prop]) || cs[prop] === "rgb(0, 0, 238)") {
              blue.push({ cls: String(el.className || el.tagName).slice(0, 30), prop, value: cs[prop] });
              break;
            }
          }
          if (blue.length >= 4) break;
        }
        const nav = [...document.querySelectorAll(".tvbar__item")].map((a) => ({
          label: (a.textContent || "").trim(),
          href: a.getAttribute("href"),
        }));
        const running = document.getAnimations().filter((a) => a.playState === "running").length;
        const bodyText = root.textContent || "";
        const webgl = (() => {
          try {
            const c = document.createElement("canvas");
            return Boolean(c.getContext("webgl") || c.getContext("experimental-webgl"));
          } catch {
            return false;
          }
        })();
        return {
          rootClass: String(root.className || ""),
          page: root.getAttribute("data-rhp-page"),
          docScrollW: document.documentElement.scrollWidth,
          docScrollH: document.documentElement.scrollHeight,
          innerW: innerWidth,
          innerH: innerHeight,
          minFont,
          minFontText,
          targets,
          minTarget,
          blue,
          nav,
          running,
          webgl,
          hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(bodyText),
          brass,
        };
      },
      { rootSel, brass: BRASS },
    );
  }

  const smallTargets = (data, minSize) =>
    (data.targets || []).filter((t) => t.w < minSize || t.h < minSize);

  async function shot(page, name) {
    const file = path.join(OUT, name);
    await page.screenshot({ path: file });
    screenshots.push(name);
  }

  async function checkTvPage({
    label,
    route,
    rootSel,
    pageKey,
    slug,
    state,
    contentCheck,
  }) {
    for (const [w, h] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      const { ctx, page, res, pageerrors, crashed } = await open(route, w, h, { state });
      const data = await analyse(page, rootSel);
      const content = data.missing ? null : await contentCheck(page);
      await shot(page, `${slug}-${w}x${h}.png`);
      check(
        `Wenn ${label} bei ${w}×${h} öffnet und die Seite geladen ist, dann steht der Inhalt ohne Scrollen, mit Schrift ab 28 px, Zielen ab 56 px, ohne Blau und ohne Emojis da.`,
        res?.status() === 200 &&
          !crashed &&
          pageerrors.length === 0 &&
          !data.missing &&
          (!pageKey || data.page === pageKey) &&
          data.docScrollW <= w &&
          data.docScrollH <= h &&
          data.minFont >= 28 &&
          smallTargets(data, 56).length === 0 &&
          data.blue.length === 0 &&
          data.hasEmoji === false &&
          data.running === 0 &&
          Boolean(content?.ok),
        {
          status: res?.status(),
          pageerrors,
          crashed,
          page: data.page,
          minFont: data.minFont,
          minFontText: data.minFontText,
          minTarget: data.minTarget,
          targets: data.targets?.length,
          small: smallTargets(data, 56).slice(0, 4),
          scroll: `${data.docScrollW}x${data.docScrollH}/${w}x${h}`,
          blue: data.blue,
          running: data.running,
          content: content?.detail,
        },
      );
      await ctx.close();
    }

    const { ctx, page, res, pageerrors, crashed } = await open(route, 390, 844, { state });
    const data = await analyse(page, rootSel);
    const content = data.missing ? null : await contentCheck(page);
    await shot(page, `${slug}-390x844.png`);
    check(
      `Wenn ${label} am Handy bei 390×844 öffnet und die Seite geladen ist, dann sieht man Schrift ab 16 px, Ziele ab 44 px und kein waagerechtes Scrollen.`,
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        !data.missing &&
        (!pageKey || data.page === pageKey) &&
        data.docScrollW <= 390 &&
        data.minFont >= 16 &&
        smallTargets(data, 44).length === 0 &&
        data.blue.length === 0 &&
        data.hasEmoji === false &&
        data.running === 0 &&
        Boolean(content?.ok),
      {
        status: res?.status(),
        pageerrors,
        crashed,
        minFont: data.minFont,
        minFontText: data.minFontText,
        minTarget: data.minTarget,
        targets: data.targets?.length,
        small: smallTargets(data, 44).slice(0, 4),
        scrollW: data.docScrollW,
        scrollH: data.docScrollH,
        blue: data.blue,
        running: data.running,
        content: content?.detail,
      },
    );
    await ctx.close();
  }

  // ---------------------------------------------------------------- /muell --
  await checkTvPage({
    label: "Nico /muell",
    route: "/muell",
    rootSel: "[data-rhp-root]",
    pageKey: "muell",
    slug: "muell",
    async contentCheck(page) {
      const d = await page.evaluate(() => ({
        next: Boolean(document.querySelector("[data-muell-next]")),
        when: (document.querySelector("[data-muell-next-when]")?.textContent || "").trim(),
        date: (document.querySelector("[data-muell-next-when-date]")?.textContent || "").trim(),
        label: (document.querySelector("[data-muell-next-label]")?.textContent || "").trim(),
        owner: (document.querySelector("[data-muell-next-owner]")?.textContent || "").trim(),
        rows: document.querySelectorAll('[data-muell-row="upcoming"]').length,
      }));
      const ok = d.next && d.when.length > 0 && d.date.length > 0 && d.label.length > 0 && d.owner.length > 0 && d.rows >= 1;
      return { ok, detail: d };
    },
  });

  // ---------------------------------------------------------------- /woche --
  await checkTvPage({
    label: "Nico /woche",
    route: "/woche",
    rootSel: "[data-rhp-root]",
    pageKey: "woche",
    slug: "woche",
    async contentCheck(page) {
      const d = await page.evaluate(() => {
        const strip = document.querySelectorAll("[data-woche-tag]").length;
        const today = [...document.querySelectorAll('[data-woche-heute="true"]')];
        const todayColor = today[0] ? getComputedStyle(today[0]).color : "";
        const people = [...document.querySelectorAll("[data-woche-person]")].filter((el) => el.getAttribute("data-woche-person") !== "shared");
        const free = people.filter((el) => el.getAttribute("data-woche-frei") === "true");
        const freeText = free[0] ? (free[0].querySelector("[data-woche-dienst]")?.textContent || "").trim() : "";
        const freeColor = free[0]?.querySelector("[data-woche-dienst]")
          ? getComputedStyle(free[0].querySelector("[data-woche-dienst]")).color
          : "";
        return { strip, today: today.length, todayText: today[0]?.textContent?.replace(/\s+/g, " ").trim() || "", todayColor, people: people.length, free: free.length, freeText, freeColor };
      });
      const ok =
        d.strip === 7 &&
        d.today === 1 &&
        d.todayText.includes("Heute") &&
        d.todayColor === BRASS &&
        d.people >= 3 &&
        d.free === 1 &&
        d.freeText.includes("frei") &&
        d.freeColor === BRASS;
      return { ok, detail: d };
    },
  });

  // ----------------------------------------------- /fernbedienung (normal) --
  const normalState = null;
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, pageerrors, crashed } = await open("/fernbedienung", w, h, { state: normalState });
    const data = await analyse(page, "main.koppel");
    const brand = await page.evaluate(() => {
      const el = document.querySelector(".topbar .brand");
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) };
    });
    await shot(page, `fernbedienung-${w}x${h}.png`);
    check(
      `Wenn die Fernbedienung im Chromium ohne WebGL bei ${w}×${h} geöffnet wird und die Koppelseite erscheint, dann scrollt sie nicht, zeigt Schrift ab 28 px und Ziele ab 56 px.`,
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        !data.missing &&
        data.webgl === false &&
        data.docScrollW <= w &&
        data.docScrollH <= h &&
        data.minFont >= 28 &&
        smallTargets(data, 56).length === 0 &&
        data.blue.length === 0 &&
        data.hasEmoji === false &&
        data.running === 0,
      {
        status: res?.status(),
        pageerrors,
        crashed,
        webgl: data.webgl,
        minFont: data.minFont,
        minFontText: data.minFontText,
        minTarget: data.minTarget,
        small: smallTargets(data, 56).slice(0, 4),
        scroll: `${data.docScrollW}x${data.docScrollH}/${w}x${h}`,
        brand,
      },
    );
    await ctx.close();
  }

  {
    const { ctx, page, res, pageerrors, crashed } = await open("/fernbedienung", 390, 844, { state: normalState });
    const data = await analyse(page, "main.koppel");
    const layout = await page.evaluate(() => {
      const brand = document.querySelector(".topbar .brand");
      const koppel = document.querySelector("main.koppel");
      const br = brand?.getBoundingClientRect();
      const kr = koppel?.getBoundingClientRect();
      const allTargets = [...document.querySelectorAll("a[href], button, [role='button'], input")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0 && r.bottom > 0 && r.top < innerHeight;
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 28), w: Math.round(r.width), h: Math.round(r.height) };
        });
      const fonts = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      while (walker.nextNode()) {
        const t = walker.currentNode;
        const text = (t.textContent || "").trim();
        if (!text) continue;
        const el = t.parentElement;
        if (!el || seen.has(el) || el.closest(".tvlive") || el.closest("script") || el.closest("style")) continue;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0 || r.width < 1 || r.height < 1) continue;
        if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        seen.add(el);
        fonts.push({ size: parseFloat(cs.fontSize), text: text.slice(0, 30) });
      }
      const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
      return {
        brand: br ? { h: Math.round(br.height), bottom: Math.round(br.bottom) } : null,
        koppelTop: kr ? Math.round(kr.top) : null,
        minFont,
        minFontText: fonts.find((f) => f.size === minFont)?.text || "",
        small: allTargets.filter((t) => t.w < 44 || t.h < 44),
        brandTarget: allTargets.find((t) => t.label.includes("HausBoard")),
      };
    });
    await shot(page, "fernbedienung-390x844.png");
    check(
      "Wenn die Fernbedienung im Chromium ohne WebGL am Handy bei 390×844 geöffnet wird und der HausBoard-Kopf-Link erscheint, dann ist er mindestens 56 px hoch, überlappt die Seite nicht und alles bleibt ab 16 px mit Zielen ab 44 px lesbar.",
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        !data.missing &&
        data.webgl === false &&
        data.docScrollW <= 390 &&
        data.minFont >= 16 &&
        layout.minFont >= 16 &&
        layout.small.length === 0 &&
        layout.brand?.h >= 56 &&
        layout.brandTarget?.h >= 56 &&
        layout.koppelTop !== null &&
        layout.brand.bottom <= layout.koppelTop &&
        data.blue.length === 0 &&
        data.hasEmoji === false,
      {
        status: res?.status(),
        pageerrors,
        webgl: data.webgl,
        scrollW: data.docScrollW,
        scrollH: data.docScrollH,
        minFontKoppel: data.minFont,
        minFontPage: layout.minFont,
        minFontText: layout.minFontText,
        brand: layout.brand,
        brandTarget: layout.brandTarget,
        koppelTop: layout.koppelTop,
        small: [...smallTargets(data, 44), ...layout.small].slice(0, 4),
      },
    );
    await ctx.close();
  }

  // --------------------------------------------- /fernbedienung Fehlerzustand --
  for (const [w, h, minFont, minTarget] of [
    [1280, 720, 28, 56],
    [1920, 1080, 28, 56],
    [390, 844, 16, 56],
  ]) {
    const { ctx, page, res, pageerrors, consoleErrors, crashed } = await open("/fernbedienung?testfehler=1", w, h);
    const data = await analyse(page, "[data-fe-fehler]");
    const fe = await page.evaluate(() => {
      const root = document.querySelector("[data-fe-fehler]");
      if (!root) return null;
      const h1 = root.querySelector(".fefehler__titel");
      const mark = root.querySelector(".fefehler__mark");
      const knopf = root.querySelector(".fefehler__knopf");
      const link = root.querySelector(".fefehler__link");
      const hr = h1?.getBoundingClientRect();
      const kr = knopf?.getBoundingClientRect();
      const lr = link?.getBoundingClientRect();
      return {
        role: root.getAttribute("role"),
        text: (root.innerText || "").replace(/\s+/g, " ").trim(),
        h1: h1 ? { w: Math.round(hr.width), h: Math.round(hr.height), fs: parseFloat(getComputedStyle(h1).fontSize) } : null,
        mark: mark ? getComputedStyle(mark).backgroundColor : null,
        knopf: knopf ? { bg: getComputedStyle(knopf).backgroundColor, color: getComputedStyle(knopf).color, h: Math.round(kr.height) } : null,
        link: link ? { border: getComputedStyle(link).borderTopColor, h: Math.round(lr.height) } : null,
      };
    });
    const isTv = w >= 1024;
    await shot(page, `fernbedienung-fehler-${w}x${h}.png`);
    check(
      `Wenn ein echter Laufzeitfehler in /fernbedienung bei ${w}×${h} auftritt und der Fehlerzustand greift, dann erscheint die gestaltete Fehlerseite in Messing mit lesbarem Text ab ${minFont} px, Zielen ab ${minTarget} px, ohne Absturz und ohne pageerror-Kaskade.`,
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        consoleErrors.length <= 1 &&
        !data.missing &&
        fe?.role === "alert" &&
        fe.text.includes("Fernbedienung nicht erreichbar") &&
        fe.text.includes("Der TV antwortet gerade nicht") &&
        Boolean(fe.h1 && fe.h1.w > 0 && fe.h1.h > 0) &&
        fe.h1.fs >= minFont &&
        data.minFont >= minFont &&
        smallTargets(data, minTarget).length === 0 &&
        fe.mark === BRASS &&
        fe.knopf?.bg === BRASS &&
        fe.knopf?.color === "rgb(11, 13, 16)" &&
        fe.knopf?.h >= minTarget &&
        fe.link?.h >= minTarget &&
        data.docScrollW <= w &&
        (!isTv || data.docScrollH <= h) &&
        data.blue.length === 0 &&
        data.hasEmoji === false &&
        data.running === 0,
      {
        status: res?.status(),
        pageerrors,
        consoleErrors: consoleErrors.length,
        crashed,
        fe: fe ? { ...fe, text: fe.text.slice(0, 90) } : null,
        minFont: data.minFont,
        minFontText: data.minFontText,
        minTarget: data.minTarget,
        small: smallTargets(data, minTarget).slice(0, 4),
        scroll: `${data.docScrollW}x${data.docScrollH}/${w}x${h}`,
      },
    );
    await ctx.close();
  }

  // ---------------------------------------------- fünf Fernbedienungs-Bereiche --
  for (const areaHref of AREA_HREFS) {
    const slug = areaHref.replace(/^\/tv\//, "tv-");
    const label = `der TV-Bereich ${areaHref}`;
    for (const [w, h] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      const { ctx, page, res, pageerrors, crashed } = await open(areaHref, w, h, { state: TV_STATE });
      const data = await analyse(page, "body");
      const navOk =
        data.nav?.length === 5 &&
        data.nav.map((n) => n.label).join("|") === AREA_LABELS.join("|") &&
        data.nav.map((n) => n.href).join("|") === AREA_HREFS.join("|");
      await shot(page, `${slug}-${w}x${h}.png`);
      check(
        `Wenn der TV ${areaHref} bei ${w}×${h} öffnet und die Seite geladen ist, dann steht sie ohne Scrollen mit Schrift ab 28 px, Zielen ab 56 px und der Leiste in der Reihenfolge Heute–Alltag–Küche–Spiele–Haus da.`,
        res?.status() === 200 &&
          !crashed &&
          pageerrors.length === 0 &&
          !data.missing &&
          data.docScrollW <= w &&
          data.docScrollH <= h &&
          data.minFont >= 28 &&
          smallTargets(data, 56).length === 0 &&
          navOk &&
          data.blue.length === 0 &&
          data.hasEmoji === false &&
          data.running === 0,
        {
          status: res?.status(),
          pageerrors,
          crashed,
          minFont: data.minFont,
          minFontText: data.minFontText,
          minTarget: data.minTarget,
          small: smallTargets(data, 56).slice(0, 4),
          nav: data.nav,
          scroll: `${data.docScrollW}x${data.docScrollH}/${w}x${h}`,
        },
      );
      await ctx.close();
    }

    const { ctx, page, res, pageerrors, crashed } = await open(areaHref, 390, 844, { state: TV_STATE });
    const data = await analyse(page, "body");
    await shot(page, `${slug}-390x844.png`);
    check(
      `Wenn der TV ${areaHref} am Handy bei 390×844 öffnet und die Seite geladen ist, dann gibt es kein waagerechtes Scrollen, Schrift ab 16 px und Ziele ab 44 px.`,
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        !data.missing &&
        data.docScrollW <= 390 &&
        data.minFont >= 16 &&
        smallTargets(data, 44).length === 0 &&
        data.blue.length === 0 &&
        data.hasEmoji === false &&
        data.running === 0,
      {
        status: res?.status(),
        pageerrors,
        crashed,
        minFont: data.minFont,
        minFontText: data.minFontText,
        minTarget: data.minTarget,
        targets: data.targets?.length,
        small: smallTargets(data, 44).slice(0, 4),
        scrollW: data.docScrollW,
        scrollH: data.docScrollH,
      },
    );
    await ctx.close();
  }

  await browser.close();

  const report = {
    ok: failures.length === 0,
    checkedAt: new Date().toISOString(),
    base: BASE,
    counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
    failures,
    results,
    screenshots,
  };
  fs.writeFileSync(path.join("tmp", "runde-ruhe2-check.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.counts));
  if (failures.length) {
    console.error(JSON.stringify(failures, null, 2));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("FAIL", err);
  process.exit(1);
});
