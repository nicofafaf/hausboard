import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto("http://127.0.0.1:3008/bereich/spiele", { waitUntil: "networkidle" });
await p.waitForTimeout(800);
console.log(await p.evaluate(() => {
  const h = (sel) => { const el = document.querySelector(sel); return el ? Math.round(el.getBoundingClientRect().height) : null; };
  const slots = [...document.querySelectorAll(".stage__slot")].map((el) => ({ id: el.dataset.card, h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) }));
  return JSON.stringify({ scrollH: document.scrollingElement.scrollHeight, stage: h(".stage"), head: h(".stage__head"), track: h(".stage__track"), more: h(".stagepage__more"), quick: h(".stagepage__quick"), rec: h(".stagepage__records"), slots, taglines: [...document.querySelectorAll(".stage__tagline")].map((e) => e.textContent.trim().slice(0, 30)) });
}));
await b.close();
