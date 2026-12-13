import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const page = await context.newPage();
await page.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
for (let i = 0; i < 12; i += 1) {
  const info = await page.evaluate(async () => {
    const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
    return { status: res.status, loads: res.headers.get("x-hb-loads"), live: res.headers.get("x-hb-live"), etag: res.headers.get("etag") };
  });
  console.log(i, JSON.stringify(info));
  if (info.loads !== null) break;
  await new Promise((r) => setTimeout(r, 15000));
}
await browser.close();
