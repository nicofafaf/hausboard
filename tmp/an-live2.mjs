import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const page = await context.newPage();
await page.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
const out = await page.evaluate(async () => {
  const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
  const b = await res.json();
  return {
    loads: res.headers.get("x-hb-loads"),
    hits: res.headers.get("x-hb-hits"),
    etag: res.headers.get("etag"),
    stage: b.view.stage.map((c) => [c.name, c.tasks.length]),
    names: [...document.querySelectorAll(".tvh__name")].map((n) => n.textContent.trim()),
  };
});
console.log(JSON.stringify(out));
await browser.close();
