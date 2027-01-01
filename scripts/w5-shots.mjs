#!/usr/bin/env node
/**
 * Welle W5 – Sichtprüfung: Screenshots in 390×844 (Handy) und 1280×720 (TV)
 * der neuen Auftritte, inklusive Überlauf-Messung (scrollWidth gegen Fenster)
 * und Live-Messung Einkauf (Abhaken am Handy bis Anzeige am TV).
 * Aufruf: node scripts/w5-shots.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "w5");
fs.mkdirSync(OUT, { recursive: true });

const report = [];
const problems = [];

async function measure(page, name) {
  const m = await page.evaluate(() => {
    const doc = document.documentElement;
    const wide = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        const style = getComputedStyle(el);
        if (style.position === "fixed" || style.visibility === "hidden" || style.opacity === "0") continue;
        if (el.closest(".wplan__tage, [data-wochenplan], .shopnow, .vpakete")) continue;
        wide.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}(${Math.round(r.left)}..${Math.round(r.right)})`);
      }
      if (wide.length >= 6) break;
    }
    return {
      view: `${window.innerWidth}x${window.innerHeight}`,
      scrollWidth: doc.scrollWidth,
      scrollHeight: doc.scrollHeight,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      ueberlaufX: doc.scrollWidth > window.innerWidth + 1,
      ueberlaufY: doc.scrollHeight > window.innerHeight + 1,
      breite: wide,
    };
  });
  report.push({ name, ...m });
  if (m.ueberlaufX) problems.push(`${name}: waagerechter Überlauf ${m.scrollWidth} > ${m.innerWidth} (${m.breite.join(", ")})`);
  return m;
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  return measure(page, name);
}

const { base, states, env, cleanup } = await startTvCheck({
  stateSpecs: { W5_ADMIN: "admin", W5_TV: "tv" },
});

// Prüfdaten: offene Einkaufsliste und ein Wochenpack mit fünf Gerichten.
{
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
  try {
    const todayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
    const d = new Date(`${todayKey}T00:00:00Z`);
    const dn = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - dn + 3);
    const isoYear = d.getUTCFullYear();
    const jan4 = new Date(Date.UTC(isoYear, 0, 4));
    const week = 1 + Math.round(((d - jan4) / 86400000 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
    const weekKey = `${isoYear}-W${String(week).padStart(2, "0")}`;
    const startsOn = new Date(Date.parse(`${todayKey}T00:00:00Z`) - dn * 86400000).toISOString().slice(0, 10);
    const items = [
      ["Milch", "2 l"],
      ["Brot", "1 Laib"],
      ["Tomaten", "500 g"],
      ["Spülmittel", "1"],
    ];
    for (const [name, quantity] of items) {
      await prisma.shoppingItem.create({ data: { name, quantity, category: "Sonstiges", done: false } });
    }
    const packAlt = await prisma.weekPack.findFirst({ where: { weekKey, active: true } });
    if (!packAlt) {
      const recipes = await prisma.recipe.findMany({ take: 5, orderBy: { name: "asc" } });
      if (recipes.length >= 5) {
        await prisma.weekPack.create({
          data: {
            weekKey,
            startsOn,
            boxId: "alltag",
            active: true,
            revealedCount: 5,
            cards: {
              create: recipes.map((r, i) => ({
                recipeId: r.id,
                drawIndex: i,
                dayIndex: i,
                stage: "alltag",
                sortOrder: i,
              })),
            },
          },
        });
      }
    }
  } finally {
    await prisma.$disconnect().catch(() => undefined);
  }
}
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

try {
  // ---------- Handy 390×844 ----------
  const handyCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: states.W5_ADMIN,
  });
  await handyCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt der erste Besuch sichtbar.
    }
  });
  const handy = await handyCtx.newPage();

  await handy.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await handy.waitForSelector("[data-begr]", { timeout: 8000 }).catch(() => {});
  await handy.locator('[data-begr-geraet="handy"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  await handy.waitForTimeout(500);
  const startInfo = await handy.evaluate(() => ({
    wochenziel: document.querySelectorAll("[data-hstart-wochenziel]").length,
    spieleabend: document.body.textContent?.includes("Spieleabend") ?? false,
  }));
  report.push({ name: "handy-start-inhalte", ...startInfo });
  await shot(handy, "handy-start-390x844");

  const handyRoutes = [
    ["woche", "/woche", "[data-wochenplan]"],
    ["vorlagen", "/vorlagen", "[data-vorlage-pakete]"],
    ["einkauf", "/einkauf", ".shopnow"],
    ["essen", "/essen", "[data-essen-bon]"],
    ["bon", "/essen/bon", "[data-bonfoto-wrap]"],
    ["personen", "/personen", "[data-wochenziel-form], form"],
    ["einstellungen", "/einstellungen", "[data-push-erinnerung18]"],
    ["meine", "/meine", null],
    ["activity-begriffe", "/activity-begriffe", null],
  ];
  for (const [name, route, sel] of handyRoutes) {
    const res = await handy.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
    if (sel) await handy.waitForSelector(sel, { timeout: 4000 }).catch(() => {});
    await handy.waitForTimeout(700);
    report.push({ name: `handy-route-${name}`, status: res?.status() ?? null });
    await shot(handy, `handy-${name}-390x844`);
  }

  // Vorlagen: Vorschau eines Pakets öffnen.
  await handy.goto(`${base}/vorlagen`, { waitUntil: "domcontentloaded" });
  await handy.waitForSelector("[data-vorlage-vorschau-button]", { timeout: 5000 }).catch(() => {});
  await handy.locator("[data-vorlage-vorschau-button]").first().click({ force: true }).catch(() => {});
  await handy.waitForTimeout(400);
  report.push({ name: "vorlagen-vorschau", offen: await handy.locator("[data-vorlage-vorschau]").count() });
  await shot(handy, "handy-vorlagen-vorschau-390x844");

  // ---------- TV 1280×720 ----------
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: states.W5_TV });
  const tv = await tvCtx.newPage();

  await tv.goto(`${base}/tv/timer`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tv-timer]", { timeout: 15000 });
  await tv.waitForTimeout(400);
  const timerInfo = await tv.evaluate(() => {
    const el = document.querySelector("[data-tv-timer-anzeige]");
    return {
      ziffernPx: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
      rest: document.querySelector("[data-tv-timer]")?.getAttribute("data-tv-timer-rest"),
      state: document.querySelector("[data-tv-timer]")?.getAttribute("data-tv-timer-state"),
      overflowY: document.documentElement.scrollHeight > window.innerHeight + 1,
    };
  });
  await tv.keyboard.press("Enter");
  await tv.waitForTimeout(1600);
  const running = await tv.getAttribute("[data-tv-timer]", "data-tv-timer-state");
  const laeuftRest = await tv.getAttribute("[data-tv-timer]", "data-tv-timer-rest");
  await tv.keyboard.press("Enter");
  const paused = await tv.getAttribute("[data-tv-timer]", "data-tv-timer-state");
  await tv.keyboard.press("ArrowRight");
  const plus = await tv.getAttribute("[data-tv-timer]", "data-tv-timer-minutes");
  report.push({ name: "tv-timer", ...timerInfo, running, laeuftRest, paused, plus });
  await shot(tv, "tv-timer-1280x720");

  await tv.goto(`${base}/tv/essen/rad`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-kochrad]", { timeout: 15000 });
  await tv.waitForTimeout(1200);
  const rad = await tv.evaluate(() => {
    const el = document.querySelector("[data-kochrad]");
    return {
      ergebnis: el?.getAttribute("data-kochrad-ergebnis") ?? null,
      dreht: el?.getAttribute("data-kochrad-dreht") ?? null,
      reduced: el?.getAttribute("data-kochrad-reduced") ?? null,
      overflowY: document.documentElement.scrollHeight > window.innerHeight + 1,
    };
  });
  report.push({ name: "tv-kochrad", ...rad });
  await shot(tv, "tv-kochrad-1280x720");

  await tv.goto(`${base}/tv/ziele`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tv-wochenziele]", { timeout: 15000 });
  await tv.waitForTimeout(500);
  const ziele = await tv.evaluate(() => ({
    personen: document.querySelectorAll("[data-tv-wochenziel-person]").length,
    leer: document.querySelectorAll("[data-tv-wochenziel-leer]").length,
    overflowY: document.documentElement.scrollHeight > window.innerHeight + 1,
  }));
  report.push({ name: "tv-ziele", ...ziele });
  await shot(tv, "tv-ziele-1280x720");

  await tv.goto(`${base}/tv/einkauf`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tv-einkauf]", { timeout: 15000 });
  await tv.waitForTimeout(600);
  await shot(tv, "tv-einkauf-1280x720");

  // Live-Messung: am Handy ersten offenen Eintrag abhaken, Zeit bis zur Anzeige am TV.
  const handy2 = await handyCtx.newPage();
  await handy2.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded" });
  await handy2.waitForSelector(".shopnow__row button", { timeout: 8000 }).catch(() => {});
  await handy2.waitForTimeout(500);
  const vorher = await tv.evaluate(() => ({
    stempel: document.querySelector("[data-tv-einkauf]")?.getAttribute("data-tv-einkauf-stand") ?? null,
    erledigt: Array.from(document.querySelectorAll("[data-tv-einkauf-zeile]")).map((el) => ({
      text: el.textContent?.trim() ?? "",
      done: el.getAttribute("data-tv-einkauf-erledigt"),
    })),
  }));
  const offene = handy2.locator(".shopnow__row:not(.is-done) button").first();
  const hatZeile = (await offene.count()) > 0;
  let liveMs = null;
  if (hatZeile) {
    const name = ((await handy2.locator(".shopnow__row:not(.is-done) .shopnow__name").first().textContent()) ?? "").trim();
    const t0 = Date.now();
    await offene.click({ force: true });
    await tv
      .waitForFunction(
        (n) => {
          for (const el of Array.from(document.querySelectorAll("[data-tv-einkauf-zeile]"))) {
            if ((el.textContent ?? "").includes(n) && el.getAttribute("data-tv-einkauf-erledigt") === "true") return true;
          }
          return false;
        },
        name,
        { timeout: 8000, polling: 50 },
      )
      .then(() => {
        liveMs = Date.now() - t0;
      })
      .catch(() => {
        liveMs = -1;
      });
    report.push({ name: "einkauf-live", name, ms: liveMs });
    if (liveMs < 0 || liveMs > 2000) problems.push(`einkauf-live: ${name} erschien nach ${liveMs} ms am TV`);
    await tv.waitForTimeout(300);
    await shot(tv, "tv-einkauf-nach-abhaken-1280x720");
  } else {
    report.push({ name: "einkauf-live", name: null, ms: null, grund: "keine offene Zeile" });
  }
  report.push({ name: "einkauf-vorher", anzahl: vorher.erledigt.length });
  await handy2.close();

  await tv.goto(`${base}/tv`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvh-root]", { timeout: 15000 });
  await tv.waitForSelector("[data-begr]", { timeout: 5000 }).catch(() => {});
  await tv.locator('[data-begr-geraet="tv"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  await tv.waitForTimeout(900);
  const tvStart = await tv.evaluate(() => ({
    ansage: document.querySelector("[data-tvh-ansage]")?.textContent?.trim() ?? null,
    urlaub: document.querySelector("[data-tvh-urlaub]")?.textContent?.trim() ?? null,
    spielabend: document.body.textContent?.includes("Spieleabend") ?? false,
  }));
  report.push({ name: "tv-start", ...tvStart });
  await shot(tv, "tv-start-1280x720");
  await tvCtx.close();
  await handyCtx.close();
} finally {
  await browser.close();
  await cleanup();
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify({ report, problems }, null, 2));
console.log(JSON.stringify({ report, problems }, null, 2));
if (problems.length > 0) {
  console.error(`\n${problems.length} ÜBERLAUF/PROBLEM:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("\nW5 Sichtprüfung: keine Überläufe.");
