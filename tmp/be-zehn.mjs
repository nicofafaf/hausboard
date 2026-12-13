// Runde BE: alle zehn Spiele am TV und an zwei Handys durchspielen.
import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
fs.mkdirSync("screenshots/runde-be", { recursive: true });
const errs = { a: [], b: [], tv: [] };
const mk = async (vp, key) => {
  const c = await b.newContext({ viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/navigator.vibrate|AudioContext|webpack-hmr/.test(m.text())) errs[key].push(m.text().slice(0, 140)); });
  p.on("pageerror", (e) => errs[key].push(String(e).slice(0, 140)));
  return p;
};
const tv = await mk({ width: 1920, height: 1080 }, "tv");
const pa = await mk({ width: 390, height: 844 }, "a");
const pb = await mk({ width: 390, height: 844 }, "b");
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1200);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(2500);
const ids = ["schleusenwaerter","glockentakt","basstakt","blitzduell","blindstopp","spurfolge","gleichklang","halteband","signalwechsel","saatkorb"];
const out = [];
for (const id of ids) {
  const drv = await b.newPage();
  await drv.goto(`${B}/dev/familieparty?code=${code}&a=minigame&spiel=${id}`, { waitUntil: "domcontentloaded" });
  await drv.waitForTimeout(1200);
  await drv.close();
  await tv.waitForTimeout(10500);
  const m = await tv.evaluate(() => {
    const nodes = [...document.querySelectorAll("[data-view] *")].filter((n) => (n.textContent ?? "").trim() && n.children.length === 0);
    let min = 999, max = 0;
    for (const n of nodes) { const v = parseFloat(getComputedStyle(n).fontSize); if (v) { min = Math.min(min, v); max = Math.max(max, v); } }
    const panel = document.querySelector(".fp-game")?.getBoundingClientRect();
    const stage = document.querySelector('[class*="stage_"]')?.getBoundingClientRect();
    let cut = 0;
    for (const n of document.querySelectorAll('[class*="stage_"] *, .fp-game__head *, .fp-game__meta')) {
      const r = n.getBoundingClientRect();
      if (r.height > 0 && panel) cut = Math.max(cut, Math.round(r.bottom - panel.bottom));
    }
    return { min, max, cut, title: document.querySelector(".fp-game h2")?.textContent ?? null, meta: document.querySelector(".fp-game__meta")?.textContent ?? null, stageH: stage && Math.round(stage.height), panelH: panel && Math.round(panel.height) };
  });
  await tv.screenshot({ path: `screenshots/runde-be/tv-${id}.png` });
  await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
  await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
  await pa.waitForTimeout(2200);
  await pa.screenshot({ path: `screenshots/runde-be/handy-${id}.png` });
  await pb.screenshot({ path: `screenshots/runde-be/handy2-${id}.png` });
  const pad = await pa.evaluate(() => {
    const frame = document.querySelector('[class*="rahmen"]');
    const fr = frame?.getBoundingClientRect();
    const nodes = [...document.querySelectorAll('[class*="rahmen"] *')].filter((n) => (n.textContent ?? "").trim() && n.children.length === 0);
    let min = 999, max = 0;
    for (const n of nodes) { const v = parseFloat(getComputedStyle(n).fontSize); if (v) { min = Math.min(min, v); max = Math.max(max, v); } }
    const btns = [...document.querySelectorAll('[class*="rahmen"] button')].filter((n) => n.getBoundingClientRect().height > 0);
    return {
      frame: fr && { top: Math.round(fr.top), bottom: Math.round(fr.bottom), h: Math.round(fr.height) },
      min, max,
      minBtn: btns.length ? Math.round(Math.min(...btns.map((n) => n.getBoundingClientRect().height))) : null,
      lowest: btns.length ? Math.round(Math.max(...btns.map((n) => n.getBoundingClientRect().bottom))) : null,
    };
  });
  for (let k = 0; k < 12; k += 1) {
    const btns = pa.locator("[data-phase] button").filter({ hasNotText: /Menü|Ton|Bewegung|Vollbild|Kaufen/ });
    if (!(await btns.count())) break;
    await btns.nth(k % (await btns.count())).evaluate((e) => e.click()).catch(() => {});
    await pa.waitForTimeout(700);
    await pb.locator("[data-phase] button").filter({ hasNotText: /Menü|Ton|Bewegung|Vollbild|Kaufen/ }).first().evaluate((e) => e.click()).catch(() => {});
  }
  await tv.waitForTimeout(2500);
  await tv.screenshot({ path: `screenshots/runde-be/tv-${id}-ergebnis.png` });
  await pa.screenshot({ path: `screenshots/runde-be/handy-${id}-ergebnis.png` });
  out.push({ id, ...m, pad });
  console.log(id, JSON.stringify({ tvMin: m.min, cut: m.cut, title: m.title, frameH: pad.frame?.h, padMin: pad.min, minBtn: pad.minBtn, lowest: pad.lowest }));
}
fs.writeFileSync("/tmp/be-zehn.json", JSON.stringify({ code, out, errs }, null, 2));
console.log("ERRS", JSON.stringify(errs));
await b.close();
