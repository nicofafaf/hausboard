import { chromium } from "playwright-core";

const BASE = "https://hausnsu.de";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});
const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 390, height: 844 } });
const phone = await context.newPage();
await phone.goto(BASE + "/", { waitUntil: "domcontentloaded" });
const readStage = async () =>
  phone.evaluate(async () => (await (await fetch("/api/tv/buehne", { cache: "no-store" })).json()).stage);
const original = await readStage();
await phone.evaluate(async () => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage: "haushalt" }),
  });
});
const state = () =>
  phone.evaluate(async () => {
    const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
    const body = await res.json();
    return { open: body.view.openCount, must: body.view.mustCount, clearedAt: body.view.clearedAt };
  });
console.log("VORHER", JSON.stringify(await state()));

let done = 0;
for (let round = 0; round < 45; round += 1) {
  const now = await state();
  if (now.open === 0) break;
  await phone.goto(BASE + "/haus", { waitUntil: "domcontentloaded" });
  await phone.waitForSelector(".hausrow__main", { timeout: 30000 });
  const title = await phone.$$eval(".hausrow__title", (els) => els[0]?.textContent?.trim() ?? "");
  if (!title) break;
  await phone.locator(".hausrow", { hasText: title }).first().locator(".hausrow__main").click();
  await phone.waitForSelector(".tasksheet__panel", { timeout: 20000 });
  await sleep(180);
  await phone.getByRole("button", { name: "erledigt", exact: true }).click();
  done += 1;
  await sleep(450);
}
console.log("ERLEDIGT", done, JSON.stringify(await state()));
await phone.evaluate(async (stage) => {
  await fetch("/api/tv/buehne", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stage }),
  });
}, original);
console.log("STAGE", await readStage());
await browser.close();
