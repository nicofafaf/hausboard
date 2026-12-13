import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
fs.mkdirSync("screenshots/runde-ca", { recursive: true });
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
const tvB = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env });
const tv = await tvB.newPage({ viewport: { width: 1920, height: 1080 } });
tv.on("crash", () => console.log("CRASH"));
tv.on("pageerror", (e) => console.log("ERR", String(e).slice(0, 90)));
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1000);
await klick(a.p, /Runde starten/);
await new Promise((r) => setTimeout(r, 1200));
await a.p.goto(`${B}/spiele/familieparty/${code}`, { waitUntil: "domcontentloaded" });
await b.p.goto(`${B}/spiele/familieparty/${code}`, { waitUntil: "domcontentloaded" });
await new Promise((r) => setTimeout(r, 1200));
const t0 = Date.now();
const gesehen = new Map();
const stufe = async (name) => { if (gesehen.has(name)) return; gesehen.set(name, Date.now() - t0); try { await tv.screenshot({ path: `screenshots/runde-ca/${String(gesehen.size).padStart(2, "0")}-${name}.png` }); console.log("STUFE", name, gesehen.get(name), "ms"); } catch (e) { console.log("SHOT-FEHLER", name, String(e).slice(0, 50)); } };
for (let i = 0; i < 320; i += 1) {
  let t = "";
  try { t = await text(tv); } catch { console.log("TV WEG bei", i); break; }
  if (/ist dran/.test(t)) await stufe("rundenstart");
  if (/Minispiel/i.test(t)) await stufe("ansage");
  if (/Countdown|\b3\b/.test(t) && /Minispiel/i.test(t)) await stufe("countdown");
  if (/Hafen|Blitz|Turm|Pegel|Rathaus|Sortieren|Farbcode|Merkfolge|Zahlenjagd/.test(t)) await stufe("buehne");
  if (/Rangliste|Punkte|Siegerehrung|Ergebnis/i.test(t)) await stufe("ergebnis");
  if (/Zwischenstand/i.test(t)) await stufe("rundenwechsel");
  if (/Finale|Schleuse Horkheim/i.test(t)) await stufe("finale");
  if (i < 3) console.log("PAD", i, (await text(a.p).catch(() => "?" )).slice(0, 90), "||", (await text(b.p).catch(() => "?")).slice(0, 90));
  if (/Würfeln/.test(await text(a.p).catch(() => ""))) await klick(a.p, /Würfeln/);
  if (/Würfeln/.test(await text(b.p).catch(() => ""))) await klick(b.p, /Würfeln/);
  await klick(a.p, /Bestätigen|Weiter/); await klick(b.p, /Bestätigen|Weiter/);
  const range = a.p.locator('input[type="range"]');
  if (await range.count().catch(() => 0)) { await range.first().evaluate((el) => { const m = Number(el.max || 100); el.value = String(Math.round(m / 2)); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }).catch(() => {}); }
  await klick(a.p, /Abgeben|Bestätigen|Strecke|Schätzen|Senden/);
  await new Promise((r) => setTimeout(r, 400));
  if (gesehen.has("ergebnis") && i > 40) break;
}
console.log("TEXT ENDE", (await text(tv).catch(() => "?")).slice(0, 150));
console.log("GESEHEN", JSON.stringify([...gesehen]));
await a.ctx.close(); await b.ctx.close(); await tvB.close().catch(() => {});
