import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";

const BASE = "https://hausnsu.de";
const KIND = process.argv[2] ?? "all";
const OUT = "screenshots/runde-am";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const state = JSON.parse(readFileSync("tmp/am-live-state.json", "utf8"));
const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});

for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const key = `${w}x${h}`;
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  await context.addCookies(state.cookies);
  const tv = await context.newPage();
  await tv.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  const shown = await tv
    .waitForSelector(".tvh__moment--all, .tvh__moment--rest", { timeout: 25000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) {
    console.log(key, "KEIN ABSCHLUSS");
    await context.close();
    continue;
  }
  await sleep(700);
  const info = await tv.evaluate(() => {
    const doc = document.scrollingElement;
    const moment = document.querySelector(".tvh__moment");
    const title = document.querySelector(".tvh__momenttitle");
    const line = document.querySelector(".tvh__momentline");
    return {
      kind: moment?.className?.match(/tvh__moment--(\w+)/)?.[1] ?? null,
      scroll: [doc.scrollHeight, innerHeight],
      noScroll: doc.scrollHeight === innerHeight,
      title: title?.textContent?.trim(),
      titleFont: title ? getComputedStyle(title).fontSize : null,
      line: line?.textContent?.trim(),
      lineFont: line ? getComputedStyle(line).fontSize : null,
      who: document.querySelector(".tvh__momentwho")?.textContent?.trim() ?? null,
      whoLine: document.querySelector(".tvh__momentwhoLine")?.textContent?.trim() ?? null,
      clip: moment ? moment.scrollHeight > innerHeight + 1 || moment.scrollWidth > innerWidth + 1 : null,
    };
  });
  console.log(key, JSON.stringify(info));
  await tv.screenshot({ path: `${OUT}/${key}-abschluss-${KIND}.png` });
  await context.close();
}
await browser.close();
