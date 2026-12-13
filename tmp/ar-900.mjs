import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 900, height: 600 } });
await context.route("**/*", (route) => route.continue({ headers: { ...route.request().headers(), "cache-control": "no-cache" } }));
const page = await context.newPage();
await page.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
await page.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
await page.waitForSelector(".tvh", { timeout: 25000 });
await page.waitForTimeout(2500);
const info = await page.evaluate(() => ({
  listRows: document.querySelectorAll(".tvh__task").length,
  people: [...document.querySelectorAll(".tvh__person")].map((p) => Math.round(p.getBoundingClientRect().height)),
  listBottom: Math.round([...document.querySelectorAll(".tvh__task")].at(-1)?.getBoundingClientRect().bottom ?? 0),
  vh: innerHeight,
  scroll: [document.scrollingElement.scrollHeight, innerHeight],
  sentence: document.querySelector(".tvh__sentence")?.textContent,
  names: [...document.querySelectorAll(".tvh__name")].map((n) => n.textContent.trim()),
}));
console.log("LIVE900", JSON.stringify(info));
await page.screenshot({ path: "screenshots/runde-ar/900x600-normal.png" });
await browser.close();
