import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const seen = [];
async function openPage(i) {
  const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  page.on("response", (res) => {
    if (!res.url().includes("/api/tv/haushalt")) return;
    seen.push({ page: i, loads: res.headers()["x-hb-loads"] ?? null, hits: res.headers()["x-hb-hits"] ?? null });
  });
  await page.goto("https://hausnsu.de/", { waitUntil: "domcontentloaded" });
  return { context, page };
}
// Bühne vorher merken
const first = await openPage(0);
const beforeStage = await first.page.evaluate(async () => (await (await fetch("/api/tv/buehne")).json()).stage ?? null);
await first.page.evaluate(async () => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: "haushalt" }) }); });
await first.page.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
const more = [await openPage(1), await openPage(2)];
for (const item of more) await item.page.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
await new Promise((r) => setTimeout(r, 5000));
const names = await first.page.evaluate(() => [...document.querySelectorAll(".tvh__name")].map((n) => n.textContent.trim()).join(","));
const before = seen.length;
const startLoads = Number(seen.at(-1)?.loads ?? 0);
const startHits = Number(seen.at(-1)?.hits ?? 0);
await new Promise((r) => setTimeout(r, 10000));
const last = seen.at(-1);
const win = seen.slice(before);
console.log("STAGE_VORHER", beforeStage);
console.log("TV_SEITEN", 3, "NAMES", names);
console.log("REQUESTS_10S", win.length, "PER_PAGE", [0,1,2].map((i) => win.filter((s) => s.page === i).length).join(","));
console.log("LOADS_DELTA", Number(last.loads) - startLoads, "HITS_DELTA", Number(last.hits) - startHits, "LAST", JSON.stringify(last));
await first.page.evaluate(async (stage) => { await fetch("/api/tv/buehne", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stage: stage ?? "heute" }) }); }, beforeStage);
await browser.close();
