#!/usr/bin/env node
/**
 * Playwright-Prüfung Baustein 3: Rückkehr in die Lobby, Gäste mit Namen,
 * Rechte am TV, Aufräumreste.
 *
 * 1. Gast ohne Familiencode: /verbinden → Code → einmal Name (Vorschläge aus
 *    der Familie + „Gast“) → Activity; Name steht in der TV-Team-Kachel.
 * 2. App neu öffnen (neuer Tab im selben Profil, Start „/“) → direkt zurück
 *    in die Lobby, ohne Code.
 * 3. TV benennt das Gerät um → das Handy zeigt den neuen Namen.
 * 4. TV schaltet das Recht auf Zuschauer (und zurück) → Handy zeigt die
 *    Zuschauer-Ansicht bzw. wieder Begriff/Team.
 * 5. Zwei Handys im selben Browserprofil (zwei Tabs) bleiben getrennt:
 *    Trennen des einen lässt das andere verbunden.
 * 6. Trennen führt zurück zum Codefeld, Lobby zu → ruhiger Hinweis.
 * 7. Gast ohne Familiencode sieht keine Haushalt-/Admin-Seiten.
 * 8. Familie: /verbinden ohne Namensfrage, App neu öffnen zurück in die Lobby.
 * 9. Service Worker: alter Cache verschwindet, /verbinden nie aus dem Cache,
 *    sichtbare Version ist aktuell.
 * 10. TV 1280×720 mit zwei Geräten: kein Scrollen, Text >= 28 px, Ziele >= 56 px.
 *
 * Aufruf: BASE=http://127.0.0.1:3018 node scripts/lobby-gaeste-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3018";
const OUT = process.env.OUT ?? path.join("screenshots", "lobby-gaeste");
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

const VERSION_SRC = readFileSync("lib/version.ts", "utf8");
const APP_VERSION = VERSION_SRC.match(/APP_VERSION = "([^"]+)"/)?.[1] ?? "";

const DEVICE = "Lobby-Gäste-Prüfung";
await prisma.session.deleteMany({ where: { deviceName: DEVICE } });

const people = await prisma.person.findMany({ where: { name: { in: ["Nico", "Selina", "Lukas"] } } });
const nico = people.find((p) => p.name === "Nico");
if (!nico) throw new Error("Seed fehlt (Nico).");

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

const tvToken = await createSession(null, "TV");
const nicoToken = await createSession(nico.id, "ADMIN");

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
// Frisches Browserprofil ohne Anmeldung – zwei Tabs sind „zwei Handys im selben Profil“.
const profCtx = await makeContext(null, null, { width: 390, height: 844 });
const otherCtx = await makeContext(null, null, { width: 390, height: 844 });

const tv = await tvCtx.newPage();
const tv1280 = await tv1280Ctx.newPage();
const nicoPhone = await nicoCtx.newPage();

const pageErrors = [];
function watch(name, page) {
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(45000);
  page.on("pageerror", (e) => pageErrors.push(`${name}: ${e.message.slice(0, 160)}`));
  return page;
}
watch("tv", tv);
watch("tv1280", tv1280);
watch("nico", nicoPhone);

async function lobbyState() {
  return (await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json())?.lobby ?? null;
}

async function waitLobby(predicate, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const lobby = await lobbyState();
    if (lobby && predicate(lobby)) return lobby;
    await sleep(150);
  }
  return await lobbyState();
}

async function closeTvLobby() {
  const state = await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json();
  const code = state?.lobby?.code;
  if (code) {
    await tvCtx.request.post(`${BASE}/api/lobby/control`, {
      data: { code, action: "close" },
      headers: { "content-type": "application/json" },
    });
  }
}

async function startVerbinden(page) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  await page.locator("#verbinden-code").waitFor({ state: "visible", timeout: 20000 });
}

async function noScroll(page) {
  return page.evaluate(() => {
    const main = document.querySelector(".lobbytv");
    const doc = document.documentElement;
    return {
      innerHeight: window.innerHeight,
      innerWidth: window.innerWidth,
      docScroll: doc.scrollHeight - window.innerHeight,
      docWidth: doc.scrollWidth - window.innerWidth,
      mainOverflow: main ? main.scrollHeight - main.clientHeight : 0,
      mainBottom: main ? Math.max(...[...main.querySelectorAll("*")].map((el) => el.getBoundingClientRect().bottom)) : 0,
    };
  });
}

async function minTextAndTargets(page, root) {
  return page.evaluate((sel) => {
    const scope = document.querySelector(sel);
    if (!scope) return null;
    let minFont = Infinity;
    let minTarget = Infinity;
    const small = [];
    for (const el of scope.querySelectorAll("*")) {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (rect.width === 0 || rect.height === 0 || style.visibility === "hidden" || style.display === "none") continue;
      const hasOwnText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
      if (hasOwnText) {
        const font = parseFloat(style.fontSize);
        if (font < minFont) minFont = font;
        if (font < 28) small.push(`${el.className || el.tagName}:${font}`);
      }
      if (el.matches("[data-lobby-focus]")) {
        if (rect.height < minTarget) minTarget = rect.height;
      }
    }
    return { minFont, minTarget, small: small.slice(0, 6) };
  }, root);
}

let pageA;
let pageA2;
let pageB;
let page3;

try {
  await closeTvLobby();
  // ===== 1. TV öffnet Activity-Lobby ======================================
  console.log("\n— TV-Lobby öffnen —");
  await tv.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await tv.locator("[data-lobby-chooser]").waitFor({ state: "visible", timeout: 20000 });
  await tv.locator('[data-lobby-open="activity"]').click();
  await tv.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 15000 });
  const code = await tv.locator("[data-lobby-code]").first().getAttribute("data-lobby-code");
  check("TV: Activity-Lobby offen mit Code", /^\d{4}$/.test(code ?? ""), code ?? "");

  // Zwei Tabs im selben Profil von Anfang an offen (beide ohne gemerktes Token).
  pageA = watch("gastA", await profCtx.newPage());
  pageB = watch("gastB", await profCtx.newPage());
  await startVerbinden(pageA);
  await startVerbinden(pageB);

  // ===== 2. Gast ohne Familiencode: Code → Name → Lobby ====================
  console.log("\n— Gast: Code, Name, Lobby —");
  const loginFaces = await pageA.locator(".login__people").count();
  check("Gast: /verbinden zeigt das Codefeld, keine Familien-Anmeldung", loginFaces === 0 && (await pageA.locator("#verbinden-code").isVisible()));
  const t0 = Date.now();
  await pageA.locator("#verbinden-code").fill(code);
  await pageA.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 8000 });
  measurements.namePromptMs = Date.now() - t0;
  const nameTitle = await pageA.locator(".verbinden__title").innerText();
  const nameInput = pageA.locator("[data-verbinden-name-input]");
  const nameBox = await nameInput.boundingBox();
  const nameFont = await nameInput.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const suggestions = await pageA.locator("[data-verbinden-name-suggestion]").allInnerTexts();
  check("Gast: einmalige Namensfrage (großes Feld)", /Dein Name/.test(nameTitle) && Boolean(nameBox && nameBox.height >= 44) && nameFont >= 16, `${nameTitle} · ${Math.round(nameBox?.height ?? 0)} px · ${nameFont} px`);
  check(
    "Gast: Vorschläge aus der Familie plus „Gast“",
    suggestions.includes("Gast") && suggestions.includes("Nico") && suggestions.includes("Selina") && suggestions.includes("Lukas"),
    suggestions.join(", "),
  );
  await pageA.screenshot({ path: path.join(OUT, "01-handy-name-390.png") });
  await nameInput.fill("Anna");
  await pageA.locator('[data-verbinden-name-suggestion="Gast"]').waitFor({ state: "visible" });
  const chipBox = await pageA.locator('[data-verbinden-name-suggestion="Gast"]').boundingBox();
  check("Gast: Namensvorschlag als Ziel >= 44 px", Boolean(chipBox && chipBox.height >= 44), `${Math.round(chipBox?.height ?? 0)} px`);
  await nameInput.fill("Anna");
  await pageA.locator("[data-verbinden-name-submit]").click();
  await pageA.waitForURL((url) => url.pathname.startsWith("/activity/"), { timeout: 20000 });
  await pageA.locator(".act-hand").waitFor({ state: "visible", timeout: 15000 });
  const afterName = await pageA.locator("body").innerText();
  check("Gast: nach dem Namen direkt in der Activity-Lobby", pageA.url().endsWith(`/activity/${code}`) && /Anna/.test(afterName), `${pageA.url()} · ${afterName.slice(0, 60).replace(/\n/g, " ")}`);
  await pageA.screenshot({ path: path.join(OUT, "02-handy-anna-lobby-390.png") });

  let lobby = await waitLobby((l) => l.devices.some((d) => d.name === "Anna"));
  const anna = lobby.devices.find((d) => d.name === "Anna");
  check("TV: Gastname „Anna“ steht in der Geräteliste", Boolean(anna), JSON.stringify(lobby.devices.map((d) => [d.name, d.teamName, d.role])));
  await tv.locator("[data-lobby-device]").first().waitFor({ state: "visible", timeout: 8000 });
  const tilesText = await tv.locator("[data-lobby-teams]").innerText();
  check("TV: Name steht in der Team-Kachel", /Anna/.test(tilesText), tilesText.replace(/\n/g, " | ").slice(0, 120));
  await tv.screenshot({ path: path.join(OUT, "03-tv-lobby-gast-1920.png") });

  // ===== 3. App neu öffnen: direkt zurück in die Lobby =====================
  console.log("\n— App neu öffnen —");
  await pageA.close();
  pageA2 = watch("gastA2", await profCtx.newPage());
  await pageA2.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await pageA2.waitForURL((url) => url.pathname.startsWith("/activity/"), { timeout: 20000 });
  await pageA2.locator(".act-hand").waitFor({ state: "visible", timeout: 15000 });
  const reopenedText = await pageA2.locator("body").innerText();
  check("Gast: App neu öffnen landet ohne Code direkt in der Lobby", pageA2.url().endsWith(`/activity/${code}`) && /Anna/.test(reopenedText), pageA2.url());
  await pageA2.screenshot({ path: path.join(OUT, "04-handy-wieder-in-lobby-390.png") });

  // ===== 4. TV ändert den Namen ============================================
  console.log("\n— TV: Name ändern —");
  await tv.locator(`[data-device-rename="${anna.id}"]`).click();
  const deviceInput = tv.locator(`[data-device-input="${anna.id}"]`);
  await deviceInput.waitFor({ state: "visible", timeout: 5000 });
  await deviceInput.fill("Mira");
  await tv.screenshot({ path: path.join(OUT, "05-tv-name-aendern-1920.png") });
  await tv.locator(`[data-device-save="${anna.id}"]`).click();
  lobby = await waitLobby((l) => l.devices.some((d) => d.name === "Mira"));
  await pageA2.waitForFunction(() => /Mira/.test(document.querySelector(".act-hand__who")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  const renamedPhone = await pageA2.locator(".act-hand").innerText();
  const tilesAfterRename = await tv.locator("[data-lobby-teams]").innerText();
  check(
    "TV: Name geändert → Team-Kachel und Liste zeigen „Mira“",
    lobby.devices.some((d) => d.name === "Mira") && /Mira/.test(tilesAfterRename) && !/Anna/.test(await tv.locator("[data-lobby-devices]").innerText()),
    lobby.devices.map((d) => d.name).join(", "),
  );
  check("Handy: neuer Name kommt am Handy an", /Mira/.test(renamedPhone), renamedPhone.slice(0, 60).replace(/\n/g, " "));
  await tv.screenshot({ path: path.join(OUT, "06-tv-nach-umbenennen-1920.png") });

  // ===== 5. TV schaltet das Recht um =======================================
  console.log("\n— TV: Recht umschalten —");
  const roleBtn = tv.locator(`[data-device-role="${anna.id}"]`);
  const roleBefore = await roleBtn.getAttribute("data-device-role-current");
  await roleBtn.click();
  lobby = await waitLobby((l) => l.devices.find((d) => d.id === anna.id)?.role === "zuschauer");
  const spectatorDevice = lobby.devices.find((d) => d.id === anna.id);
  await pageA2.locator("[data-act-spectator]").waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
  const spectatorText = await pageA2.locator(".act-hand").innerText();
  const tvDeviceText = await tv.locator("[data-lobby-devices]").innerText();
  const teamAfterRole = await tv.locator("[data-lobby-teams]").innerText();
  check("TV: Recht umgeschaltet auf Zuschauer", roleBefore === "activity" && spectatorDevice?.role === "zuschauer" && spectatorDevice?.teamName === null, `${roleBefore} → ${spectatorDevice?.role} · Team ${spectatorDevice?.teamName}`);
  check(
    "TV: Rechte-Übersicht zeigt „Zuschauer“, Person verlässt die Team-Kachel",
    /Zuschauer/.test(tvDeviceText) && !/Mira/.test(teamAfterRole),
    tvDeviceText.replace(/\n/g, " | ").slice(0, 100),
  );
  check("Handy: Zuschauer-Ansicht „Du schaust zu“", (await pageA2.locator("[data-act-spectator]").count()) === 1 && /Du schaust zu/.test(spectatorText), spectatorText.slice(0, 70).replace(/\n/g, " "));
  await pageA2.screenshot({ path: path.join(OUT, "07-handy-zuschauer-390.png") });
  await tv.screenshot({ path: path.join(OUT, "08-tv-zuschauer-1920.png") });

  await pageA2.reload({ waitUntil: "domcontentloaded" });
  await pageA2.locator("[data-act-spectator]").waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
  check("Handy: Zuschauer bleibt auch nach Neuladen Zuschauer", (await pageA2.locator("[data-act-spectator]").count()) === 1 && pageA2.url().endsWith(`/activity/${code}`), pageA2.url());

  await tv.locator(`[data-device-role="${anna.id}"]`).click();
  lobby = await waitLobby((l) => l.devices.find((d) => d.id === anna.id)?.role === "activity");
  const backDevice = lobby.devices.find((d) => d.id === anna.id);
  await pageA2.waitForFunction(() => document.querySelector("[data-act-spectator]") === null && /Mira/.test(document.body.innerText), null, { timeout: 8000 }).catch(() => {});
  check("TV: Recht zurück auf Spieler → Handy spielt wieder mit", backDevice?.role === "activity" && Boolean(backDevice?.teamName) && (await pageA2.locator("[data-act-spectator]").count()) === 0, `${backDevice?.role} · ${backDevice?.teamName}`);
  await tv.screenshot({ path: path.join(OUT, "09-tv-wieder-spieler-1920.png") });

  // ===== 6. Zwei Handys im selben Profil ==================================
  console.log("\n— Zwei Handys im selben Profil —");
  await pageB.locator("#verbinden-code").fill(code);
  await pageB.waitForURL((url) => url.pathname.startsWith("/activity/"), { timeout: 20000 });
  await pageB.locator(".act-hand").waitFor({ state: "visible", timeout: 15000 });
  const nameStepB = await pageB.locator("[data-verbinden-name-step]").count();
  lobby = await waitLobby((l) => l.devices.length === 2);
  check("Profil: zweites Handy (zweiter Tab) verbindet ohne neue Namensfrage", nameStepB === 0 && lobby.devices.length === 2, `${lobby.devices.length} Geräte · ${lobby.devices.map((d) => d.name).join(", ")}`);
  await tv.locator("[data-lobby-device]").nth(1).waitFor({ state: "visible", timeout: 8000 });
  await tv.screenshot({ path: path.join(OUT, "10-tv-zwei-geraete-1920.png") });

  const tv1280Shot = await tv1280.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await tv1280.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 15000 });
  await tv1280.waitForFunction(() => document.querySelectorAll("[data-lobby-device]").length === 2, null, { timeout: 8000 });
  const scroll1280 = await noScroll(tv1280);
  const metrics1280 = await minTextAndTargets(tv1280, ".lobbytv");
  check(
    "TV 1280×720 mit zwei Geräten: kein Scrollen",
    Boolean(tv1280Shot) && scroll1280.docScroll <= 0 && scroll1280.docWidth <= 0 && scroll1280.mainOverflow <= 0 && scroll1280.mainBottom <= scroll1280.innerHeight + 1,
    JSON.stringify(scroll1280),
  );
  check(
    "TV 1280×720: Text >= 28 px, Ziele >= 56 px",
    Boolean(metrics1280 && metrics1280.small.length === 0 && metrics1280.minTarget >= 56),
    `${metrics1280?.minFont} px / ${Math.round(metrics1280?.minTarget ?? 0)} px${metrics1280?.small.length ? " · " + metrics1280.small.join(",") : ""}`,
  );
  await tv1280.screenshot({ path: path.join(OUT, "11-tv-zwei-geraete-1280.png") });

  // Handy A trennt: nur A geht, B bleibt verbunden.
  await pageA2.locator(".connectbar__btn").click();
  await pageA2.waitForURL((url) => url.pathname === "/verbinden", { timeout: 10000 });
  const disconnectedNotice = await pageA2.locator("[data-verbinden-notice]").innerText().catch(() => "");
  const codeFieldBack = await pageA2.locator("#verbinden-code").isVisible();
  check(
    "Trennen führt zurück zum Codefeld mit ruhigem Hinweis",
    pageA2.url().includes("/verbinden?getrennt=1") && /Die Verbindung wurde gelöst\./.test(disconnectedNotice) && codeFieldBack,
    `${pageA2.url()} · ${disconnectedNotice}`,
  );
  await pageA2.screenshot({ path: path.join(OUT, "12-handy-getrennt-codefeld-390.png") });
  lobby = await waitLobby((l) => l.devices.length === 1);
  await sleep(2500);
  const bStill = pageB.url().endsWith(`/activity/${code}`) && (await pageB.locator(".act-hand").count()) === 1;
  check("Profil: Trennen des einen Handys wirft das andere nicht raus", lobby.devices.length === 1 && bStill, `${lobby.devices.length} Geräte · B ${pageB.url()}`);
  await pageB.reload({ waitUntil: "domcontentloaded" });
  await pageB.locator(".act-hand").waitFor({ state: "visible", timeout: 10000 });
  check("Profil: zweites Handy bleibt nach Neuladen in der Lobby", pageB.url().endsWith(`/activity/${code}`), pageB.url());

  // Auch B trennt → Codefeld, Token weg, TV leer.
  await pageB.locator(".connectbar__btn").click();
  await pageB.waitForURL((url) => url.pathname === "/verbinden", { timeout: 10000 });
  lobby = await waitLobby((l) => l.devices.length === 0);
  const tokensLeft = await pageB.evaluate(() => localStorage.getItem("hausboard_connect_tokens"));
  check(
    "Trennen löscht das gemerkte Merkmal (keine Bindung, keine Tokens)",
    lobby.devices.length === 0 && (tokensLeft === null || tokensLeft === "[]"),
    `Geräte ${lobby.devices.length} · Tokens ${tokensLeft}`,
  );

  // ===== 7. Lobby zu: ruhiger Hinweis ======================================
  console.log("\n— Lobby geschlossen —");
  page3 = watch("gastC", await otherCtx.newPage());
  await startVerbinden(page3);
  await page3.locator("#verbinden-code").fill(code);
  await page3.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 8000 });
  await page3.locator("[data-verbinden-name-input]").fill("Gast");
  await page3.locator("[data-verbinden-name-submit]").click();
  await page3.waitForURL((url) => url.pathname.startsWith("/activity/"), { timeout: 20000 });
  await page3.locator(".act-hand").waitFor({ state: "visible", timeout: 15000 });
  await waitLobby((l) => l.devices.length === 1);
  await tvCtx.request.post(`${BASE}/api/lobby/control`, {
    data: { code, action: "close" },
    headers: { "content-type": "application/json" },
  });
  await page3.waitForURL((url) => url.pathname === "/verbinden", { timeout: 12000 });
  const endedNotice = await page3.locator("[data-verbinden-notice]").innerText().catch(() => "");
  const endedError = await page3.locator(".verbinden__error").count();
  const endedCodeField = await page3.locator("#verbinden-code").isVisible();
  check(
    "Lobby zu → /verbinden mit ruhigem Hinweis „Die Lobby ist beendet.“",
    page3.url().includes("/verbinden?beendet=1") && /Die Lobby ist beendet\./.test(endedNotice) && endedError === 0 && endedCodeField,
    `${page3.url()} · ${endedNotice} · Fehler ${endedError}`,
  );
  await page3.screenshot({ path: path.join(OUT, "13-handy-lobby-beendet-390.png") });
  const tokenAfterClose = await page3.evaluate(() => localStorage.getItem("hausboard_connect_tokens"));
  await page3.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await sleep(1200);
  check(
    "Lobby zu: erneutes Öffnen bleibt auf /verbinden (Merkmal vergessen)",
    page3.url().endsWith("/verbinden") && (tokenAfterClose === null || tokenAfterClose === "[]"),
    `${page3.url()} · Tokens ${tokenAfterClose}`,
  );

  // ===== 8. Gast ohne Familiencode: keine Haushalt-/Admin-Seiten ============
  console.log("\n— Gast: keine Haushalt-/Admin-Seiten —");
  const guarded = [];
  for (const target of ["/haus", "/bereich/spiele", "/verwalten", "/einstellungen"]) {
    await page3.goto(`${BASE}${target}`, { waitUntil: "domcontentloaded" });
    await sleep(400);
    const text = await page3.locator("body").innerText();
    guarded.push({
      target,
      path: new URL(page3.url()).pathname,
      ok: new URL(page3.url()).pathname === "/verbinden" && !/Haushalt|Verwalten|Einkauf|Aufgaben/i.test(text),
    });
  }
  check(
    "Gast: /haus, /bereich/spiele, /verwalten, /einstellungen führen zum Codefeld",
    guarded.every((g) => g.ok),
    guarded.map((g) => `${g.target}→${g.path}`).join(", "),
  );

  // ===== 9. Familie: kein Namensdialog, Rückkehr über Start „/“ ============
  console.log("\n— Familie —");
  await tv.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await tv.locator('[data-lobby-open="activity"]').click();
  await tv.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 15000 });
  const code2 = await tv.locator("[data-lobby-code]").first().getAttribute("data-lobby-code");
  await nicoPhone.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await nicoPhone.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 15000 });
  await nicoPhone.locator("#verbinden-code").fill(code2);
  await nicoPhone.waitForURL((url) => url.pathname.startsWith("/activity/"), { timeout: 20000 });
  await nicoPhone.locator(".act-hand").waitFor({ state: "visible", timeout: 15000 });
  check("Familie: /verbinden fragt nicht nach dem Namen", (await nicoPhone.locator("[data-verbinden-name-step]").count()) === 0 && /Nico/.test(await nicoPhone.locator(".act-hand").innerText()), nicoPhone.url());
  await nicoPhone.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await nicoPhone.waitForURL((url) => url.pathname.startsWith("/activity/"), { timeout: 15000 }).catch(() => {});
  check("Familie: App neu öffnen (Start „/“) führt zurück in die Lobby", nicoPhone.url().endsWith(`/activity/${code2}`), nicoPhone.url());
  await nicoPhone.screenshot({ path: path.join(OUT, "14-handy-familie-zurueck-390.png") });
  await tvCtx.request.post(`${BASE}/api/lobby/control`, {
    data: { code: code2, action: "close" },
    headers: { "content-type": "application/json" },
  });

  // ===== 10. Service Worker, Cache, sichtbare Version =====================
  console.log("\n— Service Worker & Version —");
  const page4 = watch("sw", await otherCtx.newPage());
  await startVerbinden(page4);
  const versionText = (await page4.locator("[data-app-version]").innerText()).trim();
  check("Sichtbare Version ist der neue Stand", APP_VERSION.length > 0 && versionText === `v${APP_VERSION}`, `${versionText} (erwartet v${APP_VERSION})`);
  const swInfo = await page4.evaluate(async () => {
    const out = { supported: "serviceWorker" in navigator, regsBefore: 0, keysBefore: [], keysAfter: [], hadOld: false };
    if (!out.supported) return out;
    const regs = await navigator.serviceWorker.getRegistrations();
    out.regsBefore = regs.length;
    if (regs.length === 0) {
      const old = await caches.open("hausboard-shell-v1");
      await old.put("/verbinden", new Response("<html><body>ALTER-STAND</body></html>", { headers: { "content-type": "text/html" } }));
      out.hadOld = true;
      out.keysBefore = await caches.keys();
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
    out.keysAfter = await caches.keys();
    return out;
  });
  await page4.reload({ waitUntil: "domcontentloaded" });
  await page4.locator("#verbinden-code").waitFor({ state: "visible", timeout: 15000 });
  const reloadText = await page4.locator("body").innerText();
  const freshFetch = await page4.evaluate(async () => {
    const text = await (await fetch("/verbinden", { cache: "no-store" })).text();
    return { old: text.includes("ALTER-STAND"), version: text.includes("v" + (text.match(/v(\d{4}-\d{2}-\d{2}\.\d+)/)?.[1] ?? "___")) };
  });
  const reloadVersion = (await page4.locator("[data-app-version]").innerText()).trim();
  check(
    "Service Worker: alter Cache wird gelöscht, /verbinden kommt nie aus dem Cache",
    swInfo.supported &&
      swInfo.hadOld &&
      swInfo.keysBefore.includes("hausboard-shell-v1") &&
      !swInfo.keysAfter.includes("hausboard-shell-v1") &&
      reloadVersion === `v${APP_VERSION}` &&
      !reloadText.includes("ALTER-STAND") &&
      !freshFetch.old,
    `vorher ${JSON.stringify(swInfo.keysBefore)} · nachher ${JSON.stringify(swInfo.keysAfter)} · Version ${reloadVersion}`,
  );
  const swRes = await otherCtx.request.get(`${BASE}/sw.js`);
  const swText = await swRes.text();
  const swCache = swRes.headers()["cache-control"] ?? "";
  const verbRes = await otherCtx.request.get(`${BASE}/verbinden`);
  check(
    "Service Worker: neue Fassung (v2) und no-store für /verbinden & /sw.js",
    /hausboard-shell-v2/.test(swText) && /no-store/i.test(swCache) && /no-store/i.test(verbRes.headers()["cache-control"] ?? "") && /cache:\s*"no-store"/.test(swText),
    `sw ${swCache} · verbinden ${verbRes.headers()["cache-control"] ?? ""}`,
  );
  await page4.close();

  check("Keine JS-Fehler in den geprüften Seiten", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
} catch (error) {
  check("Ablauf ohne Abbruch", false, error instanceof Error ? error.message.slice(0, 400) : String(error));
  for (const [name, page] of [["tv", tv], ["pageA2", pageA2], ["pageB", pageB], ["page3", page3]]) {
    try {
      if (page) await page.screenshot({ path: path.join(OUT, `fehler-${name}.png`) });
    } catch {
      // Screenshots sind nur Hilfe.
    }
  }
} finally {
  await browser.close();
  await prisma.session.deleteMany({ where: { deviceName: DEVICE } });
  await prisma.$disconnect();
}

writeFileSync(
  path.join(OUT, "messung.json"),
  JSON.stringify({ checks: results, measurements, failed, total: results.length }, null, 2),
);
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
console.log(JSON.stringify(measurements));
process.exit(failed === 0 ? 0 : 1);
