#!/usr/bin/env node
/**
 * Playwright-Prüfung der einen Lobby (Baustein 1).
 *
 * Alltagsszenarien:
 * 1. TV: /tv → „Lobby öffnen“ → Activity → Code groß mit QR.
 * 2. Handy 1 (Nico) tippt den Code auf /verbinden (nur ein Codefeld) und ist
 *    ohne weiteren Klick in der Runde, Team Wettmeister.
 * 3. Handy 2 (Selina) tippt denselben Code, automatisch Team Kleine Flamme.
 * 4. Start am TV → Partie startet (TV zeigt die Bühne).
 * 5. Handy 3 und 4 werden während der Partie ruhig abgewiesen, Code bleibt gültig.
 * 6. Handy neu laden bleibt verbunden.
 * 7. Lobby schließen trennt alle, alter Code wird abgelehnt.
 * 8. Kein alter Lobby-Text, sichtbare Version, no-store-Header.
 *
 * Aufruf: BASE=http://127.0.0.1:3018 node scripts/lobby-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3018";
const OUT = process.env.OUT ?? path.join("screenshots", "lobby");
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

await prisma.session.deleteMany({ where: { deviceName: { startsWith: "Lobby-Prüfung" } } });

const people = await prisma.person.findMany({ where: { name: { in: ["Nico", "Selina", "Lukas"] } } });
const nico = people.find((p) => p.name === "Nico");
const selina = people.find((p) => p.name === "Selina");
const lukas = people.find((p) => p.name === "Lukas");
if (!nico || !selina) throw new Error("Seed fehlt (Nico/Selina).");

async function createSession(personId, role) {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId,
      role,
      deviceName: "Lobby-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

const tvToken = await createSession(null, "TV");
const nicoToken = await createSession(nico.id, "ADMIN");
const selinaToken = await createSession(selina.id, "ADMIN");
const lukasToken = lukas ? await createSession(lukas.id, "FAMILY") : null;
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
  if (token) {
    await ctx.addCookies([{ name: cookieName, value: token, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  }
  return ctx;
}

const tvCtx = await makeContext("hausboard_tv", tvToken, { width: 1920, height: 1080 });
const tv1280Ctx = await makeContext("hausboard_tv", tvToken, { width: 1280, height: 720 });
const nicoCtx = await makeContext("hausboard_session", nicoToken, { width: 390, height: 844 });
const selinaCtx = await makeContext("hausboard_session", selinaToken, { width: 390, height: 844 });
const lukasCtx = await makeContext("hausboard_session", lukasToken, { width: 390, height: 844 });
const guestCtx = await makeContext("hausboard_session", guestToken, { width: 390, height: 844 });

const tv = await tvCtx.newPage();
const tv1280 = await tv1280Ctx.newPage();
const nicoPhone = await nicoCtx.newPage();
const selinaPhone = await selinaCtx.newPage();
const lukasPhone = await lukasCtx.newPage();
const guestPhone = await guestCtx.newPage();

const pageErrors = [];
for (const [name, page] of [
  ["tv", tv],
  ["nico", nicoPhone],
  ["selina", selinaPhone],
  ["lukas", lukasPhone],
  ["gast", guestPhone],
]) {
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(45000);
  page.on("pageerror", (e) => pageErrors.push(`${name}: ${e.message.slice(0, 160)}`));
}

const FORBIDDEN = [
  ["Team wählen", /Team wählen/i],
  ["Teamnamen", /Teamnamen/i],
  ["Speichern", /\bSpeichern\b/],
  ["Runde starten", /Runde starten/i],
  ["/tv/activity", /\/tv\/activity/],
  ["Raumcode", /Raumcode/i],
  ["Am Fernseher öffnen", /Am Fernseher \/tv/],
];
function forbiddenHits(text) {
  return FORBIDDEN.filter(([, re]) => re.test(text)).map(([label]) => label);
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

async function typeCode(page, code, readySelector) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  const input = page.locator("#verbinden-code");
  await input.waitFor({ state: "visible", timeout: 20000 });
  const started = Date.now();
  await input.fill(code);
  // Gäste ohne Familiencode wählen einmal ihren Namen – hier still „Gast“.
  const showedName = await page
    .locator("[data-verbinden-name-step]")
    .waitFor({ state: "visible", timeout: 1000 })
    .then(() => true)
    .catch(() => false);
  if (showedName) await page.locator("[data-verbinden-name-submit]").click();
  await page.locator(readySelector).first().waitFor({ state: "visible", timeout: 15000 });
  return Date.now() - started;
}

try {
  // ===== 1. TV: Lobby öffnen ================================================
  console.log("\n— TV-Lobby —");
  await tv.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await tv.locator("[data-lobby-chooser]").waitFor({ state: "visible", timeout: 20000 });
  const chooserText = await tv.locator("body").innerText();
  check("TV: klarer Weg „Lobby öffnen“", /Lobby öffnen/i.test(chooserText), chooserText.slice(0, 80).replace(/\n/g, " "));
  for (const kind of ["activity", "spiel", "buehne", "fernbedienung", "erinnerung", "zug"]) {
    const count = await tv.locator(`[data-lobby-open="${kind}"]`).count();
    check(`TV: Ziel ${kind} wählbar`, count === 1);
  }
  check("TV: kein alter Lobby-Text im Auswahlbild", forbiddenHits(chooserText).length === 0, forbiddenHits(chooserText).join(","));
  const version = await tv.locator("[data-app-version]").first().getAttribute("data-app-version");
  check("TV: sichtbare Versionskennung", Boolean(version && /^v\d/.test(version)), version ?? "");
  const kindBox = await tv.locator('[data-lobby-open="activity"]').boundingBox();
  const kindFont = await tv.locator('[data-lobby-open="activity"]').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  check("TV: Ziele >= 56 px", Boolean(kindBox && kindBox.height >= 56), `${Math.round(kindBox?.height ?? 0)} px`);
  check("TV: Text >= 28 px", kindFont >= 28, `${kindFont} px`);
  await tv.screenshot({ path: path.join(OUT, "01-tv-lobby-oeffnen-1920.png") });

  await tv.locator('[data-lobby-open="activity"]').click();
  await tv.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 15000 });
  const code = (await tv.locator("[data-lobby-code]").first().getAttribute("data-lobby-code")) ?? "";
  check("TV: Code erscheint vierstellig", /^\d{4}$/.test(code), code);
  check("TV: QR-Code liegt daneben", await qrLoaded(tv, "[data-lobby-qr]"));
  const codeFont = await tv
    .locator("[data-lobby-code-value]")
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  check("TV: Code groß genug", codeFont >= 28, `${codeFont} px`);
  const tvBody = await tv.locator("body").innerText();
  check("TV: kein alter Lobby-Text in der offenen Lobby", forbiddenHits(tvBody).length === 0, forbiddenHits(tvBody).join(","));
  check("TV: Lobby zeigt Teams/Personen-Bereich", /Verbunden/.test(tvBody));
  await tv.screenshot({ path: path.join(OUT, "02-tv-lobby-code-1920.png") });
  await tv1280.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await tv1280.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 15000 });
  await tv1280.screenshot({ path: path.join(OUT, "02b-tv-lobby-code-1280.png") });
  const scroll1280 = await tv1280.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  check("TV 1280x720: kein Scrollen", scroll1280 <= 2, `${scroll1280} px`);

  // ===== 2. Handy 1 (Nico) ===================================================
  console.log("\n— Handys —");
  await nicoPhone.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await nicoPhone.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  const verbText = await nicoPhone.locator("body").innerText();
  check("Handy: Verbinden hat nur das Codefeld", (await nicoPhone.locator("button").count()) === 0 && /Code/.test(verbText));
  check("Handy: kein alter Lobby-Text auf /verbinden", forbiddenHits(verbText).length === 0, forbiddenHits(verbText).join(","));
  const phoneVersion = await nicoPhone.locator("[data-app-version]").first().innerText();
  check("Handy: sichtbare Versionskennung", /^v\d/.test(phoneVersion.trim()), phoneVersion.trim());
  const inputFont = await nicoPhone.locator("#verbinden-code").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const inputBox = await nicoPhone.locator("#verbinden-code").boundingBox();
  check("Handy: Codefeld groß (Text >= 16, Ziel >= 44)", inputFont >= 16 && Boolean(inputBox && inputBox.height >= 44), `${inputFont} px / ${Math.round(inputBox?.height ?? 0)} px`);
  await nicoPhone.screenshot({ path: path.join(OUT, "03-handy-verbinden-390.png") });

  const nicoMs = await typeCode(nicoPhone, code, ".act-hand");
  measurements.nicoReadyMs = nicoMs;
  check("Handy 1: Code eingeben, ohne Klick drin", nicoPhone.url().endsWith(`/activity/${code}`) && nicoMs < 2500, `${nicoPhone.url()} · ${nicoMs} ms`);
  await nicoPhone.locator("[data-act-phase]").waitFor({ state: "attached", timeout: 8000 });
  const nicoText = await nicoPhone.locator("body").innerText();
  check("Handy 1: Nico automatisch in Team Wettmeister", /Nico/.test(nicoText) && /Wettmeister/.test(nicoText), nicoText.slice(0, 100).replace(/\n/g, " "));
  check("Handy 1: kein alter Lobby-Text", forbiddenHits(nicoText).length === 0, forbiddenHits(nicoText).join(","));
  await nicoPhone.screenshot({ path: path.join(OUT, "04-handy-nico-activity-390.png") });

  // ===== 3. Handy 2 (Selina) =================================================
  const selinaMs = await typeCode(selinaPhone, code, ".act-hand");
  measurements.selinaReadyMs = selinaMs;
  const selinaText = await selinaPhone.locator("body").innerText();
  check("Handy 2: Selina direkt drin", selinaPhone.url().endsWith(`/activity/${code}`), selinaPhone.url());
  check("Handy 2: automatisch im anderen Team (Kleine Flamme)", /Selina/.test(selinaText) && /Kleine Flamme/.test(selinaText), selinaText.slice(0, 100).replace(/\n/g, " "));
  await selinaPhone.screenshot({ path: path.join(OUT, "05-handy-selina-activity-390.png") });

  // TV zeigt beide Personen mit Team.
  await tv.locator('[data-lobby-device]').nth(1).waitFor({ state: "visible", timeout: 8000 });
  const devicesText = await tv.locator("[data-lobby-devices]").innerText();
  check("TV: beide Personen mit Team sichtbar", /Nico/.test(devicesText) && /Wettmeister/.test(devicesText) && /Selina/.test(devicesText) && /Kleine Flamme/.test(devicesText), devicesText.replace(/\n/g, " | "));
  const countdownShown = await tv.locator("[data-lobby-countdown]").innerText().catch(() => "");
  check("TV: Startbereitschaft sichtbar", /Teams bereit · Start am TV|Start in \d+ s/.test(countdownShown), countdownShown);
  await tv.screenshot({ path: path.join(OUT, "06-tv-lobby-teams-countdown-1920.png") });
  const deviceFont = await tv.locator("[data-lobby-device]").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize || "0"));
  const nameFont = await tv.locator(".lobbytv__devname").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  check("TV: Geräteliste Text >= 28 px", nameFont >= 28, `${nameFont} px · row ${deviceFont || "flex"}`);

  // ===== 4. Start am TV ======================================================
  const startBegin = Date.now();
  await tv.locator('[data-lobby-action="start"]').click();
  await tv.locator('[data-lobby-phase="spiel"]').waitFor({ state: "attached", timeout: 12000 });
  const autoStartMs = Date.now() - startBegin;
  measurements.startMs = autoStartMs;
  check("TV: Partie startet auf Start am TV", autoStartMs >= 100 && autoStartMs < 6500, `${autoStartMs} ms`);
  await tv.waitForTimeout(500);
  await tv.screenshot({ path: path.join(OUT, "07-tv-partie-laeuft-1920.png") });

  // ===== 5. Handy 3 und 4 werden während der Partie abgewiesen =============
  const stateBefore = await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json();
  const playingCode = stateBefore?.lobby?.code;
  check("TV: Lobby-Code bleibt in der Runde gültig", playingCode === code, `${playingCode}`);
  if (lukasToken) {
    await lukasPhone.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await lukasPhone.locator(".verbinden__error").waitFor({ state: "visible", timeout: 10000 });
    const lukasText = (await lukasPhone.locator(".verbinden__error").innerText()).replace(/\s+/g, " ").trim();
    check(
      "Handy 3: wird mitten in der Runde ruhig abgewiesen",
      lukasPhone.url().includes("/verbinden") && lukasText === "Warte, bis die Runde zu Ende ist.",
      `${lukasPhone.url()} · ${lukasText}`,
    );
  }
  const guestBegin = Date.now();
  await guestPhone.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await guestPhone.locator(".verbinden__error").waitFor({ state: "visible", timeout: 10000 });
  const guestMs = Date.now() - guestBegin;
  const guestText = (await guestPhone.locator(".verbinden__error").innerText()).replace(/\s+/g, " ").trim();
  check(
    "Handy 4 (Gast): wird während der Partie ruhig abgewiesen",
    guestPhone.url().includes("/verbinden") && guestText === "Warte, bis die Runde zu Ende ist." && guestMs < 3000,
    `${guestMs} ms · ${guestText}`,
  );
  await guestPhone.screenshot({ path: path.join(OUT, "08-handy-gast-wartet-390.png") });
  await tv.waitForTimeout(1200);
  const stateAfter = await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json();
  const lateDevices = stateAfter?.lobby?.devices ?? [];
  check("TV: 2 Geräte verbunden, keine Spätbeitritte angelegt", lateDevices.length === 2 && lateDevices.every((d) => Boolean(d.teamName)), JSON.stringify(lateDevices.map((d) => [d.name, d.teamName])));

  // ===== 6. Handy neu laden bleibt verbunden ================================
  await nicoPhone.reload({ waitUntil: "domcontentloaded" });
  await nicoPhone.locator(".act-hand").waitFor({ state: "visible", timeout: 12000 });
  const reloadText = await nicoPhone.locator("body").innerText();
  check("Handy: Neuladen bleibt verbunden (kein Sprung zu /verbinden)", nicoPhone.url().endsWith(`/activity/${code}`) && /Nico/.test(reloadText), `${nicoPhone.url()} · ${reloadText.slice(0, 60).replace(/\n/g, " ")}`);
  await nicoPhone.screenshot({ path: path.join(OUT, "09-handy-neu-geladen-390.png") });

  // ===== 7. Cache-Header =====================================================
  const hVerbind = await nicoCtx.request.get(`${BASE}/verbinden`);
  const hLobby = await tvCtx.request.get(`${BASE}/tv/lobby`);
  const hActivity = await nicoCtx.request.get(`${BASE}/activity/${code}`);
  const noStore = (r) => /no-store/i.test(r.headers()["cache-control"] ?? "");
  check("Cache: /verbinden no-store", noStore(hVerbind), hVerbind.headers()["cache-control"] ?? "");
  check("Cache: /tv/lobby no-store", noStore(hLobby), hLobby.headers()["cache-control"] ?? "");
  check("Cache: /activity/[code] no-store", noStore(hActivity), hActivity.headers()["cache-control"] ?? "");

  // ===== 8. Handy trennen: TV entfernt ein Gerät =============================
  const kickId = lateDevices.find((d) => d.name === "Selina")?.id;
  if (kickId) {
    const kickRes = await tvCtx.request.post(`${BASE}/api/lobby/control`, {
      data: { code, action: "kick", device: kickId },
    });
    const kickBody = await kickRes.json().catch(() => ({}));
    const afterKick = await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json();
    await selinaPhone.waitForURL(/\/verbinden\?getrennt=1/, { timeout: 10000 }).catch(() => undefined);
    check(
      "TV: „Trennen“ pro Gerät löst die Bindung",
      selinaPhone.url().includes("/verbinden?getrennt=1"),
      `${selinaPhone.url()} · kick ${kickRes.status()} ${JSON.stringify(kickBody).slice(0, 120)} · danach ${(afterKick?.lobby?.devices ?? []).map((d) => d.name).join(",")}`,
    );
  }

  // ===== 9. Lobby schließen =================================================
  await tv.locator(".lobbytv__stagebar [data-lobby-action='close']").click({ timeout: 8000 }).catch(async () => {
    // Falls die Bühne den Knopf nicht zeigt: über die API schließen.
    await tvCtx.request.post(`${BASE}/api/lobby/close`, { data: { code } });
  });
  await sleep(2500);
  await tv.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await tv.locator("[data-lobby-chooser]").waitFor({ state: "visible", timeout: 10000 });
  const closedTvText = await tv.locator("body").innerText();
  check("TV: „Lobby schließen“ führt zurück zu „Lobby öffnen“", /Lobby öffnen/i.test(closedTvText));
  await tv.screenshot({ path: path.join(OUT, "10-tv-lobby-geschlossen-1920.png") });

  await nicoPhone.waitForURL(/\/verbinden\?(beendet|getrennt)=1/, { timeout: 12000 }).catch(() => undefined);
  const beendetNotice = await nicoPhone.locator("[data-verbinden-notice]").innerText().catch(() => "");
  check(
    "Handy: Lobby schließen führt mit ruhigem Hinweis zurück",
    nicoPhone.url().includes("/verbinden?beendet=1") && /Die Lobby ist beendet\./.test(beendetNotice),
    `${nicoPhone.url()} · ${beendetNotice}`,
  );
  await nicoPhone.screenshot({ path: path.join(OUT, "11-handy-getrennt-390.png") });
  await selinaPhone.waitForURL(/\/verbinden\?(beendet|getrennt)=1/, { timeout: 12000 }).catch(() => undefined);
  check("Handy 2: ebenfalls getrennt", /\/verbinden\?(beendet|getrennt)=1/.test(selinaPhone.url()), selinaPhone.url());

  const oldRes = await guestCtx.request.post(`${BASE}/api/connect/redeem`, { data: { code } });
  const oldBody = await oldRes.json().catch(() => ({}));
  check("Alter Code wird abgelehnt", oldRes.status() === 410 && oldBody.ok !== true, `${oldRes.status()} · ${oldBody.reason ?? oldBody.error ?? ""}`);

  const closedPage = await nicoCtx.request.get(`${BASE}/activity/${code}`);
  const closedHtml = await closedPage.text();
  check("Alte Activity-Seite zeigt „Lobby geschlossen“", /Lobby geschlossen/.test(closedHtml));

  // ===== 10. Eine Lobby für alles: Bühne, Erinnerung, Zug, Fernbedienung, Spiel
  console.log("\n— Andere Ziele —");
  for (const [kind, label] of [
    ["buehne", "Bühne"],
    ["erinnerung", "Erinnerung"],
    ["zug", "Zug"],
    ["fernbedienung", "Fernbedienung"],
    ["spiel", "Spiel"],
  ]) {
    await tv.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
    await tv.locator("[data-lobby-chooser]").waitFor({ state: "visible", timeout: 10000 });
    await tv.locator(`[data-lobby-open="${kind}"]`).click();
    await tv.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 12000 });
    const kindCode = (await tv.locator("[data-lobby-code]").first().getAttribute("data-lobby-code")) ?? "";
    const ok = /^\d{4}$/.test(kindCode) && (await qrLoaded(tv, "[data-lobby-qr]"));
    check(`Lobby ${label}: Code mit QR`, ok, kindCode);
    if (kind === "buehne") {
      const tMs = await typeCode(nicoPhone, kindCode, ".tvrc__bar, .tvrc__lost, .tvrc");
      await nicoPhone.waitForURL(/\/fernbedienung\/steuern$/, { timeout: 10000 }).catch(() => undefined);
      check("Lobby Bühne: Code führt direkt an die Fernbedienung", nicoPhone.url().endsWith("/fernbedienung/steuern") && tMs < 3000, `${nicoPhone.url()} · ${tMs} ms`);
      await tv.locator("[data-lobby-device]").first().waitFor({ state: "visible", timeout: 8000 });
      const devText = await tv.locator("[data-lobby-devices]").innerText();
      check("Lobby Bühne: Gerät mit Name am TV sichtbar", /Nico/.test(devText), devText.replace(/\n/g, " | "));
      await tv.screenshot({ path: path.join(OUT, "12-tv-lobby-buehne-1920.png") });
      await nicoPhone.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" }).catch(() => undefined);
    }
    await tvCtx.request.post(`${BASE}/api/lobby/close`, { data: { code: kindCode } });
    await tv.waitForTimeout(200);
  }

  // ===== 11. Keine Seitenfehler =============================================
  check("Keine Seitenfehler im Browser", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1500));
} finally {
  await browser.close().catch(() => undefined);
  await prisma.session.deleteMany({ where: { deviceName: { startsWith: "Lobby-Prüfung" } } }).catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  ok: failed === 0,
  measurements,
  results,
};
writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
console.log(JSON.stringify(measurements));
if (failed > 0) process.exit(1);
