#!/usr/bin/env node
/**
 * Playwright-Prüfung „TV offen“: Der TV-Bereich öffnet in einem normalen
 * Browser wie ein Fernseher im Wohnzimmer – ohne Anmeldung und ohne Code.
 *
 * 1. Desktop 1440×900 ohne Login: /tv/lobby zeigt sofort Activity-Lobby mit
 *    Code und QR, keine „kein Zugang“-Seite.
 * 2. /tv, /tv/activity, /tv/familieparty, /tv/koppeln öffnen alle ohne
 *    Anmeldung, kein „kein Zugang“.
 * 3. Auch ein Browser mit normaler Familien-Anmeldung (kein TV-Gerät) sieht
 *    die Lobby statt „kein Zugang“.
 * 4. Handy /verbinden mit dem Code kommt rein; Gast ohne Anmeldung geht mit
 *    seinem Namen durch; der TV sieht das Gerät.
 * 5. Haushalt-/Admin-Seiten bleiben geschützt (frischer Browser und FAMILY).
 * 6. Alte /fernbedienung-Kopplung mit Code 22012 (Nico) funktioniert weiter.
 *
 * Aufruf: BASE=http://127.0.0.1:3018 node scripts/tv-offen-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes, randomInt, scryptSync } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3018";
const OUT = process.env.OUT ?? path.join("screenshots", "tv-offen");
mkdirSync(OUT, { recursive: true });

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const i = line.indexOf("=");
      if (i > 0 && !process.env[line.slice(0, i).trim()]) {
        process.env[line.slice(0, i).trim()] = line
          .slice(i + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    // Ohne Datei gelten die gesetzten Umgebungsvariablen.
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const prisma = new PrismaClient();
const hash = (token) =>
  createHash("sha256")
    .update(`${process.env.SESSION_SECRET ?? ""}:${token}`)
    .digest("hex");

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failed += 1;
}

const DEVICE = "TV-Offen-Prüfung";
const QA_FAMILY_ID = "qa-familie-tv-offen";
await prisma.session.deleteMany({ where: { deviceName: DEVICE } });
await prisma.session.deleteMany({ where: { personId: QA_FAMILY_ID } });
await prisma.person.deleteMany({ where: { id: QA_FAMILY_ID } }).catch(() => undefined);

const people = await prisma.person.findMany({ where: { name: { in: ["Nico"] } } });
const nico = people.find((p) => p.name === "Nico");
if (!nico) throw new Error("Seed fehlt (Nico).");
// Für die alte /fernbedienung-Kopplung gilt der bekannte Code 22012; der
// ursprüngliche Hash wird am Ende wiederhergestellt.
const nicoCodeHashBefore = nico.codeHash;
const SCRYPT = { N: 16384, r: 8, p: 1 };
function codeHashFor(code) {
  const salt = randomBytes(16);
  const hash = scryptSync(code, salt, 32, SCRYPT);
  return ["s1", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64url"), hash.toString("base64url")].join("$");
}
await prisma.person.update({ where: { id: nico.id }, data: { codeHash: codeHashFor("22012") } });

await prisma.person.create({
  data: { id: QA_FAMILY_ID, name: "QA Familie", role: "FAMILY", active: true, canConfirm: false, earnsPoints: false, getsReminders: false },
});

async function createSession(personId, role) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId,
      role,
      deviceName: DEVICE,
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

const nicoToken = await createSession(nico.id, "ADMIN");
const familyToken = await createSession(QA_FAMILY_ID, "FAMILY");

const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
  env: LAUNCH_ENV,
});

async function makeContext(cookieName, token, viewport) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
    hasTouch: viewport.width < 800,
  });
  if (token) {
    await ctx.addCookies([{ name: cookieName, value: token, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  }
  return ctx;
}

async function qrLoaded(page, selector) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible", timeout: 20000 });
  return loc
    .evaluate(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve(true);
          img.addEventListener("load", () => resolve(true), { once: true });
          img.addEventListener("error", () => resolve(false), { once: true });
          setTimeout(() => resolve(false), 8000);
        }),
    )
    .catch(() => false);
}

const TYPE_ERROR = /Du hast keinen Zugang|Frag eine berechtigte Person/;
const pageErrors = [];
let anonCtx;

try {
  // Sauberer Anfang: eine offene Wohnzimmer-Lobby vom letzten Lauf schließen.
  anonCtx = await makeContext(null, null, { width: 1440, height: 900 });
  await anonCtx.request.post(`${BASE}/api/lobby/close`, { data: {}, headers: { "content-type": "application/json" } });
  const anon = await anonCtx.newPage();
  anon.setDefaultTimeout(30000);
  anon.on("pageerror", (e) => pageErrors.push(`anon: ${e.message.slice(0, 160)}`));

  // ===== 1. Desktop 1440×900 ohne Login: /tv/lobby ==========================
  console.log("\n— Desktop ohne Login —");
  const resLobby = await anon.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await anon.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 20000 });
  const lobbyText = await anon.locator("body").innerText();
  const code = await anon.locator("[data-lobby-code]").first().getAttribute("data-lobby-code");
  const kindAttr = await anon.locator("[data-lobby-open-view]").first().getAttribute("data-lobby-kind");
  check("Desktop 1440×900 ohne Login: /tv/lobby öffnet (Status 200)", resLobby?.status() === 200 && anon.url().endsWith("/tv/lobby"), anon.url());
  check("Desktop: keine „kein Zugang“-Seite", !TYPE_ERROR.test(lobbyText), lobbyText.slice(0, 80).replace(/\n/g, " "));
  check("Desktop: Lobby zeigt Code und QR", /^\d{4}$/.test(code ?? "") && kindAttr === "activity" && (await qrLoaded(anon, "[data-lobby-qr]")), `${code} · ${kindAttr}`);
  const codeBox = await anon.locator("[data-lobby-code-value]").evaluate((el) => {
    const r = el.getBoundingClientRect();
    const wrap = el.closest(".lobbytv__codewrap")?.getBoundingClientRect();
    const join = el.closest(".lobbytv__join")?.getBoundingClientRect();
    return { right: r.right, wrapRight: wrap?.right ?? 0, joinRight: join?.right ?? 0, scrollW: el.scrollWidth, clientW: el.clientWidth };
  });
  check(
    "Desktop 1440×900: Code und QR stehen ganz im Bild (nicht abgeschnitten)",
    codeBox.right <= codeBox.wrapRight + 1 && codeBox.right <= codeBox.joinRight + 1 && codeBox.scrollW <= codeBox.clientW + 1 && codeBox.wrapRight <= 1440,
    JSON.stringify(codeBox),
  );
  await anon.screenshot({ path: path.join(OUT, "01-tv-lobby-offen-1440.png") });

  // ===== 2. Alle TV-Seiten öffnen ohne Anmeldung ===========================
  console.log("\n— TV-Seiten —");
  await anon.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
  await anon.locator("[data-tv-lobby-open]").waitFor({ state: "visible", timeout: 20000 });
  const tvText = await anon.locator("body").innerText();
  const openHref = await anon.locator("[data-tv-lobby-open]").getAttribute("href");
  check("TV: /tv öffnet ohne Code mit „Lobby öffnen“", openHref === "/tv/lobby" && !TYPE_ERROR.test(tvText), openHref ?? "");
  await anon.screenshot({ path: path.join(OUT, "02-tv-start-1440.png") });

  await anon.goto(`${BASE}/tv/koppeln`, { waitUntil: "domcontentloaded" });
  await anon.locator(".tvpair").waitFor({ state: "visible", timeout: 20000 });
  await anon.locator("[data-tv-pair-code]").waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  const pairCode = await anon.locator("[data-tv-pair-code]").first().innerText().catch(() => "");
  const pairText = await anon.locator("body").innerText();
  check("TV: /tv/koppeln öffnet ohne „kein Zugang“ und zeigt Code", /^\d{4}$/.test(pairCode.trim()) && !TYPE_ERROR.test(pairText), pairCode.trim());
  await anon.screenshot({ path: path.join(OUT, "03-tv-koppeln-1440.png") });

  await anon.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await anon.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 20000 });
  const actKind = await anon.locator("[data-lobby-open-view]").first().getAttribute("data-lobby-kind");
  check("TV: /tv/activity führt zur offenen Activity-Lobby", anon.url().includes("/tv/lobby?kind=activity") && actKind === "activity" && !TYPE_ERROR.test(await anon.locator("body").innerText()), anon.url());

  await anon.goto(`${BASE}/tv/familieparty`, { waitUntil: "domcontentloaded" });
  await anon.locator("[data-tvka-root]").waitFor({ state: "visible", timeout: 20000 });
  const fpText = await anon.locator("body").innerText();
  check("TV: /tv/familieparty öffnet ohne „kein Zugang“", !TYPE_ERROR.test(fpText) && (await anon.locator('[data-tvfa-card="partie"]').count()) === 1, anon.url());
  await anon.screenshot({ path: path.join(OUT, "04-tv-familieparty-1440.png") });

  // ===== 3. Normaler Browser mit Familien-Anmeldung ========================
  console.log("\n— Familien-Browser (kein TV-Gerät) —");
  const nicoCtx = await makeContext("hausboard_session", nicoToken, { width: 1440, height: 900 });
  const nicoDesk = await nicoCtx.newPage();
  nicoDesk.setDefaultTimeout(30000);
  nicoDesk.on("pageerror", (e) => pageErrors.push(`nico-desk: ${e.message.slice(0, 160)}`));
  await nicoDesk.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await nicoDesk.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 20000 });
  const nicoDeskText = await nicoDesk.locator("body").innerText();
  const nicoDeskCode = await nicoDesk.locator("[data-lobby-code]").first().getAttribute("data-lobby-code");
  check(
    "Familien-Browser: /tv/lobby zeigt Lobby statt „kein Zugang“",
    !TYPE_ERROR.test(nicoDeskText) && /^\d{4}$/.test(nicoDeskCode ?? "") && (await qrLoaded(nicoDesk, "[data-lobby-qr]")),
    `${nicoDeskCode} · ${nicoDeskText.slice(0, 60).replace(/\n/g, " ")}`,
  );
  await nicoDesk.screenshot({ path: path.join(OUT, "05-tv-lobby-familienbrowser-1440.png") });

  // ===== 4. Handy /verbinden mit Code + Gast ohne Anmeldung ================
  console.log("\n— Handy und Gast —");
  const phoneCtx = await makeContext(null, null, { width: 390, height: 844 });
  const phone = await phoneCtx.newPage();
  phone.setDefaultTimeout(30000);
  phone.on("pageerror", (e) => pageErrors.push(`phone: ${e.message.slice(0, 160)}`));
  await phone.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await phone.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  await phone.locator("#verbinden-code").fill(code);
  await phone.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 10000 });
  const suggestions = await phone.locator("[data-verbinden-name-suggestion]").allInnerTexts();
  check("Handy: /verbinden mit Code fragt Gast nach dem Namen", suggestions.includes("Gast") && suggestions.includes("Nico"), suggestions.join(", "));
  await phone.locator('[data-verbinden-name-suggestion="Gast"]').click();
  await phone.locator("[data-verbinden-name-submit]").click();
  await phone.waitForURL((url) => url.pathname === `/activity/${code}`, { timeout: 20000 });
  await phone.locator(".act-hand").waitFor({ state: "visible", timeout: 15000 });
  const phoneText = await phone.locator("body").innerText();
  check("Gast ohne Anmeldung: kommt mit Code und Name in die Lobby", /Gast/.test(phoneText), `${phone.url()} · ${phoneText.slice(0, 60).replace(/\n/g, " ")}`);
  await phone.screenshot({ path: path.join(OUT, "06-handy-gast-activity-390.png") });
  await anon.waitForFunction((n) => document.querySelectorAll("[data-lobby-device]").length >= n, 1, { timeout: 10000 }).catch(() => {});
  await anon.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await anon.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 15000 });
  await anon.locator("[data-lobby-device]").first().waitFor({ state: "visible", timeout: 10000 });
  const tvDevicesText = await anon.locator("[data-lobby-devices]").innerText();
  check("TV: Gast-Gerät erscheint in der Lobby", /Gast/.test(tvDevicesText), tvDevicesText.replace(/\n/g, " | ").slice(0, 100));
  await anon.screenshot({ path: path.join(OUT, "07-tv-lobby-gast-1440.png") });

  // ===== 5. Admin-Seiten bleiben geschützt =================================
  console.log("\n— Schutz der Admin-Seiten —");
  const ohneCtx = await makeContext(null, null, { width: 1440, height: 900 });
  const ohne = await ohneCtx.newPage();
  ohne.setDefaultTimeout(30000);
  await ohne.goto(`${BASE}/verwalten`, { waitUntil: "domcontentloaded" });
  await sleep(500);
  // Begrüßung beim ersten Öffnen schließt sich wie beim Menschen.
  const firstVisit = ohne.locator('[data-firstvisit="open"] button');
  if (await firstVisit.count()) await firstVisit.first().click().catch(() => {});
  await sleep(200);
  const ohneText = await ohne.locator("body").innerText();
  check(
    "Ohne Login: /verwalten bleibt zu (Anmeldung statt Verwaltung)",
    new URL(ohne.url()).pathname === "/" && /Wer bist du\?/.test(ohneText) && !/Personen anlegen|Rollen verwalten/.test(ohneText),
    `${new URL(ohne.url()).pathname} · ${ohneText.slice(0, 90).replace(/\n/g, " ")}`,
  );
  await ohne.goto(`${BASE}/einstellungen`, { waitUntil: "domcontentloaded" });
  await sleep(300);
  check("Ohne Login: /einstellungen bleibt zu", new URL(ohne.url()).pathname === "/", new URL(ohne.url()).pathname);

  // Der verbundene Gast (ohne Familiencode) kommt ebenfalls nicht in Admin-Seiten.
  await phone.goto(`${BASE}/verwalten`, { waitUntil: "domcontentloaded" });
  await sleep(400);
  const gastAdminText = await phone.locator("body").innerText();
  check(
    "Gast ohne Anmeldung: /verwalten bleibt zu",
    new URL(phone.url()).pathname !== "/verwalten" && !/Personen anlegen|Rollen verwalten/i.test(gastAdminText),
    `${new URL(phone.url()).pathname} · ${gastAdminText.slice(0, 60).replace(/\n/g, " ")}`,
  );

  {
    const famCtx = await makeContext("hausboard_session", familyToken, { width: 1440, height: 900 });
    const fam = await famCtx.newPage();
    fam.setDefaultTimeout(30000);
    await fam.goto(`${BASE}/verwalten`, { waitUntil: "domcontentloaded" });
    await sleep(500);
    const famText = await fam.locator("body").innerText();
    check(
      "Familie (kein Admin): /verwalten bleibt zu",
      new URL(fam.url()).pathname === "/" && !/Personen anlegen|Rollen verwalten/.test(famText),
      `${new URL(fam.url()).pathname} · ${famText.slice(0, 90).replace(/\n/g, " ")}`,
    );
    await fam.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
    await fam.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 20000 });
    check("Familie: /tv/lobby öffnet mit Code und QR", !TYPE_ERROR.test(await fam.locator("body").innerText()) && (await fam.locator("[data-lobby-code]").count()) === 1, fam.url());
    await famCtx.close();
  }

  // ===== 6. Alte /fernbedienung-Kopplung mit Code 22012 ====================
  console.log("\n— Alte Fernbedienung (Code 22012) —");
  const remoteCtx = await makeContext(null, null, { width: 390, height: 844 });
  const remotePage = await remoteCtx.newPage();
  remotePage.setDefaultTimeout(30000);
  remotePage.on("pageerror", (e) => pageErrors.push(`remote: ${e.message.slice(0, 160)}`));
  await remotePage.goto(`${BASE}/fernbedienung`, { waitUntil: "domcontentloaded" });
  await remotePage.locator(".login__people").waitFor({ state: "visible", timeout: 20000 });
  await remotePage.locator(".login__person", { hasText: "Nico" }).first().click();
  await remotePage.locator('[data-login-step="code"]').waitFor({ state: "visible", timeout: 10000 });
  for (const digit of "22012") {
    await remotePage.locator(`button[aria-label="Ziffer ${digit}"]`).first().click();
    await sleep(80);
  }
  await remotePage.getByRole("button", { name: "Öffnen", exact: true }).click();
  await remotePage.waitForURL((url) => url.pathname !== "/fernbedienung", { timeout: 20000 }).catch(() => {});
  let cookies = await remoteCtx.cookies();
  for (let i = 0; i < 20 && !cookies.some((c) => c.name === "hausboard_session"); i += 1) {
    await sleep(250);
    cookies = await remoteCtx.cookies();
  }
  const loginText = await remotePage.locator("body").innerText();
  check(
    "Fernbedienung: Anmeldung mit Code 22012 klappt",
    cookies.some((c) => c.name === "hausboard_session") && !/Code passt nicht|Zu viele Versuche/.test(loginText),
    `${new URL(remotePage.url()).pathname} · ${loginText.slice(0, 60).replace(/\n/g, " ")}`,
  );
  await remotePage.goto(`${BASE}/fernbedienung/steuern`, { waitUntil: "domcontentloaded" });
  await remotePage.locator(".tvrc").waitFor({ state: "visible", timeout: 20000 });
  const remoteText = await remotePage.locator("body").innerText();
  check(
    "Fernbedienung: /fernbedienung/steuern öffnet (keine „kein Zugang“-Seite)",
    new URL(remotePage.url()).pathname === "/fernbedienung/steuern" && /TV steuern|Mit dem TV verbinden/.test(remoteText) && !TYPE_ERROR.test(remoteText),
    `${new URL(remotePage.url()).pathname} · ${remoteText.slice(0, 60).replace(/\n/g, " ")}`,
  );
  await remotePage.screenshot({ path: path.join(OUT, "08-fernbedienung-nach-login-390.png") });
  await remoteCtx.close();
  await ohneCtx.close();
  await phoneCtx.close();
  await nicoCtx.close();

  check("Keine JS-Fehler in den geprüften Seiten", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
} catch (error) {
  check("Ablauf ohne Abbruch", false, error instanceof Error ? error.message.slice(0, 400) : String(error));
} finally {
  await anonCtx
    ?.request.post(`${BASE}/api/lobby/close`, { data: {}, headers: { "content-type": "application/json" } })
    .catch(() => undefined);
  await browser.close().catch(() => undefined);
  await prisma.person
    .update({ where: { id: nico.id }, data: { codeHash: nicoCodeHashBefore } })
    .catch(() => undefined);
  await prisma.session.deleteMany({ where: { deviceName: DEVICE } }).catch(() => undefined);
  await prisma.session.deleteMany({ where: { personId: QA_FAMILY_ID } }).catch(() => undefined);
  await prisma.person.deleteMany({ where: { id: QA_FAMILY_ID } }).catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}

writeFileSync(
  path.join(OUT, "messung.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), ok: failed === 0, checks: results, failed, total: results.length }, null, 2),
);
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
process.exit(failed === 0 ? 0 : 1);
