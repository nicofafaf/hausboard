import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = "https://hausnsu.de";
const CODE = "22012";
const OUT = "screenshots/runde-am";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});

const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
for (const digit of CODE) {
  await page.locator(`.code__key[aria-label="Ziffer ${digit}"]`).click();
  await sleep(120);
}
await page.locator('.code__key--go').click();
await sleep(3000);
console.log("URL", page.url());
const stage = await page.evaluate(async () => {
  const res = await fetch("/api/tv/buehne", { cache: "no-store" });
  return { status: res.status, body: res.status === 200 ? await res.json() : null };
});
console.log("STAGE", JSON.stringify(stage));
const view = await page.evaluate(async () => {
  const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
  const body = res.status === 200 ? await res.json() : null;
  return {
    status: res.status,
    sentence: body?.view?.sentence ?? null,
    open: body?.view?.openCount ?? null,
    must: body?.view?.mustCount ?? null,
    stamp: body?.stamp ?? null,
    etagLive: res.headers.get("x-hb-live"),
    etagLoads: res.headers.get("x-hb-loads"),
  };
});
console.log("VIEW", JSON.stringify(view));
await context.storageState({ path: "tmp/am-live-state.json" });
await browser.close();
