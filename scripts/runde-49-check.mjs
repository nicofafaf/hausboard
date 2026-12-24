#!/usr/bin/env node
/**
 * Runde 49 – Der eine echte Fehler aus der Abnahme: FamilieParty startet.
 *
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     AUTH_STATE2=tmp/r49-selina-state.json TV_STATE=tmp/r32-tv-state.json \
 *     DATABASE_URL=... node scripts/runde-49-check.mjs
 *
 * Fall 1: Am Handy eine FamilieParty-Runde mit 2 Spielern anlegen und starten.
 *         Läuft der erste Zug? Sieht der TV das Brett mit dem laufenden Zug?
 *         Kommt der spielerwechsel-Ton im echten Ablauf?
 * Fall 2: Kiste öffnen mit Schalter „Töne“ an → kiste-Ton; Schalter aus → kein Ton.
 *
 * Testdaten: Für zwei echte Kistenziehungen wird der Talerstand der Test-DB
 * vorher auf 30 gesetzt (nur Test-Fixture, keine Regeländerung).
 */
import fs from "node:fs";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const AUTH_STATE2 = process.env.AUTH_STATE2 ?? "tmp/r49-selina-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = "screenshots/runde-49";
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { generatedAt: new Date().toISOString(), base: BASE, faelle: {}, befunde: {}, screenshots: [], failures: [] };
const failures = report.failures;
const fail = (key, detail) => { failures.push({ key, detail }); console.log("FAIL", key, JSON.stringify(detail).slice(0, 400)); };
async function waitFor(fn, timeout = 12000, step = 150) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await fn()) return true; } catch { /* Seite lädt noch. */ }
    await sleep(step);
  }
  return false;
}
const tonesOf = (page) => page.evaluate(() => [...new Set((window.__hausAudioLog ?? []).map((e) => e.ton))]);
const clearLog = (page) => page.evaluate(() => { if (Array.isArray(window.__hausAudioLog)) window.__hausAudioLog.splice(0, window.__hausAudioLog.length); });

if (!fs.existsSync(AUTH_STATE2)) {
  console.error(`Zweite Spieler-Sitzung fehlt: ${AUTH_STATE2} (z. B. mit tmp/ba-state.mjs Selina ${AUTH_STATE2} anlegen)`);
  process.exit(2);
}

/* Test-Fixture: genug Taler für zwei Kistenziehungen (Alltagskiste kostet 15). */
const prisma = new PrismaClient();
let fixture = null;
try {
  const account = await prisma.talerAccount.findUnique({ where: { id: "haushalt" } });
  const before = account?.balance ?? 0;
  if (before < 30) {
    await prisma.talerAccount.upsert({ where: { id: "haushalt" }, update: { balance: 30 }, create: { id: "haushalt", balance: 30 } });
  }
  fixture = { talerBefore: before, talerAfter: Math.max(before, 30) };
} catch (e) {
  fixture = { error: String(e).slice(0, 160) };
}
report.befunde.fixture = fixture;

const browser = await chromium.launch({ headless: true });
const hostCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: AUTH_STATE });
const secondCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: AUTH_STATE2 });
const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE });
const host = await hostCtx.newPage();
const second = await secondCtx.newPage();
const tv = await tvCtx.newPage();
for (const [name, page] of [["host", host], ["second", second], ["tv", tv]]) {
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => report.befunde[`pageerror-${name}`] = String(e).slice(0, 200));
}

/* ---------- Fall 1: FamilieParty mit 2 Spielern starten ---------- */
try {
  const hostErrors = [];
  const hostPosts = [];
  host.on("console", (m) => { if (m.type() === "error") hostErrors.push(m.text().slice(0, 160)); });
  host.on("response", (r) => { if (r.request().method() === "POST") hostPosts.push({ status: r.status(), url: r.url().replace(BASE, "") }); });

  await host.goto(`${BASE}/familieparty/brett`, { waitUntil: "domcontentloaded" });
  await sleep(600);
  const startRoomBtn = host.locator("button.brett__btn", { hasText: /Übungsrunde starten|Partie starten/i }).first();
  await startRoomBtn.click();
  const roomOk = await waitFor(async () => /\/spiele\/familieparty\/\d{6}/.test(host.url()), 10000);
  if (!roomOk) throw new Error(`Raum wurde nicht angelegt: ${host.url()}`);
  const code = host.url().split("/").pop();
  await host.waitForSelector(".gamepad__players li", { timeout: 8000 });
  const lobbyOne = {
    code,
    players: await host.locator(".gamepad__players li").allTextContents(),
    hint: (await host.locator(".gamepad__hint").first().textContent().catch(() => ""))?.trim() ?? "",
    startDisabled: await host.locator("button", { hasText: /Runde starten/ }).first().isDisabled(),
    maxPlayersText: (await host.locator("body").innerText()).match(/Plätze \d+ von \d+/)?.[0] ?? null,
  };
  await host.screenshot({ path: `${OUT}/fall1-handy-lobby-1-von-2.png` });

  // Zweite Spielerin tritt über den Code bei (gleicher Weg wie am zweiten Handy).
  await second.goto(`${BASE}/spiele/beitreten?code=${code}`, { waitUntil: "domcontentloaded" });
  const joined = await waitFor(async () => (await second.locator(".gamepad__players li").count()) >= 2, 10000);
  const secondText = (await second.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 220);

  // Der TV öffnet die Bühne schon in der Lobby und entsperrt Audio per Geste.
  await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`, { waitUntil: "domcontentloaded" });
  await waitFor(async () => (await tv.locator("body").innerText()).includes("Mitspielen") || (await tv.locator("body").innerText()).includes("Raum"), 10000);
  await waitFor(() => tv.evaluate(() => Boolean(window.__hausAudio)), 8000);
  await sleep(400);
  await tv.keyboard.press("Shift");
  await waitFor(() => tv.evaluate(() => window.__hausAudio?.istBereit?.() === true), 3000);
  const tvAudioReadyBefore = await tv.evaluate(() => Boolean(window.__hausAudio?.istBereit?.()));
  await clearLog(tv);

  // Gastgeber wartet auf die zweite Person und startet dann.
  const hostTwo = await waitFor(async () => (await host.locator(".gamepad__players li").count()) >= 2, 12000);
  const startBtn = host.locator("button", { hasText: /Runde starten/ }).first();
  const startDisabledTwo = await startBtn.isDisabled();
  const lobbyTwo = {
    hostTwo,
    joined,
    players: await host.locator(".gamepad__players li").allTextContents(),
    startDisabled: startDisabledTwo,
    secondText,
  };
  await host.screenshot({ path: `${OUT}/fall1-handy-lobby-2-von-2.png` });
  if (!hostTwo || startDisabledTwo) throw new Error(`Start nicht möglich: hostTwo=${hostTwo} disabled=${startDisabledTwo}`);
  const postsBefore = hostPosts.length;
  const startedAt = Date.now();
  await startBtn.click();
  const gameOnHost = await waitFor(async () => {
    const text = await host.locator("body").innerText();
    return /Runde 1/i.test(text) && !/Lobby/i.test(text);
  }, 12000);
  const waitHostMs = Date.now() - startedAt;
  const startPosts = hostPosts.slice(postsBefore);
  const hostText = (await host.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 320);

  // Der TV sieht das Brett mit dem laufenden Zug (ohne Neuladen der Bühne).
  const tvBoard = await waitFor(async () => {
    const text = await tv.locator("body").innerText();
    return /Runde 1/i.test(text) && /Nico/.test(text) && /Selina/.test(text);
  }, 12000);
  const waitTvMs = Date.now() - startedAt;
  await waitFor(() => tv.evaluate(() => (window.__hausAudioLog ?? []).some((e) => e.ton === "spielerwechsel")), 5000);
  await sleep(300);
  const tvText = (await tv.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 500);
  const tvTones = await tonesOf(tv);
  const hostTones = await tonesOf(host);
  const gatePage = await tvCtx.newPage();
  await gatePage.goto(`${BASE}/tv/familieparty`, { waitUntil: "domcontentloaded" });
  await sleep(500);
  const gateText = (await gatePage.locator("body").innerText()).replace(/\s+/g, " ");
  const gateHref = await gatePage.locator("a", { hasText: /Bühne öffnen/ }).first().getAttribute("href").catch(() => null);
  await gatePage.close();
  await tv.screenshot({ path: `${OUT}/fall1-tv-brett-laufender-zug.png` });
  await host.screenshot({ path: `${OUT}/fall1-handy-runde-laeuft.png` });
  report.screenshots.push("fall1-handy-lobby-1-von-2.png", "fall1-handy-lobby-2-von-2.png", "fall1-tv-brett-laufender-zug.png", "fall1-handy-runde-laeuft.png");

  const spielerwechsel = tvTones.includes("spielerwechsel");
  const gateRunning = new RegExp(`Partie läuft · Code ${code}`).test(gateText) && gateHref === `/familieparty/spiel/tv?code=${code}`;
  const detail = {
    passed: Boolean(roomOk && hostTwo && !startDisabledTwo && gameOnHost && tvBoard && spielerwechsel && gateRunning),
    roomCode: code,
    lobbyOne,
    lobbyTwo,
    startPost: startPosts,
    startErrorConsole: hostErrors.slice(0, 3),
    gameOnHost,
    waitHostMs,
    hostText: hostText.slice(0, 240),
    tvBoard,
    waitTvMs,
    tvText: tvText.slice(0, 300),
    tvAudioReadyBefore,
    hostTones,
    tvTones,
    spielerwechsel,
    gateRunning,
    gateHref,
    gateText: gateText.slice(0, 180),
  };
  report.faelle["1-familieparty-2-spieler"] = detail;
  if (detail.passed) console.log("FALL 1 OK", JSON.stringify({ code, waitHostMs, waitTvMs, tvTones, gateRunning }));
  else fail("fall-1-familieparty-2-spieler", detail);
} catch (e) {
  report.faelle["1-familieparty-2-spieler"] = { passed: false, error: String(e).slice(0, 260) };
  fail("fall-1-familieparty-2-spieler", String(e).slice(0, 260));
}

/* ---------- Fall 2: Kiste mit Schalter „Töne“ an/aus ---------- */
async function setzeTon(page, an) {
  await page.goto(`${BASE}/einstellungen`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-hb-ton-schalter]", { timeout: 12000 });
  await sleep(400);
  const btn = page.locator("[data-hb-ton-schalter]");
  const current = (await btn.getAttribute("aria-checked")) === "true";
  if (current !== an) {
    await btn.click();
    await page.waitForFunction((want) => document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") === String(want), an, { timeout: 4000 }).catch(() => undefined);
    await sleep(220);
  }
  return page.evaluate(() => ({ an: window.__hausAudio?.istAn?.() ?? null, storage: localStorage.getItem("hb:audio:an"), aria: document.querySelector("[data-hb-ton-schalter]")?.getAttribute("aria-checked") }));
}
async function kisteOeffnen(page) {
  await page.goto(`${BASE}/essen/kisten/staffel`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".kkp", { timeout: 12000 });
  await sleep(500);
  if ((await page.locator(".kkp__draw").count()) === 0) {
    const other = page.getByRole("button", { name: /Andere Kiste wählen/i }).first();
    if (await other.count()) { await other.click(); await sleep(350); }
  }
  const alltag = page.locator(".kkp__chests button", { hasText: /Alltag/i }).first();
  if (await alltag.count()) { await alltag.click(); await sleep(300); }
  const draw = page.locator(".kkp__draw").first();
  const drawCount = await draw.count();
  if (!drawCount) return { opened: false, reason: "Ziehen-Knopf fehlt" };
  const disabled = await draw.isDisabled();
  const label = (await draw.textContent() ?? "").replace(/\s+/g, " ").trim();
  if (disabled) return { opened: false, reason: "Ziehen-Knopf deaktiviert", label };
  await clearLog(page);
  await draw.click();
  const resultSeen = await waitFor(async () => (await page.locator(".kk-result").count()) > 0, 18000, 200);
  await sleep(500);
  const tones = await tonesOf(page);
  const resultText = resultSeen ? (await page.locator(".kk-result").first().textContent() ?? "").replace(/\s+/g, " ").trim().slice(0, 160) : "";
  const soundButton = await page.locator(".kk-sound").first().evaluate((el) => ({ pressed: el.getAttribute("aria-pressed"), text: el.textContent?.trim() ?? "" })).catch(() => null);
  return { opened: resultSeen, tones, resultText, soundButton, label };
}

try {
  const tonAnState = await setzeTon(host, true);
  const an = await kisteOeffnen(host);
  await host.screenshot({ path: `${OUT}/fall2-kiste-ton-an.png` });
  report.screenshots.push("fall2-kiste-ton-an.png");
  const tonAusState = await setzeTon(host, false);
  const aus = await kisteOeffnen(host);
  await host.screenshot({ path: `${OUT}/fall2-kiste-ton-aus.png` });
  report.screenshots.push("fall2-kiste-ton-aus.png");

  const kisteTonAn = Boolean(an.opened && an.tones.includes("kiste"));
  const kisteTonAus = Boolean(aus.opened && aus.tones.length === 0);
  const detail = {
    passed: Boolean(kisteTonAn && kisteTonAus && tonAnState.an === true && tonAusState.storage === "aus"),
    tonAnState,
    tonAn: an,
    tonAusState,
    tonAus: aus,
    kisteTonAn,
    kisteTonAus,
  };
  report.faelle["2-kiste-ton-an-aus"] = detail;
  if (detail.passed) console.log("FALL 2 OK", JSON.stringify({ tonAnTones: an.tones, tonAusTones: aus.tones, balanceFixture: fixture }));
  else fail("fall-2-kiste-ton-an-aus", detail);
} catch (e) {
  report.faelle["2-kiste-ton-an-aus"] = { passed: false, error: String(e).slice(0, 260) };
  fail("fall-2-kiste-ton-an-aus", String(e).slice(0, 260));
}

await hostCtx.close();
await secondCtx.close();
await tvCtx.close();
await browser.close();
/* Test-Fixture: Talerstand für Folgeläufe wieder auf 30 anheben (zwei Ziehungen verbraucht). */
try { await prisma.talerAccount.upsert({ where: { id: "haushalt" }, update: { balance: 30 }, create: { id: "haushalt", balance: 30 } }); } catch { /* egal */ }
await prisma.$disconnect();

report.summary = {
  faelle: Object.fromEntries(Object.entries(report.faelle).map(([k, v]) => [k, Boolean(v.passed)])),
  bestanden: Object.values(report.faelle).filter((v) => v.passed).length,
  gesamt: Object.keys(report.faelle).length,
  screenshots: report.screenshots.length,
  fehler: failures.length,
};
console.log("SUMMARY", JSON.stringify(report.summary));
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
process.exit(failures.length ? 1 : 0);
