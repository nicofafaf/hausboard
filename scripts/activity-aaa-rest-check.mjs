#!/usr/bin/env node
/**
 * Playwright-Szenarien für den Rest des AAA-Auftrags:
 * 1. Klassik-Vorauswahl ab 4 Personen + TV-Schalter bleibt änderbar.
 * 2. Sechs SVG-Kategorie-Kartenrücken am TV und am Handy, ohne Begriff.
 * 3. Kamera-Zoom in 3D (560 ms, nur transform), 2D-Hervorhebung, reduced motion.
 * 4. Stille Kontrollansicht für Solo (Stand, nächster Schritt, kein Ton, keine Animation).
 *
 * Form der Prüfungen: „Wenn …, und …, dann sieht der andere …“.
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "aaa-rest");
for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const i = line.indexOf("=");
      if (i > 0 && !process.env[line.slice(0, i).trim()]) {
        process.env[line.slice(0, i).trim()] = line
          .slice(i + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
      }
    }
  } catch {}
}
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient();
const hash = (token) => createHash("sha256").update(`${process.env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 300)}` : ""}`);
  if (!ok) failed += 1;
}
const SESSIONS = [];
async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-AAA-Rest-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  SESSIONS.push(token);
  return token;
}
const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";
const LAUNCH = {
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ],
  env: LAUNCH_ENV,
};
const browser = await chromium.launch(LAUNCH);
const contexts = [];
const pageErrors = [];

async function makeContext(viewport, token, opts = {}) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
    ...(opts.touch ? { hasTouch: true } : {}),
    ...(opts.reducedMotion ? { reducedMotion: opts.reducedMotion } : {}),
  });
  if (token) await ctx.addCookies([{ name: "hausboard_tv", value: token, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  if (opts.noWebgl) {
    await ctx.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (/webgl/i.test(String(type))) return null;
        return original.call(this, type, ...args);
      };
    });
  }
  if (opts.audioStub) {
    await ctx.addInitScript(() => {
      window.__oscStarts = 0;
      class FakeOsc {
        constructor() {
          this.type = "sine";
          this.frequency = { setValueAtTime() {} };
        }
        connect() {}
        start() {
          window.__oscStarts += 1;
        }
        stop() {}
      }
      class FakeGain {
        constructor() {
          this.gain = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
        }
        connect() {}
      }
      class FakeCtx {
        constructor() {
          this.currentTime = 0;
          this.destination = {};
        }
        createOscillator() {
          return new FakeOsc();
        }
        createGain() {
          return new FakeGain();
        }
        close() {
          return Promise.resolve();
        }
      }
      window.AudioContext = FakeCtx;
      window.webkitAudioContext = FakeCtx;
    });
  }
  contexts.push(ctx);
  return ctx;
}
async function newPage(ctx, name) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => pageErrors.push(`${name}: ${String(e).slice(0, 160)}`));
  return page;
}
async function joinPhone(page, code, name) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  await page.locator("#verbinden-code").fill(code);
  await page.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("#verbinden-name").fill(name);
  await page.locator("[data-verbinden-name-submit]").click();
  await page.waitForURL(new RegExp(`/activity/${code}$`), { timeout: 20000 });
  await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
}
async function pick(page, figur, farbe) {
  await page.locator(`[data-act-figur-option="${figur}"]`).click();
  await page.locator(`[data-act-farbe-option="${farbe}"]`).click();
  await page.locator("[data-act-figur-fertig]").click();
  await page.waitForFunction(
    () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
    null,
    { timeout: 10000 },
  );
}
async function openLobby(tv, phones) {
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.locator('[data-act-menu="neu"]').click();
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  return (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
}
async function measureTv(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".act-brett") ?? document.body;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
    };
    let minFont = 999;
    let minText = "";
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const text = (walker.currentNode.textContent ?? "").trim();
      const el = walker.currentNode.parentElement;
      if (!text || !el || seen.has(el) || !visible(el)) continue;
      seen.add(el);
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < minFont) {
        minFont = size;
        minText = text.slice(0, 24);
      }
    }
    const buttons = [...root.querySelectorAll("button")].filter(visible).map((b) => {
      const r = b.getBoundingClientRect();
      return { text: (b.textContent ?? "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
    });
    return {
      minFont,
      minText,
      smallTargets: buttons.filter((b) => b.w < 56 || b.h < 56),
      scrollH: document.scrollingElement.scrollHeight,
      clientH: document.scrollingElement.clientHeight,
      scrollW: document.scrollingElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
}
async function readTheme(page, code) {
  return page.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" });
    const data = await res.json();
    return { thema: data.state?.thema ?? data.thema ?? null, term: data.state?.term ?? data.term ?? null };
  }, code);
}

try {
  // ---------------------------------------------------------------- Szenario 1 + 2
  {
    const tvCtx = await makeContext({ width: 1920, height: 1080 }, await createTvSession());
    const phoneCtxs = await Promise.all([
      makeContext({ width: 390, height: 844 }, null, { touch: true }),
      makeContext({ width: 390, height: 844 }, null, { touch: true }),
      makeContext({ width: 390, height: 844 }, null, { touch: true }),
      makeContext({ width: 390, height: 844 }, null, { touch: true }),
    ]);
    const tv = await newPage(tvCtx, "tv1");
    const [a, b, c, d] = await Promise.all(phoneCtxs.map((ctx, i) => newPage(ctx, `phone${i + 1}`)));
    const code = await openLobby(tv, [a, b, c, d]);
    const names = ["Nico", "Selina", "Lukas", "Mia"];
    const phones = [a, b, c, d];
    for (let i = 0; i < 3; i += 1) {
      await joinPhone(phones[i], code, names[i]);
      await pick(phones[i], ["feder", "laterne", "tinte"][i], ["messing", "moos", "sand"][i]);
    }
    await tv.waitForFunction(
      () => document.querySelectorAll("[data-act-mode]").length === 3,
      null,
      { timeout: 8000 },
    );
    const bei3 = await tv.locator("[data-act-mode-anzeige]").getAttribute("data-act-mode-anzeige");
    const soloSichtbar3 = await tv.locator("[data-act-mode='solo']").getAttribute("aria-pressed");
    check(
      "Wenn 3 Personen beitreten, und die Lobby offen ist, dann sieht der TV Würfel-Solo als Vorauswahl",
      bei3 === "solo" && soloSichtbar3 === "true",
      `modus=${bei3} solo=${soloSichtbar3}`,
    );
    await joinPhone(d, code, names[3]);
    await pick(d, "funke", "licht");
    await tv.waitForFunction(
      () => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik",
      null,
      { timeout: 10000 },
    );
    const bei4 = await tv.locator("[data-act-mode-anzeige]").getAttribute("data-act-mode-anzeige");
    const klassikSichtbar4 = await tv.locator("[data-act-mode='klassik']").getAttribute("aria-pressed");
    check(
      "Wenn 4 Personen beitreten, und die Lobby offen ist, dann sieht der TV Klassik vorausgewählt",
      bei4 === "klassik" && klassikSichtbar4 === "true" && (await tv.locator("[data-act-mode]").count()) === 3,
      `modus=${bei4} klassik=${klassikSichtbar4}`,
    );
    await tv.screenshot({ path: path.join(OUT, "01-lobby-4-klassik-1920x1080.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(250);
    const lobby1280 = await measureTv(tv);
    const lobbyUeberlappung = await tv.evaluate(() => {
      const pill = document.querySelector(".tvka__pill")?.getBoundingClientRect();
      const stage = document.querySelector(".tvka__stage")?.getBoundingClientRect();
      return { pillBottom: Math.round(pill?.bottom ?? 0), stageTop: Math.round(stage?.top ?? 0) };
    });
    await tv.screenshot({ path: path.join(OUT, "02-lobby-4-klassik-1280x720.png") });
    check(
      "Wenn die Lobby bei 1280×720 offen ist, und der TV sie ansieht, dann bleibt der Modus-Schalter sichtbar ohne Überlappen und Scrollen",
      (await tv.locator("[data-act-mode]").count()) === 3 &&
        lobby1280.minFont >= 28 &&
        lobby1280.scrollH <= lobby1280.clientH + 1 &&
        lobby1280.scrollW <= lobby1280.innerW &&
        lobby1280.smallTargets.length === 0 &&
        lobbyUeberlappung.pillBottom <= lobbyUeberlappung.stageTop + 2,
      JSON.stringify({ lobby1280, lobbyUeberlappung }),
    );
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await tv.waitForTimeout(200);
    await tv.locator("[data-act-mode='solo']").click();
    await tv.waitForFunction(
      () => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "solo",
      null,
      { timeout: 8000 },
    );
    const manuellSolo = await tv.locator("[data-act-mode='solo']").getAttribute("aria-pressed");
    await tv.locator("[data-act-mode='klassik']").click();
    await tv.waitForFunction(
      () => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik",
      null,
      { timeout: 8000 },
    );
    check(
      "Wenn der TV in der 4er-Lobby auf Solo schaltet, und wieder auf Klassik, dann sieht der TV beide Änderungen",
      manuellSolo === "true" &&
        (await tv.locator("[data-act-mode='klassik']").getAttribute("aria-pressed")) === "true",
      `solo=${manuellSolo}`,
    );
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
    await a.locator("[data-act-risiko='3']").click();
    await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 10000 });
    await tv.waitForSelector("[data-act-tv-kartenruecken] svg[data-kartenruecken-thema]", { timeout: 10000 });
    await a.locator("[data-act-kartenruecken] svg[data-kartenruecken-thema]").waitFor({
      state: "visible",
      timeout: 10000,
    });
    const themeState = await readTheme(tv, code);
    const tvTheme = await tv.evaluate(() => {
      const card = document.querySelector("[data-act-tv-kartenruecken]");
      const svg = card?.querySelector("svg[data-kartenruecken-thema]");
      const r = card?.getBoundingClientRect();
      return {
        wrap: card?.getAttribute("data-kartenruecken-thema") ?? "",
        svg: svg?.getAttribute("data-kartenruecken-thema") ?? "",
        viewBox: svg?.getAttribute("viewBox") ?? "",
        w: r ? Math.round(r.width) : 0,
        h: r ? Math.round(r.height) : 0,
        termVisible: /data-act-tv-term/.test(document.body.innerHTML),
      };
    });
    const handTheme = await a.evaluate(() => {
      const wrap = document.querySelector("[data-act-kartenruecken]");
      const svg = wrap?.querySelector("svg[data-kartenruecken-thema]");
      const r = svg?.getBoundingClientRect();
      return {
        wrap: wrap?.getAttribute("data-kartenruecken-thema") ?? "",
        svg: svg?.getAttribute("data-kartenruecken-thema") ?? "",
        viewBox: svg?.getAttribute("viewBox") ?? "",
        w: r ? Math.round(r.width) : 0,
        h: r ? Math.round(r.height) : 0,
      };
    });
    check(
      "Wenn die Karte in Klassik offen ist, und der TV sie zeigt, dann sieht der TV den passenden SVG-Kartenrücken ohne Begriff",
      Boolean(themeState.thema) &&
        themeState.term === null &&
        tvTheme.wrap === themeState.thema &&
        tvTheme.svg === themeState.thema &&
        tvTheme.viewBox === "0 0 660 880" &&
        tvTheme.w >= 60 &&
        tvTheme.termVisible === false,
      JSON.stringify({ themeState, tvTheme }),
    );
    check(
      "Wenn die Karte in Klassik offen ist, und das Handy des Darstellers sie zeigt, dann sieht das Handy denselben Themen-Kartenrücken",
      handTheme.wrap === themeState.thema &&
        handTheme.svg === themeState.thema &&
        handTheme.viewBox === "0 0 660 880" &&
        handTheme.w >= 48,
      JSON.stringify(handTheme),
    );
    await tv.screenshot({ path: path.join(OUT, "03-karte-thema-1920x1080.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(250);
    const karte1280 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "04-karte-thema-1280x720.png") });
    check(
      "Wenn der TV die Themenkarte bei 1280×720 zeigt, und der Text gemessen wird, dann bleibt alles ab 28 px ohne Scrollen",
      karte1280.minFont >= 28 &&
        karte1280.scrollH <= karte1280.clientH + 1 &&
        karte1280.scrollW <= karte1280.innerW,
      JSON.stringify(karte1280),
    );
    await a.screenshot({ path: path.join(OUT, "05-hand-thema-390x844.png") });
  }

  // ---------------------------------------------------------------- Szenario 3: Kamera 3D / 2D / reduced
  async function soloRoom(opts = {}) {
    const tvCtx = await makeContext({ width: 1920, height: 1080 }, await createTvSession(), opts);
    const p1Ctx = await makeContext({ width: 390, height: 844 }, null, { touch: true });
    const p2Ctx = await makeContext({ width: 390, height: 844 }, null, { touch: true });
    const tv = await newPage(tvCtx, `tv-${opts.name ?? "3d"}`);
    const a = await newPage(p1Ctx, `a-${opts.name ?? "3d"}`);
    const b = await newPage(p2Ctx, `b-${opts.name ?? "3d"}`);
    const code = await openLobby(tv, [a, b]);
    await joinPhone(a, code, "Nico");
    await joinPhone(b, code, "Selina");
    await pick(a, "feder", "messing");
    await pick(b, "laterne", "moos");
    await tv.waitForFunction(
      () => {
        const rows = [...document.querySelectorAll("[data-act-lobby-code] [data-act-player]")];
        return rows.length === 2 && rows.every((r) => r.getAttribute("data-act-player-ready") === "true");
      },
      null,
      { timeout: 15000 },
    );
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-step='wurf']", { timeout: 15000 });
    return { tv, a, b, code };
  }

  {
    const { tv, a } = await soloRoom({ name: "3d" });
    await a.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
    await a.locator("[data-act-wurf]").click();
    await tv.waitForSelector("[data-act-tv-step='laufen']", { timeout: 10000 });
    const zoomInfo = () =>
      tv.evaluate(() => {
        const buehne = document.querySelector("[data-act-brett-ansicht]");
        const szene = document.querySelector("[data-act-brett-szene]");
        const feld = document.querySelector("[data-act-brett-feld-fokus='true']");
        const cs = szene ? getComputedStyle(szene) : null;
        return {
          ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
          zoom: buehne?.getAttribute("data-act-brett-zoom") ?? "",
          transform: cs?.transform ?? "",
          origin: cs?.transformOrigin ?? "",
          transitionProperty: cs?.transitionProperty ?? "",
          transitionDuration: cs?.transitionDuration ?? "",
          feldFokus: feld?.getAttribute("data-act-brett-feld") ?? null,
          feldPseudo: feld ? getComputedStyle(feld, "::after").animationName : "",
        };
      });
    await tv.waitForTimeout(180);
    const zoom1920 = await zoomInfo();
    await tv.screenshot({ path: path.join(OUT, "06-zoom-3d-1920x1080.png") });
    check(
      "Wenn die Figur in 3D läuft, und der TV zusieht, dann zoomt die Szene ruhig über 560 ms nur per transform auf das Feld",
      zoom1920.ansicht === "3d" &&
        zoom1920.zoom === "an" &&
        /matrix\(1\.0[5-9]/.test(zoom1920.transform) &&
        zoom1920.transitionProperty === "transform" &&
        /^0\.5[0-9]s/.test(zoom1920.transitionDuration) &&
        zoom1920.origin !== "50% 50%" &&
        zoom1920.feldFokus !== null,
      JSON.stringify(zoom1920),
    );
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(240);
    const zoom1280 = await zoomInfo();
    const tv1280 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "07-zoom-3d-1280x720.png") });
    check(
      "Wenn der TV den Zoom bei 1280×720 sieht, und die Schrift gemessen wird, dann zoomt er weiter ohne Scrollen und ab 28 px",
      zoom1280.ansicht === "3d" &&
        zoom1280.zoom === "an" &&
        /matrix\(1\.0[5-9]/.test(zoom1280.transform) &&
        tv1280.minFont >= 28 &&
        tv1280.scrollH <= tv1280.clientH + 1 &&
        tv1280.scrollW <= tv1280.innerW,
      JSON.stringify({ zoom1280, tv1280 }),
    );
  }
  {
    const { tv, a } = await soloRoom({ name: "2d", noWebgl: true });
    await a.locator("[data-act-wurf]").click();
    await tv.waitForSelector("[data-act-tv-step='laufen']", { timeout: 10000 });
    await tv.waitForTimeout(120);
    const info = await tv.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const holz = document.querySelector('[data-act-brett-holz="2d"]');
      const feld = document.querySelector("[data-act-brett-feld-fokus='true']");
      const hcs = holz ? getComputedStyle(holz) : null;
      const fcs = feld ? getComputedStyle(feld, "::after") : null;
      return {
        ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
        zoom: buehne?.getAttribute("data-act-brett-zoom") ?? "",
        holzTransform: hcs?.transform ?? "",
        holzTransition: hcs?.transitionDuration ?? "",
        feldFokus: feld?.getAttribute("data-act-brett-feld") ?? null,
        feldAnimation: fcs?.animationName ?? "",
        feldDuration: fcs?.animationDuration ?? "",
      };
    });
    await tv.screenshot({ path: path.join(OUT, "08-2d-fokus-1280x720.png") });
    check(
      "Wenn das Brett im 2D-Rückfall läuft, und die Figur zieht, dann sieht der TV kein Zoomen, sondern ein kurzes Hervorheben des Feldes",
      info.ansicht === "2d" &&
        info.zoom === "aus" &&
        info.holzTransform === "none" &&
        info.holzTransition === "0s" &&
        info.feldFokus !== null &&
        info.feldAnimation === "act-feld-fokus" &&
        /^0\.5[0-9]s/.test(info.feldDuration),
      JSON.stringify(info),
    );
  }
  {
    const { tv, a } = await soloRoom({ name: "reduziert", noWebgl: true, reducedMotion: "reduce" });
    await a.locator("[data-act-wurf]").click();
    await tv.waitForSelector("[data-act-tv-step='laufen']", { timeout: 10000 });
    await tv.waitForTimeout(120);
    const info = await tv.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const feld = document.querySelector("[data-act-brett-feld-fokus='true']");
      const fcs = feld ? getComputedStyle(feld, "::after") : null;
      return {
        ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
        reduziert: buehne?.getAttribute("data-act-brett-reduziert") ?? "",
        zoom: buehne?.getAttribute("data-act-brett-zoom") ?? "",
        szene: Boolean(document.querySelector("[data-act-brett-szene]")),
        feldPseudoAnimation: fcs?.animationName ?? "",
        feldPseudoOpacity: fcs?.opacity ?? "",
      };
    });
    await tv.screenshot({ path: path.join(OUT, "09-reduziert-2d-1280x720.png") });
    check(
      "Wenn prefers-reduced-motion an ist, und die Figur in Solo läuft, dann sieht der TV keinen Zoom und keine Animation, nur das ruhig markierte Feld",
      info.ansicht === "2d" &&
        info.reduziert === "true" &&
        info.zoom === "aus" &&
        info.szene === false &&
        info.feldPseudoAnimation === "none" &&
        Number(info.feldPseudoOpacity) >= 0.5,
      JSON.stringify(info),
    );
  }

  // ---------------------------------------------------------------- Szenario 4: Stille Kontrollansicht
  {
    const { tv, a, code } = await soloRoom({ name: "kontroll", audioStub: true });
    await tv.waitForSelector("[data-act-kontrollansicht]", { timeout: 10000 });
    const beforeAudio = await tv.evaluate(() => window.__oscStarts ?? 0);
    await tv.locator("[data-act-kontrollansicht]").click();
    await tv.waitForSelector("[data-act-tv-kontrollansicht]", { timeout: 8000 });
    const view1 = await tv.evaluate(() => {
      const root = document.querySelector("[data-act-tv-kontrollansicht]");
      const anim = root
        ? [...root.querySelectorAll("*")].map((el) => {
            const cs = getComputedStyle(el);
            return `${cs.animationName}/${cs.transitionDuration}`;
          })
        : [];
      return {
        text: (root?.textContent ?? "").replace(/\s+/g, " ").trim(),
        spieler: [...document.querySelectorAll("[data-act-kontroll-spieler]")].map((el) =>
          (el.textContent ?? "").replace(/\s+/g, " ").trim(),
        ),
        next: document.querySelector("[data-act-kontroll-next]")?.textContent ?? "",
        danach: document.querySelector("[data-act-kontroll-danach]")?.textContent ?? "",
        canvas: document.querySelectorAll("[data-act-brett] canvas").length,
        szene: Boolean(document.querySelector("[data-act-brett-szene]")),
        animationen: anim.filter((x) => !x.startsWith("none/0s")),
        pressed: document.querySelector("[data-act-kontrollansicht]")?.getAttribute("aria-pressed") ?? "",
        btn: (() => {
          const b = document.querySelector("[data-act-kontrollansicht]");
          const r = b?.getBoundingClientRect();
          return { w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0, font: b ? parseFloat(getComputedStyle(b).fontSize) : 0 };
        })(),
      };
    });
    const phoneWurf = await a.locator("[data-act-wurf]").isVisible();
    check(
      "Wenn Solo läuft und der TV die Kontrollansicht öffnet, dann sieht der TV Stand und nächsten Schritt, das Handy weiter seinen Würfelknopf",
      view1.spieler.length === 2 &&
        view1.spieler.some((s) => s.startsWith("Nico") && /Feld \d+/.test(s)) &&
        /würfelt am Handy/.test(view1.next) &&
        /Danach: Selina/.test(view1.danach) &&
        view1.canvas === 0 &&
        view1.szene === false &&
        view1.animationen.length === 0 &&
        view1.pressed === "true" &&
        view1.btn.w >= 56 &&
        view1.btn.h >= 56 &&
        view1.btn.font >= 28 &&
        phoneWurf,
      JSON.stringify({ view1, phoneWurf }),
    );
    await a.locator("[data-act-wurf]").click();
    await tv.waitForFunction(
      () => !/würfelt am Handy/.test(document.querySelector("[data-act-kontroll-next]")?.textContent ?? ""),
      null,
      { timeout: 8000 },
    );
    await tv.waitForTimeout(1200);
    const view2 = await tv.evaluate(() => ({
      next: document.querySelector("[data-act-kontroll-next]")?.textContent ?? "",
      osc: window.__oscStarts ?? 0,
      still: Boolean(document.querySelector("[data-act-tv-kontrollansicht]")),
    }));
    check(
      "Wenn das Handy in der Kontrollansicht würfelt, und der TV zusieht, dann aktualisiert der TV den nächsten Schritt ohne jeden Ton",
      view2.still && beforeAudio === 0 && view2.osc === 0 && view2.next.length > 4,
      JSON.stringify({ beforeAudio, view2, code }),
    );
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await tv.waitForTimeout(200);
    const m1920 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "10-kontrollansicht-1920x1080.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(200);
    const m1280 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "11-kontrollansicht-1280x720.png") });
    check(
      "Wenn der TV die Kontrollansicht bei 1920×1080 und 1280×720 zeigt, dann bleibt der Text ab 28 px ohne Scrollen",
      m1920.minFont >= 28 &&
        m1920.scrollH <= m1920.clientH + 1 &&
        m1280.minFont >= 28 &&
        m1280.scrollH <= m1280.clientH + 1 &&
        m1280.scrollW <= m1280.innerW &&
        m1280.smallTargets.length === 0,
      JSON.stringify({ m1920, m1280 }),
    );
    await tv.locator("[data-act-kontrollansicht]").click();
    await tv.waitForSelector("[data-act-brett-ansicht]", { timeout: 8000 });
    const back = await tv.evaluate(() => ({
      kontroll: Boolean(document.querySelector("[data-act-tv-kontrollansicht]")),
      ansicht: Boolean(document.querySelector("[data-act-brett-ansicht]")),
    }));
    check(
      "Wenn der TV in der Kontrollansicht zurück drückt, dann sieht der TV wieder das Spielbrett",
      back.kontroll === false && back.ansicht === true,
      JSON.stringify(back),
    );
  }

  check("Keine Seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 5).join(" | "));
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1600));
} finally {
  for (const ctx of contexts) await ctx?.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await prisma.session.deleteMany({ where: { deviceName: { startsWith: "Activity-AAA-Rest-Prüfung" } } }).catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}
const report = { ok: failed === 0, results };
writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
if (failed > 0) process.exit(1);
