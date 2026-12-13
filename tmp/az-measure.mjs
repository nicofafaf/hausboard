import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto("http://127.0.0.1:3008/essen", { waitUntil: "networkidle" });
await p.waitForTimeout(800);
console.log(await p.evaluate(() => {
  const h = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().height) : -1; };
  const panes = [...document.querySelectorAll(".esspager__pane")].map((el) => ({ id: el.id, ch: el.clientHeight, sh: el.scrollHeight }));
  return JSON.stringify({ pager: h(".esspager"), track: h(".esspager__track"), dots: h(".esspager__dots"), main: h(".ess__main"), page: h(".ess__page"), band: h(".essband"), shelf: h(".essshelf"), bars: h(".essbars"), barsRow: h(".essbars__row"), box: h(".essshelf__box"), panes });
}));
await b.close();
