// Runde BC: Testpartie mit allen fünf Bühnen am TV und an zwei Handys.
import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});
fs.mkdirSync("screenshots/runde-be", { recursive: true });
const errs = { nico: [], selina: [], tv: [] };
const mk = async (f, vp, key) => {
  const c = await b.newContext({ storageState: f, viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const p = await c.newPage();
  p.on("console", (m) => {
    if (m.type() === "error" && !/navigator.vibrate|AudioContext|webpack-hmr/.test(m.text())) errs[key].push(m.text().slice(0, 140));
  });
  p.on("pageerror", (e) => errs[key].push(String(e).slice(0, 140)));
  return p;
};
const nico = await mk("tmp/ba-a.json", { width: 390, height: 844 }, "nico");
const selina = await mk("tmp/ba-b.json", { width: 390, height: 844 }, "selina");
const tv = await mk(null, { width: 1920, height: 1080 }, "tv");

await nico.goto(`${B}/familieparty/spiel`, { waitUntil: "domcontentloaded", timeout: 60000 });
await nico.waitForTimeout(4000);
await nico.getByRole("button", { name: /Partie starten/ }).first().evaluate((e) => e.click());
await nico.waitForTimeout(500);
await nico.getByRole("button", { name: "15 Min." }).evaluate((e) => e.click());
await nico.getByRole("button", { name: "2", exact: true }).evaluate((e) => e.click());
await nico.getByRole("button", { name: /Weiter zu den Charakteren/ }).evaluate((e) => e.click());
await nico.waitForTimeout(500);
await nico.getByRole("button", { name: /Raum öffnen/ }).evaluate((e) => e.click());
await nico.waitForTimeout(1500);
const code = (nico.url().match(/code=(\d+)/) || [])[1];
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await tv.waitForTimeout(4000);
await selina.goto(`${B}/bereich/spiele?code=${code}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await selina.waitForTimeout(3000);
await selina.locator("input[name=code]").first().fill(code);
await selina.getByRole("button", { name: /Beitreten/ }).first().evaluate((e) => e.click());
await selina.waitForTimeout(1500);
const host = await b.newContext({ viewport: { width: 900, height: 900 } });
const hostPage = await host.newPage();
await hostPage.goto(`${B}/familieparty/spiel?code=${code}`, { waitUntil: "domcontentloaded", timeout: 60000 });
await hostPage.waitForTimeout(3000);
const start = hostPage.getByRole("button", { name: /Partie starten|Spiel starten|Losgeht/ }).first();
if (await start.count()) await start.evaluate((e) => e.click()).catch(() => {});
await hostPage.waitForTimeout(1200);

const result = { code, steps: [], padNext: [], tvMin: [], clash: [] };

// 1a: "Weiter" am Feld messen.
for (let versuch = 0; versuch < 3; versuch += 1) {
  const roll = nico.locator(".fp-pad__roll-button").first();
  if (await roll.count()) await roll.evaluate((e) => e.click()).catch(() => {});
  await nico.waitForTimeout(2600);
  const nextBtn = nico.locator("[class*=fp-pad__next] button").first();
  if (await nextBtn.count()) {
    const box = await nextBtn.boundingBox();
    const chrome = await nico.evaluate(() => {
      const bar = [...document.querySelectorAll("[class*=chrome]")].map((n) => n.getBoundingClientRect()).filter((r) => r.height > 0);
      return bar.length ? Math.min(...bar.map((r) => Math.round(r.top))) : null;
    });
    result.padNext.push({ y: Math.round(box.y), h: Math.round(box.height), bottom: Math.round(box.y + box.height), chromeTop: chrome, gap: chrome ? chrome - Math.round(box.y + box.height) : null });
    await nico.screenshot({ path: "screenshots/runde-be/handy-weiter-feld.png" });
    break;
  }
  await nico.waitForTimeout(1500);
}

const ids = ["schleusenwaerter","glockentakt","basstakt","blitzduell","blindstopp","spurfolge","gleichklang","halteband","signalwechsel","saatkorb"];
const measureTv = () =>
  tv.evaluate(() => {
    const nodes = [...document.querySelectorAll("[data-view] *, .fp-game *")].filter((n) => {
      const t = (n.textContent ?? "").trim();
      return t.length > 0 && n.children.length === 0;
    });
    let min = 999;
    for (const n of nodes) {
      const v = parseFloat(getComputedStyle(n).fontSize);
      if (v && v < min) min = v;
    }
    const stage = document.querySelector('[class*="stage_"]');
    const sr = stage?.getBoundingClientRect();
    let deep = 0;
    if (stage && sr) for (const n of stage.querySelectorAll("*")) {
      const r = n.getBoundingClientRect();
      if (r.height > 0) deep = Math.max(deep, Math.round(r.bottom - sr.bottom));
    }
    return { min, deep, title: document.querySelector(".fp-game h2")?.textContent ?? null };
  });

for (let i = 0; i < ids.length; i += 1) {
  const id = ids[i];
  const t0 = Date.now();
  let title = null;
  for (let versuch = 0; versuch < 3 && title !== null ? false : versuch < 3; versuch += 1) {
    const drv = await b.newContext({ viewport: { width: 800, height: 600 } });
    const dp = await drv.newPage();
    await dp.goto(`${B}/dev/familieparty?code=${code}&a=minigame&spiel=${id}`, { waitUntil: "domcontentloaded" });
    await dp.waitForTimeout(1200);
    await drv.close();
    await tv.waitForTimeout(3000);
    const probe = await tv.locator(".fp-game h2").first().textContent().catch(() => null);
    title = probe ?? null;
    if (title) break;
  }
  await tv.waitForTimeout(7600);
  const m = await measureTv();
  await tv.screenshot({ path: `screenshots/runde-be/tv-${id}-aufgabe.png` });
  await nico.screenshot({ path: `screenshots/runde-be/handy-${id}-aufgabe.png` });
  await selina.screenshot({ path: `screenshots/runde-be/handy2-${id}-aufgabe.png` });
  const pad = await nico.evaluate(() => {
    const btns = [...document.querySelectorAll("[class*=fp-pad] button")].map((n) => (n.textContent ?? "").trim());
    const frame = document.querySelector("[class*=rahmen]");
    const nodes = [...document.querySelectorAll("[data-phase] *, [class*=fp-pad__task] *")].filter((n) => (n.textContent ?? "").trim() && n.children.length === 0);
    let min = 999, max = 0;
    for (const n of nodes) { const v = parseFloat(getComputedStyle(n).fontSize); if (v) { min = Math.min(min, v); max = Math.max(max, v); } }
    const bt = [...document.querySelectorAll("button")].filter((n) => n.getBoundingClientRect().height > 0);
    const minBtn = bt.length ? Math.round(Math.min(...bt.map((n) => n.getBoundingClientRect().height))) : null;
    const lowest = bt.length ? Math.round(Math.max(...bt.map((n) => n.getBoundingClientRect().bottom))) : null;
    return { buttons: btns.slice(0, 8), padMinText: min, padMaxText: max, minBtnH: minBtn, lowestBottom: lowest, frameH: frame ? Math.round(frame.getBoundingClientRect().height) : null, pageScroll: document.documentElement.scrollHeight > innerHeight + 2, title: document.querySelector("[data-phase] h2, .fp-pad__minigame h2")?.textContent ?? null };
  });
  for (let k = 0; k < 12; k += 1) {
    const btns = nico.locator("[class*=fp-pad] button").filter({ hasNotText: /Menü|Ton|Bewegung|Vollbild|Kaufen/ });
    const c = await btns.count();
    if (!c) break;
    await btns.nth(k % c).evaluate((e) => e.click()).catch(() => {});
    await nico.waitForTimeout(800);
    await selina.locator("[class*=fp-pad] button").filter({ hasNotText: /Menü|Ton|Bewegung|Vollbild|Kaufen/ }).first().evaluate((e) => e.click()).catch(() => {});
  }
  await tv.waitForTimeout(3000);
  const after = await measureTv();
  await tv.screenshot({ path: `screenshots/runde-be/tv-${id}-ergebnis.png` });
  await nico.screenshot({ path: `screenshots/runde-be/handy-${id}-ergebnis.png` });
  result.steps.push({ id, ms: Date.now() - t0, forcedTitle: title, tvMinBefore: m.min, tvTitle: m.title, stageOverflow: m.deep, pad, tvAfter: after.title, tvMinAfter: after.min });
  console.log(id, JSON.stringify(result.steps.at(-1)));
}

result.errs = errs;
fs.writeFileSync("/tmp/be-full.json", JSON.stringify(result, null, 2));
console.log("PADNEXT", JSON.stringify(result.padNext));
await b.close();
