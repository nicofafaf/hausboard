#!/usr/bin/env node
/**
 * Runde 27 – Welle V (Marke und Auftritt) + Welle Y (Große Momente).
 *
 * Playwright-Belege im Stil „Wenn ich …, und …, dann sieht der andere …“:
 *   Erledigen, Taler-Auszahlung, Sonntag, Wochenpokal.
 * Dazu: Assets/Manifest/OG/Favicon, Ladebild ohne Spinner, Begrüßung genau
 * einmal, TV-Messwerte des gemeinsamen MomentOverlay und Screenshots unter
 * screenshots/welle-v/ und screenshots/welle-y/.
 *
 * QA_CHROME=… BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r19-auth.json \
 *   TV_STATE=tmp/r19-tv-state.json node scripts/welle-vy-check.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r19-auth.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r19-tv-state.json";
const SHOTS_V = "screenshots/welle-v";
const SHOTS_Y = "screenshots/welle-y";
const REPORT = "tmp/r27-welle-vy.json";

fs.mkdirSync(SHOTS_V, { recursive: true });
fs.mkdirSync(SHOTS_Y, { recursive: true });

const lines = [];
const failures = [];
const metrics = { assets: [], scenarios: {}, screenshots: [] };
let browserRef = null;

function log(line = "") {
  lines.push(line);
  console.log(line);
}
function check(name, ok, detail = "") {
  log(`${ok ? "OK  " : "FEHL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}
function shot(name, dir) {
  const file = `${dir}/${name}`;
  metrics.screenshots.push(file);
  return file;
}

/** Wartet, bis React den Knoten übernommen hat – Klicks vor der Hydration wären wirkungslos. */
async function waitHydrated(page, selector) {
  await page.waitForSelector(selector, { timeout: 12000 });
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      return Object.keys(el).some((key) => key.startsWith("__reactProps$") || key.startsWith("__reactFiber$"));
    },
    selector,
    { timeout: 12000 },
  );
  await page.waitForTimeout(200);
}

async function pngMeta(buffer) {
  if (buffer.subarray(1, 4).toString("ascii") !== "PNG") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

async function fetchAsset(pathname) {
  const res = await fetch(`${BASE}${pathname}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, buf };
}

async function overlayMetrics(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".moment-overlay");
    if (!root) return null;
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const fonts = [];
    let node;
    while ((node = walker.nextNode())) {
      const text = node.textContent.trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || el instanceof SVGElement || !vis(el)) continue;
      fonts.push(Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10);
    }
    const buttons = [...root.querySelectorAll("button, a")].filter(vis).map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent || "").trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) };
    });
    const rect = root.querySelector(".moment__panel")?.getBoundingClientRect();
    return {
      kind: root.dataset.momentKind,
      state: root.dataset.momentState,
      variant: root.dataset.momentVariant,
      minFont: fonts.length ? Math.min(...fonts) : null,
      maxFont: fonts.length ? Math.max(...fonts) : null,
      buttons,
      panel: rect ? { w: Math.round(rect.width), h: Math.round(rect.height) } : null,
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      scrollY: document.documentElement.scrollHeight > innerHeight + 1,
    };
  });
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME || undefined,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  browserRef = browser;
  log("Runde 27 – Welle V + Y – Playwright-Belege");
  log(`Basis ${BASE} · ${new Date().toISOString()}`);
  log("");

  // ---------------------------------------------------------------- Welle V
  log("=== Welle V: Marke, Icons, Manifest, OG, Favicon ===");
  const assetFiles = [
    ["/icons/icon-192.png", 192, 192],
    ["/icons/icon-512.png", 512, 512],
    ["/icons/icon-maskable-512.png", 512, 512],
    ["/icons/apple-touch-icon.png", 180, 180],
    ["/icons/favicon-16.png", 16, 16],
    ["/icons/favicon-32.png", 32, 32],
    ["/icons/favicon-48.png", 48, 48],
    ["/icons/splash-1170x2532.png", 1170, 2532],
    ["/icons/splash-1284x2778.png", 1284, 2778],
    ["/icons/splash-1290x2796.png", 1290, 2796],
    ["/og/hausboard-og.png", 1200, 630],
    ["/favicon.ico", null, null],
    ["/manifest.webmanifest", null, null],
    ["/brand/hausboard-mark.svg", null, null],
    ["/brand/hausboard-full.svg", null, null],
    ["/brand/hausboard-mark-light.svg", null, null],
    ["/brand/hausboard-mark-dark.svg", null, null],
  ];
  for (const [url, w, h] of assetFiles) {
    const { status, buf } = await fetchAsset(url);
    let dimOk = true;
    let dim = `${buf.length} B`;
    if (w && h) {
      const meta = url.endsWith(".png") ? await pngMeta(buf) : null;
      dimOk = Boolean(meta && meta.width === w && meta.height === h);
      dim = meta ? `${meta.width}×${meta.height}, ${buf.length} B` : "kein PNG";
    }
    if (url === "/favicon.ico") {
      dimOk = buf.subarray(0, 4).toString("hex") === "00000100";
      dim = `ICO, ${buf.length} B`;
    }
    check(`Asset ${url} 200`, status === 200 && dimOk, `${status}, ${dim}`);
    metrics.assets.push({ url, status, bytes: buf.length, dim });
  }
  const manifestRes = await fetch(`${BASE}/manifest.webmanifest`);
  const manifest = await manifestRes.json();
  const iconPurposes = (manifest.icons ?? []).map((icon) => `${icon.sizes}:${icon.purpose}`);
  check(
    "Manifest: 192, 512 und maskable 512",
    manifest.theme_color === "#0b0d10" &&
      manifest.background_color === "#0b0d10" &&
      iconPurposes.includes("192x192:any") &&
      iconPurposes.includes("512x512:any") &&
      iconPurposes.includes("512x512:maskable"),
    iconPurposes.join(", "),
  );
  for (const icon of manifest.icons ?? []) {
    const res = await fetch(`${BASE}${icon.src}`);
    check(`Manifest-Icon ${icon.src}`, res.status === 200, String(res.status));
  }
  const homeHtml = await (await fetch(`${BASE}/`)).text();
  check("Titel im HTML", /<title>HausBoard<\/title>/.test(homeHtml), "Titel HausBoard");
  check(
    "Adressleiste #0b0d10",
    /name="theme-color"[^>]*content="#0b0d10"/.test(homeHtml) || /content="#0b0d10"[^>]*name="theme-color"/.test(homeHtml),
    "theme-color #0b0d10",
  );
  check("Favicon-Set verlinkt", /favicon-32\.png/.test(homeHtml) && /favicon\.ico/.test(homeHtml), "32er + ICO");
  check("Apple-Touch-Icon verlinkt", /apple-touch-icon\.png/.test(homeHtml), "180×180");
  check(
    "Open Graph + Twitter",
    /property="og:image"[^>]*hausboard-og\.png/.test(homeHtml) &&
      /property="og:title"[^>]*HausBoard/.test(homeHtml) &&
      /name="twitter:card"[^>]*summary_large_image/.test(homeHtml),
    "og:image + twitter:card",
  );

  // Begrüßung beim ersten Öffnen + Ladebild + Marke im Browser
  const freshCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const fresh = await freshCtx.newPage();
  await fresh.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await fresh.waitForSelector('[data-firstvisit="open"]', { timeout: 8000 });
  await fresh.waitForTimeout(450);
  const welcomeText = (await fresh.locator('[data-firstvisit="open"]').innerText()).replace(/\s+/g, " ").trim();
  check(
    "Begrüßung: ein Satz, ein Weg weiter",
    welcomeText.includes("Willkommen zu Hause.") && welcomeText.includes("Los geht’s") && /Ab jetzt findest du hier/.test(welcomeText),
    welcomeText.slice(0, 120),
  );
  const welcomeBtnBox = await fresh.locator(".firstvisit__action").boundingBox();
  check("Begrüßung: Ziel ≥ 44 px", Boolean(welcomeBtnBox && welcomeBtnBox.height >= 44), `Höhe ${Math.round(welcomeBtnBox?.height ?? 0)} px`);
  await fresh.screenshot({ path: shot("01-begruessung-handy.png", SHOTS_V) });
  await fresh.locator(".firstvisit__action").click();
  await fresh.waitForTimeout(350);
  check("Begrüßung schließt", (await fresh.locator('[data-firstvisit="open"]').count()) === 0, "weg nach Klick");
  check("Nach Begrüßung: App sichtbar", await fresh.locator("#hb-app").isVisible(), "#hb-app sichtbar");
  await fresh.screenshot({ path: shot("02-nach-begruessung-handy.png", SHOTS_V) });
  await fresh.reload({ waitUntil: "domcontentloaded" });
  await fresh.waitForTimeout(600);
  check("Begrüßung kommt nie wieder von allein", (await fresh.locator('[data-firstvisit="open"]').count()) === 0, "nach Reload weg");
  await freshCtx.close();

  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
  });
  await mobileCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const phone = await mobileCtx.newPage();

  await phone.goto(`${BASE}/tag?zustand=laden`, { waitUntil: "domcontentloaded" });
  await phone.waitForSelector(".zustand-probe .hb-state--loading", { timeout: 8000 });
  const spinnerCount = await phone.locator(".hb-spinner").count();
  const loaderMark = await phone.locator(".zustand-probe .hb-state--loading .brand-mark").count();
  check("Ladebild ohne Spinner, mit Marke", spinnerCount === 0 && loaderMark === 1, `Spinner ${spinnerCount}, Marke ${loaderMark}`);
  await phone.waitForTimeout(600);
  await phone.screenshot({ path: shot("03-ladebild-handy.png", SHOTS_V) });

  const tvCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined,
  });
  const tv = await tvCtx.newPage();
  await tv.goto(`${BASE}/tv?zustand=laden`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector(".zustand-probe .hb-state--loading", { timeout: 8000 });
  check("TV-Ladebild ohne Spinner", (await tv.locator(".hb-spinner").count()) === 0 && (await tv.locator(".zustand-probe .brand-mark").count()) === 1, "Marke statt Spinner");
  await tv.waitForTimeout(600);
  await tv.screenshot({ path: shot("04-ladebild-tv.png", SHOTS_V) });

  // Marke und OG als Bildbelege
  const markPage = await browser.newPage({ viewport: { width: 900, height: 240 } });
  await markPage.setContent(
    `<body style="margin:0;background:#0b0d10;display:grid;place-items:center;width:900px;height:240px"><img src="${BASE}/brand/hausboard-full.svg" width="900" height="240" alt="HausBoard"></body>`,
  );
  await markPage.waitForTimeout(300);
  await markPage.screenshot({ path: shot("05-vollmarke.png", SHOTS_V) });
  await markPage.setViewportSize({ width: 1200, height: 630 });
  await markPage.setContent(
    `<body style="margin:0;background:#0b0d10;width:1200px;height:630px"><img src="${BASE}/og/hausboard-og.png" width="1200" height="630" alt="HausBoard Vorschau"></body>`,
  );
  await markPage.waitForTimeout(300);
  await markPage.screenshot({ path: shot("06-og-vorschau.png", SHOTS_V) });
  await markPage.close();
  fs.copyFileSync("public/icons/icon-512.png", shot("07-app-symbol-512.png", SHOTS_V));
  fs.copyFileSync("public/icons/icon-maskable-512.png", shot("08-app-symbol-maskable-512.png", SHOTS_V));
  fs.copyFileSync("public/icons/icon-192.png", shot("09-app-symbol-192.png", SHOTS_V));

  // ---------------------------------------------------------------- Welle Y
  log("");
  log("=== Welle Y: Erledigen ===");
  // Ausgangsstand am TV lesen, damit der Zuwachs belegt ist.
  await tv.goto(`${BASE}/tv/budget`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(600);
  const tvBeforeText = (await tv.locator("body").innerText()).replace(/\s+/g, " ");
  const tvPointsBefore = Number(tvBeforeText.match(/Nico\s+(\d+)\s+Punkte/)?.[1] ?? NaN);
  await phone.goto(`${BASE}/tag`, { waitUntil: "domcontentloaded" });
  await waitHydrated(phone, ".tagrow");
  await phone.locator(".tagrow").first().click();
  await phone.waitForTimeout(150);
  const taskLabel = (await phone.locator(".tagrow.is-active").innerText()).replace(/\s+/g, " ").trim();
  await phone.locator(".tagdone__btn").click();
  await phone.waitForSelector('[data-moment-kind="task"][data-moment-open="true"]', { timeout: 10000 });
  const taskOpen = await overlayMetrics(phone);
  await phone.waitForTimeout(700);
  const taskCount = await phone.evaluate(() => {
    const el = document.querySelector(".moment-overlay .hb-number__value");
    return el
      ? {
          target: Number(el.getAttribute("data-count-target")),
          value: Number(el.getAttribute("data-count-value")),
          active: el.getAttribute("data-count-active"),
        }
      : null;
  });
  const taskOverlayText = (await phone.locator(".moment-overlay").innerText()).replace(/\s+/g, " ").trim();
  const taskTitle = taskLabel.split(/\s+\d+\s+Punkte?\b/)[0].trim();
  const taskTarget = taskCount?.target ?? 0;
  check(
    "Erledigen: Moment mit Aufgabenname, Punkten und Talern",
    /aufgabe erledigt/i.test(taskOverlayText) &&
      /punkte? gutgeschrieben/i.test(taskOverlayText) &&
      /taler gutgeschrieben/i.test(taskOverlayText) &&
      taskOverlayText.toLowerCase().includes(taskTitle.toLowerCase()) &&
      taskTarget > 0,
    `Ziel ${taskTarget} Punkte · ${taskTitle.slice(0, 48)}`,
  );
  check(
    "Erledigen: Zahl zählt hoch und endet beim Ziel",
    Boolean(taskCount && taskCount.value === taskCount.target && taskCount.active === "false"),
    JSON.stringify(taskCount),
  );
  check(
    "Erledigen: Handy-Maße (Text ≥ 16, Ziel ≥ 44)",
    Boolean(taskOpen && taskOpen.minFont >= 16 && taskOpen.buttons.every((b) => b.w >= 44 && b.h >= 44)),
    `minText ${taskOpen?.minFont} px, Button ${taskOpen?.buttons[0]?.w}×${taskOpen?.buttons[0]?.h}`,
  );
  await phone.screenshot({ path: shot("01-erledigen-moment-handy.png", SHOTS_Y) });
  await phone.locator('[data-moment-close="true"]').click();
  await phone.waitForSelector('[data-moment-kind="task"]', { state: "detached", timeout: 5000 });
  await phone.waitForTimeout(500);
  // Der andere (TV) sieht den neuen Punktestand (Budget/Rückblick zeigt das Haushaltspunkt).
  await tv.goto(`${BASE}/tv/budget`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(700);
  const tvAfterTask = (await tv.locator("body").innerText()).replace(/\s+/g, " ");
  const tvPointsAfter = Number(tvAfterTask.match(/Nico\s+(\d+)\s+Punkte/)?.[1] ?? NaN);
  check(
    "Erledigen: der andere (TV) sieht den neuen Punktestand",
    Number.isFinite(tvPointsBefore) && tvPointsAfter === tvPointsBefore + taskTarget,
    `TV Nico ${tvPointsBefore} → ${tvPointsAfter} Punkte (+${taskTarget})`,
  );
  await tv.screenshot({ path: shot("02-erledigen-tv-stand.png", SHOTS_Y) });
  metrics.scenarios.erledigen = { task: taskTitle, points: taskTarget, count: taskCount, overlay: taskOpen, tvPointsBefore, tvPointsAfter };

  log("");
  log("=== Welle Y: Taler-Auszahlung / Wochenabschluss ===");
  await phone.goto(`${BASE}/sonntag`, { waitUntil: "domcontentloaded" });
  await waitHydrated(phone, ".snt__form button[type=\"submit\"]");
  await phone.getByRole("button", { name: /Woche abschließen/ }).click();
  await phone.waitForSelector('[data-moment-kind="payout"][data-moment-open="true"]', { timeout: 15000 });
  const payoutOpen = await overlayMetrics(phone);
  await phone.waitForTimeout(700);
  const payoutCount = await phone.evaluate(() => {
    const el = document.querySelector(".moment-overlay .hb-number__value");
    return el
      ? {
          target: Number(el.getAttribute("data-count-target")),
          value: Number(el.getAttribute("data-count-value")),
          active: el.getAttribute("data-count-active"),
        }
      : null;
  });
  const payoutText = (await phone.locator(".moment-overlay").innerText()).replace(/\s+/g, " ").trim();
  check(
    "Auszahlung: eigener Moment mit ruhigem Abschluss",
    /taler-auszahlung/i.test(payoutText) &&
      /woche abgeschlossen/i.test(payoutText) &&
      payoutText.includes("Zum Rückblick"),
    payoutText.slice(0, 120),
  );
  check(
    "Auszahlung: hochzählende Zahl endet beim Ziel",
    Boolean(payoutCount && payoutCount.value === payoutCount.target && payoutCount.active === "false"),
    JSON.stringify(payoutCount),
  );
  await phone.screenshot({ path: shot("03-auszahlung-moment-handy.png", SHOTS_Y) });
  await phone.locator('[data-moment-close="true"]').click();
  await phone.waitForSelector('[data-moment-kind="payout"]', { state: "detached", timeout: 5000 });
  await phone.waitForURL(/\/sonntag\?schritt=1$/, { timeout: 8000 });
  await phone.waitForTimeout(400);
  check("Auszahlung: danach ruhig im Rückblick", !phone.url().includes("gebucht="), phone.url().replace(BASE, ""));
  await tv.goto(`${BASE}/tv/sonntag`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(700);
  const tvAfterPayout = (await tv.locator("body").innerText()).replace(/\s+/g, " ");
  check(
    "Auszahlung: der andere (TV) sieht die Woche abgeschlossen",
    tvAfterPayout.includes("Woche abgeschlossen") && tvAfterPayout.includes("Taler gutgeschrieben"),
    "TV /tv/sonntag zeigt Abschluss",
  );
  metrics.scenarios.auszahlung = { url: phone.url().replace(BASE, ""), count: payoutCount, overlay: payoutOpen };

  log("");
  log("=== Welle Y: Sonntag (Taler + Budget, klares Ende) ===");
  await phone.goto(`${BASE}/sonntag?schritt=2`, { waitUntil: "domcontentloaded" });
  await waitHydrated(phone, 'input[name="budget"]');
  await phone.locator('input[name="budget"]').fill("160");
  await phone.getByRole("button", { name: /Budget speichern/ }).click();
  await phone.waitForSelector('[data-moment-kind="sunday"][data-moment-open="true"]', { timeout: 15000 });
  const sundayOpen = await overlayMetrics(phone);
  await phone.waitForTimeout(700);
  const sundayCount = await phone.evaluate(() => {
    const el = document.querySelector(".moment-overlay .hb-number__value");
    return el
      ? {
          target: Number(el.getAttribute("data-count-target")),
          value: Number(el.getAttribute("data-count-value")),
          active: el.getAttribute("data-count-active"),
        }
      : null;
  });
  const sundayText = (await phone.locator(".moment-overlay").innerText()).replace(/\s+/g, " ").trim();
  check(
    "Sonntag: Ritual-Moment für Taler und Budget",
    /sonntagsritual/i.test(sundayText) &&
      /dein sonntag ist fertig/i.test(sundayText) &&
      sundayText.includes("160,00") &&
      /taler gutgeschrieben/i.test(sundayText) &&
      sundayText.includes("Fertig"),
    sundayText.slice(0, 150),
  );
  check(
    "Sonntag: hochzählende Zahl endet beim Ziel",
    Boolean(sundayCount && sundayCount.value === sundayCount.target && sundayCount.active === "false"),
    JSON.stringify(sundayCount),
  );
  await phone.screenshot({ path: shot("04-sonntag-moment-handy.png", SHOTS_Y) });
  await phone.locator('[data-moment-close="true"]').click();
  await phone.waitForURL(/\/tag$/, { timeout: 8000 });
  await phone.waitForTimeout(500);
  check("Sonntag: klares Ende führt zu /tag", phone.url().endsWith("/tag"), phone.url().replace(BASE, ""));
  // Der andere (TV) sieht das neue Budget.
  await tv.goto(`${BASE}/tv/budget`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(700);
  const tvAfterBudget = (await tv.locator("body").innerText()).replace(/\s+/g, " ");
  check(
    "Sonntag: der andere (TV) sieht das neue Budget",
    /160,00/.test(tvAfterBudget),
    "TV /tv/budget zeigt 160,00 €",
  );
  await tv.screenshot({ path: shot("05-sonntag-tv-budget.png", SHOTS_Y) });

  // Gemeinsamer Overlay am TV: Sonntag Schritt 4 → Abschluss.
  await tv.goto(`${BASE}/tv/sonntag`, { waitUntil: "domcontentloaded" });
  await waitHydrated(tv, ".stv__nav button");
  for (let i = 0; i < 3; i += 1) {
    await tv.getByRole("button", { name: /Weiter/ }).click();
    await tv.waitForTimeout(350);
  }
  await tv.getByRole("button", { name: /Abschluss/ }).click();
  await tv.waitForSelector('[data-moment-kind="sunday"][data-moment-variant="tv"]', { timeout: 8000 });
  await tv.waitForTimeout(700);
  const tvMoment = await overlayMetrics(tv);
  check(
    "Sonntag am TV: gleicher MomentOverlay, Text ≥ 28 px, Ziel ≥ 56 px",
    Boolean(tvMoment && tvMoment.minFont >= 28 && tvMoment.buttons.every((b) => b.w >= 56 && b.h >= 56) && !tvMoment.scrollX),
    `minText ${tvMoment?.minFont} px, Button ${tvMoment?.buttons[0]?.w}×${tvMoment?.buttons[0]?.h}, Panel ${tvMoment?.panel?.w}×${tvMoment?.panel?.h}`,
  );
  await tv.screenshot({ path: shot("06-sonntag-tv-moment.png", SHOTS_Y) });
  await tv.locator('[data-moment-close="true"]').click();
  await tv.waitForSelector('[data-moment-kind="sunday"]', { state: "detached", timeout: 5000 });
  metrics.scenarios.sonntag = { count: sundayCount, overlay: sundayOpen, tvOverlay: tvMoment };

  log("");
  log("=== Welle Y: Wochenpokal (ehrlich leer, Handy + TV) ===");
  await phone.goto(`${BASE}/essen/kisten/staffel`, { waitUntil: "domcontentloaded" });
  await waitHydrated(phone, ".kk-konto__pokal");
  await phone.locator(".kk-konto__pokal").click();
  await phone.waitForSelector('[data-moment-kind="trophy"][data-moment-open="true"]', { timeout: 8000 });
  await phone.waitForTimeout(600);
  const trophyPhone = await overlayMetrics(phone);
  const trophyText = (await phone.locator(".moment-overlay").innerText()).replace(/\s+/g, " ").trim();
  check(
    "Wochenpokal Handy: eigener Moment, sauber leer ohne Zahl",
    /wochenpokal/i.test(trophyText) &&
      /noch offen/i.test(trophyText) &&
      /keine quelle/i.test(trophyText) &&
      (await phone.locator(".moment-overlay [data-moment-number], .moment-overlay .hb-number").count()) === 0 &&
      trophyPhone?.state === "empty",
    trophyText.slice(0, 120),
  );
  await phone.screenshot({ path: shot("07-wochenpokal-handy.png", SHOTS_Y) });
  await phone.locator('[data-moment-close="true"]').click();
  await phone.waitForSelector('[data-moment-kind="trophy"]', { state: "detached", timeout: 5000 });

  await tv.goto(`${BASE}/tv/kisten?moment=pokal`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector('[data-moment-kind="trophy"][data-moment-variant="tv"]', { timeout: 12000 });
  await tv.waitForTimeout(700);
  const trophyTv = await overlayMetrics(tv);
  const trophyTvText = (await tv.locator(".moment-overlay").innerText()).replace(/\s+/g, " ").trim();
  check(
    "Wochenpokal TV: gleicher Baustein, Text ≥ 28 px, Ziel ≥ 56 px, leer",
    /wochenpokal/i.test(trophyTvText) &&
      /noch offen/i.test(trophyTvText) &&
      trophyTv?.state === "empty" &&
      Boolean(trophyTv && trophyTv.minFont >= 28 && trophyTv.buttons.every((b) => b.w >= 56 && b.h >= 56) && !trophyTv.scrollX),
    `minText ${trophyTv?.minFont} px, Button ${trophyTv?.buttons[0]?.w}×${trophyTv?.buttons[0]?.h}`,
  );
  await tv.screenshot({ path: shot("08-wochenpokal-tv.png", SHOTS_Y) });
  await tv.locator('[data-moment-close="true"]').click();
  await tv.waitForSelector('[data-moment-kind="trophy"]', { state: "detached", timeout: 5000 });
  check("Wochenpokal TV: URL bleibt sauber", !tv.url().includes("moment="), tv.url().replace(BASE, ""));
  metrics.scenarios.wochenpokal = { phone: trophyPhone, tv: trophyTv };

  log("");
  log("=== Welle Y: prefers-reduced-motion ===");
  const reduceCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
  });
  await reduceCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const reduced = await reduceCtx.newPage();
  await reduced.goto(`${BASE}/essen/kisten/staffel`, { waitUntil: "domcontentloaded" });
  await waitHydrated(reduced, ".kk-konto__pokal");
  await reduced.locator(".kk-konto__pokal").click();
  await reduced.waitForSelector('[data-moment-kind="trophy"][data-moment-open="true"]', { timeout: 10000 });
  await reduced.waitForTimeout(150);
  const reducedStyle = await reduced.evaluate(() => {
    const get = (sel) => getComputedStyle(document.querySelector(sel));
    return {
      panel: get(".moment__panel").animationName,
      seal: get(".moment__seal").animationName,
      backdrop: get(".moment__backdrop").animationName,
      closeTransition: get(".moment__close").transitionDuration,
    };
  });
  check(
    "reduzierte Bewegung: MomentOverlay ruhig ohne Animation",
    reducedStyle.panel === "none" &&
      reducedStyle.seal === "none" &&
      reducedStyle.backdrop === "none" &&
      Number.parseFloat(reducedStyle.closeTransition) < 0.001,
    JSON.stringify(reducedStyle),
  );
  await reduced.locator('[data-moment-close="true"]').click();
  await reduceCtx.close();

  await mobileCtx.close();
  await tvCtx.close();
  await browser.close();

  log("");
  log("=== Ergebnis ===");
  log(`Fehler: ${failures.length}`);
  for (const failure of failures) log(` - ${failure}`);
  fs.writeFileSync(REPORT, JSON.stringify({ ok: failures.length === 0, failures, metrics }, null, 2));
  fs.writeFileSync("tmp/r27-welle-vy.log", `${lines.join("\n")}\n`);
  if (failures.length) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(error);
  if (browserRef) await browserRef.close().catch(() => {});
  fs.writeFileSync(REPORT, JSON.stringify({ ok: false, error: String(error), failures, metrics }, null, 2));
  fs.writeFileSync("tmp/r27-welle-vy.log", `${lines.join("\n")}\n${String(error)}\n`);
  process.exitCode = 1;
});
