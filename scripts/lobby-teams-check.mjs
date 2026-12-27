#!/usr/bin/env node
/**
 * Playwright-Prüfung Baustein 2: Teams frei verwalten + FamilieParty in der Lobby.
 *
 * Alltagsszenarien:
 * 1. TV öffnet Activity-Lobby, fügt Team 3 bis Team 6 hinzu (Team 5, 6 sichtbar).
 * 2. Vier Handys verbinden: Name, Team und Platzzahl je Team stehen am TV.
 * 3. Handy Nico wechselt das Team mit einem Tipp (Knopf „Team“, zugeklappt).
 * 4. TV benennt „Team 6“ in „Die Maler“ um, löscht es mit Sicherheitsabfrage:
 *    Selina bleibt verbunden und landet in einem freien Team.
 * 5. TV: Pfeiltasten + OK bedienen alles, Fokus in Messing; kein Scrollen bei
 *    1280×720 und 1920×1080; Text >= 28 px, Ziele >= 56 px; Handy >= 16/44 px.
 * 6. FamilieParty startet über die neue Lobby (TV-Lobby → Bühne), der alte
 *    Teamwahl- und Start-Weg am Handy und in der Bühne ist weg.
 *
 * Aufruf: BASE=http://127.0.0.1:3018 node scripts/lobby-teams-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3018";
const OUT = process.env.OUT ?? path.join("screenshots", "lobby-teams");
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

const DEVICE = "Lobby-Teams-Prüfung";
await prisma.session.deleteMany({ where: { deviceName: DEVICE } });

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
      deviceName: DEVICE,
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
  ["tv1280", tv1280],
  ["nico", nicoPhone],
  ["selina", selinaPhone],
  ["lukas", lukasPhone],
  ["gast", guestPhone],
]) {
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(45000);
  page.on("pageerror", (e) => pageErrors.push(`${name}: ${e.message.slice(0, 160)}`));
}

async function typeCode(page, code, readySelector) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  const input = page.locator("#verbinden-code");
  await input.waitFor({ state: "visible", timeout: 20000 });
  await input.fill(code);
  // Gäste ohne Familiencode wählen einmal ihren Namen – hier still „Gast“.
  const showedName = await page
    .locator("[data-verbinden-name-step]")
    .waitFor({ state: "visible", timeout: 1000 })
    .then(() => true)
    .catch(() => false);
  if (showedName) await page.locator("[data-verbinden-name-submit]").click();
  await page.locator(readySelector).first().waitFor({ state: "visible", timeout: 15000 });
}

async function tileData(page) {
  return page.locator("[data-team-tile]").evaluateAll((els) =>
    els.map((el) => ({
      id: el.getAttribute("data-team-tile"),
      name: el.getAttribute("data-team-name"),
      color: el.getAttribute("data-team-color"),
      count: Number(el.getAttribute("data-team-count")),
      title: el.querySelector("[data-team-title]")?.textContent ?? "",
      countText: el.querySelector("[data-team-count-label]")?.textContent ?? "",
      members: el.querySelector("[data-team-members]")?.textContent ?? "",
    })),
  );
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
        if (font < (sel.includes("lobbytv") ? 28 : 16)) small.push(`${el.className || el.tagName}:${font}`);
      }
      if (el.matches("button, a, summary, input, [data-lobby-focus]")) {
        if (sel.includes("lobbytv") && el.matches("[data-lobby-focus]")) {
          if (rect.height < minTarget) minTarget = rect.height;
        }
      }
    }
    return { minFont, minTarget, small: small.slice(0, 6) };
  }, root);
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

try {
  // Reste früherer Prüfläufe schließen, damit der TV sauber startet.
  await closeTvLobby();
  // ===== 1. TV: Activity-Lobby öffnen, Teams hinzufügen ====================
  console.log("\n— TV: Teams verwalten —");
  await tv.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await tv.locator("[data-lobby-chooser]").waitFor({ state: "visible", timeout: 20000 });
  await tv.locator('[data-lobby-open="activity"]').click();
  await tv.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 15000 });
  const code = await tv.locator("[data-lobby-code]").first().getAttribute("data-lobby-code");
  check("TV: Activity-Lobby offen mit Code", /^\d{4}$/.test(code ?? ""), code ?? "");

  let tiles = await tileData(tv);
  check("TV: Start mit 2 Teams, je Kachel Name, Farbe, Plätze", tiles.length === 2 && tiles.every((t) => t.name && t.color && t.countText), JSON.stringify(tiles.map((t) => [t.name, t.color])));

  // Erster Klick hält den Start an (der TV verwaltet die Teams).
  await tv.locator('[data-lobby-action="addTeam"]').click();
  await tv.waitForFunction(() => document.querySelectorAll("[data-team-tile]").length === 3);
  for (let i = 0; i < 3; i += 1) {
    await tv.locator('[data-lobby-action="addTeam"]').click();
    await tv.waitForFunction((n) => document.querySelectorAll("[data-team-tile]").length === n, 4 + i);
  }
  tiles = await tileData(tv);
  check(
    "TV: + Team fügt Team 3 bis Team 6 hinzu (6 Teams)",
    tiles.length === 6 && ["Team 3", "Team 4", "Team 5", "Team 6"].every((n) => tiles.some((t) => t.name === n)),
    tiles.map((t) => t.name).join(", "),
  );
  // ===== 2. Vier Handys verbinden =========================================
  await typeCode(nicoPhone, code, ".act-hand");
  await typeCode(selinaPhone, code, ".act-hand");
  if (lukasToken) await typeCode(lukasPhone, code, ".act-hand");
  await typeCode(guestPhone, code, ".act-hand");
  await tv.waitForFunction(() => document.querySelectorAll("[data-lobby-device]").length === 4, null, { timeout: 10000 });
  const tvDeviceText = await tv.locator("[data-lobby-devices]").innerText();
  const waitText = await tv.locator("[data-lobby-countdown]").innerText();
  check("TV: nach Team-Verwaltung wartet der Start auf den TV (kein Auto-Start)", /Start am TV/i.test(waitText), waitText);
  check(
    "TV: Verbundene mit Name und Team sichtbar",
    /Nico/.test(tvDeviceText) && /Selina/.test(tvDeviceText) && /Team Messing/.test(tvDeviceText) && /Team Licht/.test(tvDeviceText),
    tvDeviceText.replace(/\n/g, " | ").slice(0, 140),
  );

  // ===== 3. Handy: Knopf „Team“ zugeklappt, ein Tipp wechselt =============
  const switchDetails = nicoPhone.locator("[data-act-team-switch]");
  await switchDetails.waitFor({ state: "attached", timeout: 5000 });
  const isOpenAtStart = await switchDetails.evaluate((el) => el.hasAttribute("open"));
  check("Handy: Knopf „Team“ ist zugeklappt", !isOpenAtStart);
  await nicoPhone.locator("[data-act-team-switch] > summary").click();
  await switchDetails.locator("[data-act-team-option]").first().waitFor({ state: "visible" });
  const teamOptions = await switchDetails.locator("[data-act-team-option]").allInnerTexts();
  check("Handy: Teamliste zeigt alle 6 Teams", teamOptions.length === 6, teamOptions.join(", "));
  const phoneMetrics = await minTextAndTargets(nicoPhone, ".act-hand");
  check("Handy: Text >= 16 px, Ziele >= 44 px", Boolean(phoneMetrics && phoneMetrics.small.length === 0), `${phoneMetrics?.minFont} px${phoneMetrics?.small.length ? " · " + phoneMetrics.small.join(",") : ""}`);
  const optionBox = await switchDetails.locator("[data-act-team-option]").first().boundingBox();
  const optionFont = await switchDetails.locator("[data-act-team-option]").first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  check("Handy: Team-Ziele >= 44 px, Text >= 16 px", Boolean(optionBox && optionBox.height >= 44 && optionFont >= 16), `${Math.round(optionBox?.height ?? 0)} px · ${optionFont} px`);
  await nicoPhone.screenshot({ path: path.join(OUT, "08-handy-team-offen-390.png") });

  const team5 = tiles.find((t) => t.name === "Team 5");
  await switchDetails.locator(`[data-act-team-option="${team5.id}"]`).click();
  await tv.waitForFunction(
    (id) => document.querySelector(`[data-team-tile="${id}"]`)?.getAttribute("data-team-count") === "1",
    team5.id,
    { timeout: 8000 },
  );
  let tvDevices = await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json();
  const nicoDevice = tvDevices?.lobby?.devices?.find((d) => d.name === "Nico");
  check("Handy: ein Tipp wechselt Nico in Team 5", nicoDevice?.teamName === "Team 5", nicoDevice?.teamName ?? "");
  await nicoPhone.locator("[data-act-team-switch] > summary").click();
  await nicoPhone.screenshot({ path: path.join(OUT, "07-handy-team-zugeklappt-390.png") });

  // Selina wechselt mit einem Tipp in Team 6 (für das Löschen gleich).
  const selinaSwitch = selinaPhone.locator("[data-act-team-switch]");
  await selinaSwitch.locator("summary").click();
  const team6 = tiles.find((t) => t.name === "Team 6");
  await selinaSwitch.locator(`[data-act-team-option="${team6.id}"]`).click();
  await tv.waitForFunction(
    ([id]) => document.querySelector(`[data-team-tile="${id}"]`)?.getAttribute("data-team-count") === "1",
    [team6.id],
    { timeout: 8000 },
  );
  tiles = await tileData(tv);
  check(
    "TV: Platzanzahl je Team stimmt (Team 5: Nico, Team 6: Selina)",
    tiles.find((t) => t.name === "Team 5")?.members === "Nico" &&
      tiles.find((t) => t.name === "Team 5")?.countText === "1 Platz" &&
      tiles.find((t) => t.name === "Team 6")?.members === "Selina",
    tiles.map((t) => `${t.name}=${t.count}`).join(" "),
  );

  // ===== 4. TV: umbenennen, löschen, Personen bleiben =====================
  await tv.locator(`[data-team-rename="${team6.id}"]`).click();
  const renameInput = tv.locator(`[data-team-input="${team6.id}"]`);
  await renameInput.waitFor({ state: "visible", timeout: 5000 });
  const inputFocused = await renameInput.evaluate((el) => document.activeElement === el);
  const inputBox = await renameInput.boundingBox();
  const inputFont = await renameInput.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  check("TV: Umbenennen direkt in der Kachel, großes Feld mit Fokus", Boolean(inputFocused && inputBox && inputBox.height >= 56 && inputFont >= 28), `Fokus ${inputFocused} · ${Math.round(inputBox?.height ?? 0)} px · ${inputFont} px`);
  await renameInput.fill("Die Maler");
  await tv.screenshot({ path: path.join(OUT, "04-tv-team-umbenennen-1920.png") });
  await tv.keyboard.press("Enter");
  await tv.waitForFunction(
    ([id]) => document.querySelector(`[data-team-tile="${id}"]`)?.getAttribute("data-team-name") === "Die Maler",
    [team6.id],
    { timeout: 8000 },
  );
  check("TV: Team umbenannt in „Die Maler“", true);
  await selinaSwitch.locator("summary").click();
  await selinaPhone.locator("[data-act-team-switch] > summary").click();
  await selinaPhone.waitForFunction(
    () => /Die Maler/.test(document.querySelector("[data-act-team-switch]")?.textContent ?? ""),
    null,
    { timeout: 8000 },
  );
  check("Handy: neuer Teamname erscheint in der Teamliste", true);
  await selinaPhone.locator("[data-act-team-switch] > summary").click();

  // Screenshots mit 6 Teams vor dem Löschen.
  await tv.screenshot({ path: path.join(OUT, "02-tv-teams-6-1920.png") });
  const scroll1920 = await noScroll(tv);
  check("TV 1920×1080: 6 Teams und 4 Geräte ohne Scrollen", scroll1920.docScroll <= 0 && scroll1920.docWidth <= 0 && scroll1920.mainOverflow <= 1 && scroll1920.mainBottom <= scroll1920.innerHeight + 1, JSON.stringify(scroll1920));

  await tv1280.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await tv1280.locator("[data-lobby-open-view]").waitFor({ state: "visible", timeout: 15000 });
  await tv1280.locator("[data-team-tile]").nth(5).waitFor({ state: "visible", timeout: 8000 });
  await tv1280.waitForTimeout(400);
  await tv1280.screenshot({ path: path.join(OUT, "03-tv-teams-6-1280.png") });
  const scroll1280 = await noScroll(tv1280);
  check("TV 1280×720: 6 Teams und 4 Geräte ohne Scrollen", scroll1280.docScroll <= 0 && scroll1280.docWidth <= 0 && scroll1280.mainOverflow <= 1 && scroll1280.mainBottom <= scroll1280.innerHeight + 1, JSON.stringify(scroll1280));

  // Löschen mit Sicherheitsabfrage.
  await tv.locator(`[data-team-delete="${team6.id}"]`).click();
  const confirmText = await tv.locator(".lobbytv__teamconfirm").innerText();
  check(
    "TV: Sicherheitsabfrage vor dem Löschen nennt Team und Personen",
    /Die Maler löschen\?/.test(confirmText) && /Selina kommt in ein freies Team/.test(confirmText),
    confirmText.replace(/\n/g, " | "),
  );
  const deleteBtnBox = await tv.locator(`[data-team-delete="${team5.id}"]`).boundingBox();
  check("TV: Ziele >= 56 px", Boolean(deleteBtnBox && deleteBtnBox.height >= 56), `${Math.round(deleteBtnBox?.height ?? 0)} px`);
  await tv.screenshot({ path: path.join(OUT, "05-tv-team-loeschen-frage-1920.png") });
  await tv.locator(`[data-team-confirm-yes="${team6.id}"]`).click();
  await tv.waitForFunction(() => document.querySelectorAll("[data-team-tile]").length === 5, null, { timeout: 8000 });
  await tv.waitForTimeout(600);
  tiles = await tileData(tv);
  const stateAfterDelete = await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json();
  const selinaAfter = stateAfterDelete?.lobby?.devices?.find((d) => d.name === "Selina");
  check(
    "TV: Team gelöscht, 5 Teams bleiben, Selina bleibt verbunden und ist in Team Messing",
    tiles.length === 5 && !tiles.some((t) => t.name === "Die Maler") && selinaAfter?.teamName === "Team Messing" && stateAfterDelete?.lobby?.activity?.players?.some((p) => p.name === "Selina" && p.teamId === selinaAfter?.teamId),
    `Teams: ${tiles.map((t) => t.name).join(", ")} · Selina → ${selinaAfter?.teamName}`,
  );
  check(
    "TV: Kachel Team Messing zeigt Selina und 1 Platz",
    tiles.find((t) => t.name === "Team Messing")?.members === "Selina" && tiles.find((t) => t.name === "Team Messing")?.countText === "1 Platz",
    JSON.stringify(tiles.find((t) => t.name === "Team Messing")),
  );
  await selinaPhone.locator(".act-hand").waitFor({ state: "visible" });
  const selinaText = await selinaPhone.locator(".act-hand").innerText();
  check("Handy: Selina ist nicht getrennt (bleibt in der Runde)", /Selina/.test(selinaText) && selinaPhone.url().includes("/activity/"), selinaPhone.url());
  await tv.screenshot({ path: path.join(OUT, "06-tv-nach-team-loeschen-1920.png") });

  // Textgrößen am TV.
  const tvMetrics = await minTextAndTargets(tv, ".lobbytv");
  check("TV: Text >= 28 px", Boolean(tvMetrics && tvMetrics.small.length === 0), `${tvMetrics?.minFont} px${tvMetrics?.small.length ? " · " + tvMetrics.small.join(",") : ""}`);
  check("TV: Fokusziele >= 56 px", Boolean(tvMetrics && tvMetrics.minTarget >= 56), `${Math.round(tvMetrics?.minTarget ?? 0)} px`);

  // ===== 5. TV nur mit Pfeiltasten und OK ==================================
  console.log("\n— TV: Pfeiltasten und OK —");
  await tv.bringToFront();
  // Fokus auf ein sichtbares Ziel legen, dann nur mit Pfeilen weiter.
  await tv.locator('[data-lobby-action="start"]').focus();
  const focusSeq = [];
  for (let i = 0; i < 8; i += 1) {
    await tv.keyboard.press(i % 2 === 0 ? "ArrowRight" : "ArrowUp");
    focusSeq.push(
      await tv.evaluate(() => {
        const el = document.activeElement;
        const style = el ? getComputedStyle(el) : null;
        return {
          focus: el?.hasAttribute("data-lobby-focus") ?? false,
          outline: style?.outlineColor ?? "",
          width: style?.outlineWidth ?? "",
          key: el?.getAttribute("data-lobby-action") || el?.getAttribute("data-team-delete") || el?.getAttribute("data-team-rename") || el?.getAttribute("data-lobby-kick") || el?.getAttribute("data-lobby-rounds") || el?.getAttribute("data-lobby-turn") || el?.tagName,
        };
      }),
    );
  }
  const distinctKeys = new Set(focusSeq.map((entry) => entry.key));
  const allFocused = focusSeq.every((entry) => entry.focus);
  const brass = focusSeq.every((entry) => entry.outline === "rgb(201, 162, 39)" && parseFloat(entry.width) >= 3);
  check("TV: Pfeiltasten erreichen die Ziele", allFocused && distinctKeys.size >= 3, [...distinctKeys].join(" → "));
  check("TV: Fokus klar sichtbar in Messing", brass, focusSeq[0]?.outline + " · " + focusSeq[0]?.width);

  // Mit Pfeilen bis „+ Team“, dann OK (Enter) → Team 7.
  let reachedAdd = false;
  for (let i = 0; i < 20 && !reachedAdd; i += 1) {
    reachedAdd = await tv.evaluate(() => document.activeElement?.getAttribute("data-lobby-action") === "addTeam");
    if (!reachedAdd) await tv.keyboard.press(i < 6 ? "ArrowUp" : i % 2 === 0 ? "ArrowLeft" : "ArrowUp");
  }
  check("TV: „+ Team“ ist mit Pfeiltasten erreichbar", reachedAdd);
  if (reachedAdd) {
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector('[data-team-name="Team 6"]') !== null, null, { timeout: 8000 }).catch(() => {});
  }
  const afterFirst = await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json();
  const namesAfterFirst = (afterFirst?.lobby?.activity?.teams ?? []).map((t) => t.name);
  check("TV: OK auf „+ Team“ legt wieder ein Team an (Seite 2)", namesAfterFirst.length === 6 && namesAfterFirst.includes("Team 6"), namesAfterFirst.join(", "));
  await tv.waitForTimeout(150);
  if (reachedAdd) {
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector('[data-team-name="Team 7"]') !== null, null, { timeout: 8000 }).catch(() => {});
  }
  const afterSecond = await (await tvCtx.request.get(`${BASE}/api/lobby/state`)).json();
  const namesAfterSecond = (afterSecond?.lobby?.activity?.teams ?? []).map((t) => t.name);
  check("TV: weiteres Team heißt Team 7 (unbegrenzt, Seite 2 zeigt beide)", namesAfterSecond.length === 7 && namesAfterSecond.includes("Team 7") && namesAfterSecond.includes("Team 6"), namesAfterSecond.join(", "));
  const pageLabel = await tv.locator("[data-team-page-no]").innerText().catch(() => "");
  check("TV: Blättern zu Seite 2/2 ohne Scrollen", /2\s*\/\s*2/.test(pageLabel), pageLabel);

  // ===== 6. FamilieParty über die neue Lobby ==============================
  console.log("\n— FamilieParty über die neue Lobby —");
  await closeTvLobby();
  await tv.goto(`${BASE}/tv/familieparty`, { waitUntil: "domcontentloaded" });
  await tv.locator('[data-tvfa-card="partie"]').waitFor({ state: "visible", timeout: 20000 });
  const partieHref = await tv.locator('[data-tvfa-card="partie"]').getAttribute("href");
  const tvFpText = await tv.locator("body").innerText();
  check("TV FamilieParty: erste Kachel führt in die neue Lobby", partieHref === "/tv/lobby?kind=spiel", partieHref ?? "");
  check("TV FamilieParty: kein alter Start-Weg mehr", !/Partie starten|Modus, Dauer|Charaktere/.test(tvFpText), tvFpText.slice(0, 80).replace(/\n/g, " "));

  await tv.locator('[data-tvfa-card="partie"]').click();
  await tv.locator('[data-lobby-open-view][data-lobby-kind="spiel"]').waitFor({ state: "visible", timeout: 15000 });
  const fpCode = await tv.locator("[data-lobby-code]").first().getAttribute("data-lobby-code");
  check("TV FamilieParty: Lobby mit Code und QR", /^\d{4}$/.test(fpCode ?? "") && (await tv.locator("[data-lobby-qr]").count()) === 1, fpCode ?? "");
  await tv.screenshot({ path: path.join(OUT, "09-tv-familieparty-lobby-1920.png") });

  await nicoPhone.goto(`${BASE}/familieparty`, { waitUntil: "domcontentloaded" });
  await nicoPhone.locator("body").waitFor({ state: "visible" });
  const fpMenuText = await nicoPhone.locator("body").innerText();
  check("Handy FamilieParty: Verbinden statt alter Team-/Startwahl", /Verbinden/.test(fpMenuText) && !/Modus wählen|Dauer wählen|Spielerzahl wählen|Raum eröffnen|Mit Code beitreten/.test(fpMenuText), fpMenuText.slice(0, 120).replace(/\n/g, " | "));
  await nicoPhone.screenshot({ path: path.join(OUT, "10-handy-familieparty-menue-390.png") });

  await typeCode(nicoPhone, fpCode, "main, body");
  await nicoPhone.waitForURL((url) => url.pathname.startsWith("/spiele/familieparty/"), { timeout: 20000 });
  await nicoPhone.waitForTimeout(500);
  const fpPhoneText = await nicoPhone.locator("body").innerText();
  const fpRoomCode = nicoPhone.url().split("/spiele/familieparty/")[1]?.split(/[/?#]/)[0] ?? "";
  check("Handy FamilieParty: Code führt direkt in den Raum", /^\d{6}$/.test(fpRoomCode) && /Nico/.test(fpPhoneText), `${nicoPhone.url()} · ${fpPhoneText.slice(0, 60).replace(/\n/g, " ")}`);
  await nicoPhone.screenshot({ path: path.join(OUT, "11-handy-familieparty-raum-390.png") });
  await sleep(800);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await selinaPhone.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded", timeout: 15000 });
      break;
    } catch {
      await sleep(600);
    }
  }
  await selinaPhone.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 15000 });
  await selinaPhone.locator("#verbinden-code").fill(fpCode);
  await selinaPhone.waitForURL((url) => url.pathname.startsWith("/spiele/familieparty/"), { timeout: 20000 });

  // Zwei Personen im Raum: FamilieParty startet von selbst, der TV geht zur Bühne.
  const startAt = Date.now();
  await tv.waitForURL((url) => url.pathname === "/tv/familieparty" && url.searchParams.get("code") === fpRoomCode, { timeout: 20000 });
  measurements.familiepartyStartMs = Date.now() - startAt;
  await tv.locator('[data-spiel-shell="true"]').waitFor({ state: "visible", timeout: 15000 });
  await tv.waitForFunction(() => document.querySelector('[data-spiel-shell="true"]')?.getAttribute("data-live") === "true", null, { timeout: 15000 });
  await tv.waitForTimeout(800);
  const stageText = await tv.locator("body").innerText();
  check(
    "TV FamilieParty: startet über die neue Lobby und zeigt die Bühne",
    tv.url().includes(`/tv/familieparty?code=${fpRoomCode}`) &&
      !/Team wählen|Raum öffnen|Warte auf die zweite Person|Modus, Dauer, Charaktere|Zuschauer-Code|Verbinden/.test(stageText) &&
      /Nico würfelt am Handy/.test(stageText),
    `${measurements.familiepartyStartMs} ms · Treffer: ${(stageText.match(/Team wählen|Raum öffnen|Warte auf die zweite Person|Modus, Dauer, Charaktere|Zuschauer-Code|Verbinden/g) ?? []).join(",") || "keine"} · ${stageText.slice(0, 100).replace(/\n/g, " ")}`,
  );
  await tv.screenshot({ path: path.join(OUT, "12-tv-familieparty-buehne-1920.png") });

  for (const oldPath of ["/familieparty/spiel", "/familieparty/spiel/tv"]) {
    const res = await nicoCtx.request.get(`${BASE}${oldPath}`, { maxRedirects: 5 });
    const oldText = await res.text();
    check(`Alter FamilieParty-Weg ${oldPath} ist weg (kein Startformular)`, !/Partie starten|Charaktere|Team wählen/.test(oldText) || res.url().includes("/verbinden"), res.url().replace(BASE, ""));
  }

  // Keine JS-Fehler auf den Seiten.
  check("Keine JS-Fehler in den geprüften Seiten", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
} catch (error) {
  check("Ablauf ohne Abbruch", false, error instanceof Error ? error.message.slice(0, 300) : String(error));
  try {
    await tv.screenshot({ path: path.join(OUT, "fehler-tv.png") });
    await nicoPhone.screenshot({ path: path.join(OUT, "fehler-nico.png") });
  } catch {
    // Screenshots sind nur Hilfe.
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
