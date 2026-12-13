import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const klick = async (p, re) => p.evaluate((src) => {
  const r = new RegExp(src);
  const b = [...document.querySelectorAll("button, a")].find((x) => r.test((x.textContent ?? "").replace(/\s+/g, " ").trim()));
  b?.click();
  return b ? (b.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 26) : null;
}, re.source ?? re);
const text = async (p) => (await p.locator("body").innerText()).replace(/\n+/g, " | ");
async function login(dir, pin) {
  const ctx = await chromium.launchPersistentContext(dir, { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
  const p = ctx.pages()[0] ?? (await ctx.newPage());
  await p.goto(B + "/", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(900);
  const wert = await p.evaluate(() => document.querySelector('input[name="code"]')?.value);
  if (!wert) { for (const d of pin) { await klick(p, new RegExp(`^${d}$`)); await p.waitForTimeout(200); } await klick(p, /^OK$/); await p.waitForTimeout(3000); }
  return { ctx, p };
}
const a = await login("/tmp/bz-ada", "12345");
const b = await login("/tmp/bz-bo", "54321");
await a.p.goto(B + "/familieparty", { waitUntil: "domcontentloaded" });
await a.p.waitForTimeout(900);
await klick(a.p, /FamilieParty starten/);
await a.p.waitForTimeout(2500);
const code = (await text(a.p)).match(/Raum\s*(\d{4,6})/)?.[1];
console.log("RAUM", code);
await b.p.goto(`${B}/spiele/beitreten?code=${code}`, { waitUntil: "domcontentloaded" });
await b.p.waitForTimeout(1200);
console.log("BEITRETEN-BTN", JSON.stringify(await b.p.locator("button:visible").evaluateAll((ns) => ns.map((n) => (n.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 20)))));
console.log("BEITRETEN-KLICK", await klick(b.p, /Beitreten|Mitmachen|Raum|Los/i));
await b.p.waitForTimeout(2500);
console.log("B", b.p.url(), (await text(b.p)).slice(0, 180));
await a.p.waitForTimeout(800);
console.log("A BTN", JSON.stringify(await a.p.locator("button:visible").evaluateAll((ns) => ns.map((n) => (n.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 22)).slice(0, 10))));
await a.p.screenshot({ path: "screenshots/runde-bz/02-lobby.png" });
await b.p.screenshot({ path: "screenshots/runde-bz/03-handy-lobby.png" });
await a.ctx.close(); await b.ctx.close();
