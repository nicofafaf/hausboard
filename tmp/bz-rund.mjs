import fs from "node:fs";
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
await b.p.waitForTimeout(1500);
console.log("RAUM", code);
const tvCtx = await chromium.launchPersistentContext("/tmp/bz-tv", { executablePath: "/tmp/chromium", args: ["--no-sandbox", "--disable-webgl"], env, viewport: { width: 1920, height: 1080 } });
const tv = tvCtx.pages()[0] ?? (await tvCtx.newPage());
await tv.goto(B + "/", { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(800);
if (await tv.evaluate(() => Boolean(document.querySelector('input[name="code"]')))) {
  for (const d of "12345") { await tv.evaluate((t) => { const x = [...document.querySelectorAll("button")].find((y) => (y.textContent ?? "").trim() === t); x?.click(); }, d); await tv.waitForTimeout(180); }
  await tv.evaluate(() => { const x = [...document.querySelectorAll("button")].find((y) => (y.textContent ?? "").trim() === "OK"); x?.click(); });
  await tv.waitForTimeout(2800);
}
const errs = [];
tv.on("pageerror", (e) => errs.push(String(e).slice(0, 90)));
const cdp = await tv.context().newCDPSession(tv);
const schuss = async (name) => { const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }); fs.writeFileSync(`screenshots/runde-bz/${name}.png`, Buffer.from(data, "base64")); };
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1500);
await tv.evaluate(() => {
  const w = window; w.__bz = [];
  const merker = new Set();
  new MutationObserver(() => {
    const t = document.body.innerText;
    const stufen = [["minispiel", /Minispiel/], ["countdown", /\b3\b/], ["ergebnis", /Ergebnis|Siegerehrung/], ["runde", /Zwischenstand/]];
    for (const [n, r] of stufen) {
      const da = r.test(t);
      if (da && !merker.has(n)) { merker.add(n); w.__bz.push({ n, t: Date.now() }); }
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
});
console.log("TV", tv.url(), (await text(tv)).slice(0, 120));
await a.p.waitForTimeout(600);
console.log("START", await klick(a.p, /Runde starten/));
const gesehen = new Set();
const stufe = async (name) => { if (gesehen.has(name)) return; gesehen.add(name); await schuss(name); console.log("STUFE", name, (await text(tv)).slice(0, 140)); };
for (let i = 0; i < 260; i += 1) {
  const t = await text(tv);
  if (/Minispiel|Countdown/.test(t)) await stufe("04-ansage");
  if (/geschätzt|Treffer|Rangliste|Punkte/.test(t)) await stufe("05-ergebnis");
  if (/Zwischenstand|Runde \d+ vorbei/.test(t)) await stufe("06-rundenwechsel");
  const p = (await text(a.p)).includes("dran") ? a.p : b.p;
  const c = await klick(a.p, /Würfeln|Runde starten/) ?? await klick(b.p, /Würfeln/);
  if (!c) {
    const d = await klick(a.p, /Bestätigen|Weiter|Abgeben|OK/) ?? await klick(b.p, /Bestätigen|Weiter|Abgeben|OK/);
    if (!d) { await a.p.waitForTimeout(900); continue; }
  }
  await a.p.waitForTimeout(900);
  if (gesehen.has("05-ergebnis") && gesehen.has("04-ansage")) { if (/Runde \d+/.test(await text(a.p))) break; }
}
const bz = await tv.evaluate(() => window.__bz);
console.log("BZ", JSON.stringify(bz));
console.log("ERR", JSON.stringify(errs.slice(0, 4)));
console.log("HANDY", (await text(a.p)).slice(0, 120));
await schuss("09-ende");
await a.ctx.close(); await b.ctx.close(); await tvCtx.close();
