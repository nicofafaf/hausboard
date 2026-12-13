import fs from "node:fs";
import { chromium } from "playwright-core";

const B = "http://127.0.0.1:3008";
const code = (JSON.parse(fs.readFileSync("/tmp/ba-code.json", "utf8")).code) || "053235";
const state = async () => (await fetch(`${B}/api/spiele/${code}/state`)).json();

const b = await chromium.launch({ executablePath: "/tmp/chromium", args: ["--no-sandbox"], env: { ...process.env, LD_LIBRARY_PATH: "/tmp/playlibs/lib", FONTCONFIG_PATH: "/tmp/spfonts" } });
const errors = { tv: [], nico: [], selina: [] };
const mk = async (file, viewport, key) => {
  const c = await b.newContext({ storageState: file, viewport, deviceScaleFactor: 1, isMobile: viewport.width < 800, hasTouch: viewport.width < 800 });
  const p = await c.newPage();
  p.on("pageerror", (e) => errors[key].push(String(e)));
  p.on("console", (m) => { if (m.type() === "error" && !/navigator.vibrate/.test(m.text())) errors[key].push(m.text()); });
  return p;
};

const tv = await mk("tmp/ba-a.json", { width: 1920, height: 1080 }, "tv");
const nico = await mk("tmp/ba-a.json", { width: 390, height: 844 }, "nico");
const selina = await mk("tmp/ba-b.json", { width: 390, height: 844 }, "selina");

await nico.goto(`${B}/familieparty/spiel?code=${code}&szene=raum`, { waitUntil: "networkidle" });
await selina.goto(`${B}/spiele/familieparty/${code}`, { waitUntil: "networkidle" });
await tv.goto(`${B}/familieparty/spiel/tv?code=${code}`, { waitUntil: "networkidle" });
await nico.waitForTimeout(1500);
await selina.waitForTimeout(800);

const pads = { nico, selina };

const metrics = async (page, isTv) =>
  page.evaluate((tvMode) => {
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
    const texts = [...document.querySelectorAll("body *")].filter(vis)
      .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
      .map((el) => parseFloat(getComputedStyle(el).fontSize));
    const minFont = texts.length ? Math.min(...texts) : 0;
    const small = [...document.querySelectorAll("a[href],button,summary,input,select,textarea")].filter(vis)
      .map((el) => { const r = el.getBoundingClientRect(); return { t: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 16), w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter((x) => tvMode ? false : x.w < 44 || x.h < 44);
    return { minFont, smallN: small.length, small: small.slice(0, 4), text: document.body.innerText.replace(/\s+/g, " ").slice(0, 220) };
  }, isTv);

const steps = [];
let n = 9;
const shot = async (name, padPage) => {
  const id = String(n).padStart(2, "0");
  const t0 = Date.now();
  await tv.screenshot({ path: `screenshots/runde-ba/tv-${id}-${name}.png` });
  const p = padPage ?? nico;
  await p.screenshot({ path: `screenshots/runde-ba/handy-${id}-${name}.png` });
  const tm = await metrics(tv, true);
  const pm = await metrics(p, false);
  steps.push({ n: id, name, ms: Date.now() - t0, tvMinFont: tm.minFont, padSmall: pm.smallN, padSmallList: pm.small, tvText: tm.text.slice(0, 120), padText: pm.text.slice(0, 120) });
  n += 1;
};

const press = async (el) => {
  await el.scrollIntoViewIfNeeded().catch(() => {});
  // Am Handy liegt der Knopf oft unter der festen Leiste; ein echter Tipp
  // trifft dann die Leiste. Der Klick auf das Element selbst zählt.
  try {
    await el.click({ timeout: 1500 });
  } catch {
    // Leiste davor: direkt auslösen.
  }
  await el.evaluate((node) => node.click()).catch(() => {});
  return true;
};
const click = async (page, sel) => {
  const el = page.locator(sel).filter({ visible: true }).first();
  if (await el.count()) return press(el);
  return false;
};
const clickRole = async (page, name) => {
  const el = page.getByRole("button", { name }).filter({ visible: true }).first();
  if (await el.count()) return press(el);
  return false;
};


const pressTask = async (page) => {
  for (const sel of ["[class*=fp-pad__next] button", ".fp-pad__next button", ".fp-junction button", ".fp-pad__task button"]) {
    const el = page.locator(sel).first();
    if (await el.count()) {
      await el.evaluate((node) => node.click()).catch(() => {});
      return true;
    }
  }
  return false;
};

let lastTag = "";
let lastStepAt = Date.now();
const log = [];
for (let i = 0; i < 2000; i += 1) {
  const s = await state();
  const f = s.familieparty ?? {};
  const mg = f.minigame ?? null;
  const turnId = f.turnId ?? null;
  const who = turnId === "p:nico" ? "nico" : turnId === "p:selina" ? "selina" : null;
  const tag = `${s.phase}|r${s.round}|${who ?? "-"}|${mg?.status ?? "-"}`;
  if (tag !== lastTag) {
    const now = Date.now();
    log.push({ at: now, tag, ms: now - lastStepAt });
    lastTag = tag;
    lastStepAt = now;
    await nico.waitForTimeout(700);
    const clean = tag.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    await shot(clean, who === "selina" ? selina : nico);
  }
  if (s.phase === "ergebnis") break;
  if (s.phase === "finale") {
    const fp = pads[f.finale?.currentId === "p:selina" ? "selina" : "nico"] ?? nico;
    await click(fp, ".fp-pad__task button") || await clickRole(fp, /Tap|Tipp|Weiter|Treffer/);
    await nico.waitForTimeout(500);
    continue;
  }

  if (mg) {
    if (mg.status === "angebot") {
      await clickRole(tv, "Kenne ich") || await clickRole(pads[who] ?? nico, "Kenne ich");
      await clickRole(pads[who] ?? nico, "Üben");
      await nico.waitForTimeout(400);
      continue;
    }
    if (mg.status === "auswahl") {
      const chooser = mg.chooserId === "p:selina" ? selina : nico;
      await click(chooser, ".fp-choice__card") || await click(tv, ".fp-choice__card");
      await nico.waitForTimeout(400);
      continue;
    }
    if (mg.status === "lauf" || mg.status === "uebung") {
      for (const p of [nico, selina]) {
        const task = p.locator(".fp-pad__task").filter({ visible: true }).first();
        if (!(await task.count())) continue;
        const num = task.locator("input[type=number]").filter({ visible: true }).first();
        if (await num.count()) { await num.fill("5").catch(() => {}); }
        const btn = task.locator("button").filter({ visible: true }).first();
        if (await btn.count()) await press(btn);
      }
      await nico.waitForTimeout(500);
      continue;
    }
  }

  if (s.phase === "duell") {
    for (const p of [nico, selina]) {
      const el = p.getByRole("button", { name: "Bereit", exact: true }).first();
      if (await el.count()) await el.evaluate((node) => node.click()).catch(() => {});
    }
    await nico.waitForTimeout(1200);
    continue;
  }
  if (s.phase === "gabelung" || s.phase === "feld" || s.phase === "wurf" || s.phase === "shop") {
    await pressTask(pads[who] ?? nico);
    await nico.waitForTimeout(1200);
    continue;
  }
  await nico.waitForTimeout(500);
}

const s = await state();
console.log("END", JSON.stringify({ phase: s.phase, round: s.round, coins: s.familieparty?.coins, keys: s.familieparty?.keys, ranking: s.ranking, log: log.slice(-14) }));
console.log("ERRORS", JSON.stringify({ tv: errors.tv.slice(0, 4), nico: errors.nico.slice(0, 4), selina: errors.selina.slice(0, 4) }));
fs.writeFileSync("/tmp/ba-run.json", JSON.stringify({ steps, errors, end: { phase: s.phase, round: s.round } }, null, 1));
await b.close();
