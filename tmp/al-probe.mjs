import { chromium } from "playwright-core";
const browser = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto("http://127.0.0.1:3008/tv/buehne", { waitUntil: "domcontentloaded" });
const out = await page.evaluate(() => {
  const text = "Staubsaugen, Staubwischen, Bodenwischen, Bett machen, lüften, Ordnung, Müll";
  const el = document.createElement("div");
  el.style.cssText = "position:absolute;visibility:hidden;font-size:28px;line-height:1.06;font-family:var(--font-body, system-ui);";
  el.textContent = text;
  document.body.appendChild(el);
  const res = [];
  for (let w = 400; w <= 1200; w += 10) {
    el.style.width = w + "px";
    const h = el.getBoundingClientRect().height;
    res.push([w, Math.round(h), Math.round(h / 29.68)]);
  }
  el.remove();
  const first2 = res.find(([, , lines]) => lines <= 2);
  return { first2, sample: res.filter(([w]) => w % 100 === 0) };
});
console.log(JSON.stringify(out));
await browser.close();
