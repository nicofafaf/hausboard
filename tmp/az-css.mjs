import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, isMobile: true });
const p = await c.newPage();
await p.goto("http://127.0.0.1:3008/essen", { waitUntil: "networkidle" });
await p.waitForTimeout(600);
console.log(await p.evaluate(() => {
  const sum = document.querySelector(".ess__sum");
  const sysum = sum ? getComputedStyle(sum) : null;
  const main = document.querySelector(".ess__main");
  const page = document.querySelector(".ess__page");
  const pg = getComputedStyle(page);
  return JSON.stringify({ sumDisplay: sysum?.display, sumH: sum?.getBoundingClientRect().height, mainRows: getComputedStyle(main).gridTemplateRows, pageRows: pg.gridTemplateRows, pageH: pg.height, sheets: [...document.styleSheets].map(s => s.href?.split("/").pop()) });
}));
await b.close();
