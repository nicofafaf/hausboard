import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const TOKEN = process.env.ADA;
const OUT = "screenshots/runde-bo";
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const errs = [];
const mk = async (w, h, touch = false) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  await c.addCookies([{ name: "hausboard_session", value: TOKEN, domain: "127.0.0.1", path: "/" }]);
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 100)); });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 100)));
  return p;
};

const messen = (p) =>
  p.evaluate(() => {
    const alle = Array.from(document.querySelectorAll(".tvu, .tvu *"));
    const abschnitte = alle
      .filter((el) => {
        const st = getComputedStyle(el);
        const hidden = st.overflow === "hidden" || st.overflowY === "hidden" || st.overflowX === "hidden";
        if (!hidden) return false;
        return el.scrollHeight - el.clientHeight > 4 || el.scrollWidth - el.clientWidth > 4;
      })
      .map((el) => ({ klasse: String(el.className).slice(0, 40), text: (el.textContent ?? "").trim().slice(0, 40) }));
    const text = Array.from(document.querySelectorAll(".tvu *")).filter((el) => el.children.length === 0 && el.textContent?.trim());
    let min = 999;
    for (const el of text) {
      const s = parseFloat(getComputedStyle(el).fontSize);
      if (s && s < min) min = s;
    }
    return {
      minFont: min,
      scroll: document.documentElement.scrollHeight > window.innerHeight + 1,
      abgeschnitten: abschnitte.length,
      abschnitte: abschnitte.slice(0, 8),
    };
  });

const tv = await mk(1920, 1080);
const handy = await mk(390, 844, true);
await tv.goto(`${B}/tv/buehne`, { waitUntil: "domcontentloaded" });
await handy.goto(`${B}/`, { waitUntil: "domcontentloaded" });
await handy.waitForTimeout(1500);

// 1) Messung bei beiden Größen.
await tv.setViewportSize({ width: 1920, height: 1080 });
await tv.goto(`${B}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(900);
const gross = await messen(tv);
await tv.screenshot({ path: `${OUT}/uebersicht-1920.png` });
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.waitForTimeout(700);
const klein = await messen(tv);
await tv.screenshot({ path: `${OUT}/uebersicht-1280.png` });

// 2) Handy: jeder Knopf echt antippen.
const gruppe = handy.locator('section[aria-label="Am TV zeigen"]');
const knoepfe = ["Übersicht", "Heute", "Essen", "Haushalt", "Spiele", "Pause"];
const schritte = [];
await tv.setViewportSize({ width: 1920, height: 1080 });
for (const name of knoepfe) {
  const knopf = gruppe.getByRole("button", { name, exact: true }).first();
  if (!(await knopf.count())) { schritte.push({ name, fehler: "Knopf fehlt" }); continue; }
  await knopf.tap();
  await handy.waitForTimeout(700);
  await handy.screenshot({ path: `${OUT}/handy-tap-${name.toLowerCase()}.png` });
  const zustand = await tv.evaluate(() => ({
    url: location.pathname,
    text: (document.querySelector("h1")?.textContent ?? document.querySelector(".tvb__kicker")?.textContent ?? "").trim().slice(0, 40),
  })).catch(() => ({ url: "?", text: "?" }));
  await tv.screenshot({ path: `${OUT}/tv-tap-${name.toLowerCase()}.png` });
  schritte.push({ name, ...zustand });
}

const kacheln = ["Essen", "Haushalt", "Müll", "Spiele", "Uhr", "Ganze Übersicht"];
for (const name of kacheln) {
  const knopf = gruppe.getByRole("button", { name, exact: true }).last();
  if (!(await knopf.count())) { schritte.push({ kachel: name, fehler: "Knopf fehlt" }); continue; }
  await knopf.tap();
  await handy.waitForTimeout(800);
  await handy.screenshot({ path: `${OUT}/handy-kachel-${name.toLowerCase().replace(/ /g, "-")}.png` });
  const zustand = await tv.evaluate(() => ({
    url: location.pathname,
    gross: document.querySelector("[data-kachel]")?.getAttribute("data-kachel") ?? null,
  })).catch(() => ({ url: "?", gross: null }));
  await tv.screenshot({ path: `${OUT}/tv-kachel-${name.toLowerCase().replace(/ /g, "-")}.png` });
  schritte.push({ kachel: name, ...zustand });
}

console.log(JSON.stringify({ gross, klein, schritte, errs: errs.slice(0, 5) }, null, 1));
await b.close();
