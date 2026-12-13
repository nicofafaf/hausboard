import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const OUT = "screenshots/runde-ar";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const READ = () => {
  const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const q = (s) => document.querySelector(s);
  const doc = document.scrollingElement;
  const list = [...document.querySelectorAll(".tvh__task")];
  const nexts = [...document.querySelectorAll(".tvh__nexttask")];
  const btn = q(".tvh__review");
  const btnBox = btn ? btn.getBoundingClientRect() : null;
  const inner = [...document.querySelectorAll(".tvh__tasktitle, .tvh__taskmeta")];
  const overlap = btnBox ? inner.filter((el) => { const r = el.getBoundingClientRect(); return !(r.right < btnBox.left || r.left > btnBox.right || r.bottom < btnBox.top || r.top > btnBox.bottom); }).map((el) => el.textContent.trim().slice(0, 40)) : [];
  return {
    vh: innerHeight,
    scroll: [doc.scrollHeight, innerHeight],
    sentenceFont: q(".tvh__sentence") ? getComputedStyle(q(".tvh__sentence")).fontSize : null,
    names: [...document.querySelectorAll(".tvh__name")].map((n) => n.textContent.trim()),
    peopleRows: document.querySelectorAll(".tvh__person").length,
    peopleBoxes: [...document.querySelectorAll(".tvh__person")].map(box),
    listRows: list.length,
    listBoxes: list.map(box),
    listCut: list.map((li) => li.scrollHeight > li.clientHeight + 1),
    longest: nexts.map((el) => ({ chars: (el.textContent ?? "").trim().length, h: Math.round(el.getBoundingClientRect().height), fs: getComputedStyle(el).fontSize, lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)) })).sort((a, b) => b.chars - a.chars)[0] ?? null,
    review: btn ? box(btn) : null,
    overlap,
  };
};
const results = {};
for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: w, height: h } });
  await context.route("**/*", (route) => {
    const headers = { ...route.request().headers(), "cache-control": "no-cache", pragma: "no-cache" };
    return route.continue({ headers });
  });
  const page = await context.newPage();
  await page.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
  await page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
  await page.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh", { timeout: 25000 });
  await sleep(2500);
  const key = `${w}x${h}`;
  results[key] = await page.evaluate(READ);
  await page.screenshot({ path: `${OUT}/${key}-normal.png` });
  await page.click(".tvh__review");
  await sleep(700);
  await page.screenshot({ path: `${OUT}/${key}-rueckblick.png` });
  results[key].reviewScroll = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  await context.close();
  console.log(key, JSON.stringify(results[key]));
}
const ctx = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const back = await ctx.newPage();
await back.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
await back.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "heute" }) }); });
console.log("STAGE heute gesetzt");
await browser.close();
