import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await context.newPage();
await page.goto("https://hausnsu.de/essen", { waitUntil: "networkidle" });
const neon = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("*")) {
    const c = getComputedStyle(el).color;
    const m = c.match(/rgb\((\d+), (\d+), (\d+)\)/);
    if (!m) continue;
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (g > 150 && r < 120 && b < 120) out.push({ c, cls: (el.className || el.tagName).toString().slice(0, 30), t: (el.textContent || "").trim().slice(0, 20) });
  }
  return out.slice(0, 5);
});
console.log("NEON", JSON.stringify(neon));
await context.close();
const tv = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 1920, height: 1080 } });
const p2 = await tv.newPage();
await p2.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
await p2.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
await p2.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
await p2.waitForTimeout(2500);
const info = await p2.evaluate(() => ({ scroll: [document.scrollingElement.scrollHeight, innerHeight], rows: document.querySelectorAll(".tvh__task").length, people: document.querySelectorAll(".tvh__person").length, sentence: getComputedStyle(document.querySelector(".tvh__sentence")).fontSize, minFont: Math.min(...[...document.querySelectorAll(".tvh *")].map((e) => parseFloat(getComputedStyle(e).fontSize)).filter((n) => n > 0)) }));
console.log("TV", JSON.stringify(info));
await p2.screenshot({ path: "screenshots/runde-at/tv-1920.png" });
await p2.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "heute" }) }); });
await browser.close();
