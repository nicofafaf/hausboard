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
const results = [];
const log = (name, value) => {
  results.push({ name, value });
  console.log(`• ${name}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
};
const errors = [];
const watch = (page, label) => {
  page.on("pageerror", (e) => { errors.push(`${label} pageerror: ${e}`); });
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${label} console: ${m.text()}`); });
};

// TV als Gerät (Kopplung/Steuerung) und als Nico am Fernseher (Jetzt ziehen, /haus).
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
await phone.waitForSelector(".tvr__track", { timeout: 10000 });
await sleep(800);
log("Remote-Tasten vorhanden", await phone.evaluate(() => ({
  muellkarte: [...document.querySelectorAll(".tvr__area")].some((b) => b.textContent.trim() === "Müllkarte"),
  sonntag: [...document.querySelectorAll(".tvr__area")].some((b) => b.textContent.trim() === "Sonntag"),
  flaeche: Boolean(document.querySelector(".tvr__track")),
})));
await phone.screenshot({ path: `${OUT}/07-handy-fernbedienung-merge-390.png`, fullPage: true });

// Gestenfläche sendet weiter: Wisch rechts bewegt den Fokus im Dock.
const focusBefore = await tv.evaluate(() => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim());
const box = await phone.locator(".tvr__track").boundingBox();
const cx = box.x + box.width / 2;
const cy = box.y + box.height / 2;
await phone.mouse.move(cx, cy);
await phone.mouse.down();
await phone.mouse.move(cx + 72, cy, { steps: 5 });
await phone.mouse.up();
let gestureOk = true;
try {
  await tv.waitForFunction((prev) => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim() !== prev, focusBefore, { timeout: 3000 });
} catch {
  gestureOk = false;
}
const focusAfter = await tv.evaluate(() => document.querySelector(".tvb__dockitem.is-focus")?.textContent?.trim());
log("Gestenfläche sendet (Wisch rechts)", { vorher: focusBefore, nachher: focusAfter, ok: gestureOk });

// Müllkarte und Sonntag über die Fernbedienung.
const pages = [];
for (const [label, path] of [["Müllkarte", "/tv/muell"], ["Sonntag", "/tv/sonntag"]]) {
  await phone.getByRole("button", { name: label, exact: true }).click();
  let ok = true;
  try {
    await tv.waitForURL(`${BASE}${path}`, { timeout: 6000 });
  } catch {
    ok = false;
  }
  await sleep(900);
  pages.push({ label, path, url: tv.url().replace(BASE, ""), ok });
  await tv.screenshot({ path: `${OUT}/${label === "Müllkarte" ? "08-tv-muell-1920" : "09-tv-sonntag-1920"}.png` });
}
log("Müllkarte und Sonntag über Fernbedienung", pages);

// Zurück zur Bühne über die Fernbedienung.
await phone.getByRole("button", { name: "Heute", exact: true }).click();
let backOk = true;
try {
  await tv.waitForURL(`${BASE}/tv/buehne`, { timeout: 6000 });
} catch {
  backOk = false;
}
log("Zurück zur Bühne", { ok: backOk, url: tv.url().replace(BASE, "") });

// /tv/zug als Nico am Fernseher: „Jetzt ziehen“ mit Pfeil/OK.
const adminCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "de-DE", userAgent: BRAVIA });
await adminCtx.addCookies([{ name: "hausboard_session", value: nicoToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
const zug = await adminCtx.newPage();
watch(zug, "zug");
await zug.goto(`${BASE}/tv/zug`, { waitUntil: "load" });
await zug.waitForSelector(".tvzug__btn--primary", { timeout: 10000 });
await sleep(500);
const zugInfo = await zug.evaluate(() => {
  const btn = document.querySelector(".tvzug__btn--primary");
  const active = document.activeElement;
  return {
    text: btn?.textContent?.trim(),
    btnGroesse: btn ? { w: Math.round(btn.getBoundingClientRect().width), h: Math.round(btn.getBoundingClientRect().height) } : null,
    fokussiert: active === btn,
  };
});
const zugFokus = await zug.evaluate(() => {
  const btn = document.querySelector(".tvzug__btn--primary");
  if (!btn) return null;
  const cs = getComputedStyle(btn);
  return { tag: btn.tagName, outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor };
});
log("/tv/zug Fokusrahmen", zugFokus);
await zug.screenshot({ path: `${OUT}/10-tv-zug-jetzt-ziehen-1920.png` });
await zug.keyboard.press("Enter");
let started = true;
try {
  await zug.waitForFunction(() => document.querySelector(".tvzug")?.getAttribute("data-phase") !== "leer", { timeout: 6000 });
} catch {
  started = false;
}
const zugPhase = await zug.evaluate(() => document.querySelector(".tvzug")?.getAttribute("data-phase"));
log("/tv/zug Jetzt ziehen per OK", { ...zugInfo, gestartet: started, phase: zugPhase });
// Präsenzmeldung auf /tv/zug: erscheint am Handy / in der Präsenz-API.
await zug.goto(`${BASE}/tv/zug`, { waitUntil: "load" });
await sleep(1600);
const presence = await phone.evaluate(async () => {
  const res = await fetch("/api/tv/presence", { cache: "no-store" });
  return res.json();
});
log("/tv/zug Präsenz gemeldet", { active: presence.presence?.active, stage: presence.presence?.stage, title: presence.presence?.title });
// Scrollen auf /haus am Fernseher (Nico, Bravia-UA): Pfeil runter scrollt.
await zug.goto(`${BASE}/haus`, { waitUntil: "load" });
await sleep(1200);
const hausBefore = await zug.evaluate(() => {
  const detail = document.querySelector(".detail__main");
  const el = detail && (getComputedStyle(detail).overflowY === "auto" || getComputedStyle(detail).overflowY === "scroll") && detail.scrollHeight > detail.clientHeight + 2 ? detail : document.scrollingElement;
  window.__scrollEl = el;
  return { tag: el === document.scrollingElement ? "window" : el.tagName + "." + el.className.split(" ")[0], top: Math.round(el.scrollTop), max: Math.round(el.scrollHeight - el.clientHeight) };
});
await zug.keyboard.press("ArrowDown");
await sleep(900);
const hausAfter = await zug.evaluate(() => Math.round(window.__scrollEl.scrollTop));
await zug.keyboard.press("PageDown");
await sleep(900);
const hausAfterPage = await zug.evaluate(() => Math.round(window.__scrollEl.scrollTop));
await zug.screenshot({ path: `${OUT}/11-tv-haus-scroll-1920.png` });
log("Scrollen auf /haus", { ...hausBefore, nachArrowDown: hausAfter, nachPageDown: hausAfterPage });
// Am oberen Rand zurück.
await zug.keyboard.press("PageUp");
await zug.keyboard.press("PageUp");
await sleep(700);

log("Konsolenfehler", errors);
writeFileSync(`${OUT}/messwerte-merge.json`, JSON.stringify({ results, errors }, null, 2));
await browser.close();
await prisma.$disconnect();
