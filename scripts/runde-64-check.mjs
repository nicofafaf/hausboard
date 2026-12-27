#!/usr/bin/env node
/**
 * Runde 64 – 3D-Modelle laden mit meshoptimizer statt Draco.
 *
 * Prüft und misst am laufenden Produktions-Bau (FP_DEV_ROUTE=1) zwei Szenen:
 *
 * A. Wenn ich als TV das FamilieParty-Brett öffne, und die Szene fertig lädt,
 *    dann sieht die Person am TV das 3D-Brett (data-fallback="3d",
 *    data-ready="1") mit Finale und Taler; ab „nachher“ ohne Draco-Anfragen.
 * B. Wenn ich als TV die Siegerehrung öffne, und die Figuren laden, dann sieht
 *    die Person am TV das Podium mit den 43 Animationsclips aus ual1.glb.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3015 LABEL=vorher node scripts/runde-64-check.mjs
 *   BASE=http://127.0.0.1:3016 LABEL=nachher node scripts/runde-64-check.mjs
 *
 * Schreibt Screenshots und bericht-<LABEL>.json nach screenshots/runde-64/.
 *
 * Hinweis zur Leinwand: Im Headless-Browser mit Software-WebGL fehlt im
 * Seiten-Screenshot der WebGL-Inhalt (bekanntes Verhalten bei Bedarfs-Zeichnen).
 * Deshalb wird das Bild der Leinwand zusätzlich direkt gelesen und als
 * `*-brett-canvas.png` abgelegt. Bildrate und Wanduhr-Zeiten streuen in dieser
 * Umgebung stark; belastbar sind Bytes, Dreiecke und die Anfragen selbst.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = (process.env.BASE ?? "http://127.0.0.1:3015").replace(/\/$/, "");
const LABEL = process.env.LABEL ?? "vorher";
const ONLY_SIZES = process.env.SIZES ? process.env.SIZES.split(",") : null;
const OUT = path.join(process.cwd(), "screenshots", "runde-64");
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const bericht = { label: LABEL, base: BASE, generatedAt: new Date().toISOString(), szeneA: null, szeneB: null, failures: [] };
const fail = (key, detail) => {
  bericht.failures.push({ key, detail });
  console.log("FAIL", key, typeof detail === "string" ? detail : JSON.stringify(detail));
};
const launch = () =>
  chromium.launch({
    args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });

/** Ressourcen der Szene: GLB, WASM, Decoder. */
function assetWatch(page) {
  const seen = new Map();
  page.on("response", async (response) => {
    const pathname = new URL(response.url()).pathname;
    if (!/\.(glb|wasm)$/.test(pathname) && !pathname.includes("/vendor/draco/") && !pathname.includes("meshopt")) return;
    let bytes = 0;
    try {
      bytes = (await response.body()).length;
    } catch {
      bytes = 0;
    }
    seen.set(pathname, { status: response.status(), bytes });
  });
  return seen;
}

async function resourceTimes(page) {
  return page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((entry) => /\.(glb|wasm)$|vendor\/draco/.test(new URL(entry.name).pathname))
      .map((entry) => ({
        pfad: new URL(entry.name).pathname,
        transferBytes: entry.transferSize,
        decodedBytes: entry.decodedBodySize,
        ms: Math.round((entry.responseEnd - entry.startTime) * 10) / 10,
      })),
  );
}

/** Bild der Leinwand direkt lesen (nicht vom Seiten-Screenshot abhängig). */
async function canvasPng(page, file) {
  const url = await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector(".fp-live canvas");
          resolve(canvas ? canvas.toDataURL("image/png") : null);
        });
      }),
  );
  if (!url) return false;
  fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
  return true;
}

/* ---------------- Szene A: TV-Brett ---------------- */
async function brett(size, viewport) {
  const browser = await launch();
  try {
    // Dev-Route legt einen Raum an und löst ein Taler-Feld aus; die Raumnummer
    // steht im HTML. Standard: per fetch (ohne Browser). DEV_BROWSER=1 holt sie
    // über den Browser, falls ein Server den Raum nur so hält.
    let page;
    let seen;
    let errors;
    let code;
    if (process.env.DEV_BROWSER === "1") {
      page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      seen = assetWatch(page);
      errors = [];
      page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
      await page.goto(`${BASE}/dev/familieparty?neu=1&a=feld-taler`, { waitUntil: "domcontentloaded" });
      code = (await page.content()).match(/\/spiele\/familieparty\/(\d{6})\/zuschauer/)?.[1];
      await page.setViewportSize(viewport);
    } else {
      const html = await (await fetch(`${BASE}/dev/familieparty?neu=1&a=feld-taler`)).text();
      code = html.match(/\/spiele\/familieparty\/(\d{6})\/zuschauer/)?.[1];
      page = await browser.newPage({ viewport });
      seen = assetWatch(page);
      errors = [];
      page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
    }
    if (!code) throw new Error("Raumcode fehlt");
    const started = Date.now();
    await page.goto(`${BASE}/spiele/familieparty/${code}/tv`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('.fp-live[data-ready="1"]', { timeout: 30000 });
    const readyMs = Date.now() - started;
    const dom = await page.evaluate(() => {
      const el = document.querySelector(".fp-live");
      if (!el) return null;
      return {
        fallback: el.dataset.fallback ?? null,
        ready: el.dataset.ready ?? null,
        profile: el.dataset.profile ?? null,
        triangles: Number(el.dataset.triangles ?? 0),
        drawCalls: Number(el.dataset.drawCalls ?? 0),
        quality: Number(el.dataset.quality ?? 0),
        canvas: (() => {
          const c = document.querySelector(".fp-live canvas");
          return c ? [c.width, c.height] : null;
        })(),
      };
    });
    const resources = await resourceTimes(page);
    const decoder = resources.filter((r) => r.pfad.includes("draco") || r.pfad.includes("meshopt"));
    const glbs = resources.filter((r) => r.pfad.endsWith(".glb"));
    // Overlay („Feld wird ausgelöst“) abwarten, dann Bild lesen und Seite knipsen.
    await page.waitForSelector(".fp-uebergang", { state: "detached", timeout: 8000 }).catch(() => undefined);
    await sleep(400);
    const canvasOk = await canvasPng(page, path.join(OUT, `${LABEL}-brett-${size}-canvas.png`));
    await page.screenshot({ path: path.join(OUT, `${LABEL}-brett-${size}.png`) });
    return {
      viewport: size,
      readyMs,
      dom,
      glbs,
      decoder,
      transferBytes: resources.reduce((sum, r) => sum + r.transferBytes, 0),
      decodedBytes: resources.reduce((sum, r) => sum + r.decodedBytes, 0),
      seen: [...seen.entries()].map(([pfad, info]) => ({ pfad, ...info })),
      canvasOk,
      errors,
    };
  } finally {
    await browser.close();
  }
}

const SIZES = [
  ["1280x720", { width: 1280, height: 720 }],
  ["1920x1080", { width: 1920, height: 1080 }],
  ["390x844", { width: 390, height: 844 }],
].filter(([size]) => !ONLY_SIZES || ONLY_SIZES.includes(size));

for (const [size, viewport] of SIZES) {
  let entry = null;
  for (let versuch = 0; versuch < 3 && !entry; versuch += 1) {
    try {
      entry = await brett(size, viewport);
    } catch (error) {
      if (versuch === 2) fail(`A-${size}`, String(error).slice(0, 300));
    }
  }
  if (!entry) continue;
  if (size === "1280x720") bericht.szeneA = entry;
  const { dom, glbs, decoder, seen, errors } = entry;
  if (dom?.fallback !== "3d" || dom?.ready !== "1") fail(`A-${size}-3d`, dom);
  if (!entry.canvasOk) fail(`A-${size}-canvas`, "Leinwand nicht lesbar");
  if (glbs.length < 2) fail(`A-${size}-glbs`, glbs);
  if (LABEL === "nachher" && seen.some((item) => item.pfad.includes("draco"))) fail(`A-${size}-draco`, seen.map((item) => item.pfad));
  if (errors.length > 0) fail(`A-${size}-pageerror`, errors);
  console.log(
    `A ${size}: bereit in ${entry.readyMs} ms, ${dom?.triangles} Dreiecke, ${dom?.drawCalls} Draw Calls, Leinwand ${dom?.canvas?.join("x")}, ` +
      `GLB ${glbs.map((g) => `${g.pfad.split("/").pop()} ${g.decodedBytes} B / ${g.ms} ms`).join(", ")}` +
      `${decoder.length ? `, Decoder ${decoder.map((d) => `${d.pfad.split("/").pop()} ${d.decodedBytes} B / ${d.ms} ms`).join(", ")}` : ", kein Decoder-Download"}`,
  );
  await sleep(300);
}

/* ---------------- Szene B: Siegerehrung mit Figuren ---------------- */
if (!ONLY_SIZES) {
const browserB = await launch();
try {
  const page = await browserB.newPage({ viewport: { width: 1280, height: 720 } });
  const seen = assetWatch(page);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  const started = Date.now();
  await page.goto(`${BASE}/dev/familieparty?neu=1&only=tv&a=ergebnis`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Array.isArray(window.__hbClips), null, { timeout: 30000 }).catch(() => undefined);
  const clipsMs = Date.now() - started;
  await sleep(2500);
  const clips = await page.evaluate(() => window.__hbClips ?? []);
  const canvas = await page.evaluate(() => document.querySelectorAll("canvas").length);
  await page.screenshot({ path: path.join(OUT, `${LABEL}-siegerehrung-1280x720.png`) });
  const resources = await resourceTimes(page);
  bericht.szeneB = {
    clipsMs,
    clipCount: clips.length,
    hasWalk: clips.some((name) => /Walk/i.test(name)),
    hasCheer: clips.some((name) => /Dance|Cheer|Jump/i.test(name)),
    canvases: canvas,
    resources,
    transferBytes: resources.reduce((sum, r) => sum + r.transferBytes, 0),
    decodedBytes: resources.reduce((sum, r) => sum + r.decodedBytes, 0),
    seen: [...seen.entries()].map(([pfad, info]) => ({ pfad, ...info })),
    errors,
  };
  if (clips.length !== 43) fail("B-clips", `${clips.length} Clips statt 43`);
  if (canvas === 0) fail("B-canvas", "keine Leinwand");
  if (errors.length > 0) fail("B-pageerror", errors);
  console.log(
    `B Siegerehrung: Clips nach ${clipsMs} ms, ${clips.length} Clips, Leinwände ${canvas}, ` +
      `Ressourcen ${resources.map((r) => `${r.pfad.split("/").pop()} ${r.decodedBytes} B / ${r.ms} ms`).join(", ")}`,
  );
  await page.close();
} catch (error) {
  fail("B", String(error).slice(0, 300));
} finally {
  await browserB.close();
}
}

const suffix = ONLY_SIZES ? `-${ONLY_SIZES.join("_")}` : "";
fs.writeFileSync(path.join(OUT, `bericht-${LABEL}${suffix}.json`), JSON.stringify(bericht, null, 2));
console.log(`\nSzenen: A transfer ${bericht.szeneA?.transferBytes ?? "-"} B, B transfer ${bericht.szeneB?.transferBytes ?? "-"} B`);
console.log(bericht.failures.length === 0 ? "Alle Prüfungen bestanden." : `${bericht.failures.length} Fehler.`);
process.exit(bericht.failures.length === 0 ? 0 : 1);
