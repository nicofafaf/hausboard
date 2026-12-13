import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
mkdirSync("screenshots/runde-au", { recursive: true });
const BASE = process.env.BASE || "http://127.0.0.1:3008";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const mk = async () => {
  const c = await browser.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await c.route("**/*", (r) => r.continue({ headers: { ...r.request().headers(), "cache-control": "no-cache" } }));
  return c;
};
for (const path of ["/", "/haus", "/abend", "/essen", "/verlauf"]) {
  const c = await mk();
  const page = await c.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 60)); });
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const d = await page.evaluate(() => {
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    const taps = [...document.querySelectorAll("a, button, [role=button], input, select, textarea")].filter(vis).map((el) => { const r = el.getBoundingClientRect(); return { t: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 22), w: Math.round(r.width), h: Math.round(r.height) }; });
    const small = taps.filter((x) => x.w < 44 || x.h < 44);
    const fonts = [...document.querySelectorAll("*")].filter(vis).filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => ({ f: parseFloat(getComputedStyle(el).fontSize), t: el.textContent.trim().slice(0, 22) }));
    fonts.sort((a, b) => a.f - b.f);
    const cut = [...document.querySelectorAll("*")].filter(vis).filter((el) => el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== "visible").length;
    return { scrollW: document.scrollingElement.scrollWidth, innerW: innerWidth, scrollH: document.scrollingElement.scrollHeight, innerH: innerHeight, taps: taps.length, small: small.slice(0, 6), minFont: fonts[0]?.f ?? null, minText: fonts[0]?.t ?? null, cut, firstTap: taps[0]?.t ?? null, open: document.body.innerText.includes("Öffnen"), sentence: !!document.querySelector(".console__sentence"), railItems: document.querySelectorAll(".console__railitem").length, back: !!document.querySelector(".detail__back"), navItems: document.querySelectorAll(".bottomnav__item").length };
  });
  await page.screenshot({ path: `screenshots/runde-au/${path.replace(/\//g, "_") || "root"}-390.png` });
  await page.screenshot({ path: `screenshots/runde-au/${path.replace(/\//g, "_") || "root"}-390-full.png`, fullPage: true });
  console.log(JSON.stringify({ path, ...d, errors: errors.length }));
  await c.close();
}
// Wischtest
const c = await mk();
const page = await c.newPage();
const where = () => page.evaluate(() => location.pathname);
const drag = async (x1, x2, y) => {
  await page.mouse.move(x1, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x1 + ((x2 - x1) * i) / 8, y);
  await page.mouse.up();
  await page.waitForTimeout(900);
};
const res = {};
for (const start of ["/haus", "/abend", "/essen", "/verlauf"]) {
  await page.goto(BASE + start, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const left = [await where()];
  for (let i = 0; i < 3; i++) { await drag(330, 60, 60); left.push(await where()); }
  await page.goto(BASE + start, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const right = [await where()];
  for (let i = 0; i < 3; i++) { await drag(60, 330, 60); right.push(await where()); }
  res[start] = { left, right };
}
// senkrecht auf /essen: darf nicht wechseln
await page.goto(BASE + "/essen", { waitUntil: "networkidle" });
await page.waitForTimeout(500);
const v0 = await where();
await page.mouse.move(195, 700); await page.mouse.down(); await page.mouse.move(195, 260); await page.mouse.up();
await page.waitForTimeout(900);
const v1 = await where();
// kurzer Wisch 30 px: darf nicht wechseln
const s0 = await where();
await drag(200, 170, 400);
const s1 = await where();
// Geste im Streifen: Streifen scrollt, Seite bleibt
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.waitForTimeout(500);
const strip0 = await where();
await page.evaluate(() => {
  const card = document.querySelector(".strip__track a");
  if (!card) return;
  const r = card.getBoundingClientRect();
  const opts = (x, y) => ({ bubbles: true, pointerType: "touch", pointerId: 7, clientX: x, clientY: y, isPrimary: true });
  card.dispatchEvent(new PointerEvent("pointerdown", opts(r.x + 20, r.y + 20)));
  card.dispatchEvent(new PointerEvent("pointerup", opts(r.x - 200, r.y + 20)));
});
await page.waitForTimeout(900);
const strip1 = await where();
console.log(JSON.stringify({ res, vertical: [v0, v1], short: [s0, s1], strip: [strip0, strip1] }));
await page.screenshot({ path: "screenshots/runde-au/root-nach-wisch.png" });
await c.close();
await browser.close();
