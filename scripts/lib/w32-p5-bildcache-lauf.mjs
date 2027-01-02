/**
 * W32 P5: Kindprozess der kurzen Bildcache-Rotprobe.
 * Laeuft unter NODE_OPTIONS=--import=.../pruef-browser-vorlauf.mjs, damit der
 * echte Bildcache-Pfad von page.screenshot benutzt wird. Je Bildpunkt: erst
 * normal speichern, dann mit HAUSBOARD_BILD_CACHE_FEHLER=1 absichtlich mit
 * vertauschtem Schluessel pruefen.
 */
import path from "node:path";
const { startTvCheck } = await import("./tv-check-env.mjs");
const { chromium } = await import("playwright");
const { BILDCACHE_KURZ_FAELLE } = await import("./bildcache-kurz.mjs");

const ROOT = process.cwd();
const HEUTE = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const HIDE_ON_START = (dayKey) => {
  try {
    window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    window.localStorage.setItem("hausboard.auftritt.tag.v1", dayKey);
    for (const id of ["nico", "selina", "lukas", "gast"]) {
      window.localStorage.setItem(`hausboard.begruessung.handy.${id}`, dayKey);
      window.localStorage.setItem(`hausboard.begruessung.tv.${id}`, dayKey);
    }
  } catch {
    // egal
  }
};

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W32_ADMIN: "admin" },
});

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  for (const fall of BILDCACHE_KURZ_FAELLE) {
    const metrikGlobal = globalThis.__HAUSBOARD_BILDCACHE_METRIK;
    const anfang = {
      screenshots: Number(metrikGlobal?.screenshots) || 0,
      kopien: Number(metrikGlobal?.kopien) || 0,
      trefferfehler: Number(metrikGlobal?.trefferfehler) || 0,
    };
    const ctx = await browser.newContext({
      viewport: fall.viewport,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      storageState: states.W32_ADMIN,
    });
    if (fall.sprache === "en") {
      await ctx.addCookies([
        { name: "hausboard.sprache", value: "en", domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
      ]);
    }
    await ctx.addInitScript(HIDE_ON_START, HEUTE);
    const page = await ctx.newPage();
    try {
      await page.goto(`${base}${fall.route}`, { waitUntil: "domcontentloaded", timeout: 15000 });
      if (fall.bereit) await page.waitForSelector(fall.bereit, { timeout: 10000 }).catch(() => undefined);
      await page.waitForTimeout(fall.warteMs);
      // W34 P5: Der Geraetefaktor kann zwischen Aufnahmen von 1 auf 2 springen.
      // Erst zwei gleiche Messungen mit Abstand abwarten, dann normal aufnehmen
      // und so lange wiederholen, bis eine echte Kopie (Cache-Treffer) entsteht.
      await page.waitForFunction(() => Math.abs((window.devicePixelRatio || 1) - 2) < 0.01, null, { timeout: 5000 }).catch(() => undefined);
      let dprVorher = null;
      for (let i = 0; i < 10; i += 1) {
        const dpr = await page.evaluate(() => window.devicePixelRatio || 1).catch(() => null);
        if (dpr !== null && dpr === dprVorher && Math.abs(dpr - 2) < 0.01) break;
        dprVorher = dpr;
        await page.waitForTimeout(120);
      }
      const ziel = path.join(process.env.HAUSBOARD_BILD_CACHE || "/tmp", `${fall.id}-aufnahme.png`);
      const optionen = { path: ziel, ...(fall.blickpunkt ? { blickpunkt: fall.blickpunkt } : {}) };
      process.env.HAUSBOARD_BILD_CACHE_FEHLER = "";
      await page.screenshot(optionen);
      await page.waitForTimeout(120);
      for (let i = 0; i < 4; i += 1) {
        const m = globalThis.__HAUSBOARD_BILDCACHE_METRIK;
        const kopienBisher = (Number(m?.kopien) || 0) - anfang.kopien;
        if (kopienBisher > 0) break;
        await page.screenshot(optionen);
        await page.waitForTimeout(120);
      }
      // Jetzt ist mindestens eine echte Kopie entstanden; mit absichtlich
      // vertauschtem Schluessel folgt der Trefferfehler-Nachweis.
      process.env.HAUSBOARD_BILD_CACHE_FEHLER = "1";
      await page.screenshot(optionen);
      const m = globalThis.__HAUSBOARD_BILDCACHE_METRIK;
      const delta = {
        shots: (Number(m?.screenshots) || 0) - anfang.screenshots,
        kopien: (Number(m?.kopien) || 0) - anfang.kopien,
        trefferfehler: (Number(m?.trefferfehler) || 0) - anfang.trefferfehler,
      };
      const shots = Math.max(3, delta.shots || 0);
      const trefferquote = shots > 0 ? Number((delta.kopien / shots).toFixed(3)) : 0;
      console.log(
        JSON.stringify({
          fall: fall.id,
          route: fall.route,
          blickpunkt: fall.blickpunkt,
          shots,
          kopien: Math.max(0, delta.kopien),
          trefferfehler: Math.max(0, delta.trefferfehler),
          trefferquote,
        }),
      );
    } finally {
      await ctx.close().catch(() => undefined);
    }
  }
} finally {
  await browser?.close().catch(() => undefined);
  await cleanup?.();
}
