import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, javaScriptEnabled: false });
const p = await c.newPage();
await p.goto("http://127.0.0.1:3008/muell", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(400);
console.log(await p.evaluate(() => {
  const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && r.width > 0 && r.height > 0; };
  const fonts = [...document.querySelectorAll("*")].filter(vis).filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => ({ f: parseFloat(getComputedStyle(el).fontSize), t: el.textContent.trim().slice(0, 24), c: (el.className || "").toString().slice(0, 22) })).sort((a, b) => a.f - b.f);
  return JSON.stringify({ min: fonts[0], h: document.scrollingElement.scrollHeight });
}));
await b.close();
