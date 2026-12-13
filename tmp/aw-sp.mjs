import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto("http://127.0.0.1:3008/bereich/spiele", { waitUntil: "networkidle" });
await p.waitForTimeout(600);
console.log(await p.evaluate(() => JSON.stringify([...document.querySelectorAll("main *, .stagepage *")].filter((el) => el.getBoundingClientRect().height > 120).map((el) => ({ cls: (el.className || el.tagName).toString().slice(0, 34), h: Math.round(el.getBoundingClientRect().height), t: el.textContent.trim().slice(0, 18) })).slice(0, 12))));
console.log(await p.evaluate(() => JSON.stringify({ root: document.querySelector("main")?.className, body: document.body.className })));
await b.close();
