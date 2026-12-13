import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const ctx = await chromium.launchPersistentContext("/tmp/bz-ada", { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
const p = ctx.pages()[0] ?? (await ctx.newPage());
await p.goto(B + "/", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1200);
const ok = p.getByRole("button", { name: "OK", exact: true });
console.log("OK-BOX", JSON.stringify(await ok.boundingBox()));
console.log("VIEW", JSON.stringify(await p.evaluate(() => ({ ih: innerHeight, sh: document.documentElement.scrollHeight }))));
for (const d of "123456") { await p.getByRole("button", { name: d, exact: true }).first().click({ timeout: 2000, force: true }).catch(() => {}); await p.waitForTimeout(120); }
console.log("TEXT NACH ZIFFERN", (await p.locator("body").innerText()).slice(0, 120).replace(/\n+/g, " | "));
await ok.click({ force: true, timeout: 3000 }).catch((e) => console.log("FORCE-FEHLER", String(e).slice(0, 40)));
await p.waitForTimeout(3000);
console.log("URL", p.url());
console.log("TEXT", (await p.locator("body").innerText()).slice(0, 120).replace(/\n+/g, " | "));
await ctx.close();
