import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const c = await b.newContext({ storageState: "tmp/ba-a.json", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await c.newPage();
await p.goto(`${B}/familieparty/spiel`, { waitUntil: "domcontentloaded" });
await p.waitForTimeout(4000);
console.log("url", p.url());
for (const name of [/Partie starten/, /15 Min\./, /^2$/, /Weiter zu den Charakteren/, /Raum öffnen/]) {
  const btn = p.getByRole("button", { name }).first();
  const n = await btn.count();
  console.log(String(name), n);
  if (n) { await btn.evaluate((e) => e.click()).catch((e) => console.log("click fail", String(e).slice(0,60))); await p.waitForTimeout(1200); }
}
await p.waitForTimeout(1500);
console.log("after", p.url());
console.log("text", (await p.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\n/g, " | "));
await p.screenshot({ path: "/tmp/be-debug.png" });
await b.close();
