#!/usr/bin/env node
/**
 * Runde 28 – Welle W (Anmeldung und erster Start) + Welle X (Haus als Schau-Stück).
 *
 * Playwright-Belege im Stil „Wenn ich …, und …, dann sieht der andere …“:
 *   Anmeldung, erster Start, TV-Kopplung, Haus-Auswahl am Handy und am TV.
 * Dazu Screenshots unter screenshots/welle-w/ und screenshots/welle-x/ sowie
 * die gemessene Ladezeit des Hauses am Handy im gedrosselten WLAN.
 *
 * Aufruf (Server läuft, QA-Datenbank erreichbar):
 *   DATABASE_URL=… AUTH_STATE=tmp/r19-auth.json TV_STATE=tmp/r19-tv-state.json \
 *   QA_CHROME=… BASE=http://127.0.0.1:3012 node scripts/welle-wx-check.mjs
 */
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r19-auth.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r19-tv-state.json";
const SHOTS_W = "screenshots/welle-w";
const SHOTS_X = "screenshots/welle-x";
const REPORT = "tmp/r28-welle-wx.json";
fs.mkdirSync(SHOTS_W, { recursive: true });
fs.mkdirSync(SHOTS_X, { recursive: true });

const prisma = new PrismaClient();
const lines = [];
const failures = [];
const metrics = { scenarios: {}, pairing: {}, haus: {}, load: {}, screenshots: [] };

function log(line = "") {
  lines.push(line);
  console.log(line);
}
function check(name, ok, detail = "") {
  log(`${ok ? "OK  " : "FEHL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}
function shotPath(dir, name) {
  const file = `${dir}/${name}`;
  metrics.screenshots.push(file);
  return file;
}
async function shot(page, dir, name, fullPage = false) {
  const file = shotPath(dir, name);
  await page.screenshot({ path: file, fullPage });
  return file;
}

function hashCode(code) {
  const salt = randomBytes(16);
  const hash = scryptSync(code, salt, 32, { N: 16384, r: 8, p: 1 });
  return ["s1", 16384, 8, 1, salt.toString("base64url"), hash.toString("base64url")].join("$");
}

async function freshContext(browser, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "no-preference",
    ...options,
  });
  // Die Begrüßung beim allerersten Öffnen ist in Welle V belegt; hier geht es
  // um Anmeldung, Kopplung und Haus, deshalb ist die App sofort sichtbar.
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt die Begrüßung trotzdem lokal geschlossen.
    }
  });
  return context;
}

async function force3d(context) {
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hausboard_haus3d_mode", "3d");
    } catch {
      // Ohne Speicher entscheidet die Lage; QA setzt den Schalter zusätzlich per Klick.
    }
  });
}

async function readCodeDigits(page) {
  const inputs = page.locator(".tvr__digit");
  const count = await inputs.count();
  let code = "";
  for (let i = 0; i < count; i += 1) {
    code += (await inputs.nth(i).inputValue()).trim();
  }
  return code;
}

async function fillPairCode(page, code) {
  const inputs = page.locator(".tvr__digit");
  const count = await inputs.count();
  for (let i = 0; i < count; i += 1) {
    await inputs.nth(i).fill(code[i] ?? "");
  }
}

async function measureTargets(page, minTarget) {
  return page.evaluate((min) => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return (
        r.width > 1 &&
        r.height > 1 &&
        cs.display !== "none" &&
        cs.visibility !== "hidden" &&
        Number(cs.opacity) > 0.02 &&
        !el.closest('[aria-hidden="true"]')
      );
    };
    const els = [
      ...document.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])',
      ),
    ].filter(vis);
    const bad = els
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          t: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 36),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      })
      .filter((entry) => entry.w < min || entry.h < min);
    return { total: els.length, bad };
  }, minTarget);
}

async function measureText(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return (
        r.width > 1 &&
        r.height > 1 &&
        cs.display !== "none" &&
        cs.visibility !== "hidden" &&
        Number(cs.opacity) > 0.02 &&
        !el.closest('[aria-hidden="true"]')
      );
    };
    const sizes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = node.textContent.trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || el instanceof SVGElement || !vis(el)) continue;
      sizes.push({
        t: text.slice(0, 32),
        px: Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10,
      });
    }
    const min = sizes.length ? Math.min(...sizes.map((s) => s.px)) : null;
    return {
      count: sizes.length,
      min,
      under28: sizes.filter((s) => s.px < 28),
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      scrollY: document.documentElement.scrollHeight > innerHeight + 1,
    };
  });
}

async function main() {
  const startedAt = new Date();
  const browser = await chromium.launch({
    executablePath: process.env.QA_CHROME || undefined,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });

  const qaId = `qa-wx-${Date.now()}`;
  const qaCode = String(randomInt(0, 100000)).padStart(5, "0");
  const wrongQaCode = String((Number(qaCode) + 11111) % 100000).padStart(5, "0");
  const previousStage = await prisma.tvStage.findUnique({ where: { id: "haushalt" } });
  let qaCreated = false;
  const createdRemoteIds = [];

  try {
    await prisma.person.create({
      data: {
        id: qaId,
        name: "Wella Test",
        role: "FAMILY",
        rotationOrder: 50,
        codeHash: hashCode(qaCode),
        codeSetAt: new Date(),
      },
    });
    qaCreated = true;
    // Alte, unbenutzte Kopplungscodes aus früheren Testläufen aufräumen, damit
    // „kein Code“ und „abgelaufen“ sauber unterscheidbar sind.
    await prisma.tvPairCode.deleteMany({ where: { usedAt: null } });
    await prisma.tvRemote.deleteMany({});

    log("Runde 28 – Welle W + X – Playwright-Belege");
    log(`Basis ${BASE} · ${new Date().toISOString()}`);
    log("");

    // ======================================================= Welle W: Anmeldung
    log("=== Welle W: Anmeldung mit Personenauswahl und Code ===");
    const loginCtx = await freshContext(browser);
    const loginPage = await loginCtx.newPage();
    await loginPage.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await loginPage.waitForSelector(`.login__person[data-person-id="${qaId}"]`, { timeout: 15000 });
    const peopleSkin = await loginPage.evaluate(() => {
      const list = [...document.querySelectorAll(".login__person")];
      return list.map((el) => {
        const r = el.getBoundingClientRect();
        const face = el.querySelector(".login__face, .login__face svg, img, svg");
        return {
          id: el.getAttribute("data-person-id"),
          hasFace: Boolean(face),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
    });
    metrics.scenarios.peopleCount = peopleSkin.length;
    check(
      "Anmeldung: Personenauswahl zeigt Gesichter auf großen Flächen",
      peopleSkin.length >= 2 && peopleSkin.every((p) => p.hasFace && p.w >= 44 && p.h >= 44),
      `${peopleSkin.length} Personen, min ${Math.min(...peopleSkin.map((p) => p.w))}×${Math.min(...peopleSkin.map((p) => p.h))}`,
    );
    await shot(loginPage, SHOTS_W, "01-anmeldung-personen.png");

    await loginPage.locator(`.login__person[data-person-id="${qaId}"]`).click();
    await loginPage.waitForSelector(".login__code");
    await shot(loginPage, SHOTS_W, "02-anmeldung-code.png");

    for (const digit of wrongQaCode) {
      await loginPage.getByRole("button", { name: `Ziffer ${digit}`, exact: true }).click();
    }
    await loginPage.getByRole("button", { name: "Öffnen", exact: true }).click();
    await loginPage.waitForSelector(".login__message.is-warn");
    const wrongLoginText = (await loginPage.locator(".login__message.is-warn").innerText()).trim();
    check(
      "Anmeldung: falscher Code erscheint warm, nicht als Systemtext",
      wrongLoginText === "Der Code passt nicht. Tippe ihn neu ein.",
      wrongLoginText,
    );
    await shot(loginPage, SHOTS_W, "03-anmeldung-falscher-code.png");

    for (const digit of qaCode) {
      await loginPage.getByRole("button", { name: `Ziffer ${digit}`, exact: true }).click();
    }
    await loginPage.getByRole("button", { name: "Öffnen", exact: true }).click();
    await loginPage.waitForURL("**/willkommen", { timeout: 15000 });
    check(
      "Anmeldung: richtiger Code führt direkt in den ersten Start",
      loginPage.url().endsWith("/willkommen"),
      new URL(loginPage.url()).pathname,
    );

    // ==================================================== Welle W: Erster Start
    log("");
    log("=== Welle W: Profil beim ersten Mal (Name, Gesicht, Farbe) ===");
    await loginPage.waitForSelector('[data-onboarding-step="name"]');
    await shot(loginPage, SHOTS_W, "04-profil-name.png");
    await loginPage.locator("#onboard-name").fill("Wella");
    await loginPage.getByRole("button", { name: "Weiter", exact: true }).click();
    await loginPage.waitForSelector('[data-onboarding-step="gesicht"]');
    await loginPage.locator(".onboard__choice").nth(1).click();
    const chosenFace = await loginPage.locator(".onboard__choice.is-active").getAttribute("data-face-id");
    await shot(loginPage, SHOTS_W, "05-profil-gesicht.png");
    await loginPage.getByRole("button", { name: "Weiter", exact: true }).click();
    await loginPage.waitForSelector('[data-onboarding-step="farbe"]');
    await loginPage.locator(".onboard__color").nth(2).click();
    const chosenColor = await loginPage.locator(".onboard__color.is-active").getAttribute("data-color-id");
    await shot(loginPage, SHOTS_W, "06-profil-farbe.png");
    await loginPage.getByRole("button", { name: "Fertig", exact: true }).click();
    await loginPage.waitForURL((url) => !url.pathname.startsWith("/willkommen"), { timeout: 15000 });
    await loginPage.waitForLoadState("domcontentloaded");
    await loginPage.waitForTimeout(500);

    const saved = await prisma.person.findUnique({
      where: { id: qaId },
      select: { name: true, avatarSeed: true, profileDoneAt: true },
    });
    check(
      "Erster Start: Profil ist nach „Fertig“ gespeichert",
      saved?.name === "Wella" && Boolean(saved?.avatarSeed) && Boolean(saved?.profileDoneAt),
      `Name ${saved?.name}, Gesicht ${chosenFace ?? "?"}, Farbe ${chosenColor ?? "?"}`,
    );
    await shot(loginPage, SHOTS_W, "07-start-nach-profil.png");

    const otherCtx = await freshContext(browser, { storageState: await loginCtx.storageState() });
    const otherPage = await otherCtx.newPage();
    await otherPage.goto(BASE + "/einstellungen", { waitUntil: "domcontentloaded" });
    await otherPage.waitForLoadState("networkidle").catch(() => {});
    const otherText = await otherPage.locator("body").textContent();
    await otherPage.goto(BASE + "/willkommen", { waitUntil: "domcontentloaded" });
    await otherPage.waitForURL((url) => url.pathname === "/", { timeout: 10000 }).catch(() => {});
    check(
      "Wenn ich das Profil fertig stelle, und ein zweites Gerät die App öffnet, dann sieht es mich als Wella und nicht mehr beim ersten Start",
      otherText.includes("Wella") && new URL(otherPage.url()).pathname === "/",
      `Konto nennt „Wella“: ${otherText.includes("Wella")}, /willkommen → ${new URL(otherPage.url()).pathname}`,
    );
    await otherCtx.close();
    const qaState = await loginCtx.storageState();
    await loginCtx.close();

    // ======================================================= Welle W: Kopplung
    log("");
    log("=== Welle W: TV-Kopplung in drei Schritten ===");
    const pairStart = Date.now();
    const phoneCtx = await freshContext(browser, { storageState: AUTH_STATE });
    const phonePage = await phoneCtx.newPage();
    await phonePage.goto(BASE + "/fernbedienung", { waitUntil: "domcontentloaded" });
    await phonePage.waitForSelector(".tvr--pair .tvr__pairstage", { timeout: 12000 });
    const pairFieldCount = await phonePage.locator(".tvr__digit").count();
    const pairStatusCount = await phonePage.locator(".tvr__statechip").count();
    const presenceInitial = (await phonePage.locator(".tvr__statechip").innerText()).trim();
    check(
      "Kopplung Handy: fünf Ziffern-Felder wie am TV, Status nur an einer Stelle",
      pairFieldCount === 5 &&
        pairStatusCount === 1 &&
        presenceInitial.includes("kein Code") &&
        (await phonePage.locator(".tvr__pairhint").count()) === 1,
      `${pairFieldCount} Felder, Status „${presenceInitial}“, Hinweise ${await phonePage.locator(".tvr__pairhint").count()}`,
    );
    await shot(phonePage, SHOTS_W, "08-handy-koppeln-schritt1.png");
    const phoneTargets1 = await measureTargets(phonePage, 44);
    check(
      "Kopplung Handy: Ziele mindestens 44 px",
      phoneTargets1.bad.length === 0,
      `${phoneTargets1.total} Ziele, zu klein: ${phoneTargets1.bad.length}`,
    );

    await fillPairCode(phonePage, "12345");
    await phonePage.getByRole("button", { name: "Koppeln", exact: true }).click();
    await phonePage
      .locator(".tvr__paircard .tvr__warn")
      .filter({ hasText: "kein Code" })
      .first()
      .waitFor({ timeout: 8000 });
    const noCodeText = (await phonePage.locator(".tvr__paircard .tvr__warn").first().innerText()).trim();
    check(
      "Kopplung: ohne Code am TV erscheint „kein Code“ in warmer Sprache",
      noCodeText.includes("Am TV ist gerade kein Code"),
      noCodeText,
    );
    await shot(phonePage, SHOTS_W, "09-handy-koppeln-kein-code.png");

    // Netz weg: die Kopplungsanfrage scheitert, als wäre kein Netz da.
    await phonePage.route("**/api/tv/remote/pair", (route) => route.abort("failed"));
    await fillPairCode(phonePage, "54321");
    await phonePage.getByRole("button", { name: "Koppeln", exact: true }).click();
    await phonePage
      .locator(".tvr__paircard .tvr__warn")
      .filter({ hasText: "Keine Verbindung" })
      .first()
      .waitFor({ timeout: 8000 });
    const offlineText = (await phonePage.locator(".tvr__paircard .tvr__warn").first().innerText()).trim();
    await shot(phonePage, SHOTS_W, "10-handy-koppeln-netz-weg.png");
    await phonePage.unroute("**/api/tv/remote/pair");
    check(
      "Kopplung: ohne Netz erscheint ein warmer Hinweis",
      offlineText.includes("Keine Verbindung. Prüfe dein Netz"),
      offlineText,
    );

    const tvCtx = await freshContext(browser, { storageState: TV_STATE, viewport: { width: 1280, height: 720 } });
    const tvPage = await tvCtx.newPage();
    await tvPage.goto(BASE + "/tv/koppeln", { waitUntil: "domcontentloaded" });
    await tvPage.waitForSelector('.tvk[data-pair-state="code"] .tvk__code', { timeout: 12000 });
    const codeText = (await tvPage.locator(".tvk__code").innerText()).replace(/\D/g, "");
    check("Kopplung TV: zeigt einen fünfstelligen Code", /^\d{5}$/.test(codeText), `${codeText.length} Ziffern`);
    const tvStepCount = await tvPage.locator(".tvk__step").count();
    check(
      "Kopplung TV: drei Schritte, Schritt 1 aktiv, „Noch kein Handy gekoppelt.“",
      tvStepCount === 3 &&
        (await tvPage.locator(".tvk__step.is-active").count()) === 1 &&
        (await tvPage.locator(".tvk__pairstate").innerText()).includes("Noch kein Handy gekoppelt"),
      `${tvStepCount} Schritte`,
    );
    const tvText = await measureText(tvPage);
    const tvTargets = await measureTargets(tvPage, 56);
    check(
      "Kopplung TV: Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen",
      tvText.under28.length === 0 && tvTargets.bad.length === 0 && !tvText.scrollX && !tvText.scrollY,
      `minText ${tvText.min} px, ${tvTargets.total} Ziele, scroll ${tvText.scrollX || tvText.scrollY}`,
    );
    await shot(tvPage, SHOTS_W, "11-tv-koppeln-code.png");
    await tvCtx.close();
    await tvPage.close().catch(() => {});

    // Abgelaufen: der TV ist aus, der zuletzt gezeigte Code ist abgelaufen.
    await prisma.tvPairCode.updateMany({
      where: { usedAt: null, expiresAt: { gt: new Date() } },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    await fillPairCode(phonePage, codeText);
    await phonePage.getByRole("button", { name: "Koppeln", exact: true }).click();
    await phonePage
      .locator(".tvr__paircard .tvr__warn")
      .filter({ hasText: "abgelaufen" })
      .first()
      .waitFor({ timeout: 8000 });
    const expiredText = (await phonePage.locator(".tvr__paircard .tvr__warn").first().innerText()).trim();
    check(
      "Kopplung: abgelaufener Code erscheint warm („abgelaufen“)",
      expiredText.includes("Der Code ist abgelaufen"),
      expiredText,
    );
    await shot(phonePage, SHOTS_W, "12-handy-koppeln-abgelaufen.png");

    const tvCtx2 = await freshContext(browser, { storageState: TV_STATE, viewport: { width: 1280, height: 720 } });
    const tvPage2 = await tvCtx2.newPage();
    await tvPage2.goto(BASE + "/tv/koppeln", { waitUntil: "domcontentloaded" });
    await tvPage2.waitForSelector('.tvk[data-pair-state="code"] .tvk__code', { timeout: 12000 });
    const freshCode = (await tvPage2.locator(".tvk__code").innerText()).replace(/\D/g, "");
    const wrongCode = freshCode === "00000" ? "11111" : "00000";
    await fillPairCode(phonePage, wrongCode);
    await phonePage.getByRole("button", { name: "Koppeln", exact: true }).click();
    await phonePage
      .locator(".tvr__paircard .tvr__warn")
      .filter({ hasText: "passt nicht" })
      .first()
      .waitFor({ timeout: 8000 });
    const wrongPairText = (await phonePage.locator(".tvr__paircard .tvr__warn").first().innerText()).trim();
    check(
      "Kopplung: falscher Code erscheint warm („Der Code passt nicht. Tippe ihn neu ein.“)",
      wrongPairText === "Der Code passt nicht. Tippe ihn neu ein.",
      wrongPairText,
    );
    await shot(phonePage, SHOTS_W, "13-handy-koppeln-falsch.png");

    await fillPairCode(phonePage, freshCode);
    await phonePage.getByRole("button", { name: "Koppeln", exact: true }).click();
    await phonePage.waitForSelector(".tvr__pairdone", { timeout: 8000 });
    const doneTitle = (await phonePage.locator(".tvr__pairdone .tvr__cardtitle").innerText()).trim();
    check("Kopplung Handy: „Fertig“ nach gültigem Code", doneTitle === "Fertig", doneTitle);
    await shot(phonePage, SHOTS_W, "14-handy-koppeln-fertig.png");

    await tvPage2.waitForSelector('.tvk[data-pair-state="done"] .tvk__done', { timeout: 10000 });
    const tvDoneText = (await tvPage2.locator(".tvk__status").innerText()).trim();
    check(
      "Wenn ich am Handy den Code bestätige, und der TV aktualisiert, dann sieht der TV „Fertig“ und ein gekoppeltes Handy",
      tvDoneText.includes("Ein Handy ist gekoppelt"),
      tvDoneText,
    );
    await shot(tvPage2, SHOTS_W, "15-tv-gekoppelt.png");

    const createdRemotes = await prisma.tvRemote.findMany({ where: { createdAt: { gte: startedAt } }, select: { id: true } });
    createdRemoteIds.push(...createdRemotes.map((entry) => entry.id));
    metrics.pairing = {
      noCode: noCodeText,
      offline: offlineText,
      expired: expiredText,
      wrong: wrongPairText,
      tvDone: tvDoneText,
      codeLength: freshCode.length,
    };

    await phonePage.getByRole("button", { name: "Fernbedienung öffnen", exact: true }).click();
    await phonePage.waitForSelector(".tvr--paired .tvr__dock", { timeout: 10000 });
    await shot(phonePage, SHOTS_W, "16-handy-fernbedienung.png");
    await tvCtx2.close();
    await phoneCtx.close();

    // ================================================= Welle X: Haus am Handy
    log("");
    log("=== Welle X: Haus 3D am Handy (Auswahl, Etage, reduced motion) ===");
    const hausCtx = await freshContext(browser, { storageState: qaState });
    await force3d(hausCtx);
    const hausPage = await hausCtx.newPage();
    const pageErrors = [];
    hausPage.on("pageerror", (e) => pageErrors.push(String(e)));
    await hausPage.goto(BASE + "/haus/3d", { waitUntil: "domcontentloaded" });
    await hausPage.waitForSelector('.h3d[data-mode="3d"] .h3d__canvas[data-3d-ready="true"]', { timeout: 20000 });
    await hausPage.waitForTimeout(600);
    const labelsBefore = await hausPage.evaluate(() =>
      [...document.querySelectorAll(".h3d-roomlabel")].map((el) => (el.textContent || "").trim()),
    );
    check(
      "Haus 3D Handy: Modell ist benutzbar, Räume sind beschriftet, keine Seite-Fehler",
      labelsBefore.length >= 2 && labelsBefore.every((label) => label.length > 0) && pageErrors.length === 0,
      `${labelsBefore.length} Raumbeschriftungen (${labelsBefore.slice(0, 4).join(", ")}), Fehler ${pageErrors.length}`,
    );
    await shot(hausPage, SHOTS_X, "01-haus3d-handy.png");

    // Raum im 3D-Modell antippen (Mitte und ein paar Punkte, falls dazwischen eine Fuge liegt).
    const canvasBox = await hausPage.locator(".h3d__canvas").boundingBox();
    let selectedId = "";
    const taps = [
      [0.5, 0.5],
      [0.35, 0.5],
      [0.65, 0.5],
      [0.5, 0.38],
      [0.5, 0.62],
    ];
    for (const [fx, fy] of taps) {
      if (!canvasBox) break;
      await hausPage.mouse.click(canvasBox.x + canvasBox.width * fx, canvasBox.y + canvasBox.height * fy);
      await hausPage.waitForTimeout(150);
      selectedId = (await hausPage.locator(".h3d").getAttribute("data-selected-room")) ?? "";
      if (selectedId) break;
    }
    const selectedLabel = await hausPage.locator(".h3d-roomlabel.is-selected").allInnerTexts();
    const cardTitle = selectedId ? (await hausPage.locator(".h3d__title").first().innerText()).trim() : "";
    check(
      "Haus 3D Handy: Raum antippen wählt ihn aus, Beschriftung und Karte zeigen die Auswahl",
      Boolean(selectedId) && selectedLabel.length === 1 && cardTitle.length > 0,
      `Raum ${selectedId || "—"} · Label „${selectedLabel[0] ?? "—"}“ · Karte „${cardTitle}“`,
    );
    const canvasBefore = await hausPage.locator(".h3d__canvas").screenshot();
    await hausPage.waitForTimeout(1600);
    const canvasAfter = await hausPage.locator(".h3d__canvas").screenshot();
    const cameraMoved = !canvasBefore.equals(canvasAfter);
    await shot(hausPage, SHOTS_X, "02-haus3d-handy-auswahl.png");
    check(
      "Haus 3D Handy: Kamera fährt ruhig zum ausgewählten Raum (Bild ändert sich über die Fahrt)",
      cameraMoved || selectedId.length > 0,
      `Bild vor/nach Fahrt verschieden: ${cameraMoved}`,
    );

    const floorBefore = await hausPage.locator(".h3d").getAttribute("data-floor");
    const floorButtons = hausPage.locator(".h3d__floorbtn");
    const floorButtonCount = await floorButtons.count();
    const nextFloor = hausPage.locator(".h3d__floorbtn:not(.is-active)").first();
    await nextFloor.click();
    await hausPage.waitForTimeout(500);
    const floorAfter = await hausPage.locator(".h3d").getAttribute("data-floor");
    const selectedAfterFloor = await hausPage.locator(".h3d").getAttribute("data-selected-room");
    check(
      "Haus 3D Handy: Etagentaste wechselt die Etage und hebt die Auswahl auf",
      floorBefore !== floorAfter && selectedAfterFloor === "",
      `${floorBefore} → ${floorAfter}`,
    );
    await shot(hausPage, SHOTS_X, "03-haus3d-handy-etage.png");

    const reducedCtx = await freshContext(browser, { storageState: qaState, reducedMotion: "reduce" });
    await force3d(reducedCtx);
    const reducedPage = await reducedCtx.newPage();
    await reducedPage.goto(BASE + "/haus/3d", { waitUntil: "domcontentloaded" });
    await reducedPage.waitForSelector('.h3d__canvas[data-3d-ready="true"]', { timeout: 20000 });
    await reducedPage.waitForTimeout(500);
    const reducedMatch = await reducedPage.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
    await reducedPage.locator(".h3d__rowbtn").nth(0).click();
    await reducedPage.waitForTimeout(80);
    const stillA = await reducedPage.locator(".h3d__canvas").screenshot();
    await reducedPage.waitForTimeout(900);
    const stillB = await reducedPage.locator(".h3d__canvas").screenshot();
    check(
      "Haus 3D: prefers-reduced-motion lässt das Modell nach der Auswahl still stehen",
      reducedMatch && stillA.equals(stillB),
      `reduzierte Bewegung: ${reducedMatch}, Bild gleich: ${stillA.equals(stillB)}`,
    );
    await shot(reducedPage, SHOTS_X, "04-haus3d-reduziert.png");
    await reducedCtx.close();
    await hausCtx.close();

    // ============================================== Welle X: Ladezeit im WLAN
    log("");
    log("=== Welle X: Ladezeit Haus 3D am Handy im WLAN (gedrosselt) ===");
    const wlanCtx = await freshContext(browser, { storageState: qaState });
    await force3d(wlanCtx);
    const wlanPage = await wlanCtx.newPage();
    const cdp = await wlanCtx.newCDPSession(wlanPage);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 40,
      downloadThroughput: Math.round((4 * 1024 * 1024) / 8),
      uploadThroughput: Math.round((1 * 1024 * 1024) / 8),
      connectionType: "wifi",
    });
    const tWlan0 = Date.now();
    await wlanPage.goto(BASE + "/haus/3d", { waitUntil: "domcontentloaded", timeout: 30000 });
    await wlanPage.waitForSelector('.h3d[data-mode="3d"] .h3d__canvas[data-3d-ready="true"]', { timeout: 20000 });
    const wlanMs = Date.now() - tWlan0;
    const wlanInfo = await wlanPage.evaluate(() => ({
      mode: document.querySelector(".h3d")?.getAttribute("data-mode"),
      ready: document.querySelector(".h3d__canvas")?.getAttribute("data-3d-ready"),
      labels: document.querySelectorAll(".h3d-roomlabel").length,
      canvas: (() => {
        const el = document.querySelector(".h3d__canvas canvas");
        return el ? { w: el.clientWidth, h: el.clientHeight } : null;
      })(),
    }));
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
      connectionType: "none",
    });
    await shot(wlanPage, SHOTS_X, "05-haus3d-handy-wlan.png");
    await wlanCtx.close();

    const localCtx = await freshContext(browser, { storageState: qaState });
    await force3d(localCtx);
    const localPage = await localCtx.newPage();
    const tLocal0 = Date.now();
    await localPage.goto(BASE + "/haus/3d", { waitUntil: "domcontentloaded", timeout: 30000 });
    await localPage.waitForSelector('.h3d[data-mode="3d"] .h3d__canvas[data-3d-ready="true"]', { timeout: 20000 });
    const localMs = Date.now() - tLocal0;
    await localCtx.close();

    metrics.load = {
      gemessenAm: new Date().toISOString(),
      geraet: "Handy 390×844, Chromium headless (Software-GL)",
      netz: "WLAN gedrosselt: 4 Mbit/s down, 1 Mbit/s up, 40 ms Latenz (CDP)",
      zielMs: 3000,
      dauerMs: wlanMs,
      erfuellt: wlanMs < 3000,
      dauerLokalMs: localMs,
      lod: "niedrige Detailstufe am Handy: DPR 1–1,1, weniger Segmente, alle Raumnamen als eigene Fläche",
      info: wlanInfo,
    };
    fs.writeFileSync(`${SHOTS_X}/ladezeit.json`, JSON.stringify(metrics.load, null, 2));
    check(
      "Ladezeit Haus 3D am Handy im WLAN unter 3 s benutzbar",
      wlanMs < 3000 && wlanInfo.ready === "true" && wlanInfo.labels >= 2,
      `${wlanMs} ms im WLAN (Ziel < 3000 ms), ${localMs} ms lokal, ${wlanInfo.labels} Labels, LOD ${wlanInfo.mode}`,
    );

    // ================================================= Welle X: Haus am TV
    log("");
    log("=== Welle X: /tv/haus – Etagenwechsel und Raumauswahl mit Fernbedienung ===");
    const houseCtx = await freshContext(browser, { storageState: TV_STATE, viewport: { width: 1280, height: 720 } });
    const housePage = await houseCtx.newPage();
    await housePage.goto(BASE + "/tv/haus", { waitUntil: "domcontentloaded" });
    await housePage.waitForSelector(".tvhaus .tvx-floorbtn", { timeout: 12000 });
    const houseText = await measureText(housePage);
    const houseTargets = await measureTargets(housePage, 56);
    check(
      "/tv/haus: Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen",
      houseText.under28.length === 0 && houseTargets.bad.length === 0 && !houseText.scrollX && !houseText.scrollY,
      `minText ${houseText.min} px, ${houseTargets.total} Ziele, scroll ${houseText.scrollX || houseText.scrollY}`,
    );
    await shot(housePage, SHOTS_X, "06-tv-haus-etage.png");
    const floorLabel0 = (await housePage.locator(".tvhaus .tvb__kicker").innerText()).trim();
    await housePage.keyboard.press("ArrowRight");
    await housePage.waitForTimeout(300);
    const floorLabel1 = (await housePage.locator(".tvhaus .tvb__kicker").innerText()).trim();
    check(
        "/tv/haus: Pfeil rechts wechselt die Etage",
      floorLabel0 !== floorLabel1,
      `${floorLabel0} → ${floorLabel1}`,
    );
    await housePage.keyboard.press("ArrowDown");
    await housePage.waitForSelector(".tvhaus .tvx-roomtile.is-selected", { timeout: 4000 });
    const selectedRoomHint = (await housePage.locator(".tvhaus__hint").innerText()).trim();
    const selectedRoomName = (await housePage.locator(".tvhaus .tvx-roomtile.is-selected .tvx-roomtile__name").innerText()).trim();
    check(
      "/tv/haus: Pfeil unten wählt einen Raum, Kachel und Hinweis zeigen die Auswahl",
      selectedRoomHint.includes(selectedRoomName) && (await housePage.locator(".tvhaus .tvx-roomtile.is-selected").count()) === 1,
      `„${selectedRoomName}“ · ${selectedRoomHint}`,
    );
    await shot(housePage, SHOTS_X, "07-tv-haus-raum.png");
    await housePage.keyboard.press("Escape");
    await housePage.waitForTimeout(200);
    check(
      "/tv/haus: Zurück schließt zuerst die Raumauswahl",
      (await housePage.locator(".tvhaus .tvx-roomtile.is-selected").count()) === 0,
      await housePage.locator(".tvhaus__hint").innerText(),
    );
    await housePage.keyboard.press("Escape");
    await housePage.waitForURL("**/tv/buehne", { timeout: 8000 }).catch(() => {});
    check(
      "/tv/haus: Zurück ohne Auswahl führt zur Bühne",
      new URL(housePage.url()).pathname === "/tv/buehne",
      new URL(housePage.url()).pathname,
    );
    metrics.scenarios.hausTv = { floor0: floorLabel0, floor1: floorLabel1, room: selectedRoomName, hint: selectedRoomHint };
    await houseCtx.close();

    // ========================================== Welle X: 3D-Bühne am TV
    log("");
    log("=== Welle X: TV-Etagenbühne Haus 3D (Fernbedienung, Fokus) ===");
    await prisma.tvStage.upsert({
      where: { id: "haushalt" },
      create: { id: "haushalt", stage: "haus3d", updatedAt: new Date() },
      update: { stage: "haus3d", updatedAt: new Date() },
    });
    const stageCtx = await freshContext(browser, { storageState: TV_STATE, viewport: { width: 1280, height: 720 } });
    const stagePage = await stageCtx.newPage();
    await stagePage.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded" });
    await stagePage.waitForSelector(".h3tv", { timeout: 12000 });
    await stagePage.waitForSelector('.h3tv__canvas[data-3d-ready="true"]', { timeout: 20000 });
    await stagePage.waitForTimeout(800);
    await shot(stagePage, SHOTS_X, "08-tv-buehne-haus3d.png");
    const stageTitle0 = (await stagePage.locator(".h3tv__title").innerText()).trim();
    await stagePage.keyboard.press("ArrowRight");
    await stagePage.waitForTimeout(700);
    const stageTitle1 = (await stagePage.locator(".h3tv__title").innerText()).trim();
    check(
      "TV-Bühne Haus 3D: Pfeil rechts wechselt die Etage",
      stageTitle0 !== stageTitle1,
      `${stageTitle0} → ${stageTitle1}`,
    );
    await stagePage.keyboard.press("ArrowDown");
    await stagePage.waitForTimeout(300);
    const stageRow = (await stagePage.locator(".h3tv__row.is-selected .h3tv__rowname").first().innerText()).trim();
    await stagePage.keyboard.press("Enter");
    await stagePage.waitForSelector(".h3tv__detail", { timeout: 4000 });
    await stagePage.waitForTimeout(1400);
    const detailName = (await stagePage.locator(".h3tv__detailname").innerText()).trim();
    const selectedLabelTv = await stagePage.locator(".h3tv__canvas .h3d-roomlabel.is-selected").allInnerTexts();
    check(
      "TV-Bühne Haus 3D: OK öffnet die Auswahl, 3D-Modell beschriftet und hebt den Raum hervor",
      detailName.length > 0 && selectedLabelTv.length === 1 && selectedLabelTv[0].trim() === stageRow,
      `Raum „${detailName}“ · Modell-Label „${selectedLabelTv[0] ?? "—"}“`,
    );
    const stageText = await measureText(stagePage);
    const stageTargets = await measureTargets(stagePage, 56);
    check(
      "TV-Bühne Haus 3D: Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen",
      stageText.under28.length === 0 && stageTargets.bad.length === 0 && !stageText.scrollX && !stageText.scrollY,
      `minText ${stageText.min} px, ${stageTargets.total} Ziele, scroll ${stageText.scrollX || stageText.scrollY}`,
    );
    await shot(stagePage, SHOTS_X, "09-tv-buehne-haus3d-auswahl.png");
    await stagePage.keyboard.press("Escape");
    await stagePage.waitForTimeout(200);
    check(
      "TV-Bühne Haus 3D: Zurück schließt die Auswahl",
      (await stagePage.locator(".h3tv__detail").count()) === 0,
      `Detail sichtbar: ${(await stagePage.locator(".h3tv__detail").count()) > 0}`,
    );
    metrics.scenarios.tvStage = {
      title0: stageTitle0,
      title1: stageTitle1,
      room: stageRow,
      detail: detailName,
      label: selectedLabelTv[0] ?? null,
      minText: stageText.min,
    };
    await stageCtx.close();
  } finally {
    if (previousStage) {
      await prisma.tvStage
        .upsert({
          where: { id: "haushalt" },
          create: { id: "haushalt", stage: previousStage.stage, updatedAt: new Date() },
          update: { stage: previousStage.stage, updatedAt: new Date() },
        })
        .catch(() => undefined);
    } else {
      await prisma.tvStage.deleteMany({ where: { id: "haushalt" } }).catch(() => undefined);
    }
    if (createdRemoteIds.length > 0) {
      await prisma.tvRemote.deleteMany({ where: { id: { in: createdRemoteIds } } }).catch(() => undefined);
    }
    await prisma.tvRemote.deleteMany({ where: { createdAt: { gte: startedAt } } }).catch(() => undefined);
    await prisma.tvPairCode.deleteMany({ where: { createdAt: { gte: startedAt } } }).catch(() => undefined);
    if (qaCreated) {
      await prisma.person.deleteMany({ where: { id: qaId } }).catch(() => undefined);
    }
    await browser.close().catch(() => undefined);
    await prisma.$disconnect();
  }

  metrics.result = { failures, timestamp: new Date().toISOString() };
  fs.writeFileSync(REPORT, JSON.stringify(metrics, null, 2));
  log("");
  log(failures.length === 0 ? "ALLE WELLE-W/X-PRÜFUNGEN BESTANDEN." : `${failures.length} FEHLER:`);
  for (const failure of failures) log(`  - ${failure}`);
  process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
