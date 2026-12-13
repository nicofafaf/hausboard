import { chromium } from "playwright-core";
const BASE = process.argv[2] ?? "https://hausnsu.de";
const state = process.argv[3] ?? "tmp/am-live-state.json";
const OUT = "screenshots/runde-as";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const pages = ["/haus", "/abend", "/essen", "/verlauf"];
for (const path of pages) {
  const context = await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await context.route("**/*", (r) => r.continue({ headers: { ...r.request().headers(), "cache-control": "no-cache" } }));
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 120)); });
  page.on("pageerror", (e) => errors.push("pageerror: " + String(e).slice(0, 120)));
  await page.goto(BASE + path, { waitUntil: "networkidle" }).catch(() => {});
  await page.waitForTimeout(1200);
  const data = await page.evaluate(() => {
    const doc = document.scrollingElement;
    const visible = (el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
    };
    const taps = [...document.querySelectorAll("a, button, input:not([type=hidden]), select, textarea, [role=button]")].filter(visible);
    const sizes = taps.map((el) => { const r = el.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), t: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 28) }; });
    const small = sizes.filter((s) => s.h < 44 || s.w < 44).sort((a, b) => a.h - b.h).slice(0, 8);
    let smallestFont = 99;
    let smallestText = "";
    const tiny = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim()) continue;
      const el = node.parentElement;
      if (!el || !visible(el)) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < smallestFont) { smallestFont = fs; smallestText = node.textContent.trim().slice(0, 30); }
      if (fs < 16 && tiny.length < 12) tiny.push({ fs, cls: (el.className || el.tagName).toString().slice(0, 34), t: node.textContent.trim().slice(0, 22) });
    }
    const cut = [...document.querySelectorAll("h1,h2,h3,p,span,li,div")].filter(visible).filter((el) => el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== "visible").slice(0, 6).map((el) => (el.textContent || "").trim().slice(0, 34));
    const firstScreen = [...document.querySelectorAll("main, h1, .stage__title, [class*='card'], [class*='tile']")].filter(visible).map((el) => { const r = el.getBoundingClientRect(); return { t: (el.className || el.tagName).toString().slice(0, 30), bottom: Math.round(r.bottom) }; }).slice(0, 5);
    return {
      scrollW: doc.scrollWidth, innerW: innerWidth, scrollH: doc.scrollHeight, innerH: innerHeight,
      taps: taps.length, small, smallestFont, smallestText, tiny, cut, firstScreen,
      bodyText: document.body.innerText.replace(/\s+/g, " ").slice(0, 130),
    };
  });
  const key = path.replace("/", "");
  await page.screenshot({ path: `${OUT}/${key}-390.png`, fullPage: false });
  await page.screenshot({ path: `${OUT}/${key}-390-full.png`, fullPage: true });
  console.log(key, JSON.stringify({ ...data, errors }));
  await context.close();
}
await browser.close();
