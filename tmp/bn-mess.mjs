import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const TOKEN = process.env.ADA;
const OUT = "screenshots/runde-bn";
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const errs = [];
const mk = async (w, h) => {
  const c = await b.newContext({ viewport: { width: w, height: h } });
  await c.addCookies([{ name: "hausboard_session", value: TOKEN, domain: "127.0.0.1", path: "/" }]);
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
  return p;
};
const messen = (p) =>
  p.evaluate(() => {
    const all = Array.from(document.querySelectorAll(".tvu *")).filter((el) => el.children.length === 0);
    let min = 999, klein = "";
    for (const el of all) {
      if (!el.textContent?.trim()) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size && size < min) { min = size; klein = `${el.className || el.tagName}: ${el.textContent.trim().slice(0, 30)}`; }
    }
    return {
      minFont: min,
      klein,
      scroll: document.documentElement.scrollHeight > window.innerHeight + 1 || document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollH: document.documentElement.scrollHeight,
      winH: window.innerHeight,
      clipped: Array.from(document.querySelectorAll(".tvu *")).filter((el) => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflow !== "visible").length,
    };
  });

const tv = await mk(1920, 1080);
await tv.goto(`${B}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(800);
const gross = await messen(tv);
await tv.screenshot({ path: `${OUT}/uebersicht-1920.png` });
const kleinFenster = await (async () => {
  await tv.setViewportSize({ width: 1280, height: 720 });
  await tv.waitForTimeout(600);
  const m = await messen(tv);
  await tv.screenshot({ path: `${OUT}/uebersicht-1280.png` });
  return m;
})();

const kacheln = ["essen", "haushalt", "muell", "spiele", "uhr"];
const kachelwerte = [];
for (const k of kacheln) {
  await tv.evaluate(async (name) => {
    await fetch("/api/tv/uebersicht", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kachel: name }) });
  }, k);
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await tv.waitForTimeout(700);
  await tv.screenshot({ path: `${OUT}/kachel-${k}.png` });
  kachelwerte.push({ kachel: k, ...(await messen(tv)) });
}
await tv.evaluate(async () => {
  await fetch("/api/tv/uebersicht", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kachel: null }) });
});

// Handy: Startseite, TV-Gruppe antippen.
const handy = await mk(390, 844);
await handy.goto(`${B}/`, { waitUntil: "domcontentloaded" });
await handy.waitForTimeout(700);
await handy.screenshot({ path: `${OUT}/handy-start.png`, fullPage: false });
const knopf = handy.getByRole("button", { name: "Übersicht", exact: true }).first();
if (await knopf.count()) { await knopf.click(); await handy.waitForTimeout(500); await handy.screenshot({ path: `${OUT}/handy-uebersicht.png` }); }
const kachelKnopf = handy.getByRole("button", { name: "Essen", exact: true }).last();
if (await kachelKnopf.count()) { await kachelKnopf.click(); await handy.waitForTimeout(600); await handy.screenshot({ path: `${OUT}/handy-kachel.png` }); }
await tv.waitForTimeout(600);
await tv.screenshot({ path: `${OUT}/tv-nach-handy.png` });

console.log(JSON.stringify({ gross, kleinFenster, kachelwerte, errs }, null, 1));
await b.close();
