import { chromium } from "playwright-core";

const BASE = "https://hausnsu.de";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});
const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 1280, height: 900 } });
const page = await context.newPage();

const LIMIT = Number(process.argv[2] ?? "999");
const WHICH = process.argv[3] === "last" ? "last" : "first";
let undone = 0;
for (let round = 0; round < 40 && undone < LIMIT; round += 1) {
  await page.goto(BASE + "/verlauf", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(500);
  const buttons = page.locator("form.verlauf__undo button, form.verlauf__undo input[type=submit]");
  const count = await buttons.count();
  if (!count) break;
  await (WHICH === "last" ? buttons.last() : buttons.first()).click();
  undone += 1;
  await page.waitForTimeout(700);
}
console.log("ZURUECKGENOMMEN", undone);

const state = await page.evaluate(async () => {
  const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
  const body = await res.json();
  return { open: body.view.openCount, must: body.view.mustCount, sentence: body.view.sentence };
});
console.log("STAND", JSON.stringify(state));
await browser.close();
