import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
const OUT = "screenshots/runde-ap-live";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const base = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const probe = await base.newPage();
await probe.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
const beforeStage = await probe.evaluate(async () => (await (await fetch("/api/tv/buehne")).json()).stage ?? null);
let state = null;
for (let i = 0; i < 12; i++) {
  state = await probe.evaluate(async () => {
    const r = await fetch("/api/tv/haushalt", { cache: "no-store" });
    const b = await r.json();
    return { etag: r.headers.get("etag"), loads: r.headers.get("x-hb-loads"), stage: b.view.stage.map((c) => c.name).join(",") };
  });
  if (state.stage === "Nico,Selina,Lukas") break;
  await sleep(10000);
}
console.log("LIVE_STAND", JSON.stringify(state));
if (state.stage !== "Nico,Selina,Lukas") { console.log("AO_NICHT_LIVE"); await browser.close(); process.exit(0); }
await probe.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
await probe.close();
const READ = () => {
  const box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
  const q = (s) => document.querySelector(s);
  const doc = document.scrollingElement;
  const list = [...document.querySelectorAll(".tvh__task")];
  const nexts = [...document.querySelectorAll(".tvh__nexttask")];
  return {
    vh: innerHeight,
    scroll: [doc.scrollHeight, innerHeight],
    sentenceFont: q(".tvh__sentence") ? getComputedStyle(q(".tvh__sentence")).fontSize : null,
    names: [...document.querySelectorAll(".tvh__name")].map((n) => n.textContent.trim()),
    people: [...document.querySelectorAll(".tvh__person")].map(box),
    listRows: list.length,
    listBoxes: list.map(box),
    listCut: list.map((li) => li.scrollHeight > li.clientHeight + 1),
    nextLongest: nexts.map((el) => ({ chars: (el.textContent ?? "").trim().length, cut: el.scrollHeight > el.clientHeight + 1, lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)) })).sort((a, b) => b.chars - a.chars)[0] ?? null,
    review: q(".tvh__review") ? box(q(".tvh__review")) : null,
  };
};
const results = {};
for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: w, height: h } });
  const page = await context.newPage();
  await page.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tvh__task", { timeout: 25000 });
  await sleep(2000);
  const key = `${w}x${h}`;
  results[key] = await page.evaluate(READ);
  await page.screenshot({ path: `${OUT}/${key}-normal.png` });
  await page.click(".tvh__review");
  await sleep(600);
  await page.screenshot({ path: `${OUT}/${key}-rueckblick.png` });
  results[key].reviewScroll = await page.evaluate(() => [document.scrollingElement.scrollHeight, innerHeight]);
  await context.close();
  console.log(key, JSON.stringify(results[key]));
}
const back = await browser.newContext({ storageState: "tmp/am-live-state.json" });
const pback = await back.newPage();
await pback.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
await pback.evaluate(async (stage) => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: stage ?? "heute" }) }); }, beforeStage);
console.log("STAGE_ZURUECK", beforeStage);
await browser.close();
