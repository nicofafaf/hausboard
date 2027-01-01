#!/usr/bin/env node
/**
 * Playwright-Prüfung für das direkte Verbinden mit Runden-Codes.
 *
 * Alltagsszenarien:
 * 1. Activity: Die TV-Lobby zeigt von selbst einen Code mit QR. Nico tippt den
 *    Code am Handy ein (kein weiterer Klick) und ist in unter 2 s bereit.
 *    Selina tippt denselben Code und landet automatisch im anderen Team. Der
 *    Start am TV startet die Partie. Ein Gast wird während der Partie ruhig
 *    abgewiesen („Warte, bis die Runde zu Ende ist.“), der TV-Code bleibt
 *    gültig. Eine neue Runde bringt einen neuen Code; der alte wird abgelehnt.
 * 2. Spiel (Reaktionsduell): Code eingeben, direkt in der Runde, Auto-Start.
 *    Ein später Gast wird mit „Runde läuft bereits“ abgewiesen.
 * 3. Fernbedienung, Bühne, Erinnerung, Zug: Code direkt an der Steuerung,
 *    kein Zwischenformular. Paarung über /tv/koppeln, die übrigen Ziele über
 *    die universelle TV-Lobby.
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
  const outcome = await Promise.race([
    page.locator(readySelector).first().waitFor({ state: "visible", timeout: 15000 }).then(() => "ready"),
    page.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 15000 }).then(() => "name"),
  ]).catch(() => "timeout");
  if (outcome === "name") {
    await page.locator("#verbinden-name").fill("Gast");
    await page.locator("[data-verbinden-name-submit]").click();
    await page.locator(readySelector).first().waitFor({ state: "visible", timeout: 15000 });
  } else if (outcome !== "ready") {
    throw new Error(`Handy wartet weder auf ${readySelector} noch auf den Namensschritt: ${page.url()}`);
  }
  const ms = Date.now() - started;
  return ms;
}

function forbiddenPhoneText(text) {
  const checks = {
    teamwahl: /Team wählen/.test(text),
    starten: /Runde starten/.test(text),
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
  await tv.goto(`${BASE}/tv/activity?start=1`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
  const codeA = await tvCode(tv, "[data-act-lobby-code-value]");
  check("Activity: TV zeigt von selbst einen 4-stelligen Code", /^\d{4}$/.test(codeA), codeA);
  check("Activity: QR-Code liegt daneben", await qrVisible(tv, "[data-act-lobby-qr]"));
  const codeFont = await tv
    .locator("[data-act-lobby-code-value]")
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
  const nicoTeam = (await nicoPhone.locator("[data-act-team-option][aria-pressed='true']").innerText()).trim();
  check("Activity: Nico automatisch im ersten Team", /Wettmeister/.test(nicoTeam), nicoTeam);
  const nicoBad = forbiddenPhoneText(nicoText);
  check("Activity: kein Formular, keine Einstellungen, kein Raumcode-Hinweis (Nico)", nicoBad.length === 0, nicoBad.join(","));
  await nicoPhone.screenshot({ path: path.join(OUT, "direkt-02-handy-activity-nico-390.png") });

  // Selina tippt denselben Code und kommt automatisch ins andere Team.
  const selinaMs = await typeCode(selinaPhone, codeA, ".act-hand");
  measurements.activitySelinaReadyMs = selinaMs;
  check("Activity: Selina landet mit demselben Code in derselben Runde", selinaPhone.url().endsWith(`/activity/${activityCode}`), selinaPhone.url());
  check("Activity: Selina in unter 2 Sekunden bereit", selinaMs < 2000, `${selinaMs} ms`);
  await selinaPhone.locator("[data-act-team-option][aria-pressed='true']").waitFor({ state: "visible", timeout: 5000 });
  const selinaTeam = (await selinaPhone.locator("[data-act-team-option][aria-pressed='true']").innerText()).trim();
  check("Activity: Selina automatisch im anderen Team", /Kleine Flamme/.test(selinaTeam), selinaTeam);
  const selinaText = await selinaPhone.locator("body").innerText();
  const selinaBad = forbiddenPhoneText(selinaText);
  check("Activity: kein Formular, keine Einstellungen, kein Raumcode-Hinweis (Selina)", selinaBad.length === 0, selinaBad.join(","));

  // Start am TV: Partie startet ohne weiteres Tippen am Handy.
  await tv.waitForFunction(
    () => {
      const button = document.querySelector("[data-act-lobby-start]");
      return !!button && !button.hasAttribute("disabled");
    },
    null,
    { timeout: 10000 },
  );
  const startBegin = Date.now();
  await tv.locator("[data-act-lobby-start]").click();
  await tv.locator('[data-act-tv-phase="spiel"]').waitFor({ state: "visible", timeout: 10000 });
  await selinaPhone.locator('[data-act-phase="spiel"]').waitFor({ state: "attached", timeout: 8000 });
  const autoStartMs = Date.now() - startBegin;
  measurements.activityStartMs = autoStartMs;
  check("Activity: Partie startet auf Start am TV", autoStartMs >= 100 && autoStartMs < 6000, `${autoStartMs} ms`);
  const selinaPlaying = await selinaPhone.locator("body").innerText();
  check("Activity: Selina ist direkt im Spiel", /Wettmeister|Kleine Flamme|Risiko|Wurf|Wartet/.test(selinaPlaying), selinaPlaying.slice(0, 100));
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
  const joinCode = ((await tv.locator("[data-act-tv-join-code]").textContent()) ?? "").trim();
  const joinQrSichtbar =
    (await tv.locator("[data-act-tv-join-qr]").isVisible().catch(() => false)) &&
    (await qrVisible(tv, "[data-act-tv-join-qr-img]"));
  check("Activity: TV-Code bleibt während der laufenden Runde gültig und sichtbar", joinCode === codeA && joinQrSichtbar, `${joinCode} · QR ${joinQrSichtbar}`);
  await guestPhone.screenshot({ path: path.join(OUT, "direkt-04-handy-activity-gast-wartet-390.png") });

  // Neue Runde am TV: neuer Code, alter wird abgelehnt.
  const newRes = await tv.request.post(`${BASE}/api/activity/new`);
  check("Activity: TV öffnet die nächste Runde", newRes.ok(), `${newRes.status()}`);
  await tv.waitForFunction(
    (old) => {
      const el = document.querySelector("[data-act-lobby-code-value]");
      return !!el && (el.textContent ?? "").replace(/\D/g, "").slice(0, 4) !== old;
    },
    codeA,
    { timeout: 12000 },
  );
  const codeB = await tvCode(tv, "[data-act-lobby-code-value]");
  check("Activity: neue Runde bekommt einen neuen Code", codeB !== codeA && /^\d{4}$/.test(codeB), `${codeA} → ${codeB}`);
  const oldRes = await guestCtx.request.post(`${BASE}/api/connect/redeem`, { data: { code: codeA } });
  const oldBody = await oldRes.json().catch(() => ({}));
  check("Activity: alter Code wird abgelehnt", oldRes.status() === 410 && /beendet|abgelaufen/i.test(oldBody.error ?? ""), `${oldRes.status()} ${oldBody.error ?? ""}`);
  const newResRedeem = await guestCtx.request.post(`${BASE}/api/connect/redeem`, { data: { code: codeB } });
  check("Activity: neuer Code gilt für das nächste Handy", newResRedeem.ok(), `${newResRedeem.status()}`);
  // Die neue Runde wieder schließen, damit die späteren TV-Lobbys nicht auf
  // der offenen Activity-Lobby hängen bleiben.
  await tvCtx.request.post(`${BASE}/api/lobby/control`, { data: { code: codeB, action: "close" } }).catch(() => undefined);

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

  // Gast kommt später: Die laufende Runde nimmt niemanden mehr an.
  const guestBegin = Date.now();
  await guestPhone.goto(`${BASE}/verbinden?code=${codeC}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await guestPhone.getByText("Runde läuft bereits").waitFor({ state: "visible", timeout: 15000 });
  const guestGameMs = Date.now() - guestBegin;
  measurements.gameLateRejectMs = guestGameMs;
  const guestGameText = await guestPhone.locator("body").innerText();
  check(
    "Spiel: späteres Handy wird während der Runde abgewiesen",
    guestPhone.url().includes(`/spiele/reaktion/${gameRoom}`) && /Runde läuft bereits/.test(guestGameText) && !/Wie heißt du\?/.test(guestGameText),
    `${guestPhone.url()} · ${guestGameText.slice(0, 100).replace(/\n/g, " ")}`,
  );
  check("Spiel: TV-Code bleibt während der laufenden Runde gültig", (await tvCode()) === codeC, codeC);
  await guestPhone.screenshot({ path: path.join(OUT, "direkt-06-handy-spiel-gast-wartet-390.png") });

  // =========================================================================
  // 3. Fernbedienung, Bühne, Erinnerung, Zug
  // =========================================================================
  console.log("\n— Fernbedienung und TV-Flächen —");
  // Paarung läuft heute über /tv/koppeln; danach wechselt der TV in die Diashow.
  await tv.goto(`${BASE}/tv/koppeln`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tv-pair-code]", { timeout: 20000 });
  const codeR = await tvCode(tv, "[data-tv-pair-code]");
  check("Fernbedienung: TV zeigt von selbst Code mit QR", /^\d{4}$/.test(codeR) && (await qrVisible(tv, "[data-tv-pair-qr]")), codeR);

  const remoteMs = await typeCode(nicoPhone, codeR, "[data-tvrc]");
  measurements.remoteReadyMs = remoteMs;
  await nicoPhone.waitForURL(/\/fernbedienung\/steuern$/, { timeout: 10000 }).catch(() => undefined);
  check("Fernbedienung: Code führt direkt an die Knöpfe", nicoPhone.url().endsWith("/fernbedienung/steuern"), nicoPhone.url());
  check("Fernbedienung: in unter 2 Sekunden bedienbar", remoteMs < 2000, `${remoteMs} ms`);
  const remoteTitle = (await nicoPhone.locator("[data-tvrc-pagetitle]").textContent().catch(() => "")) ?? "";
  check("Fernbedienung: kein Zwischenformular „Mit dem TV verbinden“", !/Mit dem TV verbinden/.test(remoteTitle), remoteTitle.trim());
  // Der TV verlässt das Kopplungsbild nach /tv; die Fernbedienung bleibt verbunden.
  await tv.waitForURL((u) => u.pathname !== "/tv/koppeln", { timeout: 15000 }).catch(() => undefined);
  await nicoPhone.waitForFunction(() => document.querySelector("[data-tvrc-lost]") === null, null, { timeout: 8000 }).catch(() => undefined);
  check(
    "Fernbedienung: TV verlässt nach dem Verbinden die Kopplungsseite, Handy bleibt verbunden",
    new URL(tv.url()).pathname !== "/tv/koppeln" && (await nicoPhone.locator("[data-tvrc-lost]").count()) === 0,
    `TV ${tv.url()} · Handy ${nicoPhone.url()}`,
  );
  await nicoPhone.screenshot({ path: path.join(OUT, "direkt-07-handy-fernbedienung-390.png") });

  // Bühne, Erinnerung und Zug haben heute keinen eigenen TV-Code mehr.
  // Der Code kommt aus der universellen TV-Lobby, das Handy landet an den Knöpfen.
  for (const [name, kind] of [
    ["Bühne", "buehne"],
    ["Erinnerung", "erinnerung"],
    ["Zug", "zug"],
  ]) {
    await tv.goto(`${BASE}/tv/lobby?kind=${kind}`, { waitUntil: "domcontentloaded" });
    await tv.waitForSelector("[data-lobby-open-view]", { timeout: 20000 });
    const lobbyKind = await tv.locator("[data-lobby-open-view]").getAttribute("data-lobby-kind");
    check(`${name}: TV-Lobby ist für dieses Ziel geöffnet`, lobbyKind === kind, `${lobbyKind}`);
    const code = ((await tv.locator("[data-lobby-code]").first().getAttribute("data-lobby-code")) ?? "").trim();
    check(`${name}: TV zeigt von selbst Code mit QR`, /^\d{4}$/.test(code) && (await qrVisible(tv, "[data-lobby-qr]")), code);
    // Frisches Handy mit Selinas Anmeldung, aber ohne alte Bindung: sonst
    // würde /verbinden zurück in die vorige Runde springen.
    const directCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      locale: "de-DE",
      hasTouch: true,
    });
    await directCtx.addCookies(await selinaCtx.cookies());
    const directPhone = await directCtx.newPage();
    const go = await typeCode(directPhone, code, "[data-tvrc]");
    if (name === "Bühne") measurements.buehneRemoteReadyMs = go;
    check(`${name}: Code führt direkt zur Fernbedienung`, directPhone.url().endsWith("/fernbedienung/steuern"), directPhone.url());
    const pageTitle = (await directPhone.locator("[data-tvrc-pagetitle]").textContent().catch(() => "")) ?? "";
    check(`${name}: kein Zwischenformular „Mit dem TV verbinden“`, !/Mit dem TV verbinden/.test(pageTitle) && (await directPhone.locator("[data-tvrc]").visible()), pageTitle.trim());
    if (name === "Bühne") {
      await directPhone.screenshot({ path: path.join(OUT, "direkt-08-handy-buehne-remote-390.png") });
    }
    await directCtx.close().catch(() => undefined);
    await tvCtx.request.post(`${BASE}/api/lobby/control`, { data: { code, action: "close" } }).catch(() => undefined);
    await sleep(250);
  }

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
