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

  async function open(route, width, height, { state = AUTH_STATE, setup } = {}) {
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
    if (setup) await setup(ctx, page);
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
    // Die Seite wird gestreamt: erst warten, bis sie fertig geladen ist, und
    // bei /muell, bis Abholung und Termine wirklich im Bild stehen. Eine feste
    // Wartezeit allein war unter Rechenlast zu kurz: dann stand /muell noch
    // leer da, obwohl die Seite in Ordnung war.
    await page.waitForLoadState("load", { timeout: 15000 }).catch(() => undefined);
    if (route === "/muell") {
      await page
        .waitForFunction(
          () => {
            const when = document.querySelector("[data-muell-next-when]")?.textContent?.trim() ?? "";
            const rows = document.querySelectorAll('[data-muell-row="upcoming"]').length;
            return when.length > 0 && rows >= 1;
          },
          undefined,
          { timeout: 20000 },
        )
        .catch(() => undefined);
    }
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

  // ------------------------------------------- /bereich/spiele: Kartenreihe --
  // Handy: eine Karte pro Blick, die nächste Karte ist ein schmaler, bewusster
  // Anschnitt mit Randverlauf; aktive Karte samt Fokusring im sicheren Rand.
  // TV: alle fünf Karten stehen vollständig, ohne Verlauf und ohne Scrollen.
  const spieleBild = (page) =>
    page.evaluate(() => {
      const row = document.querySelector(".bp__rowlist");
      if (!row) return { missing: true };
      const rr = row.getBoundingClientRect();
      const cs = getComputedStyle(row);
      const kartenEls = [...document.querySelectorAll("[data-bp-card]")];
      const cards = kartenEls.map((c) => {
        const item = c.parentElement;
        const ib = item.getBoundingClientRect();
        const frame = c.querySelector(".bp__frame");
        const fb = frame?.getBoundingClientRect();
        const tit = c.querySelector(".bp__title");
        return {
          slug: c.getAttribute("data-bp-card"),
          itemL: Math.round(ib.left),
          itemR: Math.round(ib.right),
          offTop: item.offsetTop,
          offH: item.offsetHeight,
          offW: item.offsetWidth,
          frameL: fb ? Math.round(fb.left) : null,
          frameR: fb ? Math.round(fb.right) : null,
          frameT: fb ? Math.round(fb.top) : null,
          frameB: fb ? Math.round(fb.bottom) : null,
          radius: frame ? getComputedStyle(frame).borderTopLeftRadius : null,
          titelClip: tit ? tit.scrollWidth > tit.clientWidth + 2 || tit.scrollHeight > tit.clientHeight + 2 : true,
        };
      });
      const akt = kartenEls.find((c) => c.classList.contains("is-active"));
      const vor = getComputedStyle(row.parentElement, "::before");
      const nach = getComputedStyle(row.parentElement, "::after");
      const aktFrame = akt?.querySelector(".bp__frame");
      return {
        docW: document.documentElement.scrollWidth,
        docH: document.documentElement.scrollHeight,
        innerW: innerWidth,
        innerH: innerHeight,
        rowTop: Math.round(rr.top),
        rowBottom: Math.round(rr.bottom),
        rowH: Math.round(rr.height),
        rowScrollW: row.scrollWidth,
        rowClientW: row.clientWidth,
        rowLeft: Math.round(row.scrollLeft),
        scrollSnap: cs.scrollSnapType,
        padLeft: cs.paddingLeft,
        padRight: cs.paddingRight,
        gap: cs.columnGap,
        cards,
        active: akt?.getAttribute("data-bp-card") ?? null,
        activeTitle: (akt?.querySelector(".bp__title")?.textContent || "").trim(),
        ring: aktFrame ? getComputedStyle(aktFrame).boxShadow : "",
        fade: {
          before: { content: vor.content, w: vor.width, bg: vor.backgroundImage, pe: vor.pointerEvents },
          after: { content: nach.content, w: nach.width, bg: nach.backgroundImage, pe: nach.pointerEvents },
        },
        laufend: document.getAnimations().filter((a) => a.playState === "running").length,
      };
    });

  const kartenLayout = (d) => JSON.stringify(d.cards.map((c) => [c.slug, c.offTop, c.offH, c.offW]));
  const verlaufOk = (f, breite) =>
    f.content !== "none" &&
    f.w === `${breite}px` &&
    /linear-gradient/.test(f.bg) &&
    f.pe === "none";

  for (const [w, h] of [
    [390, 844],
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, pageerrors, crashed } = await open("/bereich/spiele", w, h);
    await page.waitForSelector("[data-bp-card]", { timeout: 15000 });
    await page.waitForTimeout(500);
    const d = await spieleBild(page);
    await shot(page, `spiele-hub-${w}x${h}.png`);
    const handy = w < 900;
    const naechste = d.cards?.[1];
    const akt = d.cards?.find((c) => c.slug === d.active);
    const keinTitelClip = (d.cards || []).every((c) => c.titelClip === false);
    const handyOk =
      d.scrollSnap === "x mandatory" &&
      d.ring.includes("rgb(201, 162, 39)") &&
      akt &&
      akt.frameL - 3 >= 16 &&
      akt.frameT - 3 >= d.rowTop &&
      akt.frameB + 3 <= d.rowBottom &&
      akt.frameR + 3 <= w - 28 &&
      akt.radius === "16px" &&
      naechste &&
      naechste.itemL < w &&
      naechste.itemL - (akt.frameR + 3) >= 4 &&
      w - naechste.itemL >= 24 &&
      w - naechste.itemL <= 72 &&
      verlaufOk(d.fade.after, 28) &&
      verlaufOk(d.fade.before, 24);
    const tvOk =
      d.cards?.length === 5 &&
      d.rowScrollW === d.rowClientW &&
      (d.cards || []).every((c) => c.itemL >= 16 && c.itemR <= w - 16) &&
      d.fade.after.content === "none" &&
      d.fade.before.content === "none";
    check(
      handy
        ? "Wenn ich den Spiele-Hub am Handy bei 390×844 öffne und die Kartenreihe erscheint, dann steht die aktive Karte mit Fokusring im sicheren Rand und die nächste Karte ist ein bewusster Anschnitt mit Radius 16 px, mindestens 4 px Abstand und 28-px-Randverlauf, ohne Überlauf."
        : `Wenn ich den Spiele-Hub am TV bei ${w}×${h} öffne und die Kartenreihe erscheint, dann stehen alle fünf Karten vollständig und ohne Randverlauf da, die Reihe scrollt nicht und die Seite läuft weder waagerecht noch senkrecht über.`,
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        !d.missing &&
        d.cards?.length === 5 &&
        d.active === "familieparty" &&
        d.activeTitle === "FamilieParty" &&
        keinTitelClip &&
        d.docW <= w &&
        d.docH <= h &&
        d.laufend === 0 &&
        (handy ? handyOk : tvOk),
      {
        msgs: pageerrors,
        scroll: `${d.docW}x${d.docH}/${w}x${h}`,
        row: `${d.rowScrollW}/${d.rowClientW} l=${d.rowLeft}`,
        snap: d.scrollSnap,
        pad: [d.padLeft, d.padRight, d.gap],
        akt: akt ? { l: akt.frameL, r: akt.frameR, t: akt.frameT, b: akt.frameB, radius: akt.radius } : null,
        naechste: naechste ? { itemL: naechste.itemL, peek: w - naechste.itemL } : null,
        fade: d.fade,
        titelClip: (d.cards || []).filter((c) => c.titelClip).map((c) => c.slug),
      },
    );
    await ctx.close();
  }

  {
    // Wischen (nativer Scroll mit Snap) und Weitergehen mit den Pfeiltasten:
    // Die Karten behalten Höhe und Position, die Seitenhöhe bleibt gleich.
    const { ctx, page, res, pageerrors, crashed } = await open("/bereich/spiele", 390, 844);
    await page.waitForSelector("[data-bp-card]", { timeout: 15000 });
    await page.waitForTimeout(500);
    const basis = await spieleBild(page);
    const layoutBasis = kartenLayout(basis);
    const seiteBasis = `${basis.docW}x${basis.docH}`;

    await page.evaluate(() => {
      document.querySelector(".bp__rowlist").scrollBy({ left: 160, behavior: "auto" });
    });
    await page.waitForTimeout(800);
    const nachWisch = await spieleBild(page);
    await shot(page, "spiele-hub-390x844-gewischt.png");

    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(450);
    const nachPfeil = await spieleBild(page);
    const aktPfeil = nachPfeil.cards.find((c) => c.slug === nachPfeil.active);
    await shot(page, "spiele-hub-390x844-aktiv2.png");

    const aktWisch = nachWisch.cards.find((c) => c.slug === nachWisch.active);
    for (let i = 0; i < 2; i += 1) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(350);
    }
    const letzte = await spieleBild(page);
    const aktLetzte = letzte.cards.find((c) => c.slug === letzte.active);
    await shot(page, "spiele-hub-390x844-letzte.png");

    const rastet = (sl) => {
      const schritt = 296;
      return Math.abs(sl / schritt - Math.round(sl / schritt)) <= 0.01;
    };
    const stabil = (d) =>
      kartenLayout(d) === layoutBasis &&
      `${d.docW}x${d.docH}` === seiteBasis &&
      d.docW <= 390 &&
      d.docH <= 844 &&
      d.rowH === basis.rowH;
    check(
      "Wenn ich den Spiele-Hub am Handy bei 390×844 öffne und erst wische, dann mit den Pfeiltasten bis zur letzten Karte weitergehe, dann rastet die Reihe an derselben Kartenkante ein, der Fokusring wandert mit der sichtbaren Karte, keine angeschnittene Karte trägt einen halben Rahmen und Kartenhöhen sowie Seitenhöhe springen nicht.",
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        !basis.missing &&
        rastet(nachWisch.rowLeft) &&
        rastet(nachPfeil.rowLeft) &&
        rastet(letzte.rowLeft) &&
        stabil(nachWisch) &&
        stabil(nachPfeil) &&
        stabil(letzte) &&
        nachWisch.active === "activity" &&
        aktWisch &&
        aktWisch.frameL - 3 >= 16 &&
        aktWisch.frameR + 3 <= 390 - 28 &&
        nachWisch.cards[0].itemR <= 24 &&
        nachPfeil.active === "solo" &&
        aktPfeil &&
        aktPfeil.frameL - 3 >= 16 &&
        aktPfeil.frameR + 3 <= 390 - 28 &&
        letzte.active === "bestenliste" &&
        aktLetzte &&
        aktLetzte.frameL - 3 >= 16 &&
        aktLetzte.frameR + 3 <= 390 - 28 &&
        verlaufOk(nachPfeil.fade.before, 24) &&
        verlaufOk(nachPfeil.fade.after, 28),
      {
        msgs: pageerrors,
        basis: { rowLeft: basis.rowLeft, rowH: basis.rowH, seite: seiteBasis },
        nachWisch: { rowLeft: nachWisch.rowLeft, active: nachWisch.active, l: aktWisch?.frameL, r: aktWisch?.frameR, vorigeRechts: nachWisch.cards[0].itemR },
        nachPfeil: { rowLeft: nachPfeil.rowLeft, active: nachPfeil.active, l: aktPfeil?.frameL, r: aktPfeil?.frameR },
        letzte: { rowLeft: letzte.rowLeft, active: letzte.active, l: aktLetzte?.frameL, r: aktLetzte?.frameR },
        stabil: [stabil(nachWisch), stabil(nachPfeil), stabil(letzte)],
      },
    );
    await ctx.close();
  }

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

  // ------------------------------- Koppelseite: Fehlerzustand passt in den Rahmen --
  // Die Koppelseite ist bei 1280×720 auch mit Fehlermeldung und Wegen zurück
  // ganz lesbar: keine abgeschnittene Meldung, kein halber „Verbinden“-Knopf,
  // kein Scrollen. Am Handy bleiben alle Ziele ≥ 44 px.
  const koppelFehlerBild = (page, minTarget) =>
    page.evaluate((grenze) => {
      const root = document.querySelector("main.koppel");
      if (!root) return { missing: true };
      const visible = (el) => {
        if (!el) return false;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 1 && r.height > 1;
      };
      const imBild = (el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      };
      const texte = [...root.querySelectorAll(".koppel__title, .koppel__who, .koppel__error, .koppel__go, .koppel__again, .koppel__link, .koppel__label")].filter(visible);
      const abgeschnitten = texte
        .filter((el) => el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
        .map((el) => (el.textContent || "").trim().slice(0, 30));
      const ziele = [...root.querySelectorAll("a[href], button, input")].filter(visible).map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 26),
          l: Math.round(r.left),
          r: Math.round(r.right),
          t: Math.round(r.top),
          b: Math.round(r.bottom),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
      const ausserhalb = ziele.filter((z) => z.l < -1 || z.r > innerWidth + 1 || z.t < -1 || z.b > innerHeight + 1).map((z) => z.text);
      const klein = ziele.filter((z) => z.w < grenze || z.h < grenze).map((z) => ({ text: z.text, w: z.w, h: z.h }));
      const titel = root.querySelector(".koppel__title");
      const fehler = root.querySelector(".koppel__error");
      const link = root.querySelector(".koppel__link");
      return {
        docW: document.documentElement.scrollWidth,
        docH: document.documentElement.scrollHeight,
        innerW: innerWidth,
        innerH: innerHeight,
        titel: (titel?.textContent || "").trim(),
        titelImBild: imBild(titel),
        fehler: (fehler?.textContent || "").trim(),
        fehlerImBild: imBild(fehler),
        linkSichtbar: visible(link),
        linkImBild: visible(link) ? imBild(link) : null,
        retry: root.querySelectorAll("[data-koppel-retry]").length,
        reenter: root.querySelectorAll("[data-koppel-reenter]").length,
        verbindenKnopf: [...root.querySelectorAll(".koppel__go")].filter((el) => (el.textContent || "").trim() === "Verbinden").length,
        abgeschnitten,
        ausserhalb,
        klein,
      };
    }, minTarget);

  const koppelBildOk = (d, w, h, erwartet, netzWeg) =>
    !d.missing &&
      d.titel === "Mit dem TV verbinden" &&
      d.titelImBild &&
      d.fehler === erwartet &&
      d.fehlerImBild &&
      d.abgeschnitten.length === 0 &&
      d.ausserhalb.length === 0 &&
      d.klein.length === 0 &&
      d.docW <= w &&
      d.docH <= h &&
      (w >= 1024 ? d.linkSichtbar === false : d.linkSichtbar === true && d.linkImBild === true) &&
      d.reenter === 1 &&
      d.verbindenKnopf === 0 &&
      (netzWeg ? d.retry === 1 : d.retry === 0);

  for (const [w, h, minTarget] of [
    [390, 844, 44],
    [1280, 720, 56],
    [1920, 1080, 56],
  ]) {
    const A = await open("/fernbedienung", w, h, { state: normalState });
    await A.page.waitForSelector(".koppel__input", { timeout: 15000 });
    await A.page.fill(".koppel__input", "12");
    await A.page.keyboard.press("Enter");
    await A.page.waitForSelector(".koppel__error", { timeout: 5000 });
    await A.page.waitForTimeout(250);
    const code = await koppelFehlerBild(A.page, minTarget);
    await shot(A.page, `fernbedienung-code-fehler-${w}x${h}.png`);
    const Aerrors = [...A.pageerrors];
    await A.ctx.close();

    let aborted = true;
    const B = await open("/fernbedienung", w, h, {
      state: normalState,
      setup: async (ctx) => {
        await ctx.route("**/api/connect/redeem", (route) => (aborted ? route.abort() : route.continue()));
      },
    });
    await B.page.waitForSelector(".koppel__input", { timeout: 15000 });
    await B.page.fill(".koppel__input", "1234");
    await B.page.waitForSelector("[data-koppel-retry]", { timeout: 8000 });
    await B.page.waitForTimeout(250);
    const offline = await koppelFehlerBild(B.page, minTarget);
    await shot(B.page, `fernbedienung-netz-weg-${w}x${h}.png`);
    const Berrors = [...B.pageerrors];
    await B.ctx.close();
    aborted = false;

    const codeOk = koppelBildOk(code, w, h, "Der Code hat vier Ziffern. Tippe alle ein.", false);
    const offlineOk = koppelBildOk(offline, w, h, "Keine Verbindung. Prüfe dein Netz und versuche es erneut.", true);
    check(
      `Wenn ich die Koppelseite bei ${w}×${h} öffne und erst einen unvollständigen Code, dann ohne Netz einen vollständigen Code eingebe, dann sehe ich beide Meldungen samt Wegen vollständig im Rahmen, ohne Scrollen und mit Zielen ab ${minTarget} px.`,
      A.res?.status() === 200 &&
        B.res?.status() === 200 &&
        !A.crashed &&
        !B.crashed &&
        Aerrors.length === 0 &&
        Berrors.length === 0 &&
        codeOk &&
        offlineOk,
      {
        msgs: [A.pageerrors, B.pageerrors],
        code: { ...code, ok: codeOk },
        offline: { ...offline, ok: offlineOk },
      },
    );
  }

  // ---------------------------------- Activity-Lobby: Beitritt am Handy sauber --
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: stateFor(TV_STATE),
      reducedMotion: "reduce",
    });
    await ctx.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    const page = await ctx.newPage();
    const pageerrors = [];
    page.on("pageerror", (e) => pageerrors.push(String(e)));
    const res = await page.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => null);
    await page.waitForSelector("[data-act-menu='neu']", { timeout: 20000 });
    await page.waitForTimeout(1200);
    if ((await page.evaluate(() => document.activeElement?.getAttribute("data-act-menu"))) !== "neu") {
      await page.locator("[data-act-menu='neu']").focus();
    }
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
    for (const [w, h] of [
      [960, 540],
      [1280, 600],
      [1280, 720],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(400);
      const d = await page.evaluate(() => {
        const root = document.querySelector(".act-party");
        const inside = (el) => {
          if (!el || !root) return false;
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1 && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
        };
        const box = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { l: r.left, t: r.top, r: r.right, b: r.bottom };
        };
        const qr = document.querySelector("[data-act-lobby-qr]");
        const code = document.querySelector("[data-act-lobby-code-value]");
        const marke = box(document.querySelector(".act-party__marke"));
        const qrBox = box(qr);
        const codeBox = box(document.querySelector("[data-act-lobby-codebox]"));
        const vorschau = box(document.querySelector("[data-act-party-vorschau]"));
        const name = ["marke", "qr", "code", "vorschau"];
        const boxen = { marke, qr: qrBox, code: codeBox, vorschau };
        const overlaps = [];
        for (let i = 0; i < name.length; i++) {
          for (let j = i + 1; j < name.length; j++) {
            const a = boxen[name[i]];
            const b = boxen[name[j]];
            if (!a || !b) continue;
            if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) {
              overlaps.push([name[i], name[j]]);
            }
          }
        }
        const fuss = document.querySelector("[data-act-lobby-fuss]");
        const btns = fuss ? [...fuss.querySelectorAll("button")].map(box) : [];
        let btnOverlap = 0;
        for (let i = 0; i < btns.length; i++) {
          for (let j = i + 1; j < btns.length; j++) {
            if (Math.min(btns[i].r, btns[j].r) - Math.max(btns[i].l, btns[j].l) > 1 && Math.min(btns[i].b, btns[j].b) - Math.max(btns[i].t, btns[j].t) > 1) btnOverlap++;
          }
        }
        const text = (root?.innerText || "").replace(/\s+/g, " ").trim();
        return {
          root: !!root,
          qrOk: !!qr && qr.naturalWidth > 100 && inside(qr),
          codeFont: code ? parseFloat(getComputedStyle(code).fontSize) : 0,
          codeInside: inside(code),
          startInside: inside(document.querySelector("[data-act-lobby-start]")),
          zufallInside: inside(document.querySelector("[data-act-team-zufall]")),
          teams: document.querySelectorAll("[data-act-party-team]").length,
          noHint: !/Am Handy|QR scannen|Wer ist dabei|So funktioniert/.test(text),
          overlaps,
          btnOverlap,
          gapQrKopf: marke && qrBox ? +(qrBox.t - marke.b).toFixed(1) : null,
          gapCodeVorschau: codeBox && vorschau ? +(vorschau.t - codeBox.b).toFixed(1) : null,
          docW: document.documentElement.scrollWidth,
          docH: document.documentElement.scrollHeight,
          innerW: innerWidth,
          innerH: innerHeight,
        };
      });
      await shot(page, `activity-beitritt-${w}x${h}.png`);
      check(
        `Wenn ich am TV die Activity-Lobby öffne, dann stehen QR, Code, Team A/B sowie Zufall und Start bei ${w}×${h} vollständig im Bild, mit Abstand zwischen Logo, QR und Code, ohne Überlappung, ohne Erklärtexte und ohne Scrollen.`,
        res?.status() === 200 &&
          pageerrors.length === 0 &&
          d.root &&
          d.qrOk &&
          d.codeFont >= 88 &&
          d.codeInside &&
          d.startInside &&
          d.zufallInside &&
          d.teams === 2 &&
          d.noHint &&
          d.overlaps.length === 0 &&
          d.btnOverlap === 0 &&
          d.gapQrKopf >= 8 &&
          d.gapCodeVorschau >= 8 &&
          d.docW <= d.innerW &&
          d.docH <= d.innerH,
        d,
      );
    }
    await ctx.close();
  }

  // ---------------------------- Beitrittsseite /verbinden: lesbar, kein Überlauf --
  const verbindenBild = (page, minTarget) =>
    page.evaluate((grenze) => {
      const root = document.querySelector(".verbinden__inner");
      if (!root) return { missing: true };
      const visible = (el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 1 && r.height > 1;
      };
      const imBild = (el) => {
        const r = el.getBoundingClientRect();
        return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      };
      const abgeschnitten = [...root.querySelectorAll("h1, p, label, button, a, input")]
        .filter(visible)
        .filter((el) => el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)
        .map((el) => (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 30));
      const ziele = [...root.querySelectorAll("a[href], button, input")].filter(visible).map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 26),
          l: Math.round(r.left),
          r: Math.round(r.right),
          t: Math.round(r.top),
          b: Math.round(r.bottom),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
      const ausserhalb = ziele.filter((z) => z.l < -1 || z.r > innerWidth + 1 || z.t < -1 || z.b > innerHeight + 1).map((z) => z.text);
      const klein = ziele.filter((z) => z.w < grenze || z.h < grenze).map((z) => ({ text: z.text, w: z.w, h: z.h }));
      const fonts = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      while (walker.nextNode()) {
        const t = walker.currentNode;
        const text = (t.textContent || "").trim();
        if (!text) continue;
        const el = t.parentElement;
        if (!el || seen.has(el) || !visible(el)) continue;
        seen.add(el);
        fonts.push({ text: text.slice(0, 30), size: parseFloat(getComputedStyle(el).fontSize) });
      }
      const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
      const titel = root.querySelector("h1");
      return {
        docW: document.documentElement.scrollWidth,
        docH: document.documentElement.scrollHeight,
        innerW: innerWidth,
        innerH: innerHeight,
        titel: (titel?.textContent || "").trim(),
        titelImBild: imBild(titel),
        abgeschnitten,
        ausserhalb,
        klein,
        minFont,
        minFontText: fonts.find((f) => f.size === minFont)?.text || "",
      };
    }, minTarget);

  for (const [w, h] of [
    [390, 844],
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, pageerrors, crashed } = await open("/verbinden", w, h);
    await page.waitForSelector(".verbinden", { timeout: 15000 });
    await page.waitForTimeout(500);
    const d = await verbindenBild(page, 44);
    await shot(page, `verbinden-${w}x${h}.png`);
    check(
      `Wenn ich die Beitrittsseite /verbinden bei ${w}×${h} öffne und den Code vom TV eintippe, dann sehe ich Titel, Eingabefeld und Hinweise vollständig, ohne waagerechtes Scrollen, ohne Überlauf und am Handy mit Zielen ab 44 px und Schrift ab 16 px.`,
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        !d.missing &&
        d.titel === "Verbinden" &&
        d.titelImBild &&
        d.abgeschnitten.length === 0 &&
        d.ausserhalb.length === 0 &&
        d.klein.length === 0 &&
        d.docW <= w &&
        d.docH <= h &&
        (w >= 1024 || d.minFont >= 16),
      { status: res?.status(), pageerrors, ...d },
    );
    await ctx.close();
  }

  {
    const { ctx, page, res, pageerrors, crashed } = await open("/verbinden", 390, 844, { state: null });
    await page.waitForSelector("#verbinden-code", { timeout: 15000 });
    await page.fill("#verbinden-code", "1234");
    await page.waitForSelector("[data-verbinden-name-step]", { timeout: 8000 });
    await page.waitForTimeout(400);
    const d = await verbindenBild(page, 44);
    const namen = await page.evaluate(() => ({
      chips: document.querySelectorAll("[data-verbinden-name-suggestion]").length,
      weiter: (document.querySelector("[data-verbinden-name-submit]")?.textContent || "").trim(),
      zurueck: (document.querySelector("[data-verbinden-name-back]")?.textContent || "").trim(),
    }));
    await shot(page, "verbinden-name-390x844.png");
    check(
      "Wenn ich die Beitrittsseite /verbinden am Handy bei 390×844 öffne und einen vierstelligen Code eingebe, dann erscheint der Namenschritt mit Vorschlägen, „Weiter“ und „Zurück“ vollständig, ohne Querscrollen und mit Zielen ab 44 px.",
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        !d.missing &&
        d.titel === "Dein Name" &&
        d.titelImBild &&
        d.abgeschnitten.length === 0 &&
        d.ausserhalb.length === 0 &&
        d.klein.length === 0 &&
        d.docW <= 390 &&
        d.docH <= 844 &&
        d.minFont >= 16 &&
        namen.chips >= 2 &&
        namen.weiter.length > 0 &&
        namen.zurueck.length > 0,
      { status: res?.status(), pageerrors, namen, ...d },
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
