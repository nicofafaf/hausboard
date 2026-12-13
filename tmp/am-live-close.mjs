import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = "https://hausnsu.de";
const MODE = process.argv[2] ?? "must";
const OUT = "screenshots/runde-am";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/tmp/chromium",
  args: ["--no-sandbox"],
  env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" },
});

const phoneContext = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 390, height: 844 } });
const phone = await phoneContext.newPage();
await phone.goto(BASE + "/", { waitUntil: "domcontentloaded" });
const readStage = async () =>
  phone.evaluate(async () => (await (await fetch("/api/tv/buehne", { cache: "no-store" })).json()).stage);
const setStage = async (stage) =>
  phone.evaluate(async (value) => {
    await fetch("/api/tv/buehne", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: value }),
    });
  }, stage);
const state = () =>
  phone.evaluate(async () => {
    const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
    const body = await res.json();
    return { open: body.view.openCount, must: body.view.mustCount };
  });

const originalStage = await readStage();
console.log("STAGE_VORHER", originalStage);
await setStage("haushalt");
console.log("VORHER", JSON.stringify(await state()));

// Pflicht-Aufgaben erkennt das Handy am goldenen Punkt im Aufgabenblatt nicht;
// wir nehmen die Tagesaufgaben, bis die Pflicht-Zahl 0 ist.
let done = 0;
for (let round = 0; round < 45; round += 1) {
  const now = await state();
  if (MODE === "must" ? now.must === 0 : now.open === 0) break;
  await phone.goto(BASE + "/haus", { waitUntil: "domcontentloaded" });
  await phone.waitForSelector(".hausrow__main", { timeout: 30000 });
  const rows = await phone.$$eval(".hausrow", (els) =>
    els.map((el) => ({
      title: el.querySelector(".hausrow__title")?.textContent?.trim() ?? "",
      overdue: el.classList.contains("is-overdue"),
    })),
  );
  const pick =
    MODE === "must" ? rows.find((row) => row.overdue) ?? rows[0] : rows[0];
  if (!pick) break;
  await phone.locator(".hausrow", { hasText: pick.title }).first().locator(".hausrow__main").click();
  await phone.waitForSelector(".tasksheet__panel", { timeout: 20000 });
  await sleep(200);
  await phone.getByRole("button", { name: "erledigt", exact: true }).click();
  done += 1;
  await sleep(500);
}
console.log("ERLEDIGT", done, JSON.stringify(await state()));

for (const [w, h] of [[1920, 1080], [1280, 720], [900, 600]]) {
  const key = `${w}x${h}`;
  const tvContext = await browser.newContext({ viewport: { width: w, height: h } });
  const tv = await tvContext.newPage();
  await tv.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
  const shown = await tv
    .waitForSelector(".tvh__moment--all, .tvh__moment--rest", { timeout: 25000 })
    .then(() => true)
    .catch(() => false);
  if (!shown) {
    console.log(key, "KEIN ABSCHLUSS");
    await tvContext.close();
    continue;
  }
  await sleep(800);
  const info = await tv.evaluate(() => {
    const doc = document.scrollingElement;
    const moment = document.querySelector(".tvh__moment");
    const kind = moment?.className?.match(/tvh__moment--(\w+)/)?.[1] ?? null;
    return {
      kind,
      scroll: [doc.scrollHeight, innerHeight],
      noScroll: doc.scrollHeight === innerHeight,
      title: document.querySelector(".tvh__momenttitle")?.textContent?.trim(),
      titleFont: document.querySelector(".tvh__momenttitle")
        ? getComputedStyle(document.querySelector(".tvh__momenttitle")).fontSize
        : null,
      line: document.querySelector(".tvh__momentline")?.textContent?.trim(),
      lineFont: document.querySelector(".tvh__momentline")
        ? getComputedStyle(document.querySelector(".tvh__momentline")).fontSize
        : null,
      who: document.querySelector(".tvh__momentwho")?.textContent?.trim() ?? null,
      whoLine: document.querySelector(".tvh__momentwhoLine")?.textContent?.trim() ?? null,
    };
  });
  console.log(key, JSON.stringify(info));
  await tv.screenshot({ path: `${OUT}/${key}-abschluss-${MODE}.png` });
  await tvContext.close();
}

await setStage(originalStage);
console.log("STAGE_NACHHER", await readStage());
await browser.close();
