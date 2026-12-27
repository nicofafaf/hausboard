#!/usr/bin/env node
/**
 * Playwright-Prüfung für das gemeinsame Verbinden mit Runden-Codes.
 * Szenarien in der Form „Wenn ich …, und …, dann sieht der andere …“:
 *
 * 1. Activity: TV zeigt einen frischen 4-stelligen Code mit QR; Handy tippt
 *    ihn bei /verbinden ein und landet direkt in der Activity-Runde; zwei
 *    Handys treten derselben Runde bei; falscher Code wird abgelehnt; eine
 *    neue Runde bekommt einen neuen Code; Gast bekommt nur Gastrechte.
 * 2. Spiel (Reaktion): TV zeigt eigenen Code; Guest tritt über /verbinden bei
 *    und landet direkt in der Lobby; die Partie läuft bis zum Ende; danach
 *    löst sich die Bindung automatisch und der alte Code wird abgelehnt.
 * 3. Fernbedienung: TV zeigt frischen Code (TvGate); Gast wird abgelehnt,
 *    Admin landet direkt an den Knöpfen; Bühne, Erinnerung und Zug zeigen
 *    Codes über denselben Mechanismus; „Trennen“ löst die Bindung.
 *
 * Aufruf: BASE=http://127.0.0.1:3022 node scripts/verbinden-check.mjs
 */
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3022";
const OUT = process.env.OUT ?? "screenshots/verbinden";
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

const prisma = new PrismaClient();
const hash = (token) =>
  createHash("sha256")
    .update(`${process.env.SESSION_SECRET ?? ""}:${token}`)
    .digest("hex");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failed += 1;
}

// --- Sauberer Ausgangszustand ------------------------------------------------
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

const browser = await chromium.launch({
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
});

async function abort(error) {
  console.error(error);
  try {
    await Promise.race([browser.close(), sleep(3000)]);
  } catch {
    // Schon zu.
  }
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
}
process.on("uncaughtException", abort);
process.on("unhandledRejection", abort);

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
for (const [name, page] of [
  ["tv", tv],
  ["nico", nicoPhone],
  ["selina", selinaPhone],
  ["guest", guestPhone],
]) {
  page.setDefaultTimeout(45000);
  page.setDefaultNavigationTimeout(90000);
  page.on("pageerror", (error) => console.log(`[${name}] pageerror: ${error.message}`));
}

async function tvCode(page = tv, selector = "[data-tv-connect-code]") {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible", timeout: 30000 });
  const attr = await loc.getAttribute("data-tv-connect-code");
  const text = (await loc.textContent()) ?? "";
  await page
    .locator("[data-tv-connect-qr], [data-tv-pair-qr]")
    .first()
    .evaluate(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) return resolve(true);
          img.addEventListener("load", () => resolve(true), { once: true });
          img.addEventListener("error", () => resolve(false), { once: true });
          setTimeout(() => resolve(false), 10000);
        }),
    )
    .catch(() => undefined);
  return (attr ?? text).replace(/\D/g, "");
}

async function gotoVerbinden(page) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
}

async function enterCode(page, code) {
  await gotoVerbinden(page);
  const input = page.locator("#verbinden-code");
  await input.waitFor({ state: "visible", timeout: 20000 });
  await input.fill(code);
  await page.getByRole("button", { name: "Verbinden", exact: true }).click();
}

async function bound(page) {
  await page.locator("[data-connect-bound]").first().waitFor({ state: "visible", timeout: 20000 });
}

// =============================================================================
// Szenario 1: Activity
// =============================================================================
console.log("\n— Szenario 1: Activity —");
await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
await sleep(1500);

await nicoPhone.goto(`${BASE}/activity`, { waitUntil: "domcontentloaded" });
await nicoPhone.getByRole("button", { name: "Neue Runde eröffnen" }).click();
await nicoPhone.waitForURL(/\/activity\/\d{4}/, { timeout: 20000 });
const activityCode = nicoPhone.url().match(/\/activity\/(\d{4})/)?.[1] ?? "";
check("Activity: Host eröffnet Runde", /^\d{4}$/.test(activityCode), activityCode);

const codeA = await tvCode();
check("Activity: TV zeigt 4-stelligen Code", /^\d{4}$/.test(codeA), codeA);
const qrA = tv.locator("[data-tv-connect-qr]").first();
check("Activity: QR-Code liegt daneben", await qrA.isVisible(), await qrA.getAttribute("alt"));
const codeFont = await tv
  .locator("[data-tv-connect-code]")
  .first()
  .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
check("Activity: Code am TV >= 28 px", codeFont >= 28, `${codeFont} px`);
const tvScroll = await tv.evaluate(() => ({
  sh: document.documentElement.scrollHeight,
  ch: document.documentElement.clientHeight,
}));
check("Activity: kein Scrollen am TV", tvScroll.sh <= tvScroll.ch + 2, JSON.stringify(tvScroll));
await tv.screenshot({ path: `${OUT}/01-tv-activity-code-1920.png` });

// Falscher / geratener Code wird abgelehnt.
await gotoVerbinden(selinaPhone);
await selinaPhone.locator("#verbinden-code").fill("0000" === codeA ? "9999" : "0000");
await selinaPhone.getByRole("button", { name: "Verbinden", exact: true }).click();
await selinaPhone.locator(".verbinden__error").waitFor({ state: "visible", timeout: 10000 });
const wrongErr = (await selinaPhone.locator(".verbinden__error").textContent()) ?? "";
check(
  "Activity: falscher Code wird abgelehnt",
  selinaPhone.url().includes("/verbinden") && /passt nicht/i.test(wrongErr),
  wrongErr.trim(),
);
await selinaPhone.screenshot({ path: `${OUT}/02-phone-verbinden-error-390.png` });

// Erstes Handy (Selina) verbindet mit dem Code.
await selinaPhone.locator("#verbinden-code").fill(codeA);
await selinaPhone.getByRole("button", { name: "Verbinden", exact: true }).click();
await selinaPhone.waitForURL(new RegExp(`/activity/${activityCode}$`), { timeout: 20000 });
await bound(selinaPhone);
check("Activity: Code führt direkt in die Runde", selinaPhone.url().endsWith(`/activity/${activityCode}`));

// Zweites Handy (Gast) tritt derselben Runde bei.
await enterCode(guestPhone, codeA);
await guestPhone.waitForURL(new RegExp(`/activity/${activityCode}$`), { timeout: 20000 });
await bound(guestPhone);
check("Activity: zweites Handy tritt derselben Runde bei", guestPhone.url().endsWith(`/activity/${activityCode}`));
check(
  "Activity: Gast ist als Gast dabei",
  ((await guestPhone.locator(".act-hand__who").textContent()) ?? "").includes("Gast"),
);

// Bindung bleibt in derselben Runde (Code bleibt gleich, Teamwahl ist da).
await sleep(3200);
const codeAAgain = await tvCode();
check("Activity: Code bleibt während der Runde gleich", codeAAgain === codeA, `${codeA} → ${codeAAgain}`);
await selinaPhone.screenshot({ path: `${OUT}/03-phone-activity-bound-390.png` });

// Team wählen und Partie starten.
async function pickTeam(page, index) {
  await page.locator(".act-hand__teams .act-hand__team").nth(index).click();
  await page.locator(".act-hand__team.is-mine").waitFor({ state: "visible", timeout: 20000 });
}
await pickTeam(selinaPhone, 1);
await pickTeam(nicoPhone, 0);
await pickTeam(guestPhone, 0);
await nicoPhone.waitForFunction(
  () => {
    const button = [...document.querySelectorAll("button")].find((el) =>
      (el.textContent ?? "").includes("Partie starten"),
    );
    return Boolean(button && !button.disabled);
  },
  { timeout: 20000 },
);
await nicoPhone.getByRole("button", { name: "Partie starten" }).click();
await tv.locator("[data-act-tv-phase='spiel']").waitFor({ state: "visible", timeout: 15000 });
check("Activity: Partie läuft am TV", true);
await sleep(3000);
check("Activity: Code bleibt beim nächsten Zug gleich", (await tvCode()) === codeA, codeA);

// Neue Runde eröffnen -> neuer Code am TV.
await nicoPhone.goto(`${BASE}/activity`, { waitUntil: "domcontentloaded" });
await nicoPhone.getByRole("button", { name: "Neue Runde eröffnen" }).click();
await nicoPhone.waitForURL(/\/activity\/\d{4}/, { timeout: 20000 });
await tv.waitForFunction(
  (old) => {
    const el = document.querySelector("[data-tv-connect-code]");
    return !!el && el.getAttribute("data-tv-connect-code") !== old;
  },
  codeA,
  { timeout: 20000 },
);
const codeB = await tvCode();
check("Activity: neue Runde erzeugt neuen Code", codeB !== codeA && /^\d{4}$/.test(codeB), `${codeA} → ${codeB}`);
await tv.screenshot({ path: `${OUT}/04-tv-activity-new-round-1920.png` });

// =============================================================================
// Szenario 2: Spiel (Reaktion) + automatisches Trennen am Partie-Ende
// =============================================================================
console.log("\n— Szenario 2: Spielrunde —");
await nicoPhone.goto(`${BASE}/spiele/reaktion`, { waitUntil: "domcontentloaded" });
await nicoPhone.getByRole("button", { name: "Runde eröffnen" }).click();
await nicoPhone.waitForURL(/\/spiele\/reaktion\/\d{6}/, { timeout: 20000 });
const gameRoomCode = nicoPhone.url().match(/\/spiele\/reaktion\/(\d{6})/)?.[1] ?? "";
check("Spiel: Host eröffnet Runde", /^\d{6}$/.test(gameRoomCode), gameRoomCode);

await tv.goto(`${BASE}/spiele/reaktion/${gameRoomCode}/tv`, { waitUntil: "domcontentloaded" });
const codeC = await tvCode();
check("Spiel: TV zeigt eigenen 4-stelligen Code", /^\d{4}$/.test(codeC) && codeC !== codeA && codeC !== codeB, codeC);
await tv.screenshot({ path: `${OUT}/05-tv-spiel-code-1920.png` });

// Gast tritt über /verbinden bei und landet direkt in der Lobby.
await enterCode(guestPhone, codeC);
await guestPhone.waitForURL(new RegExp(`/spiele/reaktion/${gameRoomCode}`), { timeout: 20000 });
await bound(guestPhone);
check(
  "Spiel: Code führt direkt in die Runde",
  guestPhone.url().includes(`/spiele/reaktion/${gameRoomCode}`),
  guestPhone.url(),
);
check(
  "Spiel: Lobby ist sofort sichtbar",
  await guestPhone.locator(".gamepad__lobby").isVisible(),
);

// Gastrechte bleiben Gastrechte.
const guestEvening = await guestPhone.request.get(`${BASE}/abend`, { maxRedirects: 0 });
check(
  "Gast: kein Zugriff auf Haushalt (Abendspiele)",
  guestEvening.status() === 307 || guestEvening.status() === 302,
  `${guestEvening.status()} ${guestEvening.headers().location ?? ""}`,
);
await guestPhone.goto(`${BASE}/fernbedienung/steuern`, { waitUntil: "domcontentloaded" });
const lockedText = (await guestPhone.locator(".tvrc__text").first().textContent().catch(() => "")) ?? "";
check("Gast: Fernbedienung bleibt gesperrt", /gesperrt/i.test(lockedText), lockedText.trim());

// Auch der Host verbindet sich mit Code C.
await enterCode(nicoPhone, codeC);
await nicoPhone.waitForURL(new RegExp(`/spiele/reaktion/${gameRoomCode}`), { timeout: 20000 });
await bound(nicoPhone);
check("Spiel: Host landet über Code direkt in der Runde", nicoPhone.url().includes(`/spiele/reaktion/${gameRoomCode}`));

// Partie starten und bis zum Ende spielen.
await nicoPhone.getByRole("button", { name: "Runde starten" }).click();
await nicoPhone.locator(".gamepad__body--reaction").waitFor({ state: "visible", timeout: 15000 });
check("Spiel: Runde läuft", true);
await guestPhone.goto(`${BASE}/spiele/reaktion/${gameRoomCode}?name=Gast`, { waitUntil: "domcontentloaded" });
await guestPhone.locator(".gamepad__body--reaction").waitFor({ state: "visible", timeout: 15000 });

const endAt = Date.now() + 120_000;
let pressed = 0;
while (Date.now() < endAt) {
  if (nicoPhone.url().includes("/verbinden")) break;
  const goButton = nicoPhone.getByRole("button", { name: "JETZT!", exact: true });
  if (await goButton.isVisible().catch(() => false)) {
    await goButton.click({ timeout: 1500 }).catch(() => undefined);
    pressed += 1;
  }
  await sleep(250);
}
check("Spiel: Runden wurden gespielt", pressed >= 1, `${pressed} mal gedrückt`);
await nicoPhone.waitForURL(/\/verbinden\?getrennt=1/, { timeout: 20000 }).catch(() => undefined);
await guestPhone.waitForURL(/\/verbinden\?getrennt=1/, { timeout: 20000 }).catch(() => undefined);
check(
  "Partie-Ende: Bindung des Hosts wird automatisch gelöst",
  nicoPhone.url().includes("/verbinden?getrennt=1"),
  nicoPhone.url(),
);
check(
  "Partie-Ende: Bindung des Gasts wird automatisch gelöst",
  guestPhone.url().includes("/verbinden?getrennt=1"),
  guestPhone.url(),
);
const oldCodeRes = await nicoPhone.request.post(`${BASE}/api/connect/redeem`, {
  data: { code: codeC },
});
const oldCodeBody = await oldCodeRes.json().catch(() => ({}));
check(
  "Partie-Ende: alter Code wird abgelehnt",
  oldCodeRes.status() === 410 && /abgelaufen|beendet/i.test(oldCodeBody.error ?? ""),
  `${oldCodeRes.status()} ${oldCodeBody.error ?? ""}`,
);
check(
  "Partie-Ende: TV zeigt keinen alten Code mehr",
  (await tv.locator("[data-tv-connect-code]").count()) === 0,
);
await tv.screenshot({ path: `${OUT}/06-tv-spiel-ende-1920.png` });
await nicoPhone.screenshot({ path: `${OUT}/07-phone-getrennt-390.png` });

// =============================================================================
// Szenario 3: Fernbedienung, Bühne, Erinnerung, Zug
// =============================================================================
console.log("\n— Szenario 3: Fernbedienung und TV-Flächen —");
await tv.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
const codeR = await tvCode(tv, "[data-tv-pair-code]");
check("Fernbedienung: TV zeigt frischen 4-stelligen Code", /^\d{4}$/.test(codeR), codeR);
check("Fernbedienung: QR-Code liegt daneben", await tv.locator("[data-tv-pair-qr]").isVisible());
await tv.screenshot({ path: `${OUT}/08-tv-remote-gate-1920.png` });

// Gast wird mit demselben Code abgelehnt (Gaststeuerung aus).
await enterCode(guestPhone, codeR);
await guestPhone.locator(".verbinden__error").waitFor({ state: "visible", timeout: 15000 });
const guestLocked = (await guestPhone.locator(".verbinden__error").textContent()) ?? "";
check(
  "Fernbedienung: Gast wird ohne Freigabe abgelehnt",
  /gesperrt/i.test(guestLocked) && guestPhone.url().includes("/verbinden"),
  guestLocked.trim(),
);

// Admin landet direkt an den Knöpfen.
await enterCode(nicoPhone, codeR);
await nicoPhone.waitForURL(/\/fernbedienung\/steuern$/, { timeout: 20000 });
await nicoPhone.locator(".tvrc__bar").waitFor({ state: "visible", timeout: 20000 });
await bound(nicoPhone);
const remoteButtons = await nicoPhone.locator(".tvrc__bar button").count();
check("Fernbedienung: Handy landet direkt an den Knöpfen", remoteButtons >= 2, `${remoteButtons} Knöpfe`);
const remoteTitle = (await nicoPhone.locator(".tvrc__detailtitle").textContent().catch(() => "")) ?? "";
check("Fernbedienung: Steuerung statt Kopplungsseite", !/Mit dem TV verbinden/.test(remoteTitle), remoteTitle.trim());
check(
  "Fernbedienung: Gerät ist mit dem TV gekoppelt",
  (await nicoPhone.locator(".tvrc__cards").isVisible()) &&
    (await nicoPhone.locator(".tvrc__open").count()) === 0,
);

// TV verlässt das Kopplungsbild und zeigt denselben Runden-Code weiter.
await tv.waitForURL(/\/tv$/, { timeout: 30000 }).catch(() => undefined);
await tv.locator("[data-tv-connect-code]").first().waitFor({ state: "visible", timeout: 30000 });
await sleep(2500);
await nicoPhone.screenshot({ path: `${OUT}/09-phone-remote-390.png` });
const codeAfterPair = await tvCode();
check("Fernbedienung: TV-Start zeigt den Runden-Code weiter", codeAfterPair === codeR, `${codeR} → ${codeAfterPair}`);

// Bühne, Erinnerung und Zug nutzen denselben Mechanismus.
for (const [name, path] of [
  ["Bühne", "/tv/buehne"],
  ["Erinnerung", "/tv/erinnerung"],
  ["Zug", "/tv/zug"],
]) {
  await tv.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  const code = await tvCode();
  check(`${name}: TV zeigt Runden-Code über denselben Mechanismus`, /^\d{4}$/.test(code), code);
}

// Neuer Code der Live-Fläche: frische Verbindung und „Trennen“.
await tv.goto(`${BASE}/tv/buehne`, { waitUntil: "domcontentloaded" });
const codeLive = await tvCode();
check("Bühne: frischer Lebend-Code bleibt gültig", /^\d{4}$/.test(codeLive), codeLive);
await gotoVerbinden(selinaPhone);
await selinaPhone.locator("#verbinden-code").fill(codeLive);
await selinaPhone.getByRole("button", { name: "Verbinden", exact: true }).click();
await selinaPhone.waitForURL(/\/fernbedienung\/steuern$/, { timeout: 20000 });
await bound(selinaPhone);
check("Bühne: Code verbindet passend zur Fernbedienung", selinaPhone.url().endsWith("/fernbedienung/steuern"));
await selinaPhone.getByRole("button", { name: "Trennen", exact: true }).click();
await selinaPhone.waitForURL(/\/verbinden\?getrennt=1/, { timeout: 45000 });
check("Trennen: Knopf löst die Verbindung vorher", selinaPhone.url().includes("/verbinden?getrennt=1"));

// Der zuvor geholte Code gilt nicht mehr für ein anderes Handy? (Nico hängt noch dran.)
const guestLiveTry = await guestPhone.request.post(`${BASE}/api/connect/redeem`, {
  data: { code: "9876" === codeLive ? "1234" : "9876" },
});
check(
  "Fremder Code: geratener Code wird abgelehnt",
  guestLiveTry.status() === 400,
  `${guestLiveTry.status()}`,
);

await browser.close();
await prisma.$disconnect();

console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
if (failed > 0) process.exit(1);
