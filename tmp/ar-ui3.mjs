import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
await page.goto("https://hausnsu.de/haushalt", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
const info = await page.evaluate(() => {
  const forms = [...document.querySelectorAll("form")].map((f) => ({ action: f.getAttribute("action"), text: (f.textContent || "").trim().slice(0, 30), inputs: [...f.querySelectorAll("input")].map((i) => [i.name, (i.value || "").slice(0, 10)]) }));
  const btns = [...document.querySelectorAll("button")].map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 30));
  return { url: location.pathname, formsCount: forms.length, forms: forms.slice(0, 6), buttons: btns.slice(0, 20) };
});
console.log(JSON.stringify(info));
await page.screenshot({ path: "tmp/ar-haushalt.png" });
await browser.close();
