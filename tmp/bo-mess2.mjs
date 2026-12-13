import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ viewport: { width: 1920, height: 1080 } });
await c.addCookies([{ name: "hausboard_session", value: process.env.ADA, domain: "127.0.0.1", path: "/" }]);
const p = await c.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(String(e).slice(0, 80)));
const mess = () => p.evaluate(() => {
  const alle = Array.from(document.querySelectorAll(".tvu, .tvu *"));
  const abschnitte = alle.filter((el) => {
    const st = getComputedStyle(el);
    const hidden = st.overflow === "hidden" || st.overflowY === "hidden" || st.overflowX === "hidden";
    return hidden && (el.scrollHeight - el.clientHeight > 4 || el.scrollWidth - el.clientWidth > 4);
  }).map((el) => `${el.className}: ${(el.textContent ?? "").trim().slice(0, 30)}`);
  const text = Array.from(document.querySelectorAll(".tvu *")).filter((el) => el.children.length === 0 && el.textContent?.trim());
  let min = 999;
  for (const el of text) { const s = parseFloat(getComputedStyle(el).fontSize); if (s && s < min) min = s; }
  return { minFont: min, scroll: document.documentElement.scrollHeight > innerHeight + 1, abgeschnitten: abschnitte.length, abschnitte };
});
await p.goto(`${B}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1200);
const a = await mess();
await p.screenshot({ path: "screenshots/runde-bo/uebersicht-1920.png" });
await p.setViewportSize({ width: 1280, height: 720 });
await p.waitForTimeout(700);
const d = await mess();
await p.screenshot({ path: "screenshots/runde-bo/uebersicht-1280.png" });
console.log(JSON.stringify({ gross: a, klein: d, errs }, null, 1));
await b.close();
