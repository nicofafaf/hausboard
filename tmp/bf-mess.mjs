// Runde BF: sechs Übergänge am TV messen und abbilden.
import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
fs.mkdirSync("screenshots/runde-bf", { recursive: true });
const errs = [];
const mk = async (vp) => {
  const c = await b.newContext({ viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/navigator.vibrate|AudioContext|webpack-hmr/.test(m.text())) errs.push(m.text().slice(0, 140)); });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 140)));
  return p;
};
const tv = await mk({ width: 1920, height: 1080 });
const pa = await mk({ width: 390, height: 844 });
const pb = await mk({ width: 390, height: 844 });
const raum = async (dauer) => {
  await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=${dauer}`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(1200);
  const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
  await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
  await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
  await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
  await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(2500);
  return code;
};
const aktion = async (code, a) => {
  const p = await b.newPage();
  await p.goto(`${B}/dev/familieparty?code=${code}&a=${a}`, { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(900);
  await p.close();
};
const messungen = async () => tv.evaluate(() => (globalThis.__bf ?? []).slice());
const out = { zug: [], runde: null, start: null, letzte: null, errs };

const code = await raum(20);
for (let i = 0; i < 2; i += 1) {
  await tv.evaluate(() => { globalThis.__bf = []; });
  await aktion(code, "roll");
  await tv.waitForTimeout(400);
  await tv.screenshot({ path: `screenshots/runde-bf/tv-wurf-start.png` });
  await tv.waitForTimeout(700);
  await tv.screenshot({ path: `screenshots/runde-bf/tv-wurf-mitte.png` });
  await tv.waitForTimeout(2200);
  await tv.screenshot({ path: `screenshots/runde-bf/tv-wurf-ende.png` });
  const m = await messungen();
  out.zug.push({ runde: i + 1, messungen: m });
  console.log("zug", i + 1, JSON.stringify(m));
}
// Rundenwechsel: der Übergang läuft 2 s.
await tv.evaluate(() => { globalThis.__bf = []; });
await aktion(code, "runde");
await tv.waitForTimeout(900);
await tv.screenshot({ path: `screenshots/runde-bf/tv-runde-mitte.png` });
await tv.waitForTimeout(2600);
const r = await messungen();
out.runde = r.find((e) => e.name === "runde") ?? null;
console.log("runde", JSON.stringify(out.runde));

// Minispiel-Start
await tv.evaluate(() => { globalThis.__bf = []; });
await aktion(code, "minigame&wahl=1");
await tv.waitForTimeout(2500);
await tv.screenshot({ path: `screenshots/runde-bf/tv-start-auswahl.png` });
await tv.waitForTimeout(9000);
await tv.screenshot({ path: `screenshots/runde-be/../runde-bf/tv-start-mitte.png` });
await tv.waitForTimeout(9000);
await tv.screenshot({ path: `screenshots/runde-bf/tv-start-ende.png` });
const s = await messungen();
out.start = s.find((e) => e.name === "minispiel-start") ?? null;
console.log("start", JSON.stringify(out.start));

// Letzte Runde: kurze Partie, Runde 1 von 1
const code2 = await raum(20);
await aktion(code2, "letzte");
await tv.waitForTimeout(1800);
await tv.screenshot({ path: `screenshots/runde-bf/tv-letzte-start.png` });
const letzte = await tv.evaluate(() => ({
  badge: document.querySelector(".fp-badge--letzte")?.textContent ?? null,
  attr: document.querySelector("main")?.getAttribute("data-letzte-runde") ?? null,
  title: document.querySelector(".fp-tv__title")?.textContent ?? null,
}));
out.letzte = letzte;
console.log("letzte", JSON.stringify(letzte));
await aktion(code2, "auszeichnung");
await tv.waitForTimeout(700);
await tv.screenshot({ path: `screenshots/runde-bf/tv-sieg-mitte.png` });
await tv.waitForTimeout(1600);
await tv.screenshot({ path: `screenshots/runde-bf/tv-sieg-ende.png` });
out.errs = errs;
fs.writeFileSync("/tmp/bf-mess.json", JSON.stringify(out, null, 2));
console.log("ERRS", JSON.stringify(errs));
await b.close();
