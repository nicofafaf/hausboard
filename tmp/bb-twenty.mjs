import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const errs = { nico: [], selina: [], tv: [] };
const mk = async (f, vp, key) => {
  const c = await b.newContext({ storageState: f, viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/navigator.vibrate|AudioContext/.test(m.text())) errs[key].push(m.text().slice(0, 100)); });
  p.on("pageerror", (e) => errs[key].push(String(e).slice(0, 100)));
  return p;
};
const nico = await mk("tmp/ba-a.json", { width: 390, height: 844 }, "nico");
const selina = await mk("tmp/ba-b.json", { width: 390, height: 844 }, "selina");
const tv = await mk("tmp/ba-a.json", { width: 1920, height: 1080 }, "tv");

await nico.goto(`${B}/familieparty/spiel`, { waitUntil: "networkidle" });
await nico.waitForTimeout(400);
await nico.getByRole("button", { name: /Partie starten/ }).first().evaluate((e) => e.click());
await nico.waitForTimeout(600);
await nico.getByRole("button", { name: "15 Min." }).evaluate((e) => e.click());
await nico.getByRole("button", { name: "2", exact: true }).evaluate((e) => e.click());
await nico.getByRole("button", { name: /Weiter zu den Charakteren/ }).evaluate((e) => e.click());
await nico.waitForTimeout(600);
await nico.getByRole("button", { name: /Raum öffnen/ }).evaluate((e) => e.click());
await nico.waitForTimeout(1200);
const code = (nico.url().match(/code=(\d+)/) || [])[1];
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "networkidle" });
await selina.goto(`${B}/bereich/spiele?code=${code}`, { waitUntil: "networkidle" });
await selina.locator("input[name=code]").first().fill(code);
await selina.getByRole("button", { name: /Beitreten/ }).first().evaluate((e) => e.click());
await selina.waitForTimeout(2500);
// Host jetzt auf die Pad-Ansicht; ab hier wird nicht mehr neu geladen.
await nico.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
await nico.waitForTimeout(1500);
await nico.getByRole("button", { name: /^Partie starten$/ }).first().evaluate((e) => e.click());
await nico.waitForTimeout(2000);
const st0 = await (await fetch(`${B}/api/spiele/${code}/state`)).json();
console.log("GAME", code, "phase", st0.phase);

const api = async () => (await fetch(`${B}/api/spiele/${code}/state`)).json();
const pads = { nico, selina };
const sig = (s) => `${s.phase}|${s.round}|${s.familieparty?.turnId}|${s.familieparty?.minigame?.status ?? "-"}|${JSON.stringify(s.familieparty?.coins ?? {})}`;

const trySelectors = async (page) => {
  for (const sel of [".fp-pad__roll-button", "[class*=fp-pad__next] button", ".fp-junction button", ".fp-pad__task button:not([disabled])", ".fp-pad__task button"]) {
    const all = page.locator(sel);
    const count = Math.min(await all.count(), 6);
    for (let i = 0; i < count; i += 1) {
      const el = all.nth(i);
      if (!(await el.isVisible().catch(() => false))) continue;
      if (!(await el.isEnabled().catch(() => false))) continue;
      await el.evaluate((n) => n.click()).catch(() => {});
      return sel;
    }
  }
  return null;
};

let arrived = 0;
let tried = 0;
const misses = [];
let last = sig(await api());
for (let round = 0; round < 400 && arrived < 20; round += 1) {
  const s = await api();
  const fpS = s.familieparty ?? {};
  if (s.phase === "ergebnis") break;
  const who = fpS.turnId === "p:selina" ? "selina" : "nico";
  const pad = pads[who];
  const mg = fpS.minigame ?? null;
  let sel = null;
  if (s.phase === "finale") {
    const fp2 = fpS.finale?.currentId === "p:selina" ? selina : nico;
    sel = await trySelectors(fp2);
  } else if (mg) {
    if (mg.status === "angebot") {
      const t = pad.getByRole("button", { name: /Kenne ich/ }).first();
      if (await t.count()) { await t.evaluate((n) => n.click()).catch(() => {}); sel = "angebot"; }
    } else if (mg.status === "auswahl") {
      const chooser = mg.chooserId === "p:selina" ? selina : nico;
      const c1 = chooser.locator(".fp-choice__card").first();
      if (await c1.count()) { await c1.evaluate((n) => n.click()).catch(() => {}); sel = "auswahl"; }
    } else if (mg.status === "lauf" || mg.status === "uebung") {
      for (const p of [nico, selina]) {
        const task = p.locator(".fp-pad__task").first();
        if (!(await task.count())) continue;
        const num = task.locator("input[type=number]").first();
        if (await num.count()) await num.fill("5").catch(() => {});
        const btn = task.locator("button").first();
        if (await btn.count()) await btn.evaluate((n) => n.click()).catch(() => {});
      }
      sel = "lauf";
    }
  } else if (s.phase === "duell") {
    for (const p of [nico, selina]) {
      const el = p.getByRole("button", { name: "Bereit", exact: true }).first();
      if (await el.count()) await el.evaluate((n) => n.click()).catch(() => {});
    }
    sel = "duell";
  } else {
    sel = await trySelectors(pad);
  }
  if (!sel) { await nico.waitForTimeout(400); continue; }
  tried += 1;
  let changed = false;
  for (let w = 0; w < 12; w += 1) {
    await nico.waitForTimeout(300);
    const now2 = await api();
    if (sig(now2) !== last) { changed = true; last = sig(now2); break; }
  }
  if (changed) arrived += 1; else misses.push({ phase: s.phase, sel, who });
  if (arrived >= 20) break;
}

const tvFont = await tv.evaluate(() => {
  const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
  const fonts = [...document.querySelectorAll("body *")].filter(vis).filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => parseFloat(getComputedStyle(el).fontSize));
  return fonts.length ? Math.min(...fonts) : 0;
});
const padNext = await nico.evaluate(() => { const el = document.querySelector("[class*=fp-pad__next]"); if (!el) return null; const r = el.getBoundingClientRect(); return { y: Math.round(r.y), h: Math.round(r.height) }; });
const r418 = (errs.nico.concat(errs.selina)).filter((t) => /418/.test(t)).length;
console.log("RESULT", JSON.stringify({ code, arrived, tried, misses: misses.slice(0, 6), r418, tvMinFont: tvFont, padNext, consoleAll: { nico: errs.nico.slice(0, 3), selina: errs.selina.slice(0, 3), tv: errs.tv.slice(0, 2) } }));
fs.writeFileSync("/tmp/bb-twenty.json", JSON.stringify({ code, arrived, tried, misses, r418, tvMinFont: tvFont, padNext, errs }, null, 1));
await b.close();
