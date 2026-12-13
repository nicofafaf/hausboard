import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = "https://hausnsu.de";
const OUT = "screenshots/runde-am";
const LONGEST = "Staubsaugen, Staubwischen, Bodenwischen, Bett machen, lüften, Ordnung, Müll";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});

const state = JSON.parse((await import("node:fs")).readFileSync("tmp/am-live-state.json", "utf8"));
const readStage = async (page) =>
  page.evaluate(async () => (await (await fetch("/api/tv/buehne", { cache: "no-store" })).json()).stage);
const setStage = async (page, stage) =>
  page.evaluate(async (value) => {
    await fetch("/api/tv/buehne", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: value }),
    });
  }, stage);

const READ = (longest) => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  };
  const doc = document.scrollingElement;
  const probe = document.querySelector(".tvh__nexttask");
  let longestFit = null;
  if (probe) {
    const clone = probe.cloneNode(true);
    clone.textContent = longest;
    clone.style.cssText =
      "position:absolute;visibility:hidden;display:block;width:" +
      probe.clientWidth +
      "px;height:auto;font-size:" +
      getComputedStyle(probe).fontSize +
      ";line-height:" +
      getComputedStyle(probe).lineHeight +
      ";font-family:" +
      getComputedStyle(probe).fontFamily +
      ";";
    document.body.appendChild(clone);
    const h = clone.getBoundingClientRect().height;
    const lh = parseFloat(getComputedStyle(probe).lineHeight);
    clone.remove();
    longestFit = { width: probe.clientWidth, height: Math.round(h), lines: Math.round(h / lh) };
  }
  const nexts = Array.from(document.querySelectorAll(".tvh__nexttask"));
  return {
    sentence: document.querySelector(".tvh__sentence")?.textContent?.trim(),
    sentenceFont: document.querySelector(".tvh__sentence")
      ? getComputedStyle(document.querySelector(".tvh__sentence")).fontSize
      : null,
    scroll: doc ? [doc.scrollHeight, innerHeight] : null,
    noScroll: doc ? doc.scrollHeight === innerHeight : null,
    personRow: box(document.querySelector(".tvh__person")),
    personRows: Array.from(document.querySelectorAll(".tvh__person")).map((el) => box(el)),
    next: nexts.map((el) => ({ text: el.textContent?.trim(), chars: (el.textContent ?? "").trim().length, rect: box(el) })),
    longestFit,
    longestVisible: nexts.map((el) => (el.textContent ?? "").trim().length).sort((a, b) => b - a)[0] ?? 0,
    tasks: box(document.querySelector(".tvh__task")),
    taskCount: document.querySelectorAll(".tvh__task").length,
  };
};

const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
const originalStage = await readStage(page);
console.log("STAGE_VORHER", originalStage);
await setStage(page, "haushalt");
await sleep(1200);

const results = {};
for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const key = `${w}x${h}`;
  await page.setViewportSize({ width: w, height: h });
  await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 30000 });
  await sleep(2500);
  results[key] = await page.evaluate(READ, LONGEST);
  await page.screenshot({ path: `${OUT}/${key}-normal.png` });
  await page.click(".tvh__review");
  await sleep(700);
  results[key].reviewScroll = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  results[key].reviewTitle = await page.evaluate(
    () => document.querySelector(".tvh__momentkicker")?.textContent?.trim() ?? null,
  );
  await page.screenshot({ path: `${OUT}/${key}-rueckblick.png` });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 30000 });
}

await setStage(page, originalStage);
console.log("STAGE_NACHHER", await readStage(page));
await browser.close();
for (const [key, value] of Object.entries(results)) console.log(key, JSON.stringify(value));
