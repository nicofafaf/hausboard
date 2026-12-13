import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const errs = { nico: [], selina: [], tv: [] };
const mk = async (f, vp, key) => {
  const c = await b.newContext({ storageState: f, viewport: vp, isMobile: vp.width < 800, hasTouch: vp.width < 800 });
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error" && !/navigator.vibrate|AudioContext/.test(m.text())) errs[key].push(m.text().slice(0, 120)); });
  p.on("pageerror", (e) => errs[key].push(String(e).slice(0, 120)));
  return p;
};
const nico = await mk("tmp/ba-a.json", { width: 390, height: 844 }, "nico");
const selina = await mk("tmp/ba-b.json", { width: 390, height: 844 }, "selina");
const tv = await mk("tmp/ba-a.json", { width: 1920, height: 1080 }, "tv");

await nico.goto(`${B}/familieparty/spiel`, { waitUntil: "networkidle" });
await nico.waitForTimeout(400);
await nico.getByRole("button", { name: /Partie starten/ }).first().evaluate((e) => e.click());
await nico.waitForTimeout(500);
await nico.getByRole("button", { name: "15 Min." }).evaluate((e) => e.click());
await nico.getByRole("button", { name: "2", exact: true }).evaluate((e) => e.click());
await nico.getByRole("button", { name: /Weiter zu den Charakteren/ }).evaluate((e) => e.click());
await nico.waitForTimeout(500);
await nico.getByRole("button", { name: /Raum öffnen/ }).evaluate((e) => e.click());
await nico.waitForTimeout(1200);
const code = (nico.url().match(/code=(\d+)/) || [])[1];
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "networkidle" });
await selina.goto(`${B}/bereich/spiele?code=${code}`, { waitUntil: "networkidle" });
await selina.locator("input[name=code]").first().fill(code);
await selina.getByRole("button", { name: /Beitreten/ }).first().evaluate((e) => e.click());
await selina.waitForTimeout(2500);
await nico.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
await nico.waitForTimeout(1200);
await nico.getByRole("button", { name: /^Partie starten$/ }).first().evaluate((e) => e.click());
await nico.waitForTimeout(2000);
const api = async () => (await fetch(`${B}/api/spiele/${code}/state`)).json();
console.log("GAME", code);

const steps = [];
let n = 0;
const shot = async (name, pad) => {
  n += 1;
  const id = String(n).padStart(2, "0");
  await tv.screenshot({ path: `screenshots/runde-bb/tv-${id}-${name}.png` });
  await pad.screenshot({ path: `screenshots/runde-bb/handy-${id}-${name}.png` });
  const m = await tv.evaluate(() => {
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    const fonts = [...document.querySelectorAll("body *")].filter(vis).filter((el) => [...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())).map((el) => parseFloat(getComputedStyle(el).fontSize));
    const menus = [...document.querySelectorAll("a,button")].filter((el) => /Menü/i.test(el.textContent)).map((el) => { const r = el.getBoundingClientRect(); return { y: Math.round(r.y), x: Math.round(r.x) }; });
    return { minFont: fonts.length ? Math.min(...fonts) : 0, menus, counterY: document.querySelector(".fp-rail__turn")?.getBoundingClientRect().y ?? null };
  });
  const padInfo = await pad.evaluate(() => { const el = document.querySelector("[class*=fp-pad__next]"); if (!el) return null; const r = el.getBoundingClientRect(); return { y: Math.round(r.y), h: Math.round(r.height) }; });
  steps.push({ id, name, ...m, padNext: padInfo });
  return m;
};

let lastTag = "";
let actions = 0;
let misses = 0;
const guard = 900;
for (let i = 0; i < guard; i += 1) {
  const s = await api();
  const f = s.familieparty ?? {};
  const mg = f.minigame ?? null;
  const who = f.turnId === "p:selina" ? "selina" : "nico";
  const pad = who === "selina" ? selina : nico;
  const tag = `${s.phase}|r${s.round}|${who}|${mg?.status ?? "-"}`;
  if (tag !== lastTag) {
    lastTag = tag;
    await nico.waitForTimeout(600);
    const m = await shot(tag.replace(/[^a-z0-9]+/gi, "-").toLowerCase(), pad);
    console.log("STEP", n, tag, "minFont", m.minFont, "menu", m.menus.length);
  }
  if (s.phase === "ergebnis") break;
  const pressOne = async (p, sels) => {
    for (const sel of sels) {
      const all = p.locator(sel);
      const c = Math.min(await all.count(), 6);
      for (let k = 0; k < c; k += 1) {
        const el = all.nth(k);
        if (!(await el.isVisible().catch(() => false))) continue;
        if (!(await el.isEnabled().catch(() => false))) continue;
        await el.evaluate((node) => node.click()).catch(() => {});
        return true;
      }
    }
    return false;
  };
  let did = false;
  if (s.phase === "finale") {
    did = await pressOne(f.finale?.currentId === "p:selina" ? selina : nico, [".fp-pad__bigtap", ".fp-pad__task button", "button.btn"]);
  } else if (mg) {
    if (mg.status === "angebot") did = await pressOne(pad, ["button:has-text('Kenne ich')", "button:has-text('Üben')", ".fp-practice button"]);
    else if (mg.status === "auswahl") did = await pressOne(mg.chooserId === "p:selina" ? selina : nico, [".fp-choice__card"]);
    else if (mg.status === "lauf" || mg.status === "uebung") {
      for (const p of [nico, selina]) {
        const num = p.locator(".fp-pad__task input[type=number]").first();
        if (await num.count()) await num.fill("5").catch(() => {});
        did = (await pressOne(p, [".fp-pad__task button"])) || did;
      }
    }
  } else if (s.phase === "duell") {
    did = await pressOne(nico, ["button:has-text('Bereit')"]);
    await pressOne(selina, ["button:has-text('Bereit')"]);
  } else {
    did = await pressOne(pad, [".fp-pad__roll-button", "[class*=fp-pad__next] button", ".fp-junction button", ".fp-pad__task button"]);
  }
  if (did) actions += 1;
  await nico.waitForTimeout(700);
}
const end = await api();
await nico.waitForTimeout(1200);
await shot("siegerehrung", nico);
const r418 = errs.nico.concat(errs.selina).filter((t) => /418/.test(t)).length;
const minFonts = steps.map((s) => s.minFont).filter((x) => x > 0);
console.log("END", JSON.stringify({ phase: end.phase, round: end.round, ranking: end.ranking, actions, steps: steps.length, tvMin: Math.min(...minFonts), tvMax: Math.max(...minFonts), r418, errs: { nico: errs.nico.slice(0, 3), selina: errs.selina.slice(0, 3), tv: errs.tv.slice(0, 2) } }));
fs.writeFileSync("/tmp/bb-full.json", JSON.stringify({ code, steps, errs, end: { phase: end.phase, round: end.round, ranking: end.ranking }, actions }, null, 1));
await b.close();
