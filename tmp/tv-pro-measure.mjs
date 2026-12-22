import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = "screenshots/runde-tv-pro";
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const env = {};
for (const line of readFileSync(".env", "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i > 0) env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
const hash = (token) => createHash("sha256").update(`${env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const prisma = new PrismaClient();

await prisma.tvRemote.deleteMany({});
await prisma.tvPairCode.deleteMany({});
await prisma.tvRemoteState.deleteMany({});
await prisma.tvScreenReport.deleteMany({});
await prisma.setting.deleteMany({ where: { key: "tv.guestControl" } });
await prisma.tvStage.deleteMany({});

const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
if (!nico) throw new Error("Nico fehlt im Seed");
const tokenHashOf = async (token) => hash(token);
async function sessionToken(personId, role) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: await tokenHashOf(token),
      personId,
      role,
      expiresAt: new Date(Date.now() + 24 * 3600_000),
    },
  });
  return token;
}
const tvToken = randomBytes(32).toString("base64url");
await prisma.session.create({
  data: {
    tokenHash: hash(tvToken),
    personId: null,
    role: "TV",
    deviceName: "TV",
    expiresAt: new Date(Date.now() + 180 * 24 * 3600_000),
  },
});
const nicoToken = await sessionToken(nico.id, "ADMIN");

const browser = await chromium.launch({
  channel: "chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});
const results = [];
const log = (name, value) => {
  results.push({ name, value });
  console.log(`• ${name}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
};

async function phoneContext(token, viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true, locale: "de-DE" });
  await ctx.addCookies([{ name: "hausboard_session", value: token, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  return ctx;
}

const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "de-DE" });
await tvCtx.addCookies([{ name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
const tv = await tvCtx.newPage();
const tvErrors = [];
const tv401 = [];
tv.on("response", (r) => { if (r.status() === 401) { tv401.push(r.url()); console.log("!! tv 401", r.url()); } else if (r.status() >= 400) { console.log("!! tv http", r.status(), r.url()); } });
tv.on("pageerror", (e) => { tvErrors.push(String(e)); console.log("!! tv pageerror", String(e)); });
tv.on("console", (m) => { if (m.type() === "error") { tvErrors.push(`console: ${m.text()}`); console.log("!! tv console", m.text()); } });
await tv.goto(`${BASE}/tv/buehne`, { waitUntil: "load" });
await tv.waitForSelector(".tvb__paircode", { timeout: 15000 });
const pairCode = (await tv.textContent(".tvb__paircode")).trim();

const nicoCtx = await phoneContext(nicoToken);
const phone = await nicoCtx.newPage();
const phoneErrors = [];
phone.on("pageerror", (e) => { phoneErrors.push(String(e)); console.log("!! phone pageerror", String(e)); });
phone.on("console", (m) => { if (m.type() === "error") { phoneErrors.push(`console: ${m.text()}`); console.log("!! phone console", m.text()); } });

await phone.goto(`${BASE}/fernbedienung`, { waitUntil: "load" });
await phone.waitForSelector("#tvr-code", { timeout: 15000 });
await phone.fill("#tvr-code", pairCode);
await phone.getByRole("button", { name: "Koppeln" }).click();
await phone.waitForSelector(".tvr__track", { timeout: 10000 });
await phone.waitForSelector(".tvr__ptitle");
await sleep(700);
log("Gekoppelt", (await phone.textContent(".tvr__status")).trim());

// Bild 1: Fernbedienung mit Fläche.
await phone.screenshot({ path: `${OUT}/01-handy-fernbedienung-flaeche-390.png`, fullPage: true });

// Maße am Handy.
const phoneMetrics = await phone.evaluate(() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  const targets = [...document.querySelectorAll(".tvr button, .tvr a")].filter(visible);
  const sizes = targets.map((el) => ({
    text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 24),
    w: Math.round(el.getBoundingClientRect().width),
    h: Math.round(el.getBoundingClientRect().height),
  }));
  const smallest = sizes.sort((a, b) => a.h - b.h || a.w - b.w)[0];
  const leaves = [...document.querySelectorAll(".tvr *")].filter((el) => el.children.length === 0 && el.textContent.trim() && visible(el));
  const fonts = leaves.map((el) => parseFloat(getComputedStyle(el).fontSize));
  const under = leaves.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => `${el.className}:${getComputedStyle(el).fontSize}`);
  return {
    ziele: targets.length,
    kleinsteTaste: smallest,
    unter44: sizes.filter((s) => s.h < 44 || s.w < 44),
    kleinsterText: Math.min(...fonts),
    unter16: under,
    trackHoehe: Math.round(document.querySelector(".tvr__track")?.getBoundingClientRect().height ?? 0),
    querScroll: document.documentElement.scrollWidth > window.innerWidth,
  };
});
log("Handy 390x844 Maße", phoneMetrics);

// Hilfsfunktionen für Gesten.
const AREAS = ["heute", "haushalt", "haus", "muell", "essen", "spiele", "zug", "kisten", "chronik", "budget"];
const LABEL = { heute: "Heute", haushalt: "Haushalt", haus: "Haus", muell: "Müll", essen: "Essen", spiele: "Spiele", zug: "Zug", kisten: "Kisten", chronik: "Chronik", budget: "Budget" };
function moveFocus(area, dir) {
  const i = AREAS.indexOf(area);
  const step = dir === "left" || dir === "up" ? -1 : 1;
  return AREAS[(i + step + AREAS.length) % AREAS.length];
}
const dockFocus = () => tv.evaluate(() => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim());
async function setStage(stage) {
  await phone.getByRole("button", { name: LABEL[stage], exact: true }).click();
  await tv.waitForFunction((s) => document.querySelector(".tvb")?.getAttribute("data-stage") === s, stage, { timeout: 4000 });
  await sleep(250);
}
async function remoteSeq() {
  return phone.evaluate(async () => {
    const res = await fetch("/api/tv/remote", { cache: "no-store" });
    const data = await res.json();
    return data.state?.seq ?? -1;
  });
}
async function swipe(dx, dy) {
  const box = await phone.locator(".tvr__track").boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await phone.mouse.move(cx, cy);
  await phone.mouse.down();
  await phone.mouse.move(cx + dx, cy + dy, { steps: 5 });
  return { cx, cy };
}

// Aufwärmen.
await setStage("heute");

// Reaktionszeit + Trefferquote der vier Richtungen.
const latencies = [];
const hits = [];
const doubleSends = [];
for (let round = 0; round < 5; round += 1) {
  for (const dir of ["right", "down", "left", "up"]) {
    if ((await dockFocus()) !== "Heute") {
      await phone.getByRole("button", { name: "Heute", exact: true }).click();
    }
    await tv.waitForFunction(() => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim() === "Heute", undefined, { timeout: 3000 });
    await sleep(120);
    const before = await remoteSeq();
    const expected = moveFocus("heute", dir);
    const vec = dir === "right" ? [72, 0] : dir === "left" ? [-72, 0] : dir === "down" ? [0, 72] : [0, -72];
    const { cx, cy } = await swipe(vec[0], vec[1]);
    const t0 = Date.now();
    await phone.mouse.up();
    let ok = true;
    try {
      await tv.waitForFunction(
        (label) => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim() === label,
        LABEL[expected],
        { timeout: 2500, polling: "raf" },
      );
    } catch {
      ok = false;
    }
    const ms = Date.now() - t0;
    await sleep(350);
    const settled = await dockFocus();
    const after = await remoteSeq();
    if (after - before !== 1) doubleSends.push({ dir, delta: after - before });
    const hit = ok && settled === LABEL[expected];
    hits.push({ dir, expected: LABEL[expected], got: settled, hit, ms });
    if (hit) latencies.push({ dir, ms });
    if (round === 0 && dir === "right") {
      // nichts weiter
    }
    void cx; void cy;
  }
}

const msValues = latencies.map((l) => l.ms);
const avg = msValues.reduce((a, b) => a + b, 0) / msValues.length;
const sortedMs = [...msValues].sort((a, b) => a - b);
log("Gesten-Reaktionszeit Mittel / Median / Min / Max (ms)", {
  mittel: Math.round(avg * 10) / 10,
  median: sortedMs[Math.floor(sortedMs.length / 2)],
  min: sortedMs[0],
  max: sortedMs[sortedMs.length - 1],
  messungen: msValues.length,
});
log("Gesten-Reaktionszeit Rohwerte (ms)", latencies.map((l) => `${l.dir}:${l.ms}`));
log("Trefferquote vier Richtungen", {
  versuche: hits.length,
  treffer: hits.filter((h) => h.hit).length,
  quote: Math.round((hits.filter((h) => h.hit).length / hits.length) * 1000) / 10,
  fehlausloesungen: hits.filter((h) => !h.hit),
  doppeltGesendet: doubleSends,
});

// Tipp auf die Fläche = OK: erst Heute, dann Fokus per Pfeil auf Haushalt,
// dann Tipp in die Mitte → Haushalt öffnet die Bühne.
await phone.getByRole("button", { name: "Heute", exact: true }).click();
await tv.waitForFunction(() => document.querySelector(".tvb")?.getAttribute("data-stage") === "heute", undefined, { timeout: 3000 });
{
  const box = await phone.locator(".tvr__track").boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await phone.mouse.move(cx, cy);
  await phone.mouse.down();
  await phone.mouse.move(cx + 72, cy, { steps: 5 });
  await phone.mouse.up();
  await tv.waitForFunction(() => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim() === "Haushalt", undefined, { timeout: 3000 });
  const beforeTapStage = await tv.evaluate(() => document.querySelector(".tvb")?.getAttribute("data-stage"));
  await phone.mouse.click(cx, cy);
  let tapOk = true;
  try {
    await tv.waitForFunction(() => document.querySelector(".tvb")?.getAttribute("data-stage") === "haushalt", undefined, { timeout: 3000 });
  } catch {
    tapOk = false;
  }
  log("Tipp auf Fläche sendet OK", { vorher: beforeTapStage, nachher: await tv.evaluate(() => document.querySelector(".tvb")?.getAttribute("data-stage")), tapOk });
}

// Aktive Bereiche am Handy: Essen wählen, Bild.
await setStage("essen");
const activeArea = await phone.evaluate(() => ({
  active: document.querySelector(".tvr__area.is-active")?.textContent?.trim(),
  where: document.querySelector(".tvr__where")?.textContent?.trim(),
  preview: document.querySelector(".tvr__ptitle")?.textContent?.trim(),
}));
log("Handy markiert aktiven Bereich", activeArea);
await phone.screenshot({ path: `${OUT}/02-handy-aktive-bereiche-390.png`, fullPage: true });

// Alle TV-Ansichten über die Fernbedienung erreichbar.
const reach = [];
for (const [label, path] of [["Zug", "/tv/zug"], ["Kisten", "/tv/kisten"], ["Chronik", "/tv/chronik"], ["Budget", "/tv/budget"], ["Heute", "/tv/buehne"]]) {
  await phone.getByRole("button", { name: label, exact: true }).click();
  let ok = true;
  try {
    await tv.waitForURL(`${BASE}${path}`, { timeout: 5000 });
  } catch {
    ok = false;
  }
  await sleep(500);
  reach.push({ area: label, path, url: tv.url().replace(BASE, ""), ok });
}
log("TV-Ansichten über Fernbedienung erreichbar", reach);

// Physische Pfeiltasten am TV: Fokus im Dock, OK öffnet Bereich.
await tv.goto(`${BASE}/tv/buehne`, { waitUntil: "load" });
await sleep(900);
const beforeKey = await dockFocus();
await tv.keyboard.press("ArrowRight");
let keyOk = true;
try {
  await tv.waitForFunction((prev) => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim() !== prev, beforeKey, { timeout: 3000 });
} catch {
  keyOk = false;
}
const afterKey = await dockFocus();
await tv.keyboard.press("Enter");
let enterOk = true;
try {
  await tv.waitForFunction((f) => document.querySelector(".tvb")?.getAttribute("data-stage") === f, String(afterKey || "").toLowerCase(), { timeout: 3000 });
} catch {
  enterOk = false;
}
log("TV physische Pfeiltasten", { vorher: beforeKey, nachher: afterKey, pfeilOk: keyOk, enterOk, stage: await tv.evaluate(() => document.querySelector(".tvb")?.getAttribute("data-stage")) });
// Zurück-Taste am TV führt zu Heute.
await tv.keyboard.press("Escape");
let backStage = null;
try {
  await tv.waitForFunction(() => document.querySelector(".tvb")?.getAttribute("data-stage") === "heute", undefined, { timeout: 3000 });
  backStage = "heute";
} catch {
  backStage = await tv.evaluate(() => document.querySelector(".tvb")?.getAttribute("data-stage"));
}
log("TV Zurück-Taste", { stage: backStage });

// TV-Fokusrahmen, Maße und Scrollen.
const tvPages = ["/tv/budget", "/tv/chronik", "/tv/kisten", "/tv/uebersicht", "/tv/essen", "/tv/familieparty"];
const tvMetrics = {};
const scrollCandidates = [];
for (const path of tvPages) {
  await tv.goto(`${BASE}${path}`, { waitUntil: "load" });
  await sleep(900);
  const m = await tv.evaluate(() => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    const targets = [...document.querySelectorAll("button, a[href]")].filter(visible);
    const sizes = targets.map((el) => ({ text: (el.textContent || "").trim().slice(0, 20), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) })).sort((a, b) => a.h - b.h || a.w - b.w);
    const leaves = [...document.querySelectorAll("main *")].filter((el) => el.children.length === 0 && el.textContent.trim() && visible(el) && !(el instanceof SVGElement));
    const fonts = leaves.map((el) => parseFloat(getComputedStyle(el).fontSize));
    return {
      kleinsteTaste: sizes[0] ?? null,
      unter44: sizes.filter((s) => s.h < 44 || s.w < 44).slice(0, 5),
      kleinsterText: fonts.length ? Math.min(...fonts) : null,
      scrollH: document.documentElement.scrollHeight,
      clientH: window.innerHeight,
    };
  });
  tvMetrics[path] = m;
  if (m.scrollH > m.clientH + 5) scrollCandidates.push(path);
}
log("TV 1920x1080 Maße je Ansicht", tvMetrics);
log("TV scrollbare Ansichten 1920", scrollCandidates);

// Fokusrahmen am TV zeigen: Budget, Pfeil runter fokussiert das erste Ziel.
await tv.goto(`${BASE}/tv/budget`, { waitUntil: "load" });
await sleep(700);
await tv.keyboard.press("ArrowDown");
await sleep(250);
const focusInfo = await tv.evaluate(() => {
  const el = document.activeElement;
  if (!el) return null;
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  return {
    tag: el.tagName,
    text: (el.textContent || "").trim().slice(0, 30),
    outlineStyle: cs.outlineStyle,
    outlineWidth: cs.outlineWidth,
    outlineColor: cs.outlineColor,
    rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
  };
});
log("TV Fokus nach Pfeiltaste", focusInfo);
await tv.screenshot({ path: `${OUT}/03-tv-fokus-1920.png` });

// Scrolltest langer TV-Seiten: Seite selbst oder innere Scrollfläche.
let scrollTest = null;
const scrollPages = [...new Set([...tvPages, "/tv/essen/duell", "/tv/essen/sammlung", "/tv/rueckblick"])];
for (const viewport of [{ width: 1280, height: 720 }, { width: 1280, height: 480 }]) {
  await tv.setViewportSize(viewport);
  for (const path of scrollPages) {
    await tv.goto(`${BASE}${path}`, { waitUntil: "load" });
    await sleep(800);
    const info = await tv.evaluate(() => {
      const root = document.scrollingElement ?? document.documentElement;
      const inner = [...document.querySelectorAll("main *")].find((el) => {
        const cs = getComputedStyle(el);
        return el.scrollHeight > el.clientHeight + 10 && (cs.overflowY === "auto" || cs.overflowY === "scroll");
      });
      const el = root.scrollHeight > root.clientHeight + 5 ? root : inner ?? null;
      if (!el) return null;
      return {
        selector: el === root ? "window" : `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}`,
        scrollHoehe: el.scrollHeight,
        sichtbar: el.clientHeight,
        vorher: Math.round(el.scrollTop),
      };
    });
    if (!info) continue;
    await tv.keyboard.press("PageDown");
    await sleep(900);
    const nachPageDown = await tv.evaluate((sel) => {
      const root = document.scrollingElement ?? document.documentElement;
      if (sel === "window") return Math.round(root.scrollTop);
      const el = [...document.querySelectorAll("main *")].find((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}` === sel);
      return el ? Math.round(el.scrollTop) : null;
    }, info.selector);
    await tv.keyboard.press("PageUp");
    await sleep(900);
    const nachPageUp = await tv.evaluate((sel) => {
      const root = document.scrollingElement ?? document.documentElement;
      if (sel === "window") return Math.round(root.scrollTop);
      const el = [...document.querySelectorAll("main *")].find((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}` === sel);
      return el ? Math.round(el.scrollTop) : null;
    }, info.selector);
    scrollTest = { path, viewport: `${viewport.width}x${viewport.height}`, ...info, nachPageDown, nachPageUp };
    if (viewport.width === 1280 && viewport.height === 720) {
      await tv.screenshot({ path: `${OUT}/06-tv-scroll-1280.png` });
    }
    break;
  }
  if (scrollTest) break;
}
log("TV Scrolltest langer Seiten", scrollTest);
await tv.setViewportSize({ width: 1920, height: 1080 });
await sleep(300);

// „TV läuft“ am Handy: frische Startseite, TV zeigt Essen.
await tv.goto(`${BASE}/tv/buehne`, { waitUntil: "load" });
await sleep(700);
await phone.getByRole("button", { name: "Essen", exact: true }).click();
await sleep(900);
const bannerPage = await nicoCtx.newPage();
await bannerPage.goto(`${BASE}/`, { waitUntil: "load" });
let bannerInfo = null;
try {
  await bannerPage.waitForSelector(".tvlive", { timeout: 9000 });
  bannerInfo = await bannerPage.evaluate(() => ({
    text: document.querySelector(".tvlive")?.textContent?.replace(/\s+/g, " ").trim(),
    cta: document.querySelector(".tvlive__cta")?.textContent?.trim(),
    href: document.querySelector(".tvlive__cta")?.getAttribute("href"),
  }));
  await bannerPage.screenshot({ path: `${OUT}/04-handy-tv-laeuft-390.png`, fullPage: false });
  await bannerPage.locator(".tvlive__cta").click();
  await bannerPage.waitForURL(`${BASE}/fernbedienung`, { timeout: 5000 });
  bannerInfo.openedRemote = bannerPage.url().endsWith("/fernbedienung");
} catch (e) {
  bannerInfo = { error: String(e) };
}
log("TV läuft Bereich am Handy", bannerInfo);
await bannerPage.close();

// Schalter: automatisch öffnen.
const autoSwitch = phone.getByRole("switch", { name: /Öffnen, wenn der TV läuft/ });
const autoBefore = await autoSwitch.getAttribute("aria-checked");
if (autoBefore !== "true") await autoSwitch.click();
const autoAfter = await autoSwitch.getAttribute("aria-checked");
const autoPage = await nicoCtx.newPage();
let autoOpened = false;
try {
  await autoPage.goto(`${BASE}/`, { waitUntil: "load" });
  await autoPage.waitForURL(`${BASE}/fernbedienung`, { timeout: 9000 });
  autoOpened = true;
} catch {
  autoOpened = false;
}
log("Fernbedienung öffnet sich von selbst", { schalterVorher: autoBefore, schalterNachher: autoAfter, geoeffnet: autoOpened });
await autoPage.close();
await autoSwitch.click();
await phone.evaluate(() => {
  try { window.localStorage.removeItem("hausboard.tv.autoOpen"); window.sessionStorage.clear(); } catch {}
});

// Querformat Handy.
await phone.setViewportSize({ width: 844, height: 390 });
await sleep(400);
await phone.screenshot({ path: `${OUT}/05-handy-quer-844x390.png`, fullPage: true });
const landscape = await phone.evaluate(() => ({ querScroll: document.documentElement.scrollWidth > window.innerWidth, breite: document.documentElement.scrollWidth, fenster: window.innerWidth }));
log("Handy quer 844x390", landscape);

log("Konsolenfehler", { handy: phoneErrors, tv: tvErrors, tv401: [...new Set(tv401)] });

const summary = { results, latencies, hits, scrollTest, phoneMetrics, tvMetrics };
writeFileSync(`${OUT}/messwerte.json`, JSON.stringify(summary, null, 2));
await browser.close();
await prisma.$disconnect();
