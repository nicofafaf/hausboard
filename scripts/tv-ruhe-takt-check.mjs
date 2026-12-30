#!/usr/bin/env node
/**
 * Ruhe-Takt der W2-Dia-Show am TV: automatischer Wechsel alle 12 s, Pause bei
 * Berührung für 10 Minuten und danach weiter an derselben Folie. Die Zeit wird
 * im Browser vorgestellt (Playwright-Uhr), damit der Lauf Sekunden statt
 * Minuten dauert.
 *
 *  - Ohne Eingabe: nach 11,9 s steht die Folie noch, nach 12,1 s ist sie weiter.
 *  - Kein Hinweistext („Wechselt alle 45 Sekunden“ ist entfernt).
 *  - Eine Berührung (pointerdown) pausiert 10 Minuten: nach 9:59 steht die
 *    Folie noch, nach 10:00 läuft die Show an derselben Folie weiter; erst
 *    12 s später wechselt sie.
 *  - Über den ganzen Umlauf: alle sechs Folien kommen genau einmal, danach
 *    beginnt es wieder bei „Wer hat was“.
 *
 * Aufruf: node scripts/tv-ruhe-takt-check.mjs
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

const ORDER = ["wer-was", "was-kommt", "heute-im-haus", "gemeinsam", "ruhiges-bild", "uhr"];
const neueReihenfolgeOk = (folge) => {
  const start = ORDER.indexOf(folge[0]);
  return start >= 0 && folge.every((id, i) => ORDER[(start + i) % ORDER.length] === id);
};
const AUTO_MS = 12_000;
const PAUSE_MS = 600_000;
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: kit.states.TV_STATE,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
  await page.clock.install({ time: new Date("2026-12-30T10:00:00Z") });
  await page.goto(`${kit.base}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await sleep(250);
  const view = () => page.getAttribute("[data-tvh-root]", "data-tvh-view");
  const paused = () => page.getAttribute("[data-tvh-root]", "data-tvh-paused");
  const text = await page.locator("[data-tvh-root]").innerText();
  const hinweisDa = /45 Sekunden|Wechselt alle|Wischen|Tippe/i.test(text);

  // 1. 12 Sekunden: nach 10 s noch nicht, nach 12,4 s weiter.
  const start = await view();
  await page.clock.fastForward(10_000);
  await sleep(100);
  const bei119 = await view();
  await page.clock.fastForward(2_400);
  await sleep(120);
  const bei121 = await view();
  metrics.takt = { AUTO_MS, start, bei119, bei121, hinweisDa };
  check(
    "Wenn 12 Sekunden ohne Eingabe vergehen, dann wechselt /tv von selbst weiter (nach 10 s noch nicht, nach 12,4 s ja), und kein Hinweistext steht am TV.",
    start === "wer-was" && bei119 === "wer-was" && bei121 === "was-kommt" && !hinweisDa,
    metrics.takt,
  );

  // 2. Berührung pausiert 10 Minuten, danach weiter an derselben Folie.
  await sleep(100);
  const vorBeruehrung = await view();
  await page.mouse.click(640, 320); // Tipp auf die Bühne (nicht auf die Leiste)
  await sleep(200);
  const nachBeruehrung = await view();
  const pausiert = await paused();
  await page.clock.fastForward(PAUSE_MS - 10_000);
  await sleep(120);
  const nach959 = await view();
  const nochPausiert = await paused();
  await page.clock.fastForward(5_000);
  await sleep(150);
  const nachZehn = { view: await view(), paused: await paused() };
  await page.clock.fastForward(5_000);
  await sleep(150);
  const nach10min = { view: await view(), paused: await paused() };
  await page.clock.fastForward(9_000);
  await sleep(120);
  const elf99 = await view();
  await page.clock.fastForward(3_000);
  await sleep(150);
  const danach = await view();
  metrics.beruehrung = { vorBeruehrung, nachBeruehrung, pausiert, nach959, nochPausiert, nachZehn, nach10min, elf99, danach };
  check(
    "Wenn ich den TV berühre, dann pausiert die Show 10 Minuten: nach 9:59 steht die Folie noch, nach 10:00 läuft sie an derselben Folie weiter und wechselt erst 12 s später.",
    vorBeruehrung === bei121 &&
      nachBeruehrung === bei121 &&
      pausiert === "true" &&
      nach959 === bei121 &&
      nochPausiert === "true" &&
      nach10min.paused === "false" &&
      nach10min.view === bei121 &&
      elf99 === bei121 &&
      danach !== bei121,
    metrics.beruehrung,
  );

  // 3. Voller Umlauf: jede Folie genau einmal, danach wieder bei „Wer hat was“.
  const folge = [danach];
  for (let i = 0; i < 6; i += 1) {
    await page.clock.fastForward(AUTO_MS);
    await sleep(120);
    folge.push(await view());
  }
  const sechs = ["wer-was", "was-kommt", "heute-im-haus", "gemeinsam", "ruhiges-bild", "uhr"];
  const ersteSechs = folge.slice(0, 6);
  metrics.umlauf = { folge };
  check(
    "Wenn der Ruhe-Takt weiterläuft, dann kommt jede der sechs Folien genau einmal und nach einem vollen Umlauf steht /tv wieder auf derselben Folie.",
    ersteSechs.every((id) => sechs.includes(id)) &&
      new Set(ersteSechs).size === 6 &&
      neueReihenfolgeOk(ersteSechs) &&
      folge[6] === folge[0],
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
