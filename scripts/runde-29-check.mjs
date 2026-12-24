#!/usr/bin/env node
/**
 * Runde 29 – Der erste Eindruck am TV und die Fernbedienung.
 *
 * Playwright-Belege im Stil „Wenn ich …, und …, dann sieht der andere …“:
 *   TV-Gate (frischer Fernseher), Kopplungscode am TV, Anmelden am TV als
 *   zweiter Weg, Handy-Kopplung mit falschem/abgelaufenem Code, kein Code,
 *   Netz weg, gekoppelt und Zuhause. Dazu Screenshots unter
 *   screenshots/runde-29/ (TV 1920x1080, 1280x720 und Handy 390x844).
 *
 * Aufruf (Server läuft, QA-Datenbank erreichbar):
 *   DATABASE_URL=… AUTH_STATE=tmp/r19-auth.json \
 *   QA_CHROME=… BASE=http://127.0.0.1:3012 node scripts/runde-29-check.mjs
 */
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import fs from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r19-auth.json";
const SHOTS = "screenshots/runde-29";
const REPORT = "tmp/r29-check.json";
fs.mkdirSync(SHOTS, { recursive: true });

const prisma = new PrismaClient();
const failures = [];
const lines = [];
const metrics = { scenarios: {}, colors: {}, screenshots: [] };

function log(line = "") {
  lines.push(line);
  console.log(line);
}
function check(name, ok, detail = "") {
  log(`${ok ? "OK  " : "FEHL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}
async function shot(page, name) {
  const file = `${SHOTS}/${name}`;
  await page.screenshot({ path: file });
  metrics.screenshots.push(file);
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
    ...options,
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt die Begrüßung trotzdem lokal geschlossen.
    }
  });
  return context;
}
async function measureTv(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".tvstart");
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return (
        r.width > 1 &&
        r.height > 1 &&
        cs.display !== "none" &&
        cs.visibility !== "hidden" &&
        Number(cs.opacity) > 0.02
      );
    };
    const sizes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = node.textContent.trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || el instanceof SVGElement || !visible(el)) continue;
      sizes.push({ text: text.slice(0, 30), px: parseFloat(getComputedStyle(el).fontSize) });
    }
    const targets = [...root.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')]
      .filter(visible)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
    return {
      minText: sizes.length ? Math.min(...sizes.map((s) => s.px)) : null,
      under28: sizes.filter((s) => s.px < 28),
      targets,
      smallTargets: targets.filter((t) => t.w < 56 || t.h < 56),
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      scrollY: document.documentElement.scrollHeight > innerHeight + 1,
      stageClip:
        document.querySelector(".tvstart__stage")?.scrollHeight >
        document.querySelector(".tvstart__stage")?.clientHeight + 1,
    };
  });
}
async function measurePhone(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".tvr");
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden";
    };
    const targets = [...root.querySelectorAll("a[href],button:not([disabled]),input:not([disabled])")]
      .filter(visible)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
    return {
      targets,
      smallTargets: targets.filter((t) => t.w < 44 || t.h < 44),
      scrollY: document.documentElement.scrollHeight > innerHeight + 1,
    };
  });
}
async function fillPhoneCode(page, code) {
  const inputs = page.locator(".tvr__digit");
  const count = await inputs.count();
  for (let i = 0; i < count; i += 1) await inputs.nth(i).fill(code[i] ?? "");
}
async function clickTvDigits(page, code) {
  for (const digit of code) {
    await page.getByRole("button", { name: `Ziffer ${digit}`, exact: true }).click();
  }
}
async function tvCode(page) {
  await page.waitForSelector('.tvstart[data-pair-state="code"] [data-tv-pair-code]', { timeout: 15000 });
  return (await page.locator("[data-tv-pair-code]").innerText()).replace(/\D/g, "");
}
async function phonePresence(page, expected) {
  await page.waitForSelector(`.tvr__statechip[data-pair-presence="${expected}"]`, { timeout: 8000 });
  return (await page.locator(".tvr__statechip").innerText()).trim();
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

  const qaTvId = `qa-r29-tv-${Date.now()}`;
  const qaTvCode = String(randomInt(0, 100000)).padStart(5, "0");
  const qaTvWrong = String((Number(qaTvCode) + 11111) % 100000).padStart(5, "0");

  try {
    // Sauberer Kopplungsstand für die Zustände.
    await prisma.tvRemote.deleteMany({});
    await prisma.tvPairCode.deleteMany({});
    await prisma.person.create({
      data: {
        id: qaTvId,
        name: "QA TV Zugang",
        role: "TV",
        codeHash: hashCode(qaTvCode),
        codeSetAt: new Date(),
        profileDoneAt: new Date(),
      },
    });

    log("Runde 29 – Erster Eindruck am TV und Fernbedienung");
    log(`Basis ${BASE} · ${new Date().toISOString()}`);
    log("");

    // ================================================= 1. TV-Gate, frischer TV
    log("=== 1. TV-Gate: frischer Fernseher zeigt direkt den Kopplungscode ===");
    {
      const ctx = await freshContext(browser, { viewport: { width: 1920, height: 1080 } });
      const page = await ctx.newPage();
      await page.goto(BASE + "/tv", { waitUntil: "domcontentloaded" });
      const code = await tvCode(page);
      const info = await page.evaluate(() => {
        const root = document.querySelector(".tvstart");
        const codeEl = document.querySelector("[data-tv-pair-code]");
        const title = document.querySelector(".tvstart__title");
        const hint = document.querySelector(".tvstart__hint");
        const brand = document.querySelector(".tvstart__brand .brand-lockup__word");
        return {
          state: root?.getAttribute("data-pair-state"),
          bg: getComputedStyle(root).backgroundColor,
          codeColor: getComputedStyle(codeEl).color,
          codeSize: parseFloat(getComputedStyle(codeEl).fontSize),
          titleColor: getComputedStyle(title).color,
          hintColor: getComputedStyle(hint).color,
          brandColor: getComputedStyle(brand).color,
          oldGate: Boolean(
            document.querySelector(
              ".gate, .gate--tv, .gate--kulisse, .gate-login, .gate-login__passkey, .code__slot",
            ),
          ),
          text: root.innerText.replace(/\s+/g, " ").trim(),
          loginVisible: Boolean(
            [...document.querySelectorAll(".tvstart__loginlink")].find(
              (el) => el.getBoundingClientRect().height > 1,
            ),
          ),
        };
      });
      const m = await measureTv(page);
      metrics.colors = {
        hintergrund: info.bg,
        marke: info.brandColor,
        code: info.codeColor,
        text: info.titleColor,
        sekundaer: info.hintColor,
        alterGateKlasseGefunden: info.oldGate,
      };
      metrics.scenarios.tvGate = {
        codeLength: code.length,
        codeSize: info.codeSize,
        minText: m.minText,
        minTarget: Math.min(...m.targets.map((t) => Math.min(t.w, t.h))),
        scroll: m.scrollX || m.scrollY || m.stageClip,
      };
      check(
        "Wenn ich am frischen TV /tv öffne, und kein Handy gekoppelt ist, dann sehe ich direkt einen fünfstelligen Kopplungscode im HausBoard-Design",
        /^\d{5}$/.test(code) &&
          info.state === "code" &&
          info.text.includes("Handy als Fernbedienung") &&
          info.text.includes("Am TV anmelden") &&
          !info.text.includes("Wer ist da?") &&
          !info.text.includes("Mit Face ID") &&
          !info.text.includes("Dieses Gerät koppeln") &&
          !info.oldGate,
        `${code.length} Ziffern, Zustand ${info.state}, alter Gate vorhanden: ${info.oldGate}`,
      );
      check(
        "TV-Gate: Grund #0b0d10, Marke #c9a227, Text #f2efe9, Rest #9aa3ad – kein Hellblau, kein Neongelb",
        info.bg === "rgb(11, 13, 16)" &&
          info.brandColor === "rgb(201, 162, 39)" &&
          info.codeColor === "rgb(201, 162, 39)" &&
          info.titleColor === "rgb(242, 239, 233)" &&
          info.hintColor === "rgb(154, 163, 173)",
        `Grund ${info.bg}, Marke ${info.brandColor}, Code ${info.codeColor}, Text ${info.titleColor}, Rest ${info.hintColor}`,
      );
      check(
        "TV-Gate 1920×1080: Code riesig, Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen",
        info.codeSize >= 120 &&
          m.under28.length === 0 &&
          m.smallTargets.length === 0 &&
          !m.scrollX &&
          !m.scrollY &&
          !m.stageClip,
        `Code ${Math.round(info.codeSize)} px, minText ${m.minText} px, minTarget ${Math.min(
          ...m.targets.map((t) => Math.min(t.w, t.h)),
        )} px, ${m.targets.length} Ziele, Scrollen ${m.scrollX || m.scrollY || m.stageClip}`,
      );
      await shot(page, "01-tv-start-1920x1080.png");

      // Anmelden am TV als zweiter, leiser Weg.
      const loginBtn = page.getByRole("button", { name: "Am TV anmelden", exact: true });
      const loginBtnBox = await loginBtn.boundingBox();
      check(
        "TV-Gate: „Am TV anmelden“ ist ein leiser zweiter Weg mit Ziel ≥ 56 px",
        Boolean(loginBtnBox && loginBtnBox.height >= 56),
        `Knopf ${Math.round(loginBtnBox?.width ?? 0)}×${Math.round(loginBtnBox?.height ?? 0)} px`,
      );
      await loginBtn.click();
      await page.waitForSelector(".tvstart__login");
      const loginInfo = await page.evaluate(() => ({
        slots: document.querySelectorAll(".tvstart__slot").length,
        keys: document.querySelectorAll(".tvstart__key").length,
        faceId: document.body.innerText.includes("Face ID"),
        text: document.querySelector(".tvstart__login").innerText.replace(/\s+/g, " ").trim(),
      }));
      const lm = await measureTv(page);
      check(
        "Wenn ich am TV auf „Am TV anmelden“ tippe, und der zweite Weg öffnet sich, dann sehe ich ein ruhiges Fünf-Ziffern-Feld ohne Face ID",
        loginInfo.slots === 5 &&
          loginInfo.keys === 12 &&
          !loginInfo.faceId &&
          lm.under28.length === 0 &&
          lm.smallTargets.length === 0 &&
          !lm.scrollX &&
          !lm.scrollY &&
          !lm.stageClip,
        `${loginInfo.slots} Felder, ${loginInfo.keys} Tasten, minText ${lm.minText} px, klein ${lm.smallTargets.length}`,
      );
      await shot(page, "03-tv-anmeldung-1920x1080.png");

      await clickTvDigits(page, qaTvWrong);
      await page.getByRole("button", { name: "OK", exact: true }).click();
      await page.waitForSelector(".tvstart__msg.is-warn", { timeout: 8000 });
      const warm = (await page.locator(".tvstart__msg").innerText()).trim();
      check(
        "Wenn ich am TV einen falschen Code tippe, und der Server prüft, dann steht dort warm „Der Code passt nicht. Tippe ihn neu ein.“",
        warm === "Der Code passt nicht. Tippe ihn neu ein.",
        warm,
      );
      await shot(page, "04-tv-anmeldung-falsch-1920x1080.png");

      await page.getByRole("button", { name: "Zurück zur Kopplung", exact: true }).click();
      const backCode = await tvCode(page);
      check(
        "Wenn ich am TV zurück zur Kopplung gehe, und wieder kein Handy gekoppelt ist, dann steht der Kopplungscode wieder groß im Bild",
        /^\d{5}$/.test(backCode),
        `${backCode.length} Ziffern`,
      );
      await ctx.close();
    }

    // ================================================= 2. TV-Gate 1280×720
    log("");
    log("=== 2. TV-Gate auf 1280×720 ===");
    let tvSmallCtx;
    let tvSmall;
    let firstCode;
    {
      tvSmallCtx = await freshContext(browser, { viewport: { width: 1280, height: 720 } });
      tvSmall = await tvSmallCtx.newPage();
      await tvSmall.goto(BASE + "/tv", { waitUntil: "domcontentloaded" });
      firstCode = await tvCode(tvSmall);
      const m = await measureTv(tvSmall);
      const codeBox = await tvSmall.locator("[data-tv-pair-code]").boundingBox();
      check(
        "TV-Gate 1280×720: Code, Text ≥ 28 px, Ziele ≥ 56 px, alles ganz im Bild",
        m.under28.length === 0 &&
          m.smallTargets.length === 0 &&
          !m.scrollX &&
          !m.scrollY &&
          !m.stageClip &&
          Boolean(codeBox && codeBox.y + codeBox.height <= 720),
        `minText ${m.minText} px, Code unten ${Math.round(codeBox?.y + codeBox?.height)} px, Scrollen ${m.scrollX || m.scrollY || m.stageClip}`,
      );
      await shot(tvSmall, "02-tv-start-1280x720.png");
    }

    // ================================================= 3. Handy: Status + Code
    log("");
    log("=== 3. Handy /fernbedienung: Status, fünf Ziffern, warmer Fehler ===");
    {
      const phoneCtx = await freshContext(browser, { storageState: AUTH_STATE });
      const phone = await phoneCtx.newPage();
      await phone.goto(BASE + "/fernbedienung", { waitUntil: "domcontentloaded" });
      await phone.waitForSelector(".tvr--pair .tvr__pairstage", { timeout: 12000 });
      const presence = await phonePresence(phone, "code");
      const info = await phone.evaluate(() => {
        const root = document.querySelector(".tvr");
        const text = root.innerText.replace(/\s+/g, " ").trim();
        const btn = document.querySelector(".tvr__pairbtn");
        const br = btn.getBoundingClientRect();
        const hint = [...document.querySelectorAll(".tvr__pairhint")].filter(
          (el) => el.getBoundingClientRect().height > 0,
        );
        return {
          text,
          fields: document.querySelectorAll(".tvr__digit").length,
          statusCount: document.querySelectorAll(".tvr__statechip").length,
          hintCount: hint.length,
          hintText: hint.map((el) => el.textContent.trim()),
          button: { w: Math.round(br.width), h: Math.round(br.height) },
          statusTexts: [...document.querySelectorAll(".tvr__status, .tvr__statechip")]
            .filter((el) => el.getBoundingClientRect().height > 0)
            .map((el) => el.textContent.trim()),
          duplicates: (text.match(/Der Code steht am Fernseher/g) ?? []).length,
        };
      });
      const pm = await measurePhone(phone);
      check(
        "Wenn ich am Handy die Fernbedienung öffne, und der TV zeigt einen Code, dann sehe ich an einer Stelle „Der TV wartet auf deinen Code.“, fünf Felder und einen großen Koppeln-Knopf",
        info.fields === 5 &&
          info.statusCount === 1 &&
          info.statusTexts.length === 1 &&
          presence === "Der TV wartet auf deinen Code." &&
          info.hintCount === 1 &&
          info.duplicates === 1 &&
          info.button.h >= 56 &&
          info.button.w >= 240 &&
          !info.text.includes("Nicht gekoppelt") &&
          !info.text.includes("Ich sehe den Code") &&
          !info.text.includes("Schritt 1 von 3") &&
          !/sechs|Bitte alle/i.test(info.text) &&
          pm.smallTargets.length === 0 &&
          !pm.scrollY,
        `${info.fields} Felder, Status „${presence}“, Hinweis ${info.hintCount}×, Knopf ${info.button.w}×${info.button.h} px, kleine Ziele ${pm.smallTargets.length}`,
      );
      await shot(phone, "06-handy-koppeln.png");

      const wrongCode = firstCode === "00000" ? "11111" : "00000";
      await fillPhoneCode(phone, wrongCode);
      await phone.getByRole("button", { name: "Koppeln", exact: true }).click();
      await phone
        .locator(".tvr__paircard .tvr__warn")
        .filter({ hasText: "passt nicht" })
        .waitFor({ timeout: 8000 });
      const wrongText = (await phone.locator(".tvr__paircard .tvr__warn").first().innerText()).trim();
      const tvStill = await tvSmall.locator("[data-tv-pair-code]").innerText();
      check(
        "Wenn ich am Handy einen falschen Code tippe, und der TV weiterwartet, dann steht am Handy „Der Code passt nicht. Tippe ihn neu ein.“ und der TV-Code bleibt derselbe",
        wrongText === "Der Code passt nicht. Tippe ihn neu ein." &&
          tvStill.replace(/\D/g, "") === firstCode,
        `${wrongText} · TV-Code unverändert: ${tvStill.replace(/\D/g, "") === firstCode}`,
      );
      await shot(phone, "07-handy-falsch.png");

      // ============================================ 4. Abgelaufen + kein Code
      log("");
      log("=== 4. Abgelaufener Code, kein Code, Netz weg ===");
      // TV schließen, damit er keinen neuen Code zieht; den alten Code ablaufen lassen.
      await tvSmallCtx.close();
      await prisma.tvPairCode.updateMany({
        where: { usedAt: null, expiresAt: { gt: new Date() } },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });
      const expiredPresence = await phonePresence(phone, "expired");
      check(
        "Wenn der TV-Code abläuft, und das Handy nachfragt, dann zeigt es „Der Code am TV ist abgelaufen.“",
        expiredPresence === "Der Code am TV ist abgelaufen.",
        expiredPresence,
      );
      await fillPhoneCode(phone, firstCode);
      await phone.getByRole("button", { name: "Koppeln", exact: true }).click();
      await phone
        .locator(".tvr__paircard .tvr__warn")
        .filter({ hasText: "abgelaufen" })
        .waitFor({ timeout: 8000 });
      const expiredText = (await phone.locator(".tvr__paircard .tvr__warn").first().innerText()).trim();
      check(
        "Wenn ich am Handy einen abgelaufenen Code tippe, und der Server prüft, dann steht dort warm „Der Code ist abgelaufen. Der TV zeigt gleich einen neuen.“",
        expiredText === "Der Code ist abgelaufen. Der TV zeigt gleich einen neuen.",
        expiredText,
      );
      await shot(phone, "08-handy-abgelaufen.png");

      // Kein Code: alte Zeilen entfernen, das Handy fragt alle 400 ms nach.
      await prisma.tvPairCode.deleteMany({});
      const noCodePresence = await phonePresence(phone, "no-code");
      check(
        "Wenn am TV kein Code steht, und das Handy nachfragt, dann zeigt es „Am TV ist gerade kein Code.“",
        noCodePresence === "Am TV ist gerade kein Code.",
        noCodePresence,
      );
      await fillPhoneCode(phone, "12345");
      await phone.getByRole("button", { name: "Koppeln", exact: true }).click();
      await phone
        .locator(".tvr__paircard .tvr__warn")
        .filter({ hasText: "kein Code" })
        .waitFor({ timeout: 8000 });
      const noCodeText = (await phone.locator(".tvr__paircard .tvr__warn").first().innerText()).trim();
      check(
        "Wenn ich ohne TV-Code koppeln will, und der Server keinen findet, dann steht dort warm „Am TV ist gerade kein Code.“",
        noCodeText.startsWith("Am TV ist gerade kein Code."),
        noCodeText,
      );
      await shot(phone, "09-handy-kein-code.png");

      // Netz weg: Kopplungsanfrage scheitert.
      await phone.route("**/api/tv/remote/pair", (route) => {
        if (route.request().method() === "POST") return route.abort("failed");
        return route.continue();
      });
      await fillPhoneCode(phone, "54321");
      await phone.getByRole("button", { name: "Koppeln", exact: true }).click();
      await phone
        .locator(".tvr__paircard .tvr__warn")
        .filter({ hasText: "Keine Verbindung" })
        .waitFor({ timeout: 8000 });
      const offlineText = (await phone.locator(".tvr__paircard .tvr__warn").first().innerText()).trim();
      check(
        "Wenn am Handy das Netz weg ist, und ich koppeln will, dann steht dort warm „Keine Verbindung. Prüfe dein Netz und versuche es nochmal.“",
        offlineText === "Keine Verbindung. Prüfe dein Netz und versuche es nochmal.",
        offlineText,
      );
      await shot(phone, "10-handy-netz-weg.png");
      await phone.unroute("**/api/tv/remote/pair");

      // ============================================ 5. Erfolgreich koppeln
      log("");
      log("=== 5. Koppeln: Handy und TV sehen einander ===");
      const tvCtx = await freshContext(browser, { viewport: { width: 1920, height: 1080 } });
      const tv = await tvCtx.newPage();
      await tv.goto(BASE + "/tv", { waitUntil: "domcontentloaded" });
      const freshCode = await tvCode(tv);
      const waitPresence = await phonePresence(phone, "code");
      check(
        "Wenn der TV einen neuen Code zeigt, und das Handy nachfragt, dann wechselt der Status auf „Der TV wartet auf deinen Code.“",
        waitPresence === "Der TV wartet auf deinen Code.",
        waitPresence,
      );
      await fillPhoneCode(phone, freshCode);
      await phone.getByRole("button", { name: "Koppeln", exact: true }).click();
      await phone.waitForSelector(".tvr--pair .tvr__pairdone", { timeout: 8000 });
      const doneTitle = (await phone.locator(".tvr__pairdone .tvr__cardtitle").innerText()).trim();
      await tv.waitForSelector('.tvstart[data-pair-state="done"]', { timeout: 10000 });
      const tvDoneText = (await tv.locator(".tvstart__done").innerText()).replace(/\s+/g, " ").trim();
      check(
        "Wenn ich am Handy den Code bestätige, und der TV aktualisiert, dann sehe ich am Handy „Fertig“ und am TV „Fertig · Ein Handy ist gekoppelt.“",
        doneTitle === "Fertig" &&
          tvDoneText.includes("Fertig") &&
          tvDoneText.includes("Ein Handy ist gekoppelt."),
        `Handy „${doneTitle}“ · TV „${tvDoneText}“`,
      );
      await shot(phone, "11-handy-fertig.png");
      await shot(tv, "12-tv-gekoppelt.png");

      await tv.getByRole("link", { name: "Zum Haus", exact: true }).click();
      await tv.waitForSelector(".tv-root", { timeout: 12000 });
      const afterPair = await tv.evaluate(() => ({
        gateGone: !document.querySelector(".tvstart"),
        hasRoot: Boolean(document.querySelector(".tv-root")),
        text: document.body.innerText.replace(/\s+/g, " ").trim().slice(0, 120),
      }));
      check(
        "Wenn ich am TV auf „Zum Haus“ tippe, und ein Handy gekoppelt ist, dann erscheint die normale TV-Übersicht",
        afterPair.gateGone && afterPair.hasRoot,
        afterPair.text,
      );
      await shot(tv, "13-tv-zuhause.png");

      await phone.getByRole("button", { name: "Fernbedienung öffnen", exact: true }).click();
      await phone.waitForSelector(".tvr--paired .tvr__dock", { timeout: 10000 });
      await phone.waitForTimeout(2800);
      await shot(phone, "14-handy-fernbedienung.png");

      await phoneCtx.close();
      await tvCtx.close();
    }

    // ================================================= 6. TV-Gate: Netz weg
    log("");
    log("=== 6. TV-Gate: Netz weg und Nochmal ===");
    {
      await prisma.tvRemote.deleteMany({});
      await prisma.tvPairCode.deleteMany({});
      const ctx = await freshContext(browser, { viewport: { width: 1280, height: 720 } });
      const page = await ctx.newPage();
      let fail = true;
      await page.route("**/api/tv/gate", (route) => {
        if (fail) return route.abort("failed");
        return route.continue();
      });
      await page.goto(BASE + "/tv", { waitUntil: "domcontentloaded" });
      await page.waitForSelector('.tvstart[data-pair-state="offline"]', { timeout: 12000 });
      const text = (await page.locator(".tvstart__plate--error").innerText()).replace(/\s+/g, " ").trim();
      const m = await measureTv(page);
      check(
        "Wenn der TV das Netz verliert, und der erste Code nicht geladen werden kann, dann steht dort warm „Keine Verbindung.“ mit „Nochmal“",
        text.includes("Keine Verbindung.") &&
          text.includes("Nochmal") &&
          m.under28.length === 0 &&
          m.smallTargets.length === 0 &&
          !m.scrollX &&
          !m.scrollY &&
          !m.stageClip,
        `${text.slice(0, 90)} · minText ${m.minText} px`,
      );
      await shot(page, "15-tv-netz-weg.png");
      fail = false;
      await page.getByRole("button", { name: "Nochmal", exact: true }).click();
      const recovered = await tvCode(page);
      check(
        "Wenn ich am TV auf „Nochmal“ tippe, und das Netz wieder da ist, dann erscheint ein fünfstelliger Kopplungscode",
        /^\d{5}$/.test(recovered),
        `${recovered.length} Ziffern`,
      );
      await ctx.close();
    }

    // ================================================= 7. TV-Anmeldung klappt
    log("");
    log("=== 7. Anmelden am TV führt in die TV-Übersicht ===");
    {
      const ctx = await freshContext(browser, { viewport: { width: 1280, height: 720 } });
      const page = await ctx.newPage();
      await page.goto(BASE + "/tv", { waitUntil: "domcontentloaded" });
      await tvCode(page);
      await page.getByRole("button", { name: "Am TV anmelden", exact: true }).click();
      await page.waitForSelector(".tvstart__login");
      await clickTvDigits(page, qaTvCode);
      await page.getByRole("button", { name: "OK", exact: true }).click();
      await page.waitForSelector(".tv-root", { timeout: 15000 });
      const url = page.url();
      check(
        "Wenn ich am TV mit gültigem Code angemeldet bin, und der Start lädt, dann sehe ich die normale TV-Übersicht",
        url.endsWith("/tv") && (await page.locator(".tv-root").count()) === 1,
        url,
      );
      await shot(page, "05-tv-angemeldet-1280x720.png");
      await ctx.close();
    }

    fs.writeFileSync(REPORT, JSON.stringify({ metrics, failures, lines }, null, 2));
    log("");
    if (failures.length) {
      log(`FEHLER (${failures.length}):`);
      for (const f of failures) log(`- ${f}`);
      process.exitCode = 1;
    } else {
      log("ALLE RUNDE-29-PRÜFUNGEN BESTANDEN.");
    }
  } finally {
    await browser.close();
    await prisma.tvPairCode.deleteMany({}).catch(() => undefined);
    await prisma.tvRemote.deleteMany({ createdAt: { gte: startedAt } }).catch(() => undefined);
    await prisma.session.deleteMany({ where: { role: "TV", createdAt: { gte: startedAt } } }).catch(() => undefined);
    await prisma.person.deleteMany({ where: { id: qaTvId } }).catch(() => undefined);
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
