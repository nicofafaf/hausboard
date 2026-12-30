#!/usr/bin/env node
/**
 * Ruhe-Zustand am TV: automatischer Wechsel alle 45 s, pausiert bei Berührung
 * und läuft danach weiter. Die Zeit wird im Browser vorgestellt (Playwright-
 * Uhr), damit der Lauf Sekunden statt Minuten dauert.
 *
 *  - Ohne Eingabe: nach 44 s steht die Ansicht noch, nach 46 s ist sie weiter.
 *  - Der Hinweis in der Kopfzeile sagt „Wechselt alle 45 Sekunden“.
 *  - Eine Berührung (pointerdown) setzt den Timer zurück: 40 s nach der
 *    Berührung (also 70 s nach dem letzten Wechsel) steht die Ansicht noch;
 *    6 s später wechselt sie; danach läuft es weiter (nächster Wechsel nach
 *    weiteren 45 s).
 *  - Über den ganzen Umlauf: jede halbe Minute weiter, alle Ansichten kommen,
 *    nach einem vollen Umlauf beginnt es wieder bei „Heute“.
 *
 * Aufruf: node scripts/tv-ruhe-takt-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-ruhe-takt");
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const failures = [];
const metrics = {};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});

const AUTO_MS = 45_000;
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: kit.states.TV_STATE, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
  await page.clock.install({ time: new Date("2026-12-30T10:00:00Z") });
  await page.goto(`${kit.base}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await sleep(250);
  const view = () => page.getAttribute("[data-tvh-root]", "data-tvh-view");
  const hint = (await page.textContent("[data-tvh-hint]").catch(() => ""))?.trim();

  // 1. 45 Sekunden: nach 44 s noch nicht, nach 46 s weiter.
  const start = await view();
  await page.clock.fastForward(44_000);
  await sleep(150);
  const bei44 = await view();
  await page.clock.fastForward(2_000);
  await sleep(200);
  const bei46 = await view();
  metrics.takt = { AUTO_MS, start, bei44, bei46, hinweis: hint };
  check(
    "Wenn 45 Sekunden ohne Eingabe vergehen, dann wechselt /tv von selbst weiter (nach 44 s noch nicht, nach 46 s ja), und der Hinweis sagt „Wechselt alle 45 Sekunden“.",
    start === "heute" && bei44 === "heute" && bei46 !== "heute" && hint === "Wechselt alle 45 Sekunden",
    metrics.takt,
  );

  // 2. Berührung pausiert: Timer beginnt neu, danach läuft es weiter.
  //    Ausgangspunkt: bei46. 30 s warten (kein Wechsel), dann Berührung.
  await page.clock.fastForward(30_000);
  await sleep(150);
  const vorBeruehrung = await view();
  const box = await page.locator("[data-tvh-hint]").boundingBox();
  await page.mouse.click(box ? box.x + Math.min(20, box.width / 2) : 640, box ? box.y + box.height / 2 : 700);
  await sleep(200);
  const nachBeruehrung = await view();
  // 40 s nach der Berührung = 70 s nach dem letzten Wechsel: noch keine.
  await page.clock.fastForward(40_000);
  await sleep(150);
  const nach40 = await view();
  // 6 s später: 46 s nach der Berührung → Weiter.
  await page.clock.fastForward(6_000);
  await sleep(200);
  const nach46 = await view();
  // Und weiter: nach weiteren 45 s noch einer.
  await page.clock.fastForward(AUTO_MS);
  await sleep(200);
  const danach = await view();
  metrics.beruehrung = { vorBeruehrung, nachBeruehrung, nach40, nach46, danach };
  check(
    "Wenn ich den TV berühre, dann pausiert der automatische Wechsel: 40 s nach der Berührung (70 s nach dem letzten Wechsel) steht die Ansicht noch, 46 s danach wechselt sie, und weitere 45 s später wechselt sie wieder.",
    vorBeruehrung === bei46 &&
      nachBeruehrung === bei46 &&
      nach40 === bei46 &&
      nach46 !== bei46 &&
      danach !== nach46,
    metrics.beruehrung,
  );

  // 3. Voller Umlauf: jede halbe Minute weiter, alle Ansichten, zurück zu Heute.
  const folge = [nach46, danach];
  for (let i = 0; i < 6; i += 1) {
    await page.clock.fastForward(AUTO_MS);
    await sleep(200);
    folge.push(await view());
  }
  let umlauf = null;
  for (let n = 1; n <= folge.length; n += 1) {
    if (folge[n - 1] === start) {
      umlauf = folge.slice(0, n);
      break;
    }
  }
  const eindeutig = umlauf ? new Set(umlauf.slice(0, -1)).size === umlauf.length - 1 : false;
  metrics.umlauf = { folge, umlauf };
  check(
    "Wenn der Ruhe-Takt weiterläuft, dann kommt jede Ansicht genau einmal und nach einem vollen Umlauf steht /tv wieder auf „Heute“.",
    Boolean(umlauf) && umlauf.length >= 5 && eindeutig,
    metrics.umlauf,
  );

  check("Ruhe-Takt ohne Seitenfehler.", pageErrors.length === 0, { pageErrors });
  await page.screenshot({ path: path.join(OUT, "ruhe-takt-1280x720.png") });
  await context.close();
} catch (error) {
  check("Ruhe-Takt: Lauf ohne Abbruch.", false, { fehler: String(error?.stack ?? error).slice(0, 600) });
} finally {
  await browser?.close().catch(() => undefined);
  await kit.cleanup().catch(() => undefined);
}

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base: kit.base,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.writeFileSync(path.join("tmp", "tv-ruhe-takt-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
  process.exit(1);
}
