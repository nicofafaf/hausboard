#!/usr/bin/env node
/**
 * Playwright-Abnahme Activity Phase A/B/C (Klassik, Risiko, Offene Runde,
 * Buzzer-Gleichzeitigkeit, Verstoß, Podium mit Nochmal).
 *
 * Server mit Test-Seam starten:
 *   HAUSBOARD_TEST_START_FELD=Nico=4,Selina=29,Lukas=29
 *   BASE=http://127.0.0.1:3027 SESSION_SECRET=… DATABASE_URL=… node scripts/activity-aaa-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "aaa");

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
    // Nur gesetzte Umgebung gilt.
  }
}

mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient();
const hash = (token) =>
  createHash("sha256").update(`${process.env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const results = [];
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 240)}` : ""}`);
  if (!ok) failed += 1;
}

async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-AAA-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";
const LAUNCH = {
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ],
  env: LAUNCH_ENV,
};

async function joinPhone(page, code, name) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  await page.locator("#verbinden-code").fill(code);
  await page.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("#verbinden-name").fill(name);
  await page.locator("[data-verbinden-name-submit]").click();
  await page.waitForURL(new RegExp(`/activity/${code}$`), { timeout: 20000 });
  await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
}

async function pick(page, figur, farbe) {
  await page.locator(`[data-act-figur-option="${figur}"]`).click();
  await page.locator(`[data-act-farbe-option="${farbe}"]`).click();
  await page.locator("[data-act-figur-fertig]").click();
  await page.waitForFunction(
    () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
    null,
    { timeout: 10000 },
  );
}

async function apiState(page, code) {
  return page.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" });
    return res.json();
  }, code);
}

async function visiblePhone(phones, selector) {
  for (const phone of phones) {
    if ((await phone.locator(selector).count()) > 0) {
      const vis = await phone.locator(selector).first().isVisible().catch(() => false);
      if (vis) return phone;
    }
  }
  return null;
}

const tvToken = await createTvSession();
const browser = await chromium.launch(LAUNCH);
const contexts = [];
const pageErrors = [];
let report = null;
let lastTv = null;
try {
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "de-DE" });
  await tvCtx.addCookies([{ name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  const phoneCtxs = [0, 1, 2].map(async () =>
    browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", hasTouch: true }),
  );
  const ctxs = await Promise.all(phoneCtxs);
  contexts.push(tvCtx, ...ctxs);
  const tv = await tvCtx.newPage();
  lastTv = tv;
  const [a, b, c] = await Promise.all(ctxs.map(async (ctx) => ctx.newPage()));
  for (const [name, page] of [["tv", tv], ["a", a], ["b", b], ["c", c]]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (e) => pageErrors.push(`${name}: ${String(e).slice(0, 160)}`));
  }

  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.locator('[data-act-menu="neu"]').click();
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  check("Lobby: Modus-Schalter vorhanden", (await tv.locator("[data-act-mode]").count()) === 3, code);

  await tv.locator("[data-act-mode='klassik']").click();
  await tv.waitForFunction(
    () => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik",
    null,
    { timeout: 8000 },
  );
  check(
    "Lobby: Klassik gewählt, Zählung und Offene Runden sichtbar",
    (await tv.locator("[data-act-mode='klassik']").getAttribute("aria-pressed")) === "true" &&
      (await tv.locator("[data-act-zaehlung]").count()) === 2 &&
      (await tv.locator("[data-act-offen]").getAttribute("aria-pressed")) === "true",
  );

  await joinPhone(a, code, "Nico");
  await joinPhone(b, code, "Selina");
  await joinPhone(c, code, "Lukas");
  // Lukas in Team 2, damit B und C gleichzeitig für dasselbe Rate-Team buzzern.
  await c.evaluate(async (roomCode) => {
    await fetch(`/api/activity/${roomCode}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "team", teamId: "t2" }),
    });
  }, code);
  await pick(a, "feder", "messing");
  await pick(b, "laterne", "moos");
  await pick(c, "tinte", "sand");
  await tv.waitForFunction(
    (roomCode) => {
      const rows = [...document.querySelectorAll("[data-act-lobby-code] [data-act-player]")];
      return rows.length === 3 && rows.every((r) => r.getAttribute("data-act-player-ready") === "true");
    },
    code,
    { timeout: 15000 },
  );

  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
  await a.locator("[data-act-risiko='4']").waitFor({ state: "visible", timeout: 10000 });
  check(
    "Klassik: kein Würfel, Handy A wählt Risiko 3/4/5, Handy B wartet",
    (await tv.locator("[data-act-tv-step='wurf']").count()) === 0 &&
      (await a.locator("[data-act-risiko]").count()) === 3 &&
      (await b.locator("[data-act-risiko-wait]").count()) === 1 &&
      (await b.locator("[data-act-wurf]").count()) === 0,
  );

  await a.locator("[data-act-risiko='4']").click();
  await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  await a.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 10000 });
  await a.locator("[data-act-term-zeigen]").click();
  await a.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
  const term = (await a.locator("[data-act-term]").innerText()).trim();
  const tvText = await tv.locator("body").innerText();
  const tvState = await apiState(tv, code);
  check(
    "Klassik: Handy A sieht Begriff nach „Begriff zeigen“, TV zeigt nie den Begriff",
    term.length > 0 &&
      tvText.includes("Risiko 4") &&
      !tvText.includes(term) &&
      tvState.term === null &&
      !JSON.stringify(tvState).includes(term),
    `term=${term} risiko=${tvState.risiko}`,
  );
  check(
    "Klassik: TV zeigt Risikostufe 4 groß, Handy B/C sehen den Begriff nicht",
    (await tv.locator("[data-act-tv-risiko='4']").count()) > 0 &&
      !(await b.locator("body").innerText()).includes(term) &&
      !(await c.locator("body").innerText()).includes(term),
  );
  check(
    "Offene Runde: Handy B und C zeigen Buzzer, TV zeigt rote Runde",
    (await b.locator("[data-act-buzzer]").isVisible()) &&
      (await c.locator("[data-act-buzzer]").isVisible()) &&
      (await tv.locator("[data-act-tv-offen]").count()) > 0,
  );

  // B und C buzzern gleichzeitig: genau eine Person gewinnt serverseitig.
  await Promise.all([
    b.locator("[data-act-buzzer]").click().catch(() => {}),
    c.locator("[data-act-buzzer]").click().catch(() => {}),
  ]);
  await tv.waitForSelector("[data-act-tv-buzzer]", { timeout: 8000 });
  const nachBuzz = await apiState(tv, code);
  const gewinner = nachBuzz.buzzer?.playerName ?? "";
  const tvBuzzText = await tv.locator("[data-act-tv-buzzer]").innerText();
  check(
    "Buzzer-Race: genau eine Person gewinnt serverseitig, TV zeigt den Namen",
    ["Selina", "Lukas"].includes(gewinner) && tvBuzzText.includes(gewinner),
    JSON.stringify({ buzzer: nachBuzz.buzzer, tvBuzzText }),
  );

  // Verstoß: TV-Taste neben Richtig/Weiter, Klassik ein Feld zurück, protokolliert.
  await a.locator("[data-act-fertig]").click();
  await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 8000 });
  const antwortCount = await tv.locator("[data-act-tv-answer]").count();
  await tv.locator("[data-act-tv-verstoss]").click();
  await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 8000 });
  const nachVerstoss = await apiState(tv, code);
  check(
    "Verstoß: 0 Punkte bzw. 1 Feld zurück (Klassik), kurz protokolliert, Richtig/Weiter bleibt",
    antwortCount === 2 &&
      nachVerstoss.verstoesse?.length === 1 &&
      nachVerstoss.players.find((p) => p.name === "Nico")?.feld === 3 &&
      nachVerstoss.players.find((p) => p.name === "Nico")?.punkte === 0,
    JSON.stringify({ antwortCount, verstoesse: nachVerstoss.verstoesse, feld: nachVerstoss.players.map((p) => `${p.name}:${p.feld}`) }),
  );

  // Nächster Zug (Lukas, Feld 30) mit Risiko 3 ins Ziel: sofort Podium mit Nochmal.
  const aktiver = await visiblePhone([b, c], "[data-act-risiko='3']");
  check("Klassik: nächstes Team ist am Handy mit Risikowahl dran", Boolean(aktiver));
  if (aktiver) {
    await aktiver.locator("[data-act-risiko='3']").click();
    await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 10000 });
    // Die Risikowahl darf jedes Teammitglied treffen; den Begriff hält die Person am Zug.
    let presenter = null;
    for (let i = 0; i < 20 && !presenter; i += 1) {
      presenter = await visiblePhone([b, c], "[data-act-fertig]");
      if (!presenter) await tv.waitForTimeout(150);
    }
    check("Klassik: Darsteller-Handy zeigt nach der Team-Risikowahl die Karte", Boolean(presenter));
    if (presenter) {
      await presenter.locator("[data-act-fertig]").click();
    }
    await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 8000 });
    await tv.locator("[data-act-tv-answer='richtig']").click();
    await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 10000 });
    const siegInfo = await tv.evaluate(() => {
      const root = document.querySelector("[data-act-brett-sieg]");
      return {
        present: Boolean(root),
        text: root ? root.innerText : document.body.innerText.slice(0, 800),
        winner: root?.querySelector("[data-act-tv-winner]")?.textContent?.trim() ?? "",
        podium: root?.querySelectorAll("[data-act-podium-platz]").length ?? 0,
        nochmal: Boolean(root?.querySelector("[data-act-sieg-nochmal]")),
        mvp: Boolean(root?.querySelector("[data-act-mvp]")),
      };
    });
    const siegText = siegInfo.text;
    const winner = siegInfo.winner;
    check(
      "Podium: Team/Figur im Ziel zeigt sofort Podium mit Nochmal",
      winner === "Lukas" &&
        /Podium/i.test(siegText) &&
        siegInfo.podium >= 1 &&
        siegInfo.nochmal &&
        siegInfo.mvp,
      JSON.stringify(siegInfo),
    );
    await tv.screenshot({ path: path.join(OUT, "00-podium-1920x1080.png") });
    await tv.locator("[data-act-sieg-nochmal]").click();
    await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 10000 });
    const neu = await apiState(tv, code);
    check(
      "Nochmal: Klassik bleibt, alle auf Start, kein Rundenlimit",
      neu.modus === "klassik" &&
        neu.step === "risiko" &&
        neu.players.every((p) => p.feld === 0 && p.punkte === 0) &&
        neu.totalRounds === 0,
      JSON.stringify({ modus: neu.modus, step: neu.step, feld: neu.players.map((p) => p.feld), totalRounds: neu.totalRounds }),
    );
  }

  await tv.screenshot({ path: path.join(OUT, "01-klassik-nach-rennochmal.png") });
  check("Keine Seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));
  report = { ok: failed === 0, results };
} catch (error) {
  let tvDump = "";
  try { tvDump = lastTv ? (await lastTv.evaluate(() => ({ url: location.href, text: document.body.innerText.slice(0, 600), sieg: document.querySelectorAll("[data-act-brett-sieg]").length, portal: document.querySelectorAll("[data-act-brett]").length }))) : "keinTV"; } catch {}
  check("Ablauf", false, `${String(error?.stack ?? error).slice(0, 700)} | dump=${JSON.stringify(tvDump)} | errors=${pageErrors.slice(0, 4).join(" | ")}`);
  report = { ok: false, results };
} finally {
  for (const ctx of contexts) await ctx?.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await prisma.session.deleteMany({ where: { deviceName: { startsWith: "Activity-AAA-Prüfung" } } }).catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}

writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
if (failed > 0) process.exit(1);
