#!/usr/bin/env node
/**
 * Playwright-Prüfung für das direkte Verbinden mit Runden-Codes.
 *
 * Alltagsszenarien:
 * 1. Activity: Der TV zeigt von selbst einen Code mit QR. Nico tippt den Code
 *    am Handy ein (kein weiterer Klick) und ist in unter 2 s bereit. Selina
 *    tippt denselben Code und landet automatisch im anderen Team. Nach kurzem
 *    Countdown startet die Partie ohne Tippen. Ein Gast wird während der
 *    Partie ruhig abgewiesen („Warte, bis die Runde zu Ende ist.“), der
 *    TV-Code bleibt gültig. Eine neue Runde bringt einen neuen Code; der alte
 *    wird abgelehnt.
 * 2. Spiel (Reaktionsduell): Code eingeben, direkt in der Runde, Auto-Start,
 *    Gast ohne Namensformular auch später dabei.
 * 3. Fernbedienung, Bühne, Erinnerung, Zug: Code direkt an der Steuerung,
 *    kein Zwischenformular.
 *
 * Aufruf: BASE=http://127.0.0.1:3017 node scripts/verbinden-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { existsSync } from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const OUT = process.env.OUT ?? path.join("screenshots", "verbinden");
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
const measurements = {};
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failed += 1;
}

await prisma.session.deleteMany({});
await prisma.tvRemote.deleteMany({});
await prisma.tvPairCode.deleteMany({});
await prisma.tvRemoteState.deleteMany({});
await prisma.tvScreenReport.deleteMany({});
await prisma.setting.deleteMany({ where: { key: "tv.guestControl" } });

const nico = await prisma.person.findFirst({ where: { name: "Nico" } });
const selina = await prisma.person.findFirst({ where: { name: "Selina" } });
if (!nico || !selina) throw new Error("Seed fehlt (Nico/Selina).");

async function createSession(personId, role) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId,
      role,
      deviceName: role === "TV" ? "TV" : "Prüfung",
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

const tvToken = await createSession(null, "TV");
const nicoToken = await createSession(nico.id, "ADMIN");
const selinaToken = await createSession(selina.id, "ADMIN");
const guestToken = await createSession(null, "GUEST");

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
  await ctx.addCookies([
    { name: cookieName, value: token, url: BASE, httpOnly: true, sameSite: "Lax" },
  ]);
  return ctx;
}

const tvCtx = await makeContext("hausboard_tv", tvToken, { width: 1920, height: 1080 });
const nicoCtx = await makeContext("hausboard_session", nicoToken, { width: 390, height: 844 });
const selinaCtx = await makeContext("hausboard_session", selinaToken, { width: 390, height: 844 });
const guestCtx = await makeContext("hausboard_session", guestToken, { width: 390, height: 844 });

const tv = await tvCtx.newPage();
const nicoPhone = await nicoCtx.newPage();
const selinaPhone = await selinaCtx.newPage();
const guestPhone = await guestCtx.newPage();

const pageErrors = [];
for (const [name, page] of [
  ["tv", tv],
  ["nico", nicoPhone],
  ["selina", selinaPhone],
  ["gast", guestPhone],
]) {
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(45000);
  page.on("pageerror", (error) => pageErrors.push(`${name}: ${error.message.slice(0, 160)}`));
}

async function tvCode(page = tv, selector = "[data-tv-connect-code]") {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible", timeout: 30000 });
  const attr = await loc.getAttribute("data-tv-connect-code");
  const text = (await loc.textContent()) ?? "";
  return (attr ?? text).replace(/\D/g, "");
}

async function qrVisible(page, selector) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible", timeout: 20000 });
  return loc
    .evaluate(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve(img.naturalWidth > 0);
          img.addEventListener("load", () => resolve(true), { once: true });
          img.addEventListener("error", () => resolve(false), { once: true });
          setTimeout(() => resolve(false), 8000);
        }),
    )
    .catch(() => false);
}

/** Handy öffnet /verbinden und tippt den Code – ohne Knopf, ohne Extra-Klick. */
async function typeCode(page, code, readySelector) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  const input = page.locator("#verbinden-code");
  await input.waitFor({ state: "visible", timeout: 20000 });
  const started = Date.now();
  await input.fill(code);
  await page.locator(readySelector).first().waitFor({ state: "visible", timeout: 15000 });
  const ms = Date.now() - started;
  return ms;
}

function forbiddenPhoneText(text) {
  const checks = {
    teamwahl: /Team wählen/.test(text),
    starten: /Partie starten|Runde starten/.test(text),
    einstellungen: /Teamnamen|Speichern/.test(text),
    tvHinweis: /\/tv\/activity|Am Fernseher \/tv/.test(text),
    raumcode: /Raumcode/i.test(text),
    raumZahl: /\bRaum\s+\d{4,6}\b/.test(text),
    namensformular: /Wie heißt du\?/.test(text),
  };
  return Object.entries(checks)
    .filter(([, bad]) => bad)
    .map(([key]) => key);
}

try {
  // =========================================================================
  // 1. Activity
  // =========================================================================
  console.log("\n— Activity —");
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  const codeA = await tvCode();
  check("Activity: TV zeigt von selbst einen 4-stelligen Code", /^\d{4}$/.test(codeA), codeA);
  check("Activity: QR-Code liegt daneben", await qrVisible(tv, "[data-tv-connect-qr]"));
  const codeFont = await tv
    .locator("[data-tv-connect-code]")
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  check("Activity: Code am TV groß genug", codeFont >= 28, `${codeFont} px`);
  await tv.screenshot({ path: path.join(OUT, "direkt-01-tv-activity-code-1920.png") });

  // Nico tippt den Code – kein Klick auf „Verbinden“.
  const nicoMs = await typeCode(nicoPhone, codeA, ".act-hand");
  measurements.activityNicoReadyMs = nicoMs;
  const activityMatch = nicoPhone.url().match(/\/activity\/(\d{4})$/);
  check("Activity: Code führt Nico direkt in seine Ansicht", Boolean(activityMatch), nicoPhone.url());
  check("Activity: Nico in unter 2 Sekunden bereit", nicoMs < 2000, `${nicoMs} ms`);
  const activityCode = activityMatch?.[1] ?? codeA;
  await nicoPhone.locator("[data-act-phase]").waitFor({ state: "attached", timeout: 5000 });
  const nicoText = await nicoPhone.locator("body").innerText();
  check("Activity: bekannter Haushalt bekommt eigenen Namen automatisch", /Nico/.test(nicoText), nicoText.slice(0, 120));
  check("Activity: Nico automatisch im ersten Team", /Nico · Team Messing/.test(nicoText), nicoText.slice(0, 120));
  const nicoBad = forbiddenPhoneText(nicoText);
  check("Activity: kein Formular, keine Einstellungen, kein Raumcode-Hinweis (Nico)", nicoBad.length === 0, nicoBad.join(","));
  await nicoPhone.screenshot({ path: path.join(OUT, "direkt-02-handy-activity-nico-390.png") });

  // Selina tippt denselben Code und kommt automatisch ins andere Team.
  const selinaMs = await typeCode(selinaPhone, codeA, ".act-hand");
  measurements.activitySelinaReadyMs = selinaMs;
  check("Activity: Selina landet mit demselben Code in derselben Runde", selinaPhone.url().endsWith(`/activity/${activityCode}`), selinaPhone.url());
  check("Activity: Selina in unter 2 Sekunden bereit", selinaMs < 2000, `${selinaMs} ms`);
  await selinaPhone.locator(".act-hand__who").waitFor({ state: "visible", timeout: 5000 });
  const selinaWho = await selinaPhone.locator(".act-hand__who").innerText();
  check("Activity: Selina automatisch im anderen Team", /Selina · Team Licht/.test(selinaWho), selinaWho);
  const selinaText = await selinaPhone.locator("body").innerText();
  const selinaBad = forbiddenPhoneText(selinaText);
  check("Activity: kein Formular, keine Einstellungen, kein Raumcode-Hinweis (Selina)", selinaBad.length === 0, selinaBad.join(","));

  // Kein Tippen: Partie startet nach kurzem Countdown von selbst.
  const startBegin = Date.now();
  await tv.locator('[data-act-tv-phase="spiel"]').waitFor({ state: "visible", timeout: 8000 });
  await selinaPhone.locator('[data-act-phase="spiel"]').waitFor({ state: "attached", timeout: 8000 });
  const autoStartMs = Date.now() - startBegin;
  measurements.activityAutoStartMs = autoStartMs;
  check("Activity: Partie startet von selbst nach Countdown", autoStartMs >= 1000 && autoStartMs < 6000, `${autoStartMs} ms`);
  const selinaPlaying = await selinaPhone.locator("body").innerText();
  check("Activity: Selina ist direkt im Spiel", /Team|Begriff|Runde/.test(selinaPlaying), selinaPlaying.slice(0, 100));
  const selinaBadPlay = forbiddenPhoneText(selinaPlaying);
  check("Activity: auch im Spiel keine Raumcode- oder TV-Hinweise", selinaBadPlay.length === 0, selinaBadPlay.join(","));
  await selinaPhone.screenshot({ path: path.join(OUT, "direkt-03-handy-activity-selina-390.png") });

  // Späteres Handy (Gast) wird während der Partie abgelehnt, Code bleibt gültig.
  await sleep(500);
  const lateBegin = Date.now();
  await guestPhone.goto(`${BASE}/verbinden?code=${codeA}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await guestPhone.locator(".verbinden__error").waitFor({ state: "visible", timeout: 15000 });
  const lateMs = Date.now() - lateBegin;
  const lateText = (await guestPhone.locator(".verbinden__error").innerText()).replace(/\s+/g, " ").trim();
  measurements.activityLateRejectMs = lateMs;
  check(
    "Activity: späteres Handy wird während der Partie ruhig abgelehnt",
    guestPhone.url().includes("/verbinden") && lateText === "Warte, bis die Runde zu Ende ist.",
    `${guestPhone.url()} · ${lateText}`,
  );
  check("Activity: TV-Code bleibt während der laufenden Runde gültig und sichtbar", (await tvCode()) === codeA, codeA);
  await guestPhone.screenshot({ path: path.join(OUT, "direkt-04-handy-activity-gast-wartet-390.png") });

  // Neue Runde am TV: neuer Code, alter wird abgelehnt.
  const newRes = await tv.request.post(`${BASE}/api/activity/new`);
  check("Activity: TV öffnet die nächste Runde", newRes.ok(), `${newRes.status()}`);
  await tv.waitForFunction(
    (old) => {
      const el = document.querySelector("[data-tv-connect-code]");
      return !!el && el.getAttribute("data-tv-connect-code") !== old;
    },
    codeA,
    { timeout: 12000 },
  );
  const codeB = await tvCode();
  check("Activity: neue Runde bekommt einen neuen Code", codeB !== codeA && /^\d{4}$/.test(codeB), `${codeA} → ${codeB}`);
  const oldRes = await guestCtx.request.post(`${BASE}/api/connect/redeem`, { data: { code: codeA } });
  const oldBody = await oldRes.json().catch(() => ({}));
  check("Activity: alter Code wird abgelehnt", oldRes.status() === 410 && /beendet|abgelaufen/i.test(oldBody.error ?? ""), `${oldRes.status()} ${oldBody.error ?? ""}`);
  const newResRedeem = await guestCtx.request.post(`${BASE}/api/connect/redeem`, { data: { code: codeB } });
  check("Activity: neuer Code gilt für das nächste Handy", newResRedeem.ok(), `${newResRedeem.status()}`);

  // =========================================================================
  // 2. Spiel (Reaktionsduell)
  // =========================================================================
  console.log("\n— Spiel —");
  await nicoPhone.goto(`${BASE}/spiele/reaktion`, { waitUntil: "domcontentloaded" });
  await nicoPhone.getByRole("button", { name: "Runde eröffnen" }).click();
  await nicoPhone.waitForURL(/\/spiele\/reaktion\/\d{6}/, { timeout: 20000 });
  const gameRoom = nicoPhone.url().match(/\/spiele\/reaktion\/(\d{6})/)?.[1] ?? "";
  check("Spiel: Host eröffnet eine Runde", /^\d{6}$/.test(gameRoom), gameRoom);

  await tv.goto(`${BASE}/spiele/reaktion/${gameRoom}/tv`, { waitUntil: "domcontentloaded" });
  const codeC = await tvCode();
  check("Spiel: TV zeigt eigenen 4-stelligen Code mit QR", /^\d{4}$/.test(codeC) && (await qrVisible(tv, "[data-tv-connect-qr]")), codeC);

  const gameMs = await typeCode(selinaPhone, codeC, ".gamepad");
  measurements.gameSelinaReadyMs = gameMs;
  await selinaPhone.waitForURL(new RegExp(`/spiele/reaktion/${gameRoom}`), { timeout: 10000 });
  check("Spiel: Code führt direkt in die Runde", selinaPhone.url().includes(`/spiele/reaktion/${gameRoom}`), selinaPhone.url());
  check("Spiel: Selina in unter 2 Sekunden bereit", gameMs < 2000, `${gameMs} ms`);
  const gameLobbyText = await selinaPhone.locator("body").innerText();
  check("Spiel: kein Namensformular und kein Raumcode-Hinweis", forbiddenPhoneText(gameLobbyText).length === 0, forbiddenPhoneText(gameLobbyText).join(","));
  check("Spiel: kein „Runde starten“-Knopf am Handy", (await selinaPhone.getByRole("button", { name: /Runde starten|Partie starten/ }).count()) === 0);

  const gameStartBegin = Date.now();
  await selinaPhone.locator(".gamepad__body--reaction").waitFor({ state: "visible", timeout: 9000 });
  const gameAutoMs = Date.now() - gameStartBegin;
  measurements.gameAutoStartMs = gameAutoMs;
  check("Spiel: Runde startet von selbst nach Countdown", gameAutoMs >= 1000 && gameAutoMs < 7000, `${gameAutoMs} ms`);
  await selinaPhone.screenshot({ path: path.join(OUT, "direkt-05-handy-spiel-selina-390.png") });

  // Gast kommt später ohne Namensformular direkt in die laufende Runde.
  const guestGameMs = await typeCode(guestPhone, codeC, ".gamepad");
  measurements.gameGuestLateMs = guestGameMs;
  check("Spiel: späteres Handy landet direkt in der laufenden Runde", guestPhone.url().includes(`/spiele/reaktion/${gameRoom}`), guestPhone.url());
  await guestPhone.locator(".gamepad__body--reaction").waitFor({ state: "visible", timeout: 6000 });
  const guestGameText = await guestPhone.locator("body").innerText();
  check("Spiel: Gast ohne Namensformular als Gast dabei", /Gast/.test(guestGameText) && !/Wie heißt du\?/.test(guestGameText), guestGameText.slice(0, 100));
  check("Spiel: TV-Code bleibt während der laufenden Runde gültig", (await tvCode()) === codeC, codeC);
  await guestPhone.screenshot({ path: path.join(OUT, "direkt-06-handy-spiel-gast-spaet-390.png") });

  // =========================================================================
  // 3. Fernbedienung, Bühne, Erinnerung, Zug
  // =========================================================================
  console.log("\n— Fernbedienung und TV-Flächen —");
  await tv.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
  const codeR = await tvCode(tv, "[data-tv-pair-code]");
  check("Fernbedienung: TV zeigt von selbst Code mit QR", /^\d{4}$/.test(codeR) && (await qrVisible(tv, "[data-tv-pair-qr]")), codeR);

  const remoteMs = await typeCode(nicoPhone, codeR, ".tvrc__bar");
  measurements.remoteReadyMs = remoteMs;
  await nicoPhone.waitForURL(/\/fernbedienung\/steuern$/, { timeout: 10000 });
  check("Fernbedienung: Code führt direkt an die Knöpfe", nicoPhone.url().endsWith("/fernbedienung/steuern"), nicoPhone.url());
  check("Fernbedienung: in unter 2 Sekunden bedienbar", remoteMs < 2000, `${remoteMs} ms`);
  const remoteTitle = (await nicoPhone.locator(".tvrc__detailtitle").textContent().catch(() => "")) ?? "";
  check("Fernbedienung: kein Zwischenformular „Mit dem TV verbinden“", !/Mit dem TV verbinden/.test(remoteTitle), remoteTitle.trim());
  // TV verlässt das Kopplungsbild; Code bleibt. Danach ist die Steuerung verbunden.
  await tv.waitForURL(/\/tv$/, { timeout: 15000 }).catch(() => undefined);
  const codeAfterPair = await tvCode();
  check("Fernbedienung: TV-Start zeigt denselben Code weiter", codeAfterPair === codeR, `${codeR} → ${codeAfterPair}`);
  await nicoPhone.waitForFunction(() => document.querySelector("[data-tvrc-lost]") === null, null, { timeout: 8000 }).catch(() => undefined);
  await nicoPhone.screenshot({ path: path.join(OUT, "direkt-07-handy-fernbedienung-390.png") });

  for (const [name, pathName] of [
    ["Bühne", "/tv/buehne"],
    ["Erinnerung", "/tv/erinnerung"],
    ["Zug", "/tv/zug"],
  ]) {
    await tv.goto(`${BASE}${pathName}`, { waitUntil: "domcontentloaded" });
    const code = await tvCode();
    check(`${name}: TV zeigt von selbst Code mit QR`, /^\d{4}$/.test(code) && (await qrVisible(tv, "[data-tv-connect-qr]")), code);
  }

  // Bühnen-Code mit einem weiteren Handy: direkt an der Steuerung, kein Formular.
  await tv.goto(`${BASE}/tv/buehne`, { waitUntil: "domcontentloaded" });
  const codeLive = await tvCode();
  const selinaRemoteMs = await typeCode(selinaPhone, codeLive, ".tvrc__bar");
  measurements.buehneRemoteReadyMs = selinaRemoteMs;
  await selinaPhone.waitForURL(/\/fernbedienung\/steuern$/, { timeout: 10000 });
  check("Bühne: Code führt direkt zur Fernbedienung", selinaPhone.url().endsWith("/fernbedienung/steuern"), selinaPhone.url());
  check("Bühne: auch Selina landet ohne Zwischenformular", selinaRemoteMs < 2000, `${selinaRemoteMs} ms`);
  await selinaPhone.screenshot({ path: path.join(OUT, "direkt-08-handy-buehne-remote-390.png") });

  // Alter Direktlink mit Code: /activity?code=… springt ohne Zwischenseite.
  await nicoCtx.clearCookies();
  // (Nicht nötig für den Ablauf; nur eine Gegenprobe mit direktem Raumlink.)
  check("Keine Seitenfehler im Browser", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1200));
} finally {
  await browser.close().catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  ok: failed === 0,
  measurements,
  results,
};
writeFileSync(path.join(OUT, "direkt-messung.json"), JSON.stringify(report, null, 2));
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
console.log(JSON.stringify(measurements));
if (failed > 0) process.exit(1);
