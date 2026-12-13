import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
mkdirSync("screenshots/runde-ay", { recursive: true });
const BASE = "http://127.0.0.1:3008";
const PAGES = "/,/haus,/abend,/meine,/woche,/muell,/essen,/verlauf,/bereich/spiele".split(",");
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const probe = () => {
  const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
  const fonts = [...document.querySelectorAll("*")].filter(vis).filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => ({ f: parseFloat(getComputedStyle(el).fontSize), t: el.textContent.trim().slice(0, 28), cls: (el.className || "").toString().slice(0, 24) }));
  fonts.sort((a, b) => a.f - b.f);
  const cut = [...document.querySelectorAll("*")].filter(vis).filter((el) => {
    const s = getComputedStyle(el);
    if (["auto", "scroll"].includes(s.overflowX) || ["auto", "scroll"].includes(s.overflowY)) return false;
    if (el.closest(".visually-hidden, .sr-only, [class*=visually]")) return false;
    if (s.position === "absolute" && el.getBoundingClientRect().width <= 2) return false;
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
    return el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2;
  });
  const taps = [...document.querySelectorAll("a, button, [role=button], input, select, textarea, summary")].filter(vis).map((el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), cls: (el.className || el.tagName).toString().slice(0, 20) }; });
  return {
    scrollW: document.scrollingElement.scrollWidth, innerW: innerWidth,
    scrollH: document.scrollingElement.scrollHeight, innerH: innerHeight,
    minFont: fonts[0]?.f ?? null, minText: fonts[0]?.t ?? "", minCls: fonts[0]?.cls ?? "",
    cut: cut.length, taps: taps.length, small: taps.filter((x) => x.w < 44 || x.h < 44).length,
    smallList: taps.filter((x) => x.w < 44 || x.h < 44).slice(0, 2),
  };
};
for (const js of [true, false]) {
  for (const path of PAGES) {
    const c = await browser.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, javaScriptEnabled: js });
    await c.route("**/*", (r) => r.continue({ headers: { ...r.request().headers(), "cache-control": "no-cache" } }));
    const page = await c.newPage();
    const errors = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 60)); });
    await page.goto(BASE + path, { waitUntil: js ? "networkidle" : "domcontentloaded" });
    await page.waitForTimeout(js ? 1200 : 400);
    const d = await page.evaluate(probe);
    const name = path.replace(/\//g, "_") || "root";
    if (js) {
      await page.screenshot({ path: `screenshots/runde-ay/${name}-390.png` });
      await page.screenshot({ path: `screenshots/runde-ay/${name}-390-full.png`, fullPage: true });
      if (path === "/essen") {
        const dot = await page.$$(".esspager__dot, [class*=dot] button");
        if (dot[1]) { await dot[1].click(); await page.waitForTimeout(600); }
        await page.screenshot({ path: "screenshots/runde-ay/_essen-seite2-390.png" });
      }
    } else {
      await page.screenshot({ path: `screenshots/runde-ay/${name}-390-nojs.png` });
    }
    console.log(JSON.stringify({ js, path, ...d, errors: errors.length }));
    await c.close();
  }
}
await browser.close();
