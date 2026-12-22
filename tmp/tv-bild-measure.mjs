import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = "screenshots/runde-tv-bild";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const avg = (a) => (a.length ? Math.round((a.reduce((s, v) => s + v, 0) / a.length) * 10) / 10 : null);
const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const hash = (token) => createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const prisma = new PrismaClient();

await prisma.weekDraw.deleteMany({});
await prisma.tvRemote.deleteMany({});
await prisma.tvPairCode.deleteMany({});
await prisma.tvRemoteState.deleteMany({});
await prisma.tvScreenReport.deleteMany({});
await prisma.tvStage.deleteMany({});

const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
async function sessionToken(personId, role) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: { tokenHash: hash(token), personId, role, expiresAt: new Date(Date.now() + 24 * 3600_000) },
  });
  return token;
}
const tvToken = randomBytes(32).toString("base64url");
await prisma.session.create({
  data: { tokenHash: hash(tvToken), personId: null, role: "TV", deviceName: "TV", expiresAt: new Date(Date.now() + 180 * 24 * 3600_000) },
});
const nicoToken = await sessionToken(nico.id, "ADMIN");
const BRAVIA = "Mozilla/5.0 (Linux; Android 10; BRAVIA 4K GB ATV3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

const browser = await chromium.launch({ channel: "chromium", args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
const results = {};
const errors = [];
const watch = (page, label) => {
  page.on("pageerror", (e) => errors.push(`${label} pageerror: ${e}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${label} console: ${m.text()}`); });
};

const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "de-DE", userAgent: BRAVIA });
await tvCtx.addCookies([{ name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
const tv = await tvCtx.newPage();
watch(tv, "tv");
await tv.goto(`${BASE}/tv/buehne`, { waitUntil: "load" });
await tv.waitForSelector(".tvb__paircode", { timeout: 15000 });
const pairCode = (await tv.textContent(".tvb__paircode")).trim();

const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, locale: "de-DE" });
await phoneCtx.addCookies([{ name: "hausboard_session", value: nicoToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
const phone = await phoneCtx.newPage();
watch(phone, "phone");
await phone.goto(`${BASE}/fernbedienung`, { waitUntil: "load" });
await phone.waitForSelector("#tvr-code", { timeout: 15000 });
await phone.fill("#tvr-code", pairCode);
await phone.getByRole("button", { name: "Koppeln" }).click();
await phone.waitForSelector(".tvm__frame", { timeout: 10000 });
await phone.waitForFunction(() => {
  const s = document.querySelector("[data-tvm]")?.getAttribute("data-stage");
  return s && s !== "offline";
}, null, { timeout: 10000 });
await sleep(600);

// 01: Bild im 16:9 (ganze Fernbedienung und Nahaufnahme).
await phone.evaluate(() => window.scrollTo(0, 0));
await phone.screenshot({ path: `${OUT}/01-handy-tv-bild-390.png`, fullPage: true });
const frameAtStart = await phone.locator(".tvm__frame").boundingBox();
results.bild = {
  groesse: { w: Math.round(frameAtStart.width), h: Math.round(frameAtStart.height) },
  seitenverhaeltnis: Number((frameAtStart.width / frameAtStart.height).toFixed(3)),
  stage: await phone.evaluate(() => document.querySelector("[data-tvm]")?.getAttribute("data-stage")),
};
const tvmShot = await phone.locator(".tvm").screenshot({ path: `${OUT}/01b-tv-bild-nah-390.png` });
void tvmShot;

// Reihenfolge der Tipps; die Position im Dock folgt TV_REMOTE_AREAS (zug an Index 6).
const AREAS = ["heute", "haushalt", "haus", "muell", "essen", "spiele", "kisten", "chronik", "budget", "zug"];
const DOCK_ORDER = ["heute", "haushalt", "haus", "muell", "essen", "spiele", "zug", "kisten", "chronik", "budget"];
const LABELS = { heute: "Heute", haushalt: "Haushalt", haus: "Haus", muell: "Müll", essen: "Essen", spiele: "Spiele", zug: "Zug", kisten: "Kisten", chronik: "Chronik", budget: "Budget" };
const PATHS = { zug: "/tv/zug", kisten: "/tv/kisten", chronik: "/tv/chronik", budget: "/tv/budget" };

// Treffer-Geometrie wie in lib/tv/mirror.ts.
function cellCenter(index) {
  const cols = 5, rows = 2, x0 = 0.05, w = 0.9, y0 = 0.79, h = 0.18, gapX = 0.01, gapY = 0.012;
  const itemW = (w - gapX * (cols - 1)) / cols;
  const itemH = (h - gapY * (rows - 1)) / rows;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return { nx: x0 + col * (itemW + gapX) + itemW / 2, ny: y0 + row * (itemH + gapY) + itemH / 2 };
}

async function frameBox() {
  await phone.locator(".tvm__frame").scrollIntoViewIfNeeded();
  return phone.locator(".tvm__frame").boundingBox();
}

async function waitTv(area) {
  const label = LABELS[area];
  if (PATHS[area]) {
    await tv.waitForURL(`${BASE}${PATHS[area]}`, { timeout: 9000 });
    await tv.waitForLoadState("load", { timeout: 5000 }).catch(() => {});
  } else {
    await tv.waitForFunction((want) => {
      const item = document.querySelector(".tvb__dockitem.is-focus");
      return item && item.textContent.trim() === want;
    }, label, { timeout: 9000, polling: "raf" });
  }
}

async function waitMirror(area) {
  await phone.waitForFunction((want) => document.querySelector("[data-tvm]")?.getAttribute("data-stage") === want, area, { timeout: 9000, polling: "raf" });
}

// Wischen im Bild wirkt wie die Gestenfläche.
await phone.locator(".tvm__frame").scrollIntoViewIfNeeded();
const box0 = await phone.locator(".tvm__frame").boundingBox();
const focusBefore = await tv.evaluate(() => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim());
await phone.mouse.move(box0.x + box0.width / 2, box0.y + box0.height * 0.4);
await phone.mouse.down();
await phone.mouse.move(box0.x + box0.width / 2 + 84, box0.y + box0.height * 0.4, { steps: 6 });
await phone.mouse.up();
let swipeOk = true;
try {
  await tv.waitForFunction((prev) => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim() !== prev, focusBefore, { timeout: 3000 });
} catch { swipeOk = false; }
results.wischen = { vorher: focusBefore, nachher: await tv.evaluate(() => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim()), ok: swipeOk };
// Zurück auf Heute wischen (links).
const boxW = await phone.locator(".tvm__frame").boundingBox();
await phone.mouse.move(boxW.x + boxW.width / 2, boxW.y + boxW.height * 0.4);
await phone.mouse.down();
await phone.mouse.move(boxW.x + boxW.width / 2 - 84, boxW.y + boxW.height * 0.4, { steps: 6 });
await phone.mouse.up();
await tv.waitForFunction((want) => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim() === want, "Heute", { timeout: 3000 }).catch(() => {});
await sleep(700);

// 02: Tipp auf „Essen“ im Bild, Markierung festhalten.
{
  const b = await frameBox();
  const c = cellCenter(4);
  await phone.touchscreen.tap(b.x + c.nx * b.width, b.y + c.ny * b.height);
  results.marker = await phone.evaluate(() => document.querySelector(".tvm__marker")?.textContent ?? null).catch(() => null);
  await phone.locator(".tvm").screenshot({ path: `${OUT}/02-tipp-markiert-390.png` });
  await waitTv("essen").catch(() => {});
  await waitMirror("essen").catch(() => {});
  await sleep(700);
}

// Bildwiederholung über die bestehenden Bereichstasten (nicht das Bild) für einen frischen Wechsel.
const mirrorLat = [];
// Erst sicher zur Bühne zurück, dann frische Wechsel über die Bereichstasten messen.
await phone.getByRole("button", { name: "Heute", exact: true }).click();
await waitTv("heute").catch(() => {});
await waitMirror("heute").catch(() => {});
await sleep(900);
for (const [label, stage] of [["Essen", "essen"], ["Haus", "haus"], ["Müll", "muell"], ["Spiele", "spiele"], ["Heute", "heute"]]) {
  await phone.getByRole("button", { name: label, exact: true }).click();
  const t0 = Date.now();
  let tvOk = true;
  try { await waitTv(stage); } catch { tvOk = false; }
  const tTv = Date.now();
  await waitMirror(stage).catch(() => {});
  const tM = Date.now();
  mirrorLat.push({ bereich: label, tvOk, handyNachTvMs: tM - tTv, tippBisBildMs: tM - t0 });
  await sleep(500);
}
results.bildwiederholung = { messungen: mirrorLat, mittelHandyNachTvMs: avg(mirrorLat.map((m) => m.handyNachTvMs)) };

// 10 Tipps auf verschiedene Ziele: Zeit Tipp → sichtbare Reaktion am TV und Bildwiederholung bis Handy.
const taps = [];
for (let i = 0; i < AREAS.length; i++) {
  const area = AREAS[i];
  const b = await frameBox();
  const c = cellCenter(DOCK_ORDER.indexOf(area));
  const x = b.x + c.nx * b.width;
  const y = b.y + c.ny * b.height;
  const t0 = Date.now();
  await phone.touchscreen.tap(x, y);
  let ok = true;
  let tTv = null;
  try {
    await waitTv(area);
    tTv = Date.now();
  } catch { ok = false; }
  let tMirror = null;
  if (ok) {
    try {
      await waitMirror(area);
      tMirror = Date.now();
    } catch { tMirror = null; }
  }
  taps.push({
    ziel: LABELS[area],
    treffer: ok,
    tippBisTvMs: tTv === null ? null : tTv - t0,
    tvBisHandyMs: tMirror === null || tTv === null ? null : tMirror - tTv,
  });
  await sleep(300);
  if (!ok) {
    console.log("FEHLER bei", area, "tvurl", tv.url(), "phoneStage", await phone.evaluate(() => document.querySelector("[data-tvm]")?.getAttribute("data-stage")));
    // Ausgangslage wiederherstellen, damit die nächsten Tipps messbar bleiben.
    await phone.getByRole("button", { name: "Heute", exact: true }).click().catch(() => {});
    await phone.waitForFunction(() => ({ attr: document.querySelector("[data-tvm]")?.getAttribute("data-stage") }), null, { timeout: 1000 }).catch(() => {});
    await sleep(1500);
  }
}
await sleep(800);
// Von /tv/zug zurück zur Bühne über die Fernbedienung (Bereichswechsel folgt jetzt auch die Wochenzug-Seite).
await phone.getByRole("button", { name: "Heute", exact: true }).click();
let zugBack = true;
try { await tv.waitForURL(`${BASE}/tv/buehne`, { timeout: 7000 }); } catch { zugBack = false; }
await waitMirror("heute").catch(() => {});
await sleep(500);
results.zugZurueck = { ok: zugBack, url: tv.url().replace(BASE, "") };
results.tipps = taps;
results.trefferquote = `${taps.filter((t) => t.treffer).length}/${taps.length}`;
const tvTimes = taps.map((t) => t.tippBisTvMs).filter((v) => v !== null);
const mirrorTimes = taps.map((t) => t.tvBisHandyMs).filter((v) => v !== null);
results.mittel = {
  tippBisTvMs: avg(tvTimes),
  tippBisTvMinMax: tvTimes.length ? [Math.min(...tvTimes), Math.max(...tvTimes)] : null,
  tvBisHandyMs: avg(mirrorTimes),
  tvBisHandyMinMax: mirrorTimes.length ? [Math.min(...mirrorTimes), Math.max(...mirrorTimes)] : null,
};

// Kleinste Taste, kleinste Schrift, größte/kleinste Ziele am Handy.
results.masse = await phone.evaluate(() => {
  const root = document.querySelector(".tvr");
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  const buttons = [...root.querySelectorAll("button, a")].filter(vis).map((el) => {
    const r = el.getBoundingClientRect();
    return { text: (el.textContent || "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
  });
  const smallestButton = buttons.sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h) || a.w * a.h - b.w * b.h)[0];
  const texts = [...root.querySelectorAll("*")].filter(vis).filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => ({
    text: (el.textContent || "").trim().slice(0, 24),
    fs: parseFloat(getComputedStyle(el).fontSize),
    inBild: Boolean(el.closest(".tvm")),
  }));
  const minOf = (list) => list.slice().sort((a, b) => a.fs - b.fs)[0];
  const frame = document.querySelector(".tvm__frame")?.getBoundingClientRect();
  return {
    kleinsteTaste: smallestButton,
    kleinsterTextGesamt: minOf(texts),
    kleinsterTextOhneBild: minOf(texts.filter((t) => !t.inBild)),
    kleinsterTextImBild: minOf(texts.filter((t) => t.inBild)),
    bildFlaeche: frame ? { w: Math.round(frame.width), h: Math.round(frame.height) } : null,
  };
});

// 03: TV nicht verbunden (Meldung künstlich alt), Gestenfläche bleibt nutzbar.
await prisma.tvScreenReport.updateMany({ data: { updatedAt: new Date(Date.now() - 60_000) } });
// Der TV meldet im Sekundentakt weiter; Bericht für diesen Moment anhalten, indem der TV-Tab pausiert wird.
await tv.close();
await phone.waitForSelector(".tvm__offline", { timeout: 8000 });
await phone.waitForFunction(() => document.querySelector("[data-tvm]")?.getAttribute("data-stage") === "offline", null, { timeout: 8000 });
await sleep(300);
results.offline = await phone.evaluate(() => ({
  text: document.querySelector(".tvm__offlineText")?.textContent?.trim(),
  meta: document.querySelector(".tvm__meta")?.textContent?.trim(),
  gestenflaecheSichtbar: Boolean(document.querySelector(".tvr__track")),
  gestenflaecheAktiv: document.querySelector(".tvr__track")?.getAttribute("tabindex"),
}));
await phone.locator(".tvm").screenshot({ path: `${OUT}/03-tv-nicht-verbunden-390.png` });

results.konsolenfehler = errors;
writeFileSync(`${OUT}/messwerte-tv-bild.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await browser.close();
await prisma.$disconnect();
