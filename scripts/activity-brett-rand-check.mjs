#!/usr/bin/env node
/**
 * Activity-Brett am TV: Feldnamen und Felder gegen die Bildkante.
 *
 * Szene: „Wenn ich am TV das Activity-Brett bei 1280×720 öffne, und ich die
 * 32 Feldnamen und Felder gegen die Bildkante messe, dann stehen alle Namen
 * vollständig in ihrem Feld und im Bild, nichts ist abgeschnitten, und alles
 * ist mindestens 24 px vom Rand entfernt.“ Geprüft bei 1280×720, 1920×1080
 * und 1024×576 (kleiner TV), Vorschau-Brett über /tv/activity?brett=1 → Neu → Lobby
 * → „Brett“ (dieselbe Brettfläche wie in der Runde).
 *
 * Dazu dasselbe Brett mit echtem WebGL: Chromium mit SwiftShader
 * (--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader),
 * ohne reduzierte Bewegung. Die Bühne muss dann data-act-brett-ansicht="3d"
 * mit Draw Calls > 0 zeigen; die Messung läuft bei 1280×720, 1920×1080 und
 * 1024×576.
 *
 * Aufruf: node scripts/activity-brett-rand-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity", "brett-rand");
fs.mkdirSync(OUT, { recursive: true });
const RAND = 24;
const GROESSEN = [
  [1280, 720],
  [1920, 1080],
  [1024, 576],
];

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 900)}`}`);
}

const MESSEN = (rand) => {
  const buehne = document.querySelector(".act-brett__buehne");
  const rect = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { l: +b.left.toFixed(1), t: +b.top.toFixed(1), r: +b.right.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) };
  };
  const stage = rect(buehne);
  const felder = [...document.querySelectorAll("[data-act-brett-feld]")].map((el) => ({
    feld: el.getAttribute("data-act-brett-feld"),
    name: (el.querySelector(".act-brett__feldname")?.textContent ?? "").trim(),
    rect: rect(el),
    nameRect: rect(el.querySelector(".act-brett__feldname")),
  }));
  const W = innerWidth;
  const H = innerHeight;
  const namenRaus = [];
  const namenRand = [];
  const felderRaus = [];
  const felderRand = [];
  const nameAusserFeld = [];
  const nameAusserBuehne = [];
  for (const f of felder) {
    const r = f.rect;
    const n = f.nameRect;
    if (!r || !n) continue;
    if (r.l < 0 || r.t < 0 || r.r > W || r.b > H) felderRaus.push({ feld: f.feld, ...r });
    else if (r.l < rand || r.t < rand || r.r > W - rand || r.b > H - rand) felderRand.push({ feld: f.feld, ...r });
    if (n.l < 0 || n.t < 0 || n.r > W || n.b > H) namenRaus.push({ feld: f.feld, text: f.name, ...n });
    else if (n.l < rand || n.t < rand || n.r > W - rand || n.b > H - rand) namenRand.push({ feld: f.feld, text: f.name, ...n });
    if (n.l < r.l - 0.5 || n.r > r.r + 0.5 || n.t < r.t - 0.5 || n.b > r.b + 0.5) nameAusserFeld.push({ feld: f.feld, text: f.name, name: n, feldR: r });
    if (stage && (n.l < stage.l - 0.05 || n.r > stage.r + 0.05 || n.t < stage.t - 0.05 || n.b > stage.b + 0.05)) nameAusserBuehne.push({ feld: f.feld, text: f.name, ...n });
  }
  const labelAussen = [...document.querySelectorAll("[data-act-brett-feld]")].filter((el) => {
    const b = el.querySelector(".act-brett__feldname")?.getBoundingClientRect();
    if (!b || !stage) return false;
    return b.left < stage.l - 0.05 || b.right > stage.r + 0.05 || b.top < stage.t - 0.05 || b.bottom > stage.b + 0.05;
  }).length;
  return {
    stage,
    felder: felder.length,
    felderLinks: Math.min(...felder.map((f) => f.rect.l)),
    felderRechts: Math.max(...felder.map((f) => f.rect.r)),
    felderOben: Math.min(...felder.map((f) => f.rect.t)),
    felderUnten: Math.max(...felder.map((f) => f.rect.b)),
    namenOben: Math.min(...felder.map((f) => f.nameRect.t)),
    namenUnten: Math.max(...felder.map((f) => f.nameRect.b)),
    namenRaus: namenRaus.slice(0, 6),
    namenRand: namenRand.slice(0, 6),
    felderRaus: felderRaus.slice(0, 6),
    felderRand: felderRand.slice(0, 6),
    nameAusserFeld: nameAusserFeld.slice(0, 6),
    nameAusserBuehne: nameAusserBuehne.slice(0, 6),
    anzahl: {
      namenRaus: namenRaus.length,
      namenRand: namenRand.length,
      felderRaus: felderRaus.length,
      felderRand: felderRand.length,
      nameAusserFeld: nameAusserFeld.length,
      nameAusserBuehne: nameAusserBuehne.length,
      labelAussen,
    },
    scroll: { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: W, h: H },
  };
};

let kit = null;
let browser = null;
try {
  const nutzeKit = !process.env.BASE;
  if (nutzeKit) {
    kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv" } });
  }
  const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  const TV_STATE = process.env.TV_STATE ?? kit.states.TV_STATE;
  const launchEnv = { ...process.env };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    launchEnv.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
    launchEnv.FONTCONFIG_PATH = launchEnv.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
  }
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl", "--disable-webgl2", "--disable-gpu"],
    env: launchEnv,
  });
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: TV_STATE,
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  const page = await ctx.newPage();
  const pageerrors = [];
  page.on("pageerror", (e) => pageerrors.push(String(e).slice(0, 160)));
  await page.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-act-tv-phase]", { timeout: 30000 });
  await page.waitForTimeout(500);
  const phase = await page.evaluate(() => document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase"));
  if (phase === "menue") {
    await page.locator("[data-act-menu='neu']").focus();
    await page.keyboard.press("Enter");
  }
  await page.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
  await page.waitForSelector("[data-act-brett-open]", { timeout: 15000 });
  await page.waitForTimeout(300);
  await page.locator("[data-act-brett-open]").focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-act-brett-board]", { timeout: 20000 });
  await page.waitForSelector(".act-brett__feldname", { timeout: 10000 });
  await page.waitForTimeout(900);

  const bericht = { groessen: {} };
  for (const [w, h] of GROESSEN) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(400);
    const m = await page.evaluate(MESSEN, RAND);
    bericht.groessen[`${w}x${h}`] = m;
    await page.screenshot({ path: path.join(OUT, `brett-rand-${w}x${h}.png`) });
    const ok =
      m.felder === 32 &&
      m.anzahl.namenRaus === 0 &&
      m.anzahl.namenRand === 0 &&
      m.anzahl.felderRaus === 0 &&
      m.anzahl.felderRand === 0 &&
      m.anzahl.nameAusserFeld === 0 &&
      m.anzahl.nameAusserBuehne === 0 &&
      m.scroll.sw <= m.scroll.w &&
      m.scroll.sh <= m.scroll.h &&
      pageerrors.length === 0;
    check(
      `Wenn ich am TV das Activity-Brett bei ${w}×${h} öffne, und ich die 32 Feldnamen und Felder gegen die Bildkante messe, dann stehen alle Namen vollständig in ihrem Feld und im Bild, nichts ist abgeschnitten, und alles ist mindestens ${RAND} px vom Rand entfernt.`,
      ok,
      {
        felder: m.felder,
        felderKanten: `links ${m.felderLinks} · rechts ${w - m.felderRechts} · oben ${m.felderOben} · unten ${h - m.felderUnten} px zum Rand`,
        namenKanten: `oben ${m.namenOben} · unten ${h - m.namenUnten} px zum Rand`,
        anzahl: m.anzahl,
        namenRand: m.namenRand.slice(0, 2),
        nameAusserFeld: m.nameAusserFeld.slice(0, 2),
        nameAusserBuehne: m.nameAusserBuehne.slice(0, 2),
        pageerrors: pageerrors.slice(0, 2),
      },
    );
  }
  await ctx.close();

  // ===== 3D: dasselbe Brett mit echtem WebGL (SwiftShader) ====================
  // Der 2D-Teil oben läuft bewusst ohne WebGL und mit reduzierter Bewegung.
  // Hier rendert Chromium mit SwiftShader (Software-WebGL 2.0), ohne
  // reduzierte Bewegung – die Bühne muss dann wirklich die 3D-Szene zeigen
  // (data-act-brett-ansicht="3d", Draw Calls > 0) und dieselbe Messung bestehen.
  let browser3d = null;
  try {
    browser3d = await chromium.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--ignore-gpu-blocklist",
      ],
      env: launchEnv,
    });
    const ctx3 = await browser3d.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: TV_STATE,
      deviceScaleFactor: 1,
      locale: "de-DE",
    });
    const p3 = await ctx3.newPage();
    const errs3 = [];
    p3.on("pageerror", (e) => errs3.push(String(e).slice(0, 160)));
    await p3.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await p3.waitForSelector("[data-act-tv-phase]", { timeout: 30000 });
    await p3.waitForTimeout(500);
    const ph3 = await p3.evaluate(() => document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase"));
    if (ph3 === "menue" || ph3 === "menu") {
      await p3.locator("[data-act-menu='neu']").focus();
      await p3.keyboard.press("Enter");
    }
    await p3.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await p3.waitForSelector("[data-act-brett-open]", { timeout: 15000 });
    await p3.waitForTimeout(300);
    await p3.locator("[data-act-brett-open]").focus();
    await p3.keyboard.press("Enter");
    await p3.waitForSelector("[data-act-brett-board]", { timeout: 30000 });
    await p3.waitForSelector(".act-brett__feldname", { timeout: 15000 });
    await p3
      .waitForFunction(
        () => {
          const b = document.querySelector("[data-act-brett-ansicht]");
          return (
            b?.getAttribute("data-act-brett-ansicht") === "3d" &&
            Number(b.getAttribute("data-act-brett-drawcalls") || "0") > 0 &&
            b.getAttribute("data-act-brett-intro") !== "an"
          );
        },
        null,
        { timeout: 90000 },
      )
      .catch(() => {});
    await p3.waitForTimeout(700);
    const szene = await p3.evaluate(() => {
      const b = document.querySelector("[data-act-brett-ansicht]");
      const c = document.createElement("canvas");
      const g = c.getContext("webgl2") || c.getContext("webgl");
      const d = g?.getExtension("WEBGL_debug_renderer_info");
      return {
        ansicht: b?.getAttribute("data-act-brett-ansicht") ?? "",
        drawcalls: Number(b?.getAttribute("data-act-brett-drawcalls") || "0"),
        triangles: Number(b?.getAttribute("data-act-brett-triangles") || "0"),
        renderer: g ? (d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : null,
      };
    });
    bericht.groessen["3d"] = szene;
    for (const [w, h] of GROESSEN) {
      await p3.setViewportSize({ width: w, height: h });
      await p3.waitForTimeout(500);
      const m = await p3.evaluate(MESSEN, RAND);
      bericht.groessen[`3d-${w}x${h}`] = m;
      await p3.screenshot({ path: path.join(OUT, `brett-rand-3d-${w}x${h}.png`) });
      const ok =
        szene.ansicht === "3d" &&
        szene.drawcalls > 0 &&
        m.felder === 32 &&
        m.anzahl.namenRaus === 0 &&
        m.anzahl.namenRand === 0 &&
        m.anzahl.felderRaus === 0 &&
        m.anzahl.felderRand === 0 &&
        m.anzahl.nameAusserFeld === 0 &&
        m.anzahl.nameAusserBuehne === 0 &&
        m.scroll.sw <= m.scroll.w &&
        m.scroll.sh <= m.scroll.h &&
        errs3.length === 0;
      check(
        `Wenn ich am TV das Activity-Brett mit echtem WebGL (3D, SwiftShader) bei ${w}×${h} messe, dann zeigen die 32 Felder und Feldnamen dieselbe Messung wie im 2D-Rückfall (alles im Bild, nichts abgeschnitten).`,
        ok,
        {
          ansicht: szene.ansicht,
          drawcalls: szene.drawcalls,
          triangles: szene.triangles,
          renderer: szene.renderer,
          felder: m.felder,
          anzahl: m.anzahl,
          nameAusserFeld: m.nameAusserFeld.slice(0, 2),
          pageerrors: errs3.slice(0, 2),
        },
      );
    }
    await ctx3.close();
  } catch (error) {
    check("Wenn ich das Activity-Brett mit echtem WebGL (3D) messe, dann läuft die Messung ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 700));
  } finally {
    await browser3d?.close().catch(() => {});
  }
  fs.writeFileSync(path.join("tmp", "activity-brett-rand-check.json"), JSON.stringify({ results, failures, bericht }, null, 2));
} catch (error) {
  check("Wenn ich das Activity-Brett öffne, dann läuft die Messung ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: results.length - okCount }));
process.exit(failures.length ? 1 : 0);
