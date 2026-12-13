import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
for (const path of ["/woche", "/muell", "/bereich/spiele"]) {
  const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await c.newPage();
  await p.goto("http://127.0.0.1:3008" + path, { waitUntil: "networkidle" });
  await p.waitForTimeout(800);
  console.log(path, await p.evaluate(() => JSON.stringify([...document.querySelectorAll("a, button, [role=button], input, select, textarea, summary")].map((el) => { const r = el.getBoundingClientRect(); return { cls: (el.className || el.tagName).toString().slice(0, 40), t: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w > 0 && (x.w < 44 || x.h < 44)))));
  await c.close();
}
await b.close();
