import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/local-state.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await c.newPage();
p.on("console", (m) => console.log("CONSOLE", m.text().slice(0, 80)));
await p.goto("http://127.0.0.1:3008/", { waitUntil: "networkidle" });
console.log("wrapper", await p.evaluate(() => !!document.querySelector(".areaswipe")));
await p.evaluate(() => {
  const el = document.querySelector(".areaswipe");
  el.addEventListener("pointerdown", () => console.log("pd"));
  el.addEventListener("pointerup", () => console.log("pu"));
  el.addEventListener("pointercancel", () => console.log("pc"));
});
await p.mouse.move(330, 300); await p.mouse.down();
for (let i = 1; i <= 8; i++) await p.mouse.move(330 - (270 * i) / 8, 300);
await p.mouse.up();
await p.waitForTimeout(1200);
console.log("url", p.url());
await b.close();
