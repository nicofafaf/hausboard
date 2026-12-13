import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const klick = async (p, muster) => p.evaluate((re) => {
  const r = new RegExp(re);
  const b = [...document.querySelectorAll("button, a")].find((x) => r.test((x.textContent ?? "").replace(/\s+/g, " ").trim()));
  b?.click();
  return b ? (b.textContent ?? "").trim().slice(0, 24) : null;
}, muster.source ?? muster);
const text = async (p) => (await p.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 400);
async function login(dir, pin) {
  const ctx = await chromium.launchPersistentContext(dir, { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
  const p = ctx.pages()[0] ?? (await ctx.newPage());
  await p.goto(B + "/", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(900);
  const wert = await p.evaluate(() => document.querySelector('input[name="code"]')?.value);
  if (wert === "" || wert === undefined) {
    for (const d of pin) { await klick(p, new RegExp(`^${d}$`)); await p.waitForTimeout(200); }
    await klick(p, /^OK$/);
    await p.waitForTimeout(3000);
  }
  return { ctx, p };
}
const a = await login("/tmp/bz-ada", "12345");
const b = await login("/tmp/bz-bo", "54321");
console.log("A", a.p.url(), await text(a.p).then((t) => t.slice(0, 60)));
console.log("B", b.p.url(), await text(b.p).then((t) => t.slice(0, 60)));
await a.p.goto(B + "/familieparty", { waitUntil: "domcontentloaded" });
await a.p.waitForTimeout(1000);
console.log("START-KLICK", await klick(a.p, /FamilieParty starten/));
await a.p.waitForTimeout(2500);
console.log("A NACH START", a.p.url(), (await text(a.p)).slice(0, 300));
console.log("A BTN", JSON.stringify(await a.p.locator("button:visible").evaluateAll((ns) => ns.map((n) => (n.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 24)).slice(0, 16))));
await a.p.screenshot({ path: "screenshots/runde-bz/02-lobby.png" });
await a.ctx.close(); await b.ctx.close();
