import { chromium } from "playwright-core";
const stage = process.argv[2];
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const page = await context.newPage();
await page.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
await page.evaluate(async (value) => {
  await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: value }) });
}, stage);
const now = await page.evaluate(async () => (await (await fetch("/api/tv/buehne", { cache: "no-store" })).json()).stage);
console.log("STAGE", now);
await browser.close();
