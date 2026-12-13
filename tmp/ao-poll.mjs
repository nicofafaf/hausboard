import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const page = await context.newPage();
await page.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
for (let i = 0; i < 26; i++) {
  const out = await page.evaluate(async () => {
    const r = await fetch("/api/tv/haushalt", { cache: "no-store" });
    const b = await r.json().catch(() => null);
    return { status: r.status, etag: r.headers.get("etag"), loads: r.headers.get("x-hb-loads"), stage: b?.view?.stage?.map((c) => c.name).join(",") };
  });
  console.log(i, JSON.stringify(out));
  if (out.stage === "Nico,Selina,Lukas") { console.log("AO_LIVE"); break; }
  await page.waitForTimeout(10000);
}
await browser.close();
