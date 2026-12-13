import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const page = await context.newPage();
await page.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
const info = await page.evaluate(async () => {
  const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
  const body = await res.json();
  const v = body.view;
  return {
    stage: v.stage.map((s) => [s.name, s.tasks.length]),
    tasks: v.tasks.map((t) => [t.title.slice(0, 28), t.personName]),
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
