import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const ctx = await chromium.launchPersistentContext("/tmp/bz-ada", { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
const p = ctx.pages()[0] ?? (await ctx.newPage());
await p.goto(B + "/", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1200);
for (const d of "123456") { await p.getByRole("button", { name: d, exact: true }).first().click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(120); }
console.log("VOR OK", (await p.locator("body").innerText()).slice(0, 120).replace(/\n+/g, " | "));
await p.getByRole("button", { name: "OK", exact: true }).click({ timeout: 3000 }).catch((e) => console.log("OK-FEHLER", String(e).slice(0, 50)));
await p.waitForTimeout(3000);
console.log("NACH OK URL", p.url());
console.log("NACH OK TEXT", (await p.locator("body").innerText()).slice(0, 160).replace(/\n+/g, " | "));
await p.goto(B + "/familieparty", { waitUntil: "domcontentloaded" });
await p.waitForTimeout(1500);
console.log("MENU", (await p.locator("body").innerText()).slice(0, 260).replace(/\n+/g, " | "));
console.log("KNÖPFE", JSON.stringify(await p.locator("button:visible, a:visible").evaluateAll((ns) => ns.map((n) => (n.textContent ?? "").trim().slice(0, 24)).filter(Boolean).slice(0, 18))));
await p.screenshot({ path: "screenshots/runde-bz/00-menu.png" });
await ctx.close();
