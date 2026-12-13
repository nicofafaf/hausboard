import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";

const BASE = "https://hausnsu.de";
const OUT = "screenshots/runde-an";
const LONGEST = "Staubsaugen, Staubwischen, Bodenwischen, Bett machen, lüften, Ordnung, Müll";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const state = JSON.parse(readFileSync("tmp/am-live-state.json", "utf8"));
const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});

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
  const people = Array.from(document.querySelectorAll(".tvh__person")).map((el) => {
    const r = el.getBoundingClientRect();
    return { name: el.querySelector(".tvh__name")?.textContent?.trim(), box: [Math.round(r.y), Math.round(r.height), Math.round(r.bottom)] };
  });
  const tasks = Array.from(document.querySelectorAll(".tvh__task")).map((el) => Math.round(el.getBoundingClientRect().height));
  return {
    sentence: document.querySelector(".tvh__sentence")?.textContent?.trim(),
    sentenceFont: document.querySelector(".tvh__sentence") ? getComputedStyle(document.querySelector(".tvh__sentence")).fontSize : null,
    scroll: doc ? [doc.scrollHeight, innerHeight] : null,
    noScroll: doc ? doc.scrollHeight === innerHeight : null,
    people,
    lastBottom: people.at(-1)?.box[2] ?? null,
    fitsInView: people.length ? (people.at(-1)?.box[2] ?? 0) < innerHeight : null,
    tasks,
    longestFit,
    longestVisible: Array.from(document.querySelectorAll(".tvh__nexttask"))
      .map((el) => (el.textContent ?? "").trim().length)
      .sort((a, b) => b - a)[0] ?? 0,
  };
};

const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
const originalStage = await page.evaluate(async () => (await (await fetch("/api/tv/buehne", { cache: "no-store" })).json()).stage);
await page.evaluate(async () => {
  await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) });
});
console.log("STAGE_VORHER", originalStage);

for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const key = `${w}x${h}`;
  await page.setViewportSize({ width: w, height: h });
  await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 30000 });
  await sleep(2500);
  const info = await page.evaluate(READ, LONGEST);
  console.log(key, JSON.stringify(info));
  await page.screenshot({ path: `${OUT}/${key}-normal.png` });
  await page.click(".tvh__review");
  await sleep(700);
  const review = await page.evaluate(() => ({
    kicker: document.querySelector(".tvh__momentkicker")?.textContent?.trim(),
    scroll: [document.scrollingElement.scrollHeight, innerHeight],
    fits: document.querySelector(".tvh__weeklist")?.getBoundingClientRect().bottom ?? null,
  }));
  console.log(key, "RUECKBLICK", JSON.stringify(review));
  await page.screenshot({ path: `${OUT}/${key}-rueckblick.png` });
}

// Last: drei offene TV-Seiten, Zähler über 10 s.
const pages = [];
for (let i = 0; i < 3; i += 1) {
  const tvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await tvContext.addCookies(state.cookies);
  const tv = await tvContext.newPage();
  await tv.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  await tv.waitForSelector(".tvh", { timeout: 30000 });
  pages.push({ tvContext, tv });
}
const counters = async (tv) =>
  tv.evaluate(async () => {
    const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
    return {
      loads: Number(res.headers.get("x-hb-loads") ?? "-1"),
      hits: Number(res.headers.get("x-hb-hits") ?? "-1"),
      live: res.headers.get("x-hb-live"),
      etag: res.headers.get("etag"),
    };
  });
await sleep(3000);
const before = await counters(pages[0].tv);
const t0 = Date.now();
await sleep(10000);
const seconds = (Date.now() - t0) / 1000;
const after = await counters(pages[0].tv);
const etags = [];
for (const entry of pages) etags.push((await counters(entry.tv)).etag);
console.log(
  "LAST",
  JSON.stringify({
    tvs: 3,
    seconds,
    loads: after.loads - before.loads,
    perSecond: Number(((after.loads - before.loads) / seconds).toFixed(2)),
    hits: after.hits - before.hits,
    etags,
  }),
);
for (const entry of pages) await entry.tvContext.close();

await page.evaluate(async (stage) => {
  await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage }) });
}, originalStage);
console.log("STAGE_NACHHER", await page.evaluate(async () => (await (await fetch("/api/tv/buehne", { cache: "no-store" })).json()).stage));
await browser.close();
