import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const pages = [];
const seen = [];
for (let i = 0; i < 3; i++) {
  const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  page.on("response", (res) => {
    const url = res.url();
    if (!url.includes("/api/tv/haushalt")) return;
    seen.push({ t: Date.now(), page: i, loads: res.headers()["x-hb-loads"] ?? null, hits: res.headers()["x-hb-hits"] ?? null, status: res.status() });
  });
  await page.goto("https://hausnsu.de/tv/buehne", { waitUntil: "domcontentloaded" });
  pages.push(page);
}
await new Promise((r) => setTimeout(r, 4000));
const start = Date.now();
const before = seen.length;
const startLoads = Number(seen.at(-1)?.loads ?? 0);
const startHits = Number(seen.at(-1)?.hits ?? 0);
await new Promise((r) => setTimeout(r, 10000));
const window = seen.slice(before);
const last = seen.at(-1);
console.log("REQUESTS_IN_10S", window.length);
console.log("LOADS_DELTA", Number(last.loads) - startLoads, "HITS_DELTA", Number(last.hits) - startHits);
console.log("PER_PAGE", [0,1,2].map((i) => window.filter((s) => s.page === i).length).join(","));
console.log("SAMPLE", JSON.stringify(window.slice(0, 4)));
await browser.close();
