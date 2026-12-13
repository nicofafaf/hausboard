import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
mkdirSync("screenshots/runde-av", { recursive: true });
const BASE = process.env.BASE || "http://127.0.0.1:3008";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
for (const path of process.env.PAGES ? process.env.PAGES.split(",") : ["/", "/haus", "/abend", "/meine", "/woche", "/muell"]) {
  const c = await browser.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await c.route("**/*", (r) => r.continue({ headers: { ...r.request().headers(), "cache-control": "no-cache" } }));
  const page = await c.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 60)); });
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const d = await page.evaluate(() => {
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    const fonts = [...document.querySelectorAll("*")].filter(vis).filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => ({ f: parseFloat(getComputedStyle(el).fontSize), t: el.textContent.trim().slice(0, 30), cls: (el.className || "").toString().slice(0, 24) }));
    fonts.sort((a, b) => a.f - b.f);
    const long = [...document.querySelectorAll(".hausrow__title, .abendrow__title, .task__title, .strip__cardtitle")].filter(vis).filter((el) => (el.innerText || "").trim().length > 70);
    const taps = [...document.querySelectorAll("a, button, [role=button], input, select, textarea, summary")].filter(vis).map((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
    return {
      scrollW: document.scrollingElement.scrollWidth, innerW: innerWidth,
      scrollH: document.scrollingElement.scrollHeight, innerH: innerHeight,
      minFont: fonts[0]?.f ?? null, minText: fonts[0]?.t ?? "", minCls: fonts[0]?.cls ?? "",
      longCount: long.length, longSample: long.slice(0, 2).map((el) => (el.innerText || "").trim().slice(0, 40)),
      smallList: taps.filter((x) => x.w < 44 || x.h < 44).slice(0, 3),
      taps: taps.length, small: taps.filter((x) => x.w < 44 || x.h < 44).length,
    };
  });
  await page.screenshot({ path: `screenshots/runde-av/${path.replace(/\//g, "_") || "root"}-390.png` });
  await page.screenshot({ path: `screenshots/runde-av/${path.replace(/\//g, "_") || "root"}-390-full.png`, fullPage: true });
  console.log(JSON.stringify({ path, ...d, errors: errors.length }));
  await c.close();
}
await browser.close();
