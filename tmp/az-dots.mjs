import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto("http://127.0.0.1:3008/essen", { waitUntil: "networkidle" });
await p.waitForTimeout(700);
console.log(await p.evaluate(() => {
  const track = document.querySelector(".esspager__track");
  const dots = [...document.querySelectorAll(".esspager__dot")].map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), d: getComputedStyle(el.parentElement).display }; });
  return JSON.stringify({ dots, trackScrollW: track?.scrollWidth, trackClientW: track?.clientWidth, trackOverflowX: track ? getComputedStyle(track).overflowX : null, nav: document.querySelector(".esspager__dots")?.getBoundingClientRect().y });
}));
await p.click('a[href="#essen-seite-2"]');
await p.waitForTimeout(900);
console.log(await p.evaluate(() => JSON.stringify({ scrollLeft: document.querySelector(".esspager__track").scrollLeft })));
await b.close();
