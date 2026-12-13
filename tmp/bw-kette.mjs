import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const TAG = "bv";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox", "--mute-audio", "--disable-audio-output", "--disable-webgl"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const errs = [];
const tv = await b.newPage({ viewport: { width: 1920, height: 1080 } });
tv.on("pageerror", (e) => errs.push(String(e).slice(0, 140)));
tv.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 140)); });
const mkPad = async () => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 140)));
  return p;
};
const pa = await mkPad();
const pb = await mkPad();
await tv.goto(`${B}/dev/familieparty?neu=1&spieler=2&lobby=1&dauer=15`, { waitUntil: "domcontentloaded" });
await tv.waitForTimeout(1500);
const code = await tv.evaluate(() => (document.body.innerText.match(/Raum\s*(\d{4,6})/i) || [])[1]);
console.log("code", code);
await tv.goto(`${B}/dev/familieparty?code=${code}&a=start`, { waitUntil: "domcontentloaded" });
await tv.goto(`${B}/dev/familieparty?code=${code}&only=tv`, { waitUntil: "domcontentloaded" });
await pa.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:ada`, { waitUntil: "domcontentloaded" });
await pb.goto(`${B}/dev/familieparty?code=${code}&only=pad&me=p:bo`, { waitUntil: "domcontentloaded" });
await tv.evaluate(() => {
  const w = window;
  w.__stufen = [];
  w.__beob = new Set();
  new MutationObserver(() => {
    const map = [["start", ".fp-uebergang--start"], ["runde", ".fp-uebergang--runde"], ["ansage", ".fp-game__countdown"], ["ergebnis", ".fp-result"], ["finale", ".fp-finale"]];
    for (const [name, sel] of map) {
      const el = document.querySelector(sel);
      if (el && !w.__beob.has(name)) {
        w.__beob.add(name);
        w.__stufen.push({ name, at: Math.round(performance.now()) });
        setTimeout(() => w.__beob.delete(name), 50);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
});
const st = async () => (await tv.evaluate(async (c) => (await fetch(`/api/spiele/${c}/state?view=tv`)).json(), code));
const SELEKTOREN = [".fp-pad__roll-button", ".fp-junction__target", ".fp-pad__bigtap", ".gamepad__primary", ".fp-mini__knopf", "[data-mini] button", "form button.btn"];
const VERBOTEN = /Duell fordern|Kaufen|Shop|Aufgeben|Menü|Ton |Bewegung /i;
let stuck = 0, lastPhase = "", lastRound = 0, best = 0;
const shots = [];
async function szene(name) {
  if (shots.includes(name)) return;
  const info = await tv.evaluate(() => {
    const alle = [...document.querySelectorAll(".fp-tv *")].filter((n) => n.childElementCount === 0 && (n.textContent ?? "").trim());
    const sichtbar = alle.filter((n) => { const r = n.getBoundingClientRect(); const s = getComputedStyle(n); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.opacity !== "0" && r.top < innerHeight && r.bottom > 0; });
    const klein = sichtbar.map((n) => parseFloat(getComputedStyle(n).fontSize) || 99).sort((a, z) => a - z)[0] ?? null;
    const cut = [...document.querySelectorAll(".fp-tv *")].filter((n) => n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== "visible").length;
    const cutText = sichtbar.filter((n) => n.scrollWidth > n.clientWidth + 2).map((n) => (n.textContent ?? "").trim().slice(0, 40)).slice(0, 3);
    const scroll = document.documentElement.scrollHeight > innerHeight + 2;
    return { klein, cut, cutText, scroll };
  });
  await tv.screenshot({ path: `screenshots/runde-bw/${String(shots.length + 1).padStart(2, "0")}-${name}.png` });
  shots.push(name);
  console.log("STUFE", name, JSON.stringify(info));
}
async function spiele(pad) {
  try {
  const range = pad.locator('input[type="range"]');
  if (await range.count()) {
    await range.first().evaluate((el) => { const max = Number(el.max || 100); el.value = String(Math.round(max * 0.45 + Math.random() * max * 0.1)); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }).catch(() => {});
  }
  const num = pad.locator('input[type="number"]');
  if (await num.count()) await num.first().fill(String(3 + Math.floor(Math.random() * 6))).catch(() => {});
  for (let k = 0; k < 6; k += 1) {
    const btn = pad.locator("button:visible").filter({ hasNotText: VERBOTEN });
    const n = await btn.count();
    let done = false;
    for (let i = 0; i < n; i += 1) {
      const t = btn.nth(i);
      if (await t.isDisabled().catch(() => true)) continue;
      const txt = ((await t.textContent()) ?? "").trim();
      if (!txt) continue;
      await t.click({ timeout: 1500 }).catch(() => {});
      done = true;
      break;
    }
    if (!done) break;
    await pad.waitForTimeout(500).catch(() => {});
  }
  } catch (e) { console.log("PAD-WEG", String(e).slice(0, 60)); }
}
for (let i = 0; i < 600; i += 1) {
  const s = await st();
  if (s.round !== lastRound) { lastRound = s.round; await szene(`runde-${s.round}`); }
  if (s.phase === "ergebnis") { await szene("siegerehrung"); break; }
  if (s.phase === "finale") await szene("finale");
  if (s.minigame?.gameId) {
    if (s.minigame.status === "lauf" && !shots.includes(`mini-${s.minigame.gameId}`)) await szene(`mini-${s.minigame.gameId}`);
  }
  if (s.phase === lastPhase && s.minigame?.status === "lauf") stuck += 1; else stuck = 0;
  lastPhase = s.phase;
  if (stuck > 10) {
    const labels = [];
    for (const p of [pa, pb]) labels.push(await p.locator("button:visible").evaluateAll((ns) => ns.map((x) => ({ t: (x.textContent ?? "").trim().slice(0, 28), d: x.disabled })).slice(0, 10)));
    console.log("HAENGT", s.phase, s.minigame?.status, JSON.stringify(labels));
    break;
  }
  let clicked = null;
  for (const pad of [pa, pb]) {
    for (const sel of SELEKTOREN) {
      const n = await pad.locator(sel).count();
      for (let k = 0; k < n; k += 1) {
        const t = pad.locator(sel).nth(k);
        const label = ((await t.textContent()) ?? "").trim().slice(0, 24);
        if (VERBOTEN.test(label)) continue;
        if (await t.isDisabled().catch(() => true)) continue;
        if (!(await t.isVisible().catch(() => false))) continue;
        await t.click({ timeout: 2000, noWaitAfter: true }).catch(() => {});
        clicked = `${sel} :: ${label}`;
        break;
      }
      if (clicked) break;
    }
    if (clicked) { await pad.waitForTimeout(300); break; }
  }
  if (!clicked) {
    await spiele(pa);
    await spiele(pb);
    await tv.waitForTimeout(500);
  }
}
await tv.waitForTimeout(400);
const bu = await tv.evaluate(() => (window.__bu ?? []).map((m) => ({ name: m.name, ms: Math.round(m.end - m.start) })));
const bf = await tv.evaluate(() => (window.__bf ?? []).map((m) => ({ name: m.name, ms: Math.round(m.end - m.start) })));
const end = await st();
console.log("RUNDE", end.round, "PHASE", end.phase, "MINIGAMES", end.minigame?.gameId ?? null);
console.log("BU", JSON.stringify(bu));
console.log("BF", JSON.stringify(bf));
console.log("SHOTS", JSON.stringify(shots));
console.log("ERRS", JSON.stringify(errs.slice(0, 6)));
fs.writeFileSync("/tmp/bw.json", JSON.stringify({ code, bu, bf, shots, errs, end }, null, 2));
await b.close();
