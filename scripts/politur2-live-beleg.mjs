/**
 * Live-Beleg Politur-Runde 2 (Punkte 2 und 3).
 *
 * Prüft in Playwright/Headless-Chromium gegen die Dev-Route
 * `/dev/familieparty` (FP_DEV_ROUTE=1) mit vier Spielern:
 * - Live-Auslösung der Z-Screens Z-01 bis Z-10 (data-screen),
 * - Taler-Ladung beim Shop-Kauf am Handy, Gepäck-Bedienung,
 * - 390×844 ohne horizontalen Überlauf,
 * - Seitenfehler 0, Screenshots.
 *
 * Start: node scripts/politur2-live-beleg.mjs --base http://127.0.0.1:3017
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const args = process.argv.slice(2);
const baseIndex = args.indexOf("--base");
const BASE = baseIndex >= 0 ? args[baseIndex + 1] : "http://127.0.0.1:3017";
const outIndex = args.indexOf("--out");
const OUT = outIndex >= 0 ? args[outIndex + 1] : "";
const SHOTS = path.join(ROOT, "screenshots", "politur-2");
mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
});

const ergebnis = {
  basis: BASE,
  werkzeug: `Playwright/Chromium ${browser.version()}, headless`,
  zScreens: [],
  handy: null,
  seitenfehler: [],
  consoleFehler: [],
  api500: [],
  screenshots: [],
};

const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];
function haengAn(page, name) {
  page.on("pageerror", (error) => {
    pageErrors.push({ seite: name, text: error.message });
    ergebnis.seitenfehler.push({ seite: name, text: error.message });
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (/Failed to load resource.*500|status of 500/.test(text)) return;
      consoleErrors.push({ seite: name, text });
      ergebnis.consoleFehler.push({ seite: name, text });
    }
  });
  page.on("response", (resp) => {
    if (resp.status() >= 400) {
      const url = resp.url();
      if (url.includes("/api/")) {
        ergebnis.api500.push({ seite: name, status: resp.status(), url });
        return;
      }
      failedRequests.push({ seite: name, status: resp.status(), url });
    }
  });
}

async function shot(page, name) {
  const datei = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: datei });
  ergebnis.screenshots.push(path.relative(ROOT, datei));
}

async function overflaeche(page) {
  return page.evaluate(() => ({
    innerWidth: window.innerWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    ueberlauf: document.documentElement.scrollWidth > window.innerWidth,
  }));
}

async function merkeScreen(page, id, name, screenshot, extra = {}, state = "visible", vorShotMs = 0) {
  const start = Date.now();
  await page.waitForSelector(`[data-screen="${id}"]`, { state, timeout: 6000 });
  const ms = Date.now() - start;
  if (vorShotMs > 0) await page.waitForTimeout(vorShotMs);
  const info = await page.evaluate((screenId) => {
    const el = document.querySelector(`[data-screen="${screenId}"]`);
    const rect = el?.getBoundingClientRect();
    return {
      ariaLabel: el?.getAttribute("aria-label"),
      text: (el?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 180),
      breite: rect ? Math.round(rect.width) : null,
      hoehe: rect ? Math.round(rect.height) : null,
    };
  }, id);
  if (screenshot) await shot(page, screenshot);
  ergebnis.zScreens.push({ id, name, sichtbar: state === "visible", wartezeitMs: ms, screenshot: screenshot ?? null, ...info, ...extra });
}

const codeAusTv = (page) =>
  page.evaluate(() => {
    const text = document.body.innerText;
    const treffer = text.match(/Raum\s+(\d{3,6})/);
    return treffer ? treffer[1] : null;
  });

/* --- Z-01: echtes Laden im Sofortspiel (Raum wird geöffnet) ------------- */
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  haengAn(page, "z01");
  await page.route("**/api/familieparty/sofort**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });
  await page.goto(`${BASE}/familieparty/spiel/sofort`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[aria-label="Spiel wählen"] button', { timeout: 10000 });
  const start = Date.now();
  await page.locator('[aria-label="Spiel wählen"] button').first().click();
  await page.waitForSelector('[data-screen="Z-01"]', { state: "visible", timeout: 5000 });
  const ms = Date.now() - start;
  const info = await page.evaluate(() => {
    const el = document.querySelector('[data-screen="Z-01"]');
    return { ariaLabel: el?.getAttribute("aria-label"), text: (el?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 180) };
  });
  await shot(page, "z-01-laden-tv");
  ergebnis.zScreens.push({
    id: "Z-01",
    name: "Laden",
    sichtbar: true,
    wartezeitMs: ms,
    screenshot: "screenshots/politur-2/z-01-laden-tv.png",
    ort: "/familieparty/spiel/sofort (echter Klick, POST 700 ms verzögert)",
    ...info,
  });
  await context.close();
}

/* --- Z-02 bis Z-10 auf der Dev-Route mit vier Spielern ------------------ */
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const tv = await context.newPage();
haengAn(tv, "tv");

// Neuer Raum mit Ada, Bo, Cy, Di
await tv.goto(`${BASE}/dev/familieparty?spieler=4&neu=1&only=tv`, { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".game-tv", { timeout: 10000 });
const spieler = await tv.evaluate(() => {
  const text = document.body.innerText;
  return ["Ada", "Bo", "Cy", "Di"].filter((name) => text.includes(name));
});
const code = await codeAusTv(tv);

// Z-03 Rundenstart (erscheint beim Start der Runde 1)
await merkeScreen(tv, "Z-03", "Rundenstart", "z-03-rundenstart-tv");

// Z-06 Shop-Theke: am 720p-TV laut Layout-Regel ausgeblendet (Shop am Handy),
// deshalb hier nur im DOM; sichtbar wird sie im Pad-Shop bei 390×844.
await merkeScreen(tv, "Z-06", "Shop", null, {
  hinweis: "Am 1280×720-TV ist die Wirtschaftsleiste per CSS ausgeblendet (Shop am Handy); im DOM vorhanden. Sichtbar im Pad-Shop 390×844.",
}, "attached");

// Z-02 Verbindungsverlust über echtes Offline-Ereignis
{
  const start = Date.now();
  await context.setOffline(true);
  await tv.waitForSelector('[data-screen="Z-02"]', { state: "visible", timeout: 5000 });
  const ms = Date.now() - start;
  const info = await tv.evaluate(() => {
    const el = document.querySelector('[data-screen="Z-02"]');
    return { ariaLabel: el?.getAttribute("aria-label"), text: (el?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 180) };
  });
  await shot(tv, "z-02-verbindung-tv");
  ergebnis.zScreens.push({ id: "Z-02", name: "Verbindung", sichtbar: true, wartezeitMs: ms, screenshot: "screenshots/politur-2/z-02-verbindung-tv.png", ...info });
  await context.setOffline(false);
  await tv.waitForTimeout(300);
}

// Z-04 Zugankündigung nach echtem Wurf (Runde 2, damit die Rundenstart-
// Einblendung nicht davor liegt)
await tv.goto(`${BASE}/dev/familieparty?only=tv`, { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".game-tv", { timeout: 10000 });
await tv.goto(`${BASE}/dev/familieparty?a=runde&only=tv`, { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".game-tv", { timeout: 10000 });
await tv.goto(`${BASE}/dev/familieparty?a=roll&only=tv`, { waitUntil: "domcontentloaded" });
await merkeScreen(tv, "Z-04", "Zugankündigung", "z-04-zugankuendigung-tv", {}, "visible", 450);

// Z-05 Duell
await tv.goto(`${BASE}/dev/familieparty?a=duell&only=tv`, { waitUntil: "domcontentloaded" });
await merkeScreen(tv, "Z-05", "Duell", "z-05-duell-tv", {}, "visible", 600);

// Z-07 Schlüssel + Schlüssel-Ladung (Ladung sofort messen, Screenshot nach 0,65 s
// wegen der 3D-Schlüssel-Eindrehung)
await tv.goto(`${BASE}/dev/familieparty?a=feld-schluessel&only=tv`, { waitUntil: "domcontentloaded" });
const z07Start = Date.now();
await tv.waitForSelector('[data-screen="Z-07"]', { state: "visible", timeout: 6000 });
const z07Ms = Date.now() - z07Start;
const schluesselLadung = await tv.evaluate(() => {
  const el = document.querySelector('[data-zustand="schluessel-ladung"]');
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return {
    text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
    delta: el.getAttribute("data-delta"),
    breite: Math.round(rect.width),
    hoehe: Math.round(rect.height),
  };
});
await tv.waitForTimeout(650);
const z07Info = await tv.evaluate(() => {
  const el = document.querySelector('[data-screen="Z-07"]');
  const rect = el?.getBoundingClientRect();
  return {
    ariaLabel: el?.getAttribute("aria-label"),
    text: (el?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 180),
    breite: rect ? Math.round(rect.width) : null,
    hoehe: rect ? Math.round(rect.height) : null,
  };
});
await shot(tv, "z-07-schluessel-tv");
ergebnis.zScreens.push({
  id: "Z-07",
  name: "Schlüssel",
  sichtbar: true,
  wartezeitMs: z07Ms,
  screenshot: "screenshots/politur-2/z-07-schluessel-tv.png",
  ...z07Info,
});

// Z-08 Podest
await tv.goto(`${BASE}/dev/familieparty?a=ergebnis&only=tv`, { waitUntil: "domcontentloaded" });
await merkeScreen(tv, "Z-08", "Podest", "z-08-podest-tv", {}, "visible", 900);

// Z-10 Spiel-Erklärung: Minispiel starten, Wetten ablaufen lassen, Countdown laden
await tv.goto(`${BASE}/dev/familieparty?spieler=4&neu=1&only=tv`, { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".game-tv", { timeout: 10000 });
const code2 = await codeAusTv(tv);
await tv.goto(`${BASE}/dev/familieparty?a=minigame&spiel=glockentakt&only=tv`, { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".game-tv", { timeout: 10000 });
await tv.waitForTimeout(5250);
await tv.goto(`${BASE}/dev/familieparty?only=tv`, { waitUntil: "domcontentloaded" });
await merkeScreen(tv, "Z-10", "Spiel-Erklärung", "z-10-spielerklaerung-tv", {
  spiel: await tv.evaluate(() => document.querySelector('[data-screen="Z-10"]')?.getAttribute("data-game") ?? null),
}, "visible", 700);
await shot(tv, "tv-live-4spieler");

/* --- Z-09 Silhouette: Gerät ohne WebGL (2D-Ersatzbild) ------------------ */
{
  const noGlContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await noGlContext.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (typeof type === "string" && /webgl/i.test(type)) return null;
      return original.call(this, type, ...rest);
    };
  });
  const page = await noGlContext.newPage();
  haengAn(page, "z09");
  await page.goto(`${BASE}/dev/familieparty?spieler=4&neu=1&only=tv`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".game-tv", { timeout: 10000 });
  await page.waitForTimeout(2300); // Rundenstart-Einblendung abwarten
  await merkeScreen(page, "Z-09", "Silhouette (ohne WebGL)", "z-09-silhouette-tv", {
    bedingung: "WebGL in der Seite deaktiviert (2D-Ersatzbild ohne WebGL)",
  }, "visible", 150);
  await noGlContext.close();
}

/* --- Punkt 3: Handy 390×844, Shop-Kauf, Gepäck, Taler-Ladung ------------ */
{
  const padContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const pad = await padContext.newPage();
  haengAn(pad, "pad");
  // Frischer Raum, Ada am Shopfeld mit 20 Talern
  await tv.goto(`${BASE}/dev/familieparty?spieler=4&neu=1&only=tv`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector(".game-tv", { timeout: 10000 });
  await tv.goto(`${BASE}/dev/familieparty?a=shop&only=tv`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector(".game-tv", { timeout: 10000 });
  const shopCode = await codeAusTv(tv);

  await pad.goto(`${BASE}/dev/familieparty?only=pad&me=p:ada&code=${shopCode}`, { waitUntil: "domcontentloaded" });
  await pad.waitForSelector(".fp-pad", { timeout: 10000 });
  const vorher = await overflaeche(pad);
  const coinsVorher = (await pad.locator(".fp-pad__coins").first().textContent())?.trim() ?? null;
  await shot(pad, "pad-390x844-vorher");

  // Shop aufklappen
  const shopDrawer = pad.locator("details.fp-pad__drawer", { has: pad.locator("summary", { hasText: "Shop" }) });
  await shopDrawer.locator("summary").click();
  await pad.waitForTimeout(150);
  const shopOffen = await shopDrawer.evaluate((el) => el.hasAttribute("open"));
  const overflowShop = await overflaeche(pad);
  await pad.waitForSelector('[data-screen="Z-06"]', { state: "visible", timeout: 3000 });
  const z06 = await pad.evaluate(() => {
    const el = document.querySelector('[data-screen="Z-06"]');
    const rect = el?.getBoundingClientRect();
    return {
      ariaLabel: el?.getAttribute("aria-label"),
      text: (el?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 180),
      breite: rect ? Math.round(rect.width) : null,
      hoehe: rect ? Math.round(rect.height) : null,
    };
  });
  const z06Band = ergebnis.zScreens.find((e) => e.id === "Z-06");
  if (z06Band) {
    Object.assign(z06Band, {
      ...z06,
      sichtbar: true,
      screenshot: "screenshots/politur-2/pad-390x844-shop.png",
      ort: "Pad 390×844, Shop-Drawer geöffnet (gleicher Raum)",
      hinweis: "Am 1280×720-TV per CSS ausgeblendet; im Pad sichtbar.",
    });
  }
  await pad.evaluate(() => {
    const el = document.querySelector('[data-screen="Z-06"]');
    el?.scrollIntoView({ block: "start" });
    window.scrollBy(0, -64);
  });
  await pad.waitForTimeout(150);
  await shot(pad, "pad-390x844-shop");

  // Kaufen: Fahrkarte (erstes Item, 5 Taler)
  const kaufStart = Date.now();
  await shopDrawer.locator("button", { hasText: "Kaufen" }).first().click();
  await pad.waitForSelector('[data-zustand="taler-ladung"]', { state: "visible", timeout: 5000 });
  const ladungMs = Date.now() - kaufStart;
  const ladung = await pad.evaluate(() => {
    const el = document.querySelector('[data-zustand="taler-ladung"]');
    const rect = el.getBoundingClientRect();
    const stil = getComputedStyle(el);
    return {
      text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
      delta: el.getAttribute("data-delta"),
      breite: Math.round(rect.width),
      hoehe: Math.round(rect.height),
      fontSize: stil.fontSize,
    };
  });
  await shot(pad, "pad-390x844-taler-ladung");
  const ladungEnde = Date.now();
  await pad.waitForFunction(
    () => !document.querySelector('[data-zustand="taler-ladung"]'),
    { timeout: 4000 },
  );
  const ladungDauerMs = Date.now() - ladungEnde;

  // Warten bis Kauf im Zustand sichtbar ist
  await pad.waitForFunction(
    (alt) => {
      const el = document.querySelector(".fp-pad__coins");
      return el && el.textContent?.trim() !== alt;
    },
    coinsVorher,
    { timeout: 6000 },
  );
  const coinsNachher = (await pad.locator(".fp-pad__coins").first().textContent())?.trim() ?? null;
  const bagSummary = (await pad.locator("details.fp-pad__drawer summary", { hasText: "Gepäck" }).first().textContent())?.trim() ?? null;
  const bagDrawer = pad.locator("details.fp-pad__drawer", { has: pad.locator("summary", { hasText: "Gepäck" }) });
  const bagOffen = await bagDrawer.evaluate((el) => el.hasAttribute("open"));
  const fahrkarteSichtbar = await bagDrawer.locator("strong", { hasText: "Fahrkarte" }).isVisible().catch(() => false);
  const overflowNachKauf = await overflaeche(pad);
  await bagDrawer.scrollIntoViewIfNeeded();
  await shot(pad, "pad-390x844-nach-kauf");

  // Gepäck bedienen: Fahrkarte einsetzen
  let einsetzen = { geklickt: false, fehler: null, bagDanach: null, coinsDanach: null };
  try {
    const einsatzButton = bagDrawer.locator("button", { hasText: "Einsetzen" }).first();
    await einsatzButton.click({ timeout: 4000 });
    einsetzen.geklickt = true;
    await pad.waitForTimeout(1200);
    einsetzen.bagDanach = (await pad.locator("details.fp-pad__drawer summary", { hasText: "Gepäck" }).first().textContent())?.trim() ?? null;
    einsetzen.coinsDanach = (await pad.locator(".fp-pad__coins").first().textContent())?.trim() ?? null;
    await shot(pad, "pad-390x844-nach-gepaeck");
  } catch (error) {
    einsetzen.fehler = error instanceof Error ? error.message.split("\n")[0] : String(error);
  }
  const overflowEnde = await overflaeche(pad);

  ergebnis.handy = {
    viewport: { breite: 390, hoehe: 844 },
    raum: shopCode,
    coinsVorher,
    coinsNachher,
    shopOffen,
    overflow: { vorher, shop: overflowShop, nachKauf: overflowNachKauf, ende: overflowEnde },
    talerLadung: { sichtbar: true, msBisSichtbar: ladungMs, dauerMs: ladungDauerMs, ...ladung },
    gepaeck: { zusammenfassung: bagSummary, offen: bagOffen, fahrkarteSichtbar },
    einsetzen,
    screenshot: [
      "screenshots/politur-2/pad-390x844-vorher.png",
      "screenshots/politur-2/pad-390x844-shop.png",
      "screenshots/politur-2/pad-390x844-taler-ladung.png",
      "screenshots/politur-2/pad-390x844-nach-kauf.png",
      "screenshots/politur-2/pad-390x844-nach-gepaeck.png",
    ],
  };
  await padContext.close();
}

ergebnis.raum = code;
ergebnis.raum2 = code2;
ergebnis.spielerAufTv = spieler;
ergebnis.schluesselLadung = schluesselLadung;
ergebnis.failedRequests = failedRequests;
ergebnis.zusammenfassung = {
  zScreensGesehen: ergebnis.zScreens.map((e) => e.id),
  zScreensVollstaendig: ["Z-01", "Z-02", "Z-03", "Z-04", "Z-05", "Z-06", "Z-07", "Z-08", "Z-09", "Z-10"].every((id) =>
    ergebnis.zScreens.some((e) => e.id === id),
  ),
  seitenfehler: ergebnis.seitenfehler.length,
  consoleFehler: ergebnis.consoleFehler.length,
  api500: ergebnis.api500.length,
  handyOhneUeberlauf: ergebnis.handy
    ? !ergebnis.handy.overflow.vorher.ueberlauf &&
      !ergebnis.handy.overflow.shop.ueberlauf &&
      !ergebnis.handy.overflow.nachKauf.ueberlauf &&
      !ergebnis.handy.overflow.ende.ueberlauf
    : false,
  talerLadungSichtbar: Boolean(ergebnis.handy?.talerLadung?.sichtbar),
};

await browser.close();
if (OUT) writeFileSync(OUT, JSON.stringify(ergebnis, null, 2));
console.log(JSON.stringify(ergebnis.zusammenfassung, null, 2));
console.log(JSON.stringify({ handy: ergebnis.handy, schluesselLadung }, null, 2));
if (ergebnis.seitenfehler.length) console.log("SEITENFEHLER", ergebnis.seitenfehler);
if (ergebnis.consoleFehler.length) console.log("CONSOLE", ergebnis.consoleFehler.slice(0, 5));
process.exit(ergebnis.zusammenfassung.zScreensVollstaendig && ergebnis.zusammenfassung.seitenfehler === 0 ? 0 : 1);
