import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const page = await context.newPage();
await page.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
const view = await page.evaluate(async () => {
  const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
  const body = await res.json();
  const v = body.view;
  return {
    sentence: v.sentence, open: v.openCount, must: v.mustCount, started: v.started,
    people: v.people.map((p) => [p.name, p.must ?? null, p.points]),
    stage: v.stage.map((s) => [s.name, s.must, s.tasks.map((t) => t.title)]),
    tasks: v.tasks.length, pages: v.pages.length,
  };
});
console.log(JSON.stringify(view, null, 1));
await browser.close();
