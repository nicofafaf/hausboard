import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
fs.mkdirSync("screenshots/runde-bu", { recursive: true });
const errs = [];
const tv = await b.newPage({ viewport: { width: 1920, height: 1080 } });
tv.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
tv.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=3`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(2000);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
console.log("code", code);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(300);
const shots = [];
for (let i = 0; i < 6; i += 1) {
  await tv.waitForTimeout(400);
  const info = await tv.evaluate(() => {
    const start = document.querySelector(".fp-uebergang--start");
    return {
      start: start ? start.innerText.slice(0, 160) : null,
      phase: document.querySelector(".fp-tv__kicker")?.textContent ?? null,
      min: Math.min(...[...document.querySelectorAll(".fp-tv *")].filter((n) => n.childElementCount === 0 && n.textContent?.trim()).map((n) => parseFloat(getComputedStyle(n).fontSize) || 99)),
    };
  });
  if (info.start && !shots.includes("start")) {
    await tv.screenshot({ path: "screenshots/runde-bu/01-rundenstart.png" });
    shots.push("start");
    console.log("rundenstart:", info.start.replace(/\n/g, " | "), "minPx", info.min);
  }
}
await tv.screenshot({ path: "screenshots/runde-bu/02-tv.png" });
const bu = await tv.evaluate(() => (window.__bu ?? []).map((m) => ({ name: m.name, ms: Math.round(m.end - m.start) })));
console.log("__bu", JSON.stringify(bu));
console.log("errors", JSON.stringify(errs));
await b.close();
