import fs from "node:fs";
import { chromium } from "playwright-core";
const B = "http://127.0.0.1:3008";
const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const errors = { tv: [], nico: [], selina: [] };
const mk = async (file, viewport, key) => {
  const c = await b.newContext({ storageState: file, viewport, deviceScaleFactor: 1, isMobile: viewport.width < 800, hasTouch: viewport.width < 800 });
  const p = await c.newPage();
  p.on("pageerror", (e) => errors[key].push(String(e).slice(0, 180)));
  p.on("console", (m) => { if (m.type() === "error" && !/navigator.vibrate/.test(m.text())) errors[key].push(m.text().slice(0, 180)); });
  return p;
};
const press = async (el) => { await el.evaluate((node) => node.click()).catch(() => {}); };
const pressTask = async (page) => {
  for (const sel of [".fp-pad__roll-button", "[class*=fp-pad__next] button", ".fp-pad__next button", ".fp-junction button", ".fp-pad__task button", "[class*=fp-pad] button"]) {
    const els = page.locator(sel);
    const count = Math.min(await els.count(), 4);
    for (let i = 0; i < count; i += 1) {
      const el = els.nth(i);
      if (!(await el.isVisible().catch(() => false))) continue;
      if (!(await el.isEnabled().catch(() => false))) continue;
      await press(el);
      return sel;
    }
  }
  return null;
};
const repo = async (page, who) => {
  const url = who === "selina" ? `${B}/spiele/familieparty/${code}` : `${B}/familieparty/spiel?code=${code}&szene=raum`;
  await page.goto(url, { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(800);
};

const steps = [];
let n = 0;
const shot = async (name, padPage) => {
  n += 1;
  const id = String(n).padStart(2, "0");
  const t0 = Date.now();
  await tv.screenshot({ path: `screenshots/runde-ba/tv-${id}-${name}.png` });
  await (padPage ?? nico).screenshot({ path: `screenshots/runde-ba/handy-${id}-${name}.png` });
  const ms = Date.now() - t0;
  const tm = await tv.evaluate(() => {
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    const fonts = [...document.querySelectorAll("body *")].filter(vis).filter((el) => [...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())).map((el) => parseFloat(getComputedStyle(el).fontSize));
    return { minFont: fonts.length ? Math.min(...fonts) : 0, text: document.body.innerText.replace(/\s+/g, " ").slice(0, 160) };
  });
  const pm = await (padPage ?? nico).evaluate(() => {
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    const small = [...document.querySelectorAll("a[href],button,summary,input,select,textarea")].filter(vis).map((el) => { const r = el.getBoundingClientRect(); return { t: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 14), w: Math.round(r.width), h: Math.round(r.height) }; }).filter((x) => x.w < 44 || x.h < 44);
    return { smallN: small.length, small: small.slice(0, 4), text: document.body.innerText.replace(/\s+/g, " ").slice(0, 160) };
  });
  steps.push({ id, name, ms, tvMinFont: tm.minFont, padSmall: pm.smallN, padSmallList: pm.small, tvText: tm.text, padText: pm.text });
  return ms;
};

const host = await mk("tmp/ba-a.json", { width: 390, height: 844 }, "nico");
const nico = host;
const selina = await mk("tmp/ba-b.json", { width: 390, height: 844 }, "selina");
const tv = await mk("tmp/ba-a.json", { width: 1920, height: 1080 }, "tv");

await nico.goto(`${B}/familieparty/spiel`, { waitUntil: "networkidle" });
await nico.waitForTimeout(500);
await shot("start");
await (await nico.getByRole("button", { name: /Partie starten/ }).first()).evaluate((e) => e.click());
await nico.waitForTimeout(700);
await shot("modus");
await nico.getByRole("button", { name: "15 Min." }).evaluate((e) => e.click());
await nico.getByRole("button", { name: "2", exact: true }).evaluate((e) => e.click());
await nico.getByRole("button", { name: /Weiter zu den Charakteren/ }).evaluate((e) => e.click());
await nico.waitForTimeout(700);
await shot("charaktere");
await nico.getByRole("button", { name: /Raum öffnen/ }).evaluate((e) => e.click());
await nico.waitForTimeout(1500);
await shot("lobby-allein");
const code = (nico.url().match(/code=(\d+)/) || [])[1];
console.log("CODE", code);
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "networkidle" });
await tv.waitForTimeout(1200);
await shot("tv-lobby");
await selina.goto(`${B}/bereich/spiele?code=${code}`, { waitUntil: "networkidle" });
await selina.waitForTimeout(600);
await selina.locator("input[name=code]").first().fill(code);
await selina.getByRole("button", { name: /Beitreten/ }).first().evaluate((e) => e.click());
await selina.waitForTimeout(2500);
await shot("beitritt", selina);
await nico.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
await nico.waitForTimeout(1500);
await shot("lobby-zu-zweit");
const st = nico.getByRole("button", { name: /^Partie starten$/ }).first();
if (await st.count()) await st.evaluate((e) => e.click());
await nico.waitForTimeout(2500);
await shot("start-runde");

const api = async () => (await fetch(`${B}/api/spiele/${code}/state`)).json();
let lastTag = "";
const log = [];
let guard = 0;
for (;;) {
  guard += 1;
  if (guard > 900) { console.log("GUARD"); break; }
  const s = await api();
  const f = s.familieparty ?? {};
  const mg = f.minigame ?? null;
  const who = f.turnId === "p:selina" ? "selina" : f.turnId === "p:nico" ? "nico" : null;
  const pad = who === "selina" ? selina : nico;
  const tag = `${s.phase}|r${s.round}|${who ?? "-"}|${mg?.status ?? "-"}`;
  if (tag !== lastTag) {
    log.push(tag);
    lastTag = tag;
    await nico.waitForTimeout(900);
    await shot(tag.replace(/[^a-z0-9]+/gi, "-").toLowerCase(), pad);
    console.log("STEP", n, tag);
  }
  if (s.phase === "ergebnis") break;
  if (s.phase === "finale") {
    const fp = f.finale?.currentId === "p:selina" ? selina : nico;
    const ok = await pressTask(fp);
    if (!ok) await press(fp.locator("button:visible").last());
    await nico.waitForTimeout(700);
    continue;
  }
  if (mg) {
    if (mg.status === "angebot") {
      const t = (who === "selina" ? selina : nico).getByRole("button", { name: /Kenne ich/ }).first();
      if (await t.count()) await press(t);
      else { const u = (who === "selina" ? selina : nico).getByRole("button", { name: /Üben/ }).first(); if (await u.count()) await press(u); }
      await nico.waitForTimeout(600);
      continue;
    }
    if (mg.status === "auswahl") {
      const chooser = mg.chooserId === "p:selina" ? selina : nico;
      const c1 = chooser.locator(".fp-choice__card").first();
      if (await c1.count()) await press(c1);
      await nico.waitForTimeout(700);
      continue;
    }
    if (mg.status === "lauf" || mg.status === "uebung") {
      for (const p of [nico, selina]) {
        const task = p.locator(".fp-pad__task").first();
        if (!(await task.count())) continue;
        const num = task.locator("input[type=number]").first();
        if (await num.count()) await num.fill("5").catch(() => {});
        const btn = task.locator("button").first();
        if (await btn.count()) await press(btn);
      }
      await nico.waitForTimeout(800);
      continue;
    }
  }
  if (s.phase === "duell") {
    await repo(nico, "nico");
    await repo(selina, "selina");
    for (const p of [nico, selina]) {
      const el = p.getByRole("button", { name: "Bereit", exact: true }).first();
      if (await el.count()) await press(el);
    }
    await nico.waitForTimeout(1400);
    continue;
  }
  if (["gabelung", "feld", "wurf", "shop"].includes(s.phase)) {
    await repo(pad, who ?? "nico");
    const sel = await pressTask(pad);
    if (!sel) { await nico.waitForTimeout(700); continue; }
    await nico.waitForTimeout(1400);
    continue;
  }
  await nico.waitForTimeout(600);
}

const end = await api();
console.log("END", JSON.stringify({ phase: end.phase, round: end.round, coins: end.familieparty?.coins, keys: end.familieparty?.keys, ranking: end.ranking, tagCount: log.length }));
await nico.waitForTimeout(1500);
await shot("siegerehrung");
await tv.waitForTimeout(600);
await shot("ende-tv");
console.log("ERRORS", JSON.stringify({ tv: errors.tv.slice(0, 3), nico: errors.nico.slice(0, 3), selina: errors.selina.slice(0, 3) }));
fs.writeFileSync("/tmp/ba-full.json", JSON.stringify({ steps, errors, end: { phase: end.phase, round: end.round, coins: end.familieparty?.coins, ranking: end.ranking } }, null, 1));
await b.close();
