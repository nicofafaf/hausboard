import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const klick = async (p, re) => p.evaluate((src) => {
  const r = new RegExp(src);
  const b = [...document.querySelectorAll("button, a")].find((x) => r.test((x.textContent ?? "").replace(/\s+/g, " ").trim()) && !x.disabled);
  b?.click();
  return b ? (b.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 26) : null;
}, re.source ?? re);
const text = async (p) => (await p.locator("body").innerText()).replace(/\n+/g, " | ");
async function login(dir, pin) {
  const ctx = await chromium.launchPersistentContext(dir, { executablePath: "/tmp/chromium", args: ["--no-sandbox"], env, viewport: { width: 390, height: 844 } });
  const p = ctx.pages()[0] ?? (await ctx.newPage());
  await p.goto(B + "/", { waitUntil: "domcontentloaded" });
  await p.waitForTimeout(800);
  const wert = await p.evaluate(() => document.querySelector('input[name="code"]')?.value);
  if (!wert) { for (const d of pin) { await klick(p, new RegExp(`^${d}$`)); await p.waitForTimeout(180); } await klick(p, /^OK$/); await p.waitForTimeout(2800); }
  return { ctx, p };
}
const a = await login("/tmp/bz-ada", "12345");
const b = await login("/tmp/bz-bo", "54321");
await a.p.goto(B + "/familieparty", { waitUntil: "domcontentloaded" });
await a.p.waitForTimeout(800);
await klick(a.p, /FamilieParty starten/);
await a.p.waitForTimeout(2200);
const code = (await text(a.p)).match(/Raum\s*(\d{4,6})/)?.[1];
await b.p.goto(`${B}/spiele/beitreten?code=${code}`, { waitUntil: "domcontentloaded" });
await b.p.waitForTimeout(1400);
console.log("RAUM", code);
const tvB = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env });
tvB.on("disconnected", () => console.log("TV-BROWSER WEG"));
const tv = await tvB.newPage({ viewport: { width: 1920, height: 1080 } });
tv.on("crash", () => console.log("TV-PAGE CRASH"));
tv.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 120)));
tv.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 120)); });
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1200);
console.log("TV TEXT", (await text(tv)).slice(0, 100));
await klick(a.p, /Runde starten/);
for (let i = 0; i < 10; i += 1) {
  await new Promise((r) => setTimeout(r, 1500));
  const lebt = tvB.isConnected();
  console.log("t", i, "lebt", lebt, lebt ? (await text(tv).catch(() => "?" )).slice(0, 90) : "weg");
  if (!lebt) break;
}
await a.ctx.close(); await b.ctx.close(); await tvB.close().catch(() => {});
