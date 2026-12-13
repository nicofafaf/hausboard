import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const context = await browser.newContext({ storageState: "tmp/am-live-state.json", viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
await page.goto("https://hausnsu.de/abend", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2000);
const info = await page.evaluate(() => {
  const forms = [...document.querySelectorAll("form")].map((f) => ({ action: f.getAttribute("action"), text: (f.textContent || "").trim().slice(0, 40), inputs: [...f.querySelectorAll("input")].map((i) => [i.name, (i.value || "").slice(0, 12)]) }));
  return { url: location.pathname, title: document.title, forms: forms.slice(0, 12), formsCount: forms.length, buttons: [...document.querySelectorAll("button")].slice(0, 12).map((b) => (b.textContent || "").trim().slice(0, 24)) };
});
console.log(JSON.stringify(info));
await browser.close();
