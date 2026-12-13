import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const page = await browser.newPage();
await page.goto("http://127.0.0.1:3008/", { waitUntil: "domcontentloaded" });
const texts = [
  "Staubsaugen, Staubwischen, Bodenwischen, Bett machen, lüften, Ordnung, Müll",
  "Schuhe & Jacken ordentlich, grober Schmutz weg, Rumliegendes wegräumen",
  "Arbeitsflächen abwischen, Spüle sauber hinterlassen, Müll rausbringen",
];
console.log(JSON.stringify(await page.evaluate((list) => {
  const out = [];
  for (const size of [28, 26, 24, 22]) {
    const el = document.createElement("span");
    el.style.cssText = `position:absolute;white-space:nowrap;font-size:${size}px;font-family:inherit;line-height:1.06`;
    document.body.appendChild(el);
    for (const text of list) {
      el.textContent = text;
      out.push({ size, len: text.length, width: Math.round(el.getBoundingClientRect().width) });
    }
    el.remove();
  }
  return out;
}, texts)));
await browser.close();
