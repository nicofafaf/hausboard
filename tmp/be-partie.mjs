// Runde BE: echte Partie (Testraum über den Entwicklungszugang), drei Runden
// mit 1-aus-3-Auswahl, TV 1920x1080 und zwei Handys 390x844.
import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
fs.mkdirSync("screenshots/runde-be", { recursive: true });
const errs = { a: [], b: [], tv: [] };
const mk = async (vp, key, me) => {
  const c = await b.newContext({ viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/navigator.vibrate|AudioContext|webpack-hmr/.test(m.text())) errs[key].push(m.text().slice(0, 140)); });
  p.on("pageerror", (e) => errs[key].push(String(e).slice(0, 140)));
  return p;
};
const tv = await mk({ width: 1920, height: 1080 }, "tv", null);
const pa = await mk({ width: 390, height: 844 }, "a", "p:ada");
const pb = await mk({ width: 390, height: 844 }, "b", "p:bo");
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1500);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
console.log("code", code);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(3000);

const wahlLesen = async () => {
  const page = await b.newPage();
  await page.goto(`${B}/dev/familieparty?code=${code}&only=wahl`, { waitUntil: "domcontentloaded" });
  const text = await page.locator("#wahl").first().textContent();
  await page.close();
  return JSON.parse(text);
};

const runden = [];
for (let runde = 1; runde <= 3; runde += 1) {
  const drv = await b.newPage();
  await drv.goto(`${B}/dev/familieparty?code=${code}&a=minigame&wahl=1`, { waitUntil: "domcontentloaded" });
  await drv.waitForTimeout(1200);
  await drv.close();
  await tv.waitForTimeout(2500);
  const auswahl = await wahlLesen();
  await tv.screenshot({ path: `screenshots/runde-be/tv-r${runde}-auswahl.png` });
  await pa.screenshot({ path: `screenshots/runde-be/handy-r${runde}-auswahl.png` });
  await tv.waitForTimeout(8500);
  const gewaehlt = await wahlLesen();
  // Auf die Aufgabe warten: Status "lauf" mit abgelaufenem Countdown.
  let gestartet = 0;
  for (let i = 0; i < 40; i += 1) {
    await tv.waitForTimeout(1000);
    const s = await wahlLesen();
    if (s.status === "lauf") { gestartet = Date.now(); break; }
  }
  await tv.waitForTimeout(1500);
  await tv.screenshot({ path: `screenshots/runde-be/tv-r${runde}-spiel.png` });
  await pa.screenshot({ path: `screenshots/runde-be/handy-r${runde}-spiel.png` });
  await pb.screenshot({ path: `screenshots/runde-be/handy2-r${runde}-spiel.png` });
  const titelTV = await tv.locator(".fp-game h2").first().textContent().catch(() => null);
  for (let k = 0; k < 14; k += 1) {
    const btns = pa.locator("[data-phase] button").filter({ hasNotText: /Menü|Ton|Bewegung|Vollbild|Kaufen/ });
    if (!(await btns.count())) break;
    await btns.nth(k % (await btns.count())).evaluate((e) => e.click()).catch(() => {});
    await pa.waitForTimeout(700);
    await pb.locator("[data-phase] button").filter({ hasNotText: /Menü|Ton|Bewegung|Vollbild|Kaufen/ }).first().evaluate((e) => e.click()).catch(() => {});
  }
  let ende = 0;
  for (let i = 0; i < 40; i += 1) {
    await tv.waitForTimeout(1000);
    const s = await wahlLesen();
    if (s.status === "ergebnis") { ende = Date.now(); break; }
  }
  await tv.screenshot({ path: `screenshots/runde-be/tv-r${runde}-ergebnis.png` });
  await pa.screenshot({ path: `screenshots/runde-be/handy-r${runde}-ergebnis.png` });
  runden.push({
    runde,
    angebote: auswahl.choices.map((c) => ({ id: c.gameId, titel: c.title })),
    gewaehlt: gewaehlt.game,
    tvTitel: titelTV,
    dauerS: gestartet && ende ? Math.round((ende - gestartet) / 1000) : null,
  });
  console.log(JSON.stringify(runden.at(-1)));
}
fs.writeFileSync("/tmp/be-partie.json", JSON.stringify({ code, runden, errs }, null, 2));
console.log("ERRS", JSON.stringify(errs));
await b.close();
