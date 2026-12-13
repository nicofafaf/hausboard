import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const env = { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" };
const args = ["--no-sandbox"];
const tvB = await chromium.launch({ executablePath: "/tmp/chromium", args, env });
const padB = await chromium.launch({ executablePath: "/tmp/chromium", args, env });
const errs = [];
const tv = await tvB.newPage({ viewport: { width: 1920, height: 1080 } });
tv.on("pageerror", (e) => errs.push("tv " + String(e).slice(0, 100)));
const cdp = await tv.context().newCDPSession(tv);
const shot = async (name) => {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  fs.writeFileSync(`screenshots/runde-bx/${name}.png`, Buffer.from(data, "base64"));
};
const T = { ada: "yWWWWSawFg1lBcbGMNrYNEGC76YBSkym1PSzshGHWWE", bo: "casX95Zs-9PgZ4KCn8f7pTcP9chzde4FJl0NjkP2VGU" };
const mkPad = async (who) => {
  const c = await padB.newContext({ viewport: { width: 390, height: 844 } });
  await c.addCookies([{ name: "hausboard_session", value: T[who], domain: "127.0.0.1", path: "/" }]);
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push("pad " + String(e).slice(0, 100)));
  return p;
};
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=15`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1500);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
console.log("code", code);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
const pa = await mkPad("ada"); const pb = await mkPad("bo");
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
await tv.evaluate(() => {
  const w = window;
  w.__bx = { stufen: [] };
  const map = [["start", ".fp-uebergang--start"], ["runde", ".fp-uebergang--runde"], ["ansage", ".fp-game__countdown"], ["ergebnis", ".fp-result"], ["finale", ".fp-finale"], ["countdown", ".fp-game__countdown"]];
  let offen = new Set();
  new MutationObserver(() => {
    for (const [name, sel] of map) {
      const el = document.querySelector(sel);
      if (el && !offen.has(name)) { offen.add(name); w.__bx.stufen.push({ name, art: "auf", ms: Date.now() }); }
      if (!el && offen.has(name)) { offen.delete(name); w.__bx.stufen.push({ name, art: "zu", ms: Date.now() }); }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true });
});
const st = async () => (await fetch(`${B}/api/spiele/${code}/state?view=tv`)).json();
const check = async () => tv.evaluate(() => {
  const box = (n) => n.getBoundingClientRect();
  const sichtbar = [...document.querySelectorAll(".fp-tv *")].filter((n) => {
    if (!(n.textContent ?? "").trim() || n.childElementCount > 0) return false;
    const r = box(n); const s = getComputedStyle(n);
    return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && Number(s.opacity) > 0;
  });
  const unten = sichtbar.filter((n) => box(n).bottom > innerHeight + 1).map((n) => (n.textContent ?? "").trim().slice(0, 28));
  const rechts = sichtbar.filter((n) => box(n).right > innerWidth + 1).map((n) => (n.textContent ?? "").trim().slice(0, 28));
  const klein = Math.min(...sichtbar.map((n) => parseFloat(getComputedStyle(n).fontSize) || 99));
  const scroller = [...document.querySelectorAll(".fp-tv, .fp-tv *")].filter((n) => n.scrollHeight > n.clientHeight + 2 && getComputedStyle(n).overflowY !== "visible").length;
  return { klein, unten: unten.slice(0, 3), rechts: rechts.slice(0, 3), scroller, doc: document.documentElement.scrollHeight, body: document.body.scrollHeight, ih: innerHeight };
});
const seen = new Set();
async function stufe(name) {
  if (seen.has(name)) return;
  seen.add(name);
  const c = await check();
  await shot(name);
  console.log("STUFE", name, JSON.stringify(c));
}
const SELEKTOREN = [".fp-pad__roll-button", ".fp-junction__target", ".fp-pad__bigtap", ".gamepad__primary", ".mini-btn", "[data-mini] button", "form button.btn", "button.btn"];
const stop = /Duell fordern|Kaufen|Shop|Aufgeben|Menü|Ton |Bewegung |Verlassen/i;
async function padKlick(p) {
  const bevorzugt = p.getByRole("button", { name: /Würfeln|Weiter|Bestätigen|Abgeben|Starten|Nochmal|Fertig|Einzahlen|Ziehen/i }).filter({ visible: true });
  const bn = await bevorzugt.count().catch(() => 0);
  for (let i = 0; i < bn; i += 1) {
    const t = bevorzugt.nth(i);
    if (await t.isDisabled().catch(() => true)) continue;
    await t.click({ timeout: 1500, noWaitAfter: true }).catch(() => {});
    return "bevorzugt";
  }
  const btns = p.locator("button:visible");
  const n = await btns.count();
  for (let i = 0; i < n; i += 1) {
    const t = btns.nth(i);
    if (await t.isDisabled().catch(() => true)) continue;
    const txt = ((await t.textContent()) ?? "").trim();
    if (!txt || stop.test(txt)) continue;
    await t.click({ timeout: 1200, noWaitAfter: true }).catch(() => {});
    return txt.slice(0, 20);
  }
  return null;
}
async function padSpiel(p) {
  try {
    const range = p.locator('input[type="range"]');
    if (await range.count()) await range.first().evaluate((el) => { const m = Number(el.max || 100); el.value = String(Math.round(m * 0.5)); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }).catch(() => {});
    const num = p.locator('input[type="number"]');
    if (await num.count()) await num.first().fill("5").catch(() => {});
    for (let k = 0; k < 8; k += 1) { if (!(await padKlick(p))) break; await p.waitForTimeout(400).catch(() => {}); }
  } catch (e) { console.log("PAD-FEHLER", String(e).slice(0, 60)); }
}
let lastRound = 0, stuck = 0, lastPhase = "", letzterMini = null;
for (let i = 0; i < 500; i += 1) {
  const s = await st();
  if (s.round !== lastRound) { lastRound = s.round; await tv.waitForTimeout(250); await stufe(`runde-${s.round}`); }
  if (s.minigame?.gameId && s.minigame.gameId !== letzterMini) {
    letzterMini = s.minigame.gameId;
    await tv.waitForTimeout(200); await stufe(`ansage-${s.minigame.status}`);
  }
  if (s.phase === "finale") { await tv.waitForTimeout(300); await stufe("finale"); }
  if (s.phase === "ergebnis") { await tv.waitForTimeout(300); await stufe("ergebnis"); break; }
  if (s.phase === lastPhase) stuck += 1; else { stuck = 0; lastPhase = s.phase; }
  if (stuck > 14) { console.log("HAENGT", s.phase, s.minigame?.status, JSON.stringify(await pa.locator("button:visible").evaluateAll((ns) => ns.map((x) => (x.textContent ?? "").trim().slice(0, 24)).slice(0, 10)))); break; }
  const clicked = (await padKlick(pa)) ?? (await padKlick(pb));
  if (!clicked) { await padSpiel(pa); await padSpiel(pb); await new Promise((r) => setTimeout(r, 500)); }
  else await new Promise((r) => setTimeout(r, 450));
}
const bx = await tv.evaluate(() => window.__bx ?? null);
const end = await st();
console.log("ENDE", end.round, end.phase);
console.log("BX", JSON.stringify(bx));
console.log("ERRS", JSON.stringify(errs.slice(0, 5)));
fs.writeFileSync("/tmp/bx.json", JSON.stringify({ code, bx, end, errs, seen: [...seen] }, null, 2));
await tvB.close(); await padB.close();
