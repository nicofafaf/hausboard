import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const ctx = await chromium.launchPersistentContext("/tmp/bz-ada", { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
const p = ctx.pages()[0] ?? (await ctx.newPage());
await p.goto(B + "/", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1200);
const tippe = async (t) => p.evaluate((txt) => { const b = [...document.querySelectorAll("button")].find((x) => (x.textContent ?? "").trim() === txt); b?.click(); }, t);
for (const d of "123456") { await tippe(d); await p.waitForTimeout(150); }
console.log("CODE-FELD", await p.evaluate(() => [...document.querySelectorAll("input")].map((i) => `${i.name}=${i.value}`).join(",")));
await tippe("OK");
await p.waitForTimeout(3000);
console.log("URL", p.url());
console.log("TEXT", (await p.locator("body").innerText()).slice(0, 140).replace(/\n+/g, " | "));
await ctx.close();
