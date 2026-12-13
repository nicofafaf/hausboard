// Runde BE: echte Partie, drei Runden, je eine 1-aus-3-Auswahl mitschneiden.
import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
fs.mkdirSync("screenshots/runde-be", { recursive: true });
const mk = async (f, vp, key, errs) => {
  const c = await b.newContext({ storageState: f, viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/navigator.vibrate|AudioContext|webpack-hmr/.test(m.text())) errs[key].push(m.text().slice(0, 140)); });
  p.on("pageerror", (e) => errs[key].push(String(e).slice(0, 140)));
  return p;
};
const errs = { nico: [], selina: [], tv: [] };
const nico = await mk("tmp/ba-a.json", { width: 390, height: 844 }, "nico", errs);
const selina = await mk("tmp/ba-b.json", { width: 390, height: 844 }, "selina", errs);
const tv = await mk(null, { width: 1920, height: 1080 }, "tv", errs);
await nico.goto(`${B}/familieparty/spiel`, { waitUntil: "domcontentloaded", timeout: 60000 });
await nico.waitForTimeout(4000);
await nico.getByRole("button", { name: /Partie starten/ }).first().evaluate((e) => e.click());
await nico.waitForTimeout(600);
await nico.getByRole("button", { name: "15 Min." }).evaluate((e) => e.click());
await nico.getByRole("button", { name: "2", exact: true }).evaluate((e) => e.click());
await nico.getByRole("button", { name: /Weiter zu den Charakteren/ }).evaluate((e) => e.click());
await nico.waitForTimeout(600);
await nico.getByRole("button", { name: /Raum öffnen/ }).evaluate((e) => e.click());
await nico.waitForTimeout(1800);
let code = (nico.url().match(/code=(\d+)/) || [])[1];
if (!code) code = await nico.evaluate(() => (document.body.innerText.match(/\b\d{6}\b/) || [])[0]);
console.log("code", code);
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await selina.goto(`${B}/bereich/spiele?code=${code}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await selina.waitForTimeout(2500);
await selina.locator("input[name=code]").first().fill(code);
await selina.getByRole("button", { name: /Beitreten/ }).first().evaluate((e) => e.click());
await selina.waitForTimeout(2000);
const host = await b.newContext({ viewport: { width: 900, height: 900 } });
const hp = await host.newPage();
await hp.goto(`${B}/familieparty/spiel?code=${code}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await hp.waitForTimeout(3000);
const start = hp.getByRole("button", { name: /Partie starten|Spiel starten|Losgeht/ }).first();
if (await start.count()) await start.evaluate((e) => e.click()).catch(() => {});
await hp.waitForTimeout(1500);

const wahlLesen = async () => {
  const page = await b.newPage();
  await page.goto(`${B}/dev/familieparty?code=${code}&only=wahl`, { waitUntil: "domcontentloaded", timeout: 60000 });
  const text = await page.locator("#wahl").first().textContent();
  await page.close();
  return JSON.parse(text);
};

const runden = [];
for (let runde = 1; runde <= 3; runde += 1) {
  const drv = await b.newContext({ viewport: { width: 800, height: 600 } });
  const dp = await drv.newPage();
  await dp.goto(`${B}/dev/familieparty?code=${code}&a=minigame&wahl=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await dp.waitForTimeout(1500);
  await drv.close();
  await tv.waitForTimeout(2500);
  const auswahl = await wahlLesen();
  await tv.screenshot({ path: `screenshots/runde-be/tv-r${runde}-auswahl.png` });
  await nico.screenshot({ path: `screenshots/runde-be/handy-r${runde}-auswahl.png` });
  await tv.waitForTimeout(9000); // Timeout nimmt Karte 1
  const gewaehlt = await wahlLesen();
  await tv.waitForTimeout(24000); // Übungsangebot, Wetten, Countdown
  await tv.screenshot({ path: `screenshots/runde-be/tv-r${runde}-${gewaehlt.game ?? "spiel"}.png` });
  await nico.screenshot({ path: `screenshots/runde-be/handy-r${runde}-${gewaehlt.game ?? "spiel"}.png` });
  for (let k = 0; k < 12; k += 1) {
    const btns = nico.locator("[class*=fp-pad] button").filter({ hasNotText: /Menü|Ton|Bewegung|Vollbild|Kaufen/ });
    if (!(await btns.count())) break;
    await btns.nth(k % (await btns.count())).evaluate((e) => e.click()).catch(() => {});
    await nico.waitForTimeout(800);
    await selina.locator("[class*=fp-pad] button").filter({ hasNotText: /Menü|Ton|Bewegung|Vollbild|Kaufen/ }).first().evaluate((e) => e.click()).catch(() => {});
  }
  await tv.waitForTimeout(2500);
  await tv.screenshot({ path: `screenshots/runde-be/tv-r${runde}-ergebnis.png` });
  const ergebnis = await wahlLesen();
  runden.push({ runde, angebote: auswahl.choices.map((c) => ({ id: c.gameId, titel: c.title })), gewaehlt: gewaehlt.game, status: ergebnis.status, code });
  console.log(JSON.stringify(runden.at(-1)));
}
fs.writeFileSync("/tmp/be-wahl.json", JSON.stringify({ code, runden, errs }, null, 2));
console.log("ERRS", JSON.stringify(errs));
await b.close();
