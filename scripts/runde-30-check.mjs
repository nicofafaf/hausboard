#!/usr/bin/env node
/**
 * Runde 30 – Die Fernbedienung erreicht den TV wirklich.
 *
 * Playwright-Belege im Stil „Wenn ich …, und …, dann sieht der andere …“:
 *   Handy koppelt, TV-Übersicht meldet sich, Neuladen bleibt gekoppelt,
 *   Tippen löst eine TV-Aktion aus, Wischen wechselt den Bereich am TV,
 *   der TV zeigt „Nico steuert“, TV zu (keine Meldung), Code abgelaufen.
 * Dazu Screenshots unter screenshots/runde-30/ (Handy 390x844, TV 1920x1080
 * im selben Moment, zusätzlich als gemeinsames Bild).
 *
 * Aufruf (Server läuft, QA-Datenbank erreichbar):
 *   DATABASE_URL=… AUTH_STATE=tmp/r19-auth.json \
 *   QA_CHROME=… BASE=http://127.0.0.1:3012 node scripts/runde-30-check.mjs
 */
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r19-auth.json";
const SHOTS = "screenshots/runde-30";
const REPORT = "tmp/r30-check.json";
fs.mkdirSync(SHOTS, { recursive: true });

const prisma = new PrismaClient();
const failures = [];
const lines = [];
const metrics = { scenarios: {}, cookies: {}, screenshots: [] };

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
async function freshContext(browser, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ...options,
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem("hausboard.welcome.seen.v1", "1");
      localStorage.setItem("hausboard_tv_gesture_hint_seen", "1");
    } catch {
      // Ohne Speicher bleibt die Begrüßung trotzdem lokal geschlossen.
    }
  });
  return context;
}
async function phoneContext(browser) {
  return freshContext(browser, {
    viewport: { width: 390, height: 844 },
    storageState: AUTH_STATE,
  });
}
async function fillPhoneCode(page, code) {
  const inputs = page.locator(".tvr__digit");
  const count = await inputs.count();
  for (let i = 0; i < count; i += 1) await inputs.nth(i).fill(code[i] ?? "");
}
async function tvCode(page) {
  await page.waitForSelector('.tvstart[data-pair-state="code"] [data-tv-pair-code]', {
    timeout: 15000,
  });
  return (await page.locator("[data-tv-pair-code]").innerText()).replace(/\D/g, "");
}
async function tvStatus(page) {
  return (await page.locator("[data-tv-status]").innerText()).trim().replace(/\s+/g, " ");
}
async function waitPhoneStatus(page, needle, timeout = 9000) {
  await page.waitForFunction(
    (text) => {
      const el = document.querySelector("[data-tv-status]");
      return Boolean(el && (el.textContent ?? "").includes(text));
    },
    needle,
    { timeout },
  );
  return tvStatus(page);
}
async function composePair(browser, leftFile, rightFile, outName) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 900 } });
  const page = await ctx.newPage();
  const left = fs.readFileSync(leftFile).toString("base64");
  const right = fs.readFileSync(rightFile).toString("base64");
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:#0b0d10;color:#f2efe9;font-family:Arial,sans-serif;display:flex;align-items:center;justify-content:center;gap:28px;height:900px">
      <img src="data:image/png;base64,${left}" style="height:820px;border:1px solid #c9a227;border-radius:18px"/>
      <img src="data:image/png;base64,${right}" style="width:1380px;border:1px solid #c9a227;border-radius:18px"/>
    </body></html>`,
  );
  const file = `${SHOTS}/${outName}`;
  await page.screenshot({ path: file });
  metrics.screenshots.push(file);
  await ctx.close();
  return file;
}
async function measurePhone(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".tvr");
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
    const status = document.querySelector("[data-tv-status]");
    return {
      smallTargets: targets.filter((t) => t.w < 44 || t.h < 44),
      statusFont: status ? parseFloat(getComputedStyle(status).fontSize) : null,
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
}
async function measureController(page) {
  return page.evaluate(() => {
    const el = document.querySelector("[data-tv-controller], .tvb__who");
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      text: (el.textContent ?? "").trim(),
      font: parseFloat(cs.fontSize),
      height: Math.round(r.height),
      animation: cs.animationName,
      visible: r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden",
    };
  });
}
async function dragMirror(page, fromX, toX, y = 0.45) {
  const box = await page.locator(".tvm__frame").boundingBox();
  const sy = box.y + box.height * y;
  await page.mouse.move(box.x + box.width * fromX, sy);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * toX, sy, { steps: 7 });
  await page.mouse.up();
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

  try {
    // Sauberer Stand: keine Kopplung, keine alten Meldungen, Standardfokus.
    await prisma.tvRemote.deleteMany({});
    await prisma.tvPairCode.deleteMany({});
    await prisma.tvScreenReport.deleteMany({});
    await prisma.tvRemoteState.deleteMany({});
    await prisma.tvStage.deleteMany({});

    const tvCtx = await freshContext(browser, { viewport: { width: 1920, height: 1080 } });
    const tv = await tvCtx.newPage();
    const phoneCtx = await phoneContext(browser);
    const phone = await phoneCtx.newPage();

    // ================================================= 1. Handy koppelt
    log("=== 1. Handy koppelt mit dem Code am TV ===");
    await tv.goto(BASE + "/tv", { waitUntil: "domcontentloaded" });
    const code = await tvCode(tv);
    await phone.goto(BASE + "/fernbedienung", { waitUntil: "domcontentloaded" });
    await phone.waitForSelector('.tvr__statechip[data-pair-presence="code"]', { timeout: 10000 });
    const validHint = (await phone.locator(".tvr__pairhint").innerText()).trim();
    check(
      "Wenn der TV offen ist und auf einen Code wartet, und ich öffne die Fernbedienung, dann sehe ich „Der TV wartet auf deinen Code.“ und den Satz, was zu tun ist",
      validHint === "Der Code steht am Fernseher. Er gilt fünf Minuten." &&
        (await phone.locator(".tvr__pairhint").count()) === 1,
      validHint,
    );
    const shot1Phone = await shot(phone, "01-handy-koppeln-code.png");
    const shot1Tv = await shot(tv, "01-tv-koppeln-code.png");
    await composePair(browser, shot1Phone, shot1Tv, "01-handy-und-tv-koppeln.png");
    await fillPhoneCode(phone, code);
    await phone.getByRole("button", { name: "Koppeln", exact: true }).click();
    await phone.waitForSelector(".tvr__pairdone", { timeout: 9000 });
    await tv.waitForSelector('.tvstart[data-pair-state="done"]', { timeout: 12000 });
    check(
      "Wenn ich am Handy den fünfstelligen Code eintippe, und er stimmt, dann bestätigt das Handy die Kopplung und der TV zeigt „Gekoppelt“",
      /^\d{5}$/.test(code) && (await tv.locator('.tvstart[data-pair-state="done"]').count()) === 1,
      `Code ${code.length} Ziffern`,
    );

    // ================================================= 2. TV-Übersicht meldet sich
    log("");
    log("=== 2. TV-Übersicht meldet sich und bleibt gekoppelt ===");
    await tv.getByRole("link", { name: "Zum Haus", exact: true }).click();
    await tv.waitForSelector(".tv-root", { timeout: 15000 });
    await phone.getByRole("button", { name: "Fernbedienung öffnen", exact: true }).click();
    await phone.waitForSelector(".tvr--paired .tvr__dock", { timeout: 10000 });
    const statusConnected = await waitPhoneStatus(phone, "TV zeigt");
    await phone.waitForSelector('.tvm__frame[data-online="true"]', { timeout: 8000 });
    const mirror1 = await phone.evaluate(() => ({
      stage: document.querySelector(".tvm__frame")?.getAttribute("data-stage"),
      online: document.querySelector(".tvm__frame")?.getAttribute("data-online"),
      title: document.querySelector(".tvm__title")?.textContent?.trim(),
      meta: document.querySelector(".tvm__meta")?.textContent?.trim(),
      advice: document.querySelector("[data-tv-advice]")?.textContent?.trim(),
      body: document.body.innerText,
    }));
    check(
      "Wenn der TV die normale Übersicht /tv zeigt, und ich öffne die Fernbedienung, dann steht dort „TV zeigt Heute“ mit Bild und Rat, nirgends „TV antwortet nicht“",
      statusConnected === "TV zeigt Heute" &&
        mirror1.online === "true" &&
        mirror1.stage === "heute" &&
        mirror1.title === "Haus · Oberste Etage" &&
        mirror1.advice === "Wische über das Bild oder tippe ein Ziel an." &&
        !/TV antwortet nicht|TV nicht verbunden|Warte auf den TV|Keine Verbindung – neuer Versuch/i.test(mirror1.body),
      `Status „${statusConnected}“ · Bild „${mirror1.title}“ · Rat „${mirror1.advice}“`,
    );
    const pm = await measurePhone(phone);
    check(
      "Wenn ich die gekoppelte Fernbedienung am Handy offen habe, dann sind alle Ziele mindestens 44 px groß und nichts läuft seitlich über",
      pm.smallTargets.length === 0 && !pm.scrollX,
      `kleine Ziele: ${pm.smallTargets.length} · Status ${pm.statusFont} px`,
    );
    const shot2Phone = await shot(phone, "02-handy-tv-verbunden.png");
    const shot2Tv = await shot(tv, "02-tv-uebersicht-verbunden.png");
    await composePair(browser, shot2Phone, shot2Tv, "02-handy-und-tv-verbunden.png");

    // Kopplung hält: Kekse 180 Tage, Neuladen der Fernbedienung und des TVs.
    const phoneCookies = await phoneCtx.cookies(BASE);
    const tvCookies = await tvCtx.cookies(BASE);
    const nowSec = Date.now() / 1000;
    const cookieDays = (cookies) =>
      cookies
        .filter((c) => c.name !== "hausboard_session" || c.httpOnly)
        .map((c) => ({ name: c.name, days: c.expires > 0 ? Math.round((c.expires - nowSec) / 86400) : -1 }));
    metrics.cookies.phone = cookieDays(phoneCookies);
    metrics.cookies.tv = cookieDays(tvCookies);
    const phoneRemoteCookie = phoneCookies.find((c) => /remote|fernbedienung/i.test(c.name));
    const tvDeviceCookie = tvCookies.find((c) => /^hausboard_tv/i.test(c.name));
    check(
      "Wenn ich gekoppelt bin, dann bleibt der TV 180 Tage angemeldet und die Fernbedienung 180 Tage gekoppelt",
      Boolean(phoneRemoteCookie && phoneRemoteCookie.expires - nowSec >= 170 * 86400) &&
        Boolean(tvDeviceCookie && tvDeviceCookie.expires - nowSec >= 170 * 86400),
      `Handy-Keks ${phoneRemoteCookie ? Math.round((phoneRemoteCookie.expires - nowSec) / 86400) : "fehlt"} Tage · TV-Keks ${tvDeviceCookie ? Math.round((tvDeviceCookie.expires - nowSec) / 86400) : "fehlt"} Tage`,
    );
    await phone.reload({ waitUntil: "domcontentloaded" });
    await phone.waitForSelector(".tvr--paired .tvr__dock", { timeout: 10000 });
    const statusReload = await waitPhoneStatus(phone, "TV zeigt");
    await tv.reload({ waitUntil: "domcontentloaded" });
    await tv.waitForSelector(".tv-root", { timeout: 12000 });
    await phone.waitForTimeout(1500);
    const statusAfterTvReload = await tvStatus(phone);
    check(
      "Wenn ich die Fernbedienung neu lade und den TV neu lade, dann bleibe ich gekoppelt und die Fernbedienung sieht die TV-Übersicht weiter",
      statusReload === "TV zeigt Heute" && statusAfterTvReload === "TV zeigt Heute",
      `vorher „${statusReload}“ · nach TV-Neuladen „${statusAfterTvReload}“`,
    );

    // Jede TV-Seite meldet ihren Bildschirm: /tv/haus und /tv/essen.
    await tv.goto(BASE + "/tv/haus", { waitUntil: "domcontentloaded" });
    const statusHaus = await waitPhoneStatus(phone, "TV zeigt Haus");
    await tv.goto(BASE + "/tv/essen", { waitUntil: "domcontentloaded" });
    const statusEssen = await waitPhoneStatus(phone, "TV zeigt Essen");
    await tv.goto(BASE + "/tv", { waitUntil: "domcontentloaded" });
    await tv.waitForSelector(".tv-root", { timeout: 12000 });
    const statusBack = await waitPhoneStatus(phone, "TV zeigt Heute");
    check(
      "Wenn der TV auf /tv/haus oder /tv/essen steht, und ich auf die Fernbedienung schaue, dann meldet jede Seite ihren Bereich",
      statusHaus === "TV zeigt Haus" && statusEssen === "TV zeigt Essen" && statusBack === "TV zeigt Heute",
      `Haus „${statusHaus}“ · Essen „${statusEssen}“ · zurück „${statusBack}“`,
    );

    // ================================================= 3. Tippen löst Aktion aus
    log("");
    log("=== 3. Tippen löst eine TV-Aktion aus ===");
    await tv.emulateMedia({ reducedMotion: "reduce" });
    const boxTap = await phone.locator(".tvm__frame").boundingBox();
    await phone.mouse.click(boxTap.x + boxTap.width * 0.5, boxTap.y + boxTap.height * 0.5);
    await tv.waitForFunction(() => document.body.innerText.includes("Pausiert"), null, { timeout: 7000 });
    const statusPause = await waitPhoneStatus(phone, "TV zeigt Pause");
    const advicePause = (await phone.locator("[data-tv-advice]").innerText()).trim();
    const ctrlTap = await measureController(tv);
    check(
      "Wenn ich im TV-Bild auf den Inhalt tippe, und der TV auf der Übersicht steht, dann pausiert der TV, die Fernbedienung sagt „TV zeigt Pause“ mit „Weiter“-Rat und der TV zeigt „Nico steuert“",
      statusPause === "TV zeigt Pause" &&
        advicePause === "Tippe auf „Weiter“, um fortzusetzen." &&
        ctrlTap?.text === "Nico steuert" &&
        ctrlTap.visible &&
        ctrlTap.font >= 28 &&
        ctrlTap.height >= 56,
      `Status „${statusPause}“ · Rat „${advicePause}“ · TV-Hinweis „${ctrlTap?.text}“ ${ctrlTap?.font} px / ${ctrlTap?.height} px`,
    );
    check(
      "Wenn ich am Handy oder TV bevorzugte Ruhe eingestellt habe, dann erscheint der Steuerungshinweis ohne Animation",
      ctrlTap?.animation === "none",
      `animation-name: ${ctrlTap?.animation}`,
    );
    const shot3Phone = await shot(phone, "03-handy-tippen-pause.png");
    const shot3Tv = await shot(tv, "03-tv-tippen-pause.png");
    await composePair(browser, shot3Phone, shot3Tv, "03-handy-und-tv-tippen.png");
    await tv.emulateMedia({ reducedMotion: "no-preference" });

    // Weiter per Tippen am Handy, damit der TV wieder läuft.
    await phone.getByRole("button", { name: "Weiter", exact: true }).click();
    await waitPhoneStatus(phone, "TV zeigt Heute");
    await tv.waitForFunction(() => !document.body.innerText.includes("Pausiert"), null, { timeout: 6000 });

    // ================================================= 4. Wischen wechselt Bereich
    log("");
    log("=== 4. Wischen wechselt den Bereich am TV ===");
    await dragMirror(phone, 0.72, 0.28, 0.45);
    await tv.waitForFunction(() => location.pathname.startsWith("/tv/buehne"), null, { timeout: 9000 });
    await tv.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-stage") === "haushalt",
      null,
      { timeout: 7000 },
    );
    const statusSwipe = await waitPhoneStatus(phone, "TV zeigt Haushalt");
    const mirrorSwipe = await phone.evaluate(() => ({
      stage: document.querySelector(".tvm__frame")?.getAttribute("data-stage"),
      online: document.querySelector(".tvm__frame")?.getAttribute("data-online"),
    }));
    await tv.waitForSelector(".tvb__who", { timeout: 4000 });
    const ctrlSwipe = await measureController(tv);
    check(
      "Wenn ich am Handy im TV-Bild nach links wische, und der TV auf Heute steht, dann wechselt der TV zu Haushalt und die Fernbedienung sagt „TV zeigt Haushalt“",
      statusSwipe === "TV zeigt Haushalt" &&
        mirrorSwipe.stage === "haushalt" &&
        mirrorSwipe.online === "true" &&
        tv.url().includes("/tv/buehne"),
      `TV ${tv.url().replace(BASE, "")} · Status „${statusSwipe}“ · Spiegel „${mirrorSwipe.stage}“`,
    );
    check(
      "Wenn ich am Handy gewischt habe, dann zeigt der Fernseher sichtbar „Nico steuert“ in mindestens 28 px und 56 px Höhe",
      ctrlSwipe?.text === "Nico steuert" && ctrlSwipe.visible && ctrlSwipe.font >= 28 && ctrlSwipe.height >= 56,
      `„${ctrlSwipe?.text}“ · ${ctrlSwipe?.font} px · ${ctrlSwipe?.height} px`,
    );
    const shot4Phone = await shot(phone, "04-handy-wischt-haushalt.png");
    const shot4Tv = await shot(tv, "04-tv-haushalt-gesteuert.png");
    await composePair(browser, shot4Phone, shot4Tv, "04-handy-und-tv-wischen.png");

    // Zurück-Wischen: rechter Wisch führt wieder zu Heute (gleicher Weg wie am TV).
    await dragMirror(phone, 0.28, 0.72, 0.45);
    await tv.waitForFunction(
      () => document.querySelector("main")?.getAttribute("data-stage") === "heute",
      null,
      { timeout: 7000 },
    );
    const statusBackSwipe = await waitPhoneStatus(phone, "TV zeigt Heute");
    check(
      "Wenn ich am Handy im TV-Bild nach rechts wische, und der TV auf Haushalt steht, dann geht der TV zurück zu Heute",
      statusBackSwipe === "TV zeigt Heute" && tv.url().includes("/tv/buehne"),
      `Status „${statusBackSwipe}“ · TV ${tv.url().replace(BASE, "")}`,
    );
    await tv.screenshot({ path: `${SHOTS}/04b-tv-heute-nach-rechts.png` });
    metrics.screenshots.push(`${SHOTS}/04b-tv-heute-nach-rechts.png`);

    // ================================================= 5. TV zu (keine Meldung)
    log("");
    log("=== 5. TV zu – keine Meldung mehr ===");
    await tvCtx.close();
    const statusOff = await waitPhoneStatus(phone, "TV aus / keine Verbindung", 9000);
    await phone.waitForSelector('.tvm__frame[data-online="false"]', { timeout: 5000 });
    const off = await phone.evaluate(() => ({
      meta: document.querySelector(".tvm__meta")?.textContent?.trim(),
      offline: document.querySelector(".tvm__offlineText")?.textContent?.trim(),
      advice: document.querySelector("[data-tv-advice]")?.textContent?.trim() ?? "",
      body: document.body.innerText,
    }));
    check(
      "Wenn der TV aus ist, und keine Meldung mehr kommt, dann sagt die Fernbedienung „TV aus / keine Verbindung“ mit dem Rat „Prüfe dein Netz oder schalte den Fernseher ein.“ und nirgends „TV antwortet nicht“",
      statusOff === "TV aus / keine Verbindung" &&
        off.meta?.startsWith("Kein Bild") &&
        off.offline === "Prüfe dein Netz oder schalte den Fernseher ein." &&
        !/TV antwortet nicht|TV nicht verbunden|Warte auf den TV/i.test(off.body),
      `Status „${statusOff}“ · Rat „${off.offline}“`,
    );
    await shot(phone, "05-handy-tv-aus.png");

    // ================================================= 6. Code abgelaufen
    log("");
    log("=== 6. Code abgelaufen – warmer Hinweis ===");
    await phoneCtx.close();
    await prisma.tvRemote.deleteMany({});
    await prisma.tvPairCode.deleteMany({});
    await prisma.tvScreenReport.deleteMany({});
    const tv2Ctx = await freshContext(browser, { viewport: { width: 1920, height: 1080 } });
    const tv2 = await tv2Ctx.newPage();
    const phone2Ctx = await phoneContext(browser);
    const phone2 = await phone2Ctx.newPage();
    await tv2.goto(BASE + "/tv", { waitUntil: "domcontentloaded" });
    const oldCode = await tvCode(tv2);
    await phone2.goto(BASE + "/fernbedienung", { waitUntil: "domcontentloaded" });
    await phone2.waitForSelector('.tvr__statechip[data-pair-presence="code"]', { timeout: 10000 });
    const shot6Phone = await shot(phone2, "06-handy-code-gueltig.png");
    const shot6Tv = await shot(tv2, "06-tv-code-gueltig.png");
    await composePair(browser, shot6Phone, shot6Tv, "06-handy-und-tv-code.png");

    // TV geht aus, danach läuft der Code ab.
    await tv2Ctx.close();
    await prisma.tvPairCode.updateMany({ data: { expiresAt: new Date(Date.now() - 2000) } });
    await phone2.waitForSelector('.tvr__statechip[data-pair-presence="expired"]', { timeout: 12000 });
    const expiredChip = (await phone2.locator(".tvr__statechip").innerText()).trim();
    const expiredHint = (await phone2.locator(".tvr__pairhint").innerText()).trim();
    check(
      "Wenn der Code am TV abgelaufen ist, und ich die Fernbedienung öffne, dann sehe ich „Der Code am TV ist abgelaufen.“ und den Satz, was ich tun soll",
      expiredChip === "Der Code am TV ist abgelaufen." &&
        expiredHint === "Am TV erscheint gleich ein neuer Code. Tippe ihn dann hier ein." &&
        (await phone2.locator(".tvr__pairhint").count()) === 1,
      `Chip „${expiredChip}“ · Hinweis „${expiredHint}“`,
    );
    await fillPhoneCode(phone2, oldCode);
    await phone2.getByRole("button", { name: "Koppeln", exact: true }).click();
    await phone2.waitForSelector(".tvr__warn", { timeout: 8000 });
    const expiredError = (await phone2.locator(".tvr__warn").innerText()).trim();
    const expiredBody = await phone2.locator("body").innerText();
    check(
      "Wenn ich den abgelaufenen Code trotzdem eintippe, dann kommt ein warmer Hinweis ohne Systemtext und nirgends „TV antwortet nicht“",
      expiredError === "Der Code ist abgelaufen. Der TV zeigt gleich einen neuen." &&
        !/TV antwortet nicht|TV nicht verbunden|Warte auf den TV/i.test(expiredBody),
      `Hinweis „${expiredError}“`,
    );
    await shot(phone2, "06-handy-code-abgelaufen.png");
    await phone2Ctx.close();

    // Aufräumen für die nächsten Prüfungen.
    await prisma.tvRemote.deleteMany({});
    await prisma.tvPairCode.deleteMany({});
    await prisma.tvScreenReport.deleteMany({});
    await prisma.tvRemoteState.deleteMany({});
    await prisma.tvStage.deleteMany({});

    fs.writeFileSync(REPORT, JSON.stringify({ metrics, failures, lines }, null, 2));
    log("");
    if (failures.length) {
      log(`FEHLER (${failures.length}):`);
      for (const f of failures) log(`- ${f}`);
      process.exitCode = 1;
    } else {
      log("ALLE RUNDE-30-PRÜFUNGEN BESTANDEN.");
    }
  } finally {
    await browser.close();
    await prisma.tvPairCode.deleteMany({}).catch(() => undefined);
    await prisma.tvRemote.deleteMany({ createdAt: { gte: startedAt } }).catch(() => undefined);
    await prisma.session.deleteMany({ where: { role: "TV", createdAt: { gte: startedAt } } }).catch(() => undefined);
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
