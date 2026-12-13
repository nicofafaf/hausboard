import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
mkdirSync("screenshots/runde-at", { recursive: true });
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const pages = ["/", "/haus", "/abend", "/essen", "/verlauf", "/woche", "/meine", "/muell", "/spiele", "/tv/buehne"];
for (const path of pages) {
  const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await context.route("**/*", (r) => r.continue({ headers: { ...r.request().headers(), "cache-control": "no-cache" } }));
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 80)); });
  await page.goto("https://hausnsu.de" + path, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(1000);
  const d = await page.evaluate(() => {
    const doc = document.scrollingElement;
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    const longText = [...document.querySelectorAll("p, span, li")].filter(vis).filter((el) => (el.textContent || "").trim().length > 70).map((el) => (el.textContent || "").trim().slice(0, 60));
    const bg = getComputedStyle(document.body).backgroundColor;
    const neon = [...document.querySelectorAll("*")].filter(vis).map((el) => getComputedStyle(el).color).filter((c) => /rgb\((0|1?\d|2[0-5]), (2[0-5]\d|1?\d?\d), (0|1?\d|2[0-5])\)/.test(c)).length;
    return {
      path: location.pathname,
      scrollH: doc.scrollHeight, innerH: innerHeight, scrollW: doc.scrollWidth, innerW: innerWidth,
      bottomnav: !!document.querySelector(".bottomnav"), navItems: document.querySelectorAll(".bottomnav__item").length,
      longText: longText.slice(0, 4), longCount: longText.length,
      bg, neon,
      h1: document.querySelector("h1")?.textContent?.trim().slice(0, 40) ?? null,
      firstTap: (() => { const t = [...document.querySelectorAll("a, button")].filter(vis)[0]; return t ? (t.textContent || "").trim().slice(0, 24) : null; })(),
    };
  });
  await page.screenshot({ path: `screenshots/runde-at/${path.replace(/\//g, "_") || "root"}-390.png` });
  console.log(JSON.stringify({ ...d, errors: errors.length }));
  await context.close();
}
await browser.close();
