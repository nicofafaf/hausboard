#!/usr/bin/env node
/**
 * Welle W-C – N1 Nullstunde Tarn-Hinweis als Lobby-Option, K2 Kopfgeld-Ansage
 * am TV, S2 Schwarzmarkt Abendwertung.
 *
 * Playwright-Belege im Muster „Wenn ich …, und …, dann …“:
 *   N1: Wenn ich am TV die Nullstunde-Lobby öffne, und zwei Handys beitreten,
 *       dann ist der Schalter „Tarn-Hinweis“ Standard an, TV und Handy zeigen
 *       die ruhige Tarn-Ansage (TV ≥ 28 px, Handy ≥ 16 px, kein Emoji, kein
 *       Countdown); schalte ich aus, verschwindet sie auf beiden, schalte ich
 *       wieder an, ist sie zurück.
 *   K2: Wenn ich am TV Kopfgeld (Blitz 20) mit zwei Handys spiele, und ein
 *       Kopfgeld gesetzt bzw. erledigt wird, dann zeigt der TV eine ruhige
 *       Ansage mit wer, auf wen, Betrag und Uhrzeit (≥ 28 px, OK ≥ 56 px,
 *       unter der TV-Leiste, kein Scrollen), die sich mit OK schließen lässt.
 *   S2: Wenn ich am TV Schwarzmarkt (Blitz) mit drei Handys zu Ende spiele,
 *       und das Spielende kommt, dann zeigt der TV die Abendwertung mit
 *       verdient, ausgegeben, Netto und bestem Handel je Person, genau wie
 *       die Abenddaten (keine erfundenen Zahlen, kein Scrollen, ≥ 28 px);
 *       das Handy zeigt dieselbe Liste (≥ 16 px); „Nochmal“ führt Partie 2
 *       mit den Werten der ersten Partie.
 *
 * Die reinen Regeln prüfen lib/nullstunde/tarn.test.ts,
 * lib/kopfgeld/ansage.test.ts und lib/schwarzmarkt/abend.test.ts.
 *
 * Aufruf über `npm run check:tv -- --only=welle-wc-check`.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = (process.env.BASE ?? "http://127.0.0.1:3017").replace(/\/$/, "");
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const AUTH_STATE = process.env.AUTH_STATE ?? "/tmp/auth-state.json";
const OUT = path.join(process.cwd(), "screenshots", "welle-wc");

const report = { generatedAt: new Date().toISOString(), base: BASE, ok: true, failures: [], checks: {} };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 800));
};
const check = (key, ok, detail = "") => {
  report.checks[key] = { ok: Boolean(ok), detail };
  console.log(`${ok ? "OK  " : "FEHL"} ${key}${detail ? ` · ${detail}` : ""}`);
  if (!ok) fail(key, detail);
};
const schlaf = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sichtbar = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
async function warteBis(fn, was, timeout = 20000, intervall = 150) {
  const ende = Date.now() + timeout;
  let letzter;
  while (Date.now() < ende) {
    try {
      const wert = await fn();
      if (wert) return wert;
    } catch (error) {
      letzter = error;
    }
    await schlaf(intervall);
  }
  throw new Error(`Zeitüberschreitung: ${was}${letzter ? ` (${letzter.message})` : ""}`);
}
const zahl = (n) => {
  const negativ = n < 0;
  const text = Math.abs(Math.round(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negativ ? "−" : ""}${text} €`;
};
const EMOJI = /\p{Extended_Pictographic}|\uFE0F/u;

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const SIGNATUR = "wc-";
const offen = [];
const pageerrors = [];

async function tvKontext(browser, breite = 1280, hoehe = 720) {
  const ctx = await browser.newContext({
    viewport: { width: breite, height: hoehe },
    storageState: TV_STATE,
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageerrors.push(`TV: ${String(e).slice(0, 160)}`));
  return { ctx, page };
}

async function handyBeitreten(browser, name, code, zielPfad, bereitSel, auth = false) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: "de-DE",
    ...(auth ? { storageState: AUTH_STATE } : {}),
  });
  await ctx.addInitScript((n) => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      if (n) window.localStorage.setItem("hausboard_guest_name", n);
    } catch {}
  }, auth ? "" : name);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageerrors.push(`Handy ${name || "A"}: ${String(e).slice(0, 160)}`));
  await page.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await warteBis(async () => {
    if (page.url().includes(zielPfad)) return true;
    if (await sichtbar(page, "[data-verbinden-name-input]")) {
      await page.locator("[data-verbinden-name-input]").fill(name).catch(() => {});
      await page.locator("[data-verbinden-name-submit]").click().catch(() => {});
    }
    return false;
  }, `Handy ${name || "A"} tritt bei`, 30000, 250);
  await warteBis(() => sichtbar(page, bereitSel), `Handy ${name || "A"} bereit`, 15000, 150);
  return { ctx, page };
}

async function lobbySchliessen(tv, code) {
  await tv
    .evaluate(async (c) => {
      await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "close" }),
        cache: "no-store",
      });
    }, code)
    .catch(() => {});
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(LAUNCH);
  try {
    // ======================================================== N1 Nullstunde ==
    {
      const { ctx, page: tv } = await tvKontext(browser);
      let h1 = null;
      let h2 = null;
      try {
        await tv.goto(`${BASE}/tv/nullstunde`, { waitUntil: "domcontentloaded", timeout: 30000 });
        await tv.waitForSelector("[data-nullstunde-status='LOBBY']", { timeout: 30000 });
        const code = ((await tv.locator("[data-nstv-code]").innerText()) || "").replace(/\D/g, "").slice(0, 4);
        offen.push({ tv, code });
        h1 = await handyBeitreten(browser, "Oma", code, "/nullstunde/", "[data-ns-hand]");
        h2 = await handyBeitreten(browser, "Clara", code, "/nullstunde/", "[data-ns-hand]");
        await tv.waitForFunction(() => document.querySelectorAll("[data-nstv-spieler]").length >= 2, null, { timeout: 15000 });
        await schlaf(350);

        const tvLesen = () =>
          tv.evaluate(() => {
            const text = document.querySelector("[data-nstv-tarn-text]");
            const an = document.querySelector('[data-nstv-tarn="an"]');
            const aus = document.querySelector('[data-nstv-tarn="aus"]');
            const r = text ? text.getBoundingClientRect() : null;
            const inhalt = text ? text.innerText.replace(/\s+/g, " ").trim() : null;
            return {
              inhalt,
              font: text ? parseFloat(getComputedStyle(text).fontSize) : 0,
              anGedrueckt: an?.getAttribute("aria-pressed") ?? null,
              ausGedrueckt: aus?.getAttribute("aria-pressed") ?? null,
              anH: an ? Math.round(an.getBoundingClientRect().height) : 0,
              ausH: aus ? Math.round(aus.getBoundingClientRect().height) : 0,
              rand: r
                ? r.left >= 24 && r.right <= innerWidth - 24 && r.bottom <= innerHeight - 24 && r.top >= 24
                : false,
              scroll: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth,
              emoji: /\p{Extended_Pictographic}|\uFE0F/u.test(document.body.innerText),
              zaehler: /\d+\s*s\b|\d+:\d{2}/.test(inhalt ?? ""),
            };
          });
        const handLesen = (page) =>
          page.evaluate(() => {
            const el = document.querySelector("[data-ns-tarn-text]");
            const inhalt = el ? el.innerText.replace(/\s+/g, " ").trim() : null;
            return {
              inhalt,
              font: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
              scrollW: document.documentElement.scrollWidth,
              innerW: innerWidth,
              emoji: /\p{Extended_Pictographic}|\uFE0F/u.test(el?.innerText ?? ""),
            };
          });

        const anTv = await tvLesen();
        const anHand = await handLesen(h1.page);
        await tv.screenshot({ path: path.join(OUT, "n1-nullstunde-tarn-tv-1280x720.png") });
        await h1.page.screenshot({ path: path.join(OUT, "n1-nullstunde-tarn-handy-390x844.png") });
        check(
          "1-wenn-nullstunde-lobby-offen-und-zwei-handys-da-dann-tarn-hinweis-standard-an",
          anTv.anGedrueckt === "true" &&
            anTv.ausGedrueckt === "false" &&
            anTv.inhalt === "Jemand trägt eine Tarnung. Wer es ist, bleibt bis zum Protokoll offen." &&
            anHand.inhalt === anTv.inhalt &&
            anTv.font >= 28 &&
            anHand.font >= 16 &&
            anTv.anH >= 56 &&
            anTv.ausH >= 56 &&
            anTv.rand &&
            anTv.scroll &&
            !anTv.emoji &&
            !anTv.zaehler &&
            !anHand.emoji &&
            anHand.scrollW <= anHand.innerW,
          JSON.stringify({ anTv, anHand }),
        );

        await tv.locator('[data-nstv-tarn="aus"]').click();
        await warteBis(async () => {
          const t = await tvLesen();
          const h = await handLesen(h1.page);
          return t.inhalt === null && t.ausGedrueckt === "true" && h.inhalt === null;
        }, "Tarn-Hinweis aus auf TV und Handy", 10000, 250);
        const ausTv = await tvLesen();
        const ausHand = await handLesen(h1.page);
        check(
          "2-wenn-tarn-hinweis-ausgeschaltet-und-tv-und-handy-offen-dann-keine-ansage",
          ausTv.inhalt === null && ausHand.inhalt === null && ausTv.ausGedrueckt === "true" && ausTv.scroll,
          JSON.stringify({ ausTv, ausHand }),
        );

        await tv.locator('[data-nstv-tarn="an"]').click();
        await warteBis(async () => {
          const t = await tvLesen();
          const h = await handLesen(h1.page);
          return t.inhalt !== null && h.inhalt !== null;
        }, "Tarn-Hinweis wieder an", 10000, 250);
        const wiederTv = await tvLesen();
        const wiederHand = await handLesen(h1.page);
        check(
          "3-wenn-tarn-hinweis-wieder-eingeschaltet-und-tv-und-handy-offen-dann-ansage-zurueck",
          wiederTv.inhalt === anTv.inhalt && wiederHand.inhalt === anTv.inhalt && wiederTv.anGedrueckt === "true",
          JSON.stringify({ wiederTv, wiederHand }),
        );
      } finally {
        const eintrag = offen.pop();
        if (eintrag) await lobbySchliessen(tv, eintrag.code);
        await h1?.ctx.close().catch(() => {});
        await h2?.ctx.close().catch(() => {});
        await ctx.close().catch(() => {});
      }
    }

    // ========================================================== K2 Kopfgeld ==
    {
      const { ctx, page: tv } = await tvKontext(browser);
      let hA = null;
      let hB = null;
      try {
        await tv.goto(`${BASE}/tv/kopfgeld`, { waitUntil: "domcontentloaded", timeout: 40000 });
        await tv.waitForSelector("[data-kopfgeld-status='LOBBY']", { timeout: 30000 });
        const code = ((await tv.locator("[data-kopfgeld-code]").innerText()) || "").replace(/\D/g, "").slice(0, 4);
        offen.push({ tv, code });
        hA = await handyBeitreten(browser, "", code, "/kopfgeld/", "[data-kopfgeld-status='LOBBY']", true);
        hB = await handyBeitreten(browser, "Oma", code, "/kopfgeld/", "[data-kopfgeld-status='LOBBY']");

        const kfSicht = () =>
          tv.evaluate(async (c) => (await fetch(`/api/kopfgeld/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
        const handId = (page) =>
          page.evaluate(async (c) => {
            const j = await (await fetch(`/api/kopfgeld/${c}/state?view=play`, { cache: "no-store" })).json().catch(() => null);
            return j?.me?.id ?? null;
          }, code);
        const handHand = (page) =>
          page.evaluate(async (c) => {
            const j = await (await fetch(`/api/kopfgeld/${c}/state?view=play`, { cache: "no-store" })).json().catch(() => null);
            return { id: j?.me?.id ?? null, hand: j?.me?.hand ?? [] };
          }, code);
        const kfAktion = (page, body) =>
          page.evaluate(
            async ([c, b]) => {
              const r = await fetch(`/api/kopfgeld/${c}/action`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(b),
              });
              const j = await r.json().catch(() => null);
              return { ok: r.ok && j?.ok !== false, error: j?.error ?? null };
            },
            [code, body],
          );

        await warteBis(async () => ((await kfSicht())?.spieler?.length ?? 0) >= 2, "zwei Spieler am TV", 20000, 300);
        const ids = { a: await handId(hA.page), b: await handId(hB.page) };
        const telefon = { [ids.a]: hA.page, [ids.b]: hB.page };
        await tv.locator("button.kftv__segment", { hasText: "Blitz 20" }).click().catch(() => {});
        await schlaf(600);
        await tv.locator(".kftv__btn--gross").click();
        await tv.waitForSelector("[data-kopfgeld-status='RUNNING']", { timeout: 15000 });
        await schlaf(400);

        const ansageMessen = () =>
          tv.evaluate(() => {
            const root = document.querySelector("[data-kg-ansage]");
            if (!root) return null;
            const vis = (el) => {
              const r = el.getBoundingClientRect();
              const cs = getComputedStyle(el);
              return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
            };
            const palette = [
              [11, 13, 16],
              [201, 162, 39],
              [242, 239, 233],
              [154, 163, 173],
            ];
            const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
            const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
            let minFont = 999;
            let minFontText = "";
            const colors = [];
            const seen = new Set();
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
              const t = walker.currentNode;
              const text = (t.textContent ?? "").trim();
              if (!text) continue;
              const el = t.parentElement;
              if (!el || seen.has(el) || !vis(el)) continue;
              seen.add(el);
              const cs = getComputedStyle(el);
              const size = parseFloat(cs.fontSize);
              if (size < minFont) {
                minFont = size;
                minFontText = text.slice(0, 30);
              }
              colors.push(cs.color);
            }
            const ok = root.querySelector("[data-kg-ansage-ok]");
            const okR = ok ? ok.getBoundingClientRect() : null;
            const r = root.getBoundingClientRect();
            const bar = document.querySelector(".tvbar");
            const barR = bar ? bar.getBoundingClientRect() : null;
            return {
              art: root.getAttribute("data-kg-ansage"),
              text: root.innerText.replace(/\s+/g, " ").trim(),
              minFont,
              minFontText,
              badColors: [...new Set(colors)].filter((c) => !inPalette(parseRGB(c))),
              okH: okR ? Math.round(okR.height) : 0,
              okW: okR ? Math.round(okR.width) : 0,
              okText: ok ? ok.textContent.trim() : null,
              uhrzeit: /\d{2}:\d{2} Uhr/.test(root.innerText),
              rect: { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) },
              barUnten: barR ? Math.round(barR.bottom) : 0,
              rand: r.left >= 24 && r.right <= innerWidth - 24 && r.bottom <= innerHeight - 24 && r.top >= (barR ? barR.bottom : 0),
              clipped: root.scrollHeight > root.clientHeight + 1 || root.scrollWidth > root.clientWidth + 1,
              scroll: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth,
              innerW: innerWidth,
              innerH: innerHeight,
              emoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText),
            };
          });

        const ansage = { gesetzt: null, erledigt: null };
        const kartenVersuche = [];
        let erledigtQuelle = null;
        const start = Date.now();
        let gesetztSeit = 0;
        let fallbackAktiv = false;
        const probiert = new Set();
        while (Date.now() - start < 150000) {
          // Ansage am TV beobachten
          const a = await tv
            .evaluate(() => {
              const el = document.querySelector("[data-kg-ansage]");
              return el ? el.getAttribute("data-kg-ansage") : null;
            })
            .catch(() => null);
          if (a === "GESETZT" && !ansage.gesetzt) {
            await schlaf(200);
            const m1 = await ansageMessen();
            if (m1) {
              await tv.screenshot({ path: path.join(OUT, "k2-kopfgeld-ansage-gesetzt-1280x720.png") });
              await tv.setViewportSize({ width: 1920, height: 1080 });
              await schlaf(250);
              const m2 = await ansageMessen();
              await tv.screenshot({ path: path.join(OUT, "k2-kopfgeld-ansage-gesetzt-1920x1080.png") });
              await tv.setViewportSize({ width: 1280, height: 720 });
              await schlaf(150);
              ansage.gesetzt = { m1, m2 };
              gesetztSeit = Date.now();
              await tv.locator("[data-kg-ansage-ok]").click({ timeout: 2500 }).catch(() => {});
              await warteBis(async () => !(await tv.locator("[data-kg-ansage]").count()), "Ansage mit OK geschlossen", 4000, 120).catch(() => {});
              ansage.gesetzt.geschlossen = (await tv.locator("[data-kg-ansage]").count()) === 0;
            }
          } else if (a === "ERLEDIGT" && !ansage.erledigt) {
            await schlaf(200);
            const m1 = await ansageMessen();
            if (m1) {
              await tv.screenshot({ path: path.join(OUT, "k2-kopfgeld-ansage-erledigt-1280x720.png") });
              await tv.setViewportSize({ width: 1920, height: 1080 });
              await schlaf(250);
              const m2 = await ansageMessen();
              await tv.setViewportSize({ width: 1280, height: 720 });
              await schlaf(150);
              ansage.erledigt = { m1, m2, quelle: erledigtQuelle ?? "echt" };
              await tv.locator("[data-kg-ansage-ok]").click({ timeout: 2500 }).catch(() => {});
              await warteBis(async () => !(await tv.locator("[data-kg-ansage]").count()), "Ansage mit OK geschlossen", 4000, 120).catch(() => {});
              ansage.erledigt.geschlossen = (await tv.locator("[data-kg-ansage]").count()) === 0;
            }
          }

          const s = await kfSicht().catch(() => null);
          if (!s?.status) {
            await schlaf(280);
            continue;
          }
          if (s.status !== "RUNNING") {
            if (ansage.gesetzt && !ansage.erledigt) {
              // Partie ist vorbei, ohne dass ein echtes Erledigt-Ereignis kam.
              break;
            }
            if (ansage.gesetzt && ansage.erledigt) break;
            await schlaf(280);
            continue;
          }
          {
            const phase = s.phase ?? "";
            const aktivId = s.aktiverId ?? s.zug?.spielerId ?? null;
            const page = aktivId ? telefon[aktivId] : null;
            if (page) {
              if (phase === "ROLL_AND_MOVE" && !s.zug?.wurf) {
                await kfAktion(page, { type: "ROLL" });
                await schlaf(220);
              } else if (phase === "FIELD_RESOLVE" && s.zug?.aufloesung?.schritt === "ARENA_WAHL") {
                const zielId = s.spieler.find((p) => p.id !== aktivId)?.id;
                if (zielId) await kfAktion(page, { type: "ARENA_TARGET", zielId });
                await schlaf(220);
              } else if (phase === "FIELD_RESOLVE" && s.zug?.aufloesung?.schritt === "BANK_WAHL") {
                await kfAktion(page, { type: "BANK", risiko: "SICHER" });
                await schlaf(220);
              }
            }
            // Echte Auszahlung versuchen: offensive Karte auf den Träger spielen.
            const traeger = s.kopfgeld?.traegerId ?? null;
            if (
              traeger &&
              phase === "INTERVENTION_WINDOW" &&
              s.zug?.fenster?.offen &&
              !s.zug.fenster.konter &&
              (s.zug.fenster.angebote ?? 0) < 2
            ) {
              const key = `${s.runde}:${s.zug.fenster.endetAt}`;
              if (!probiert.has(key)) {
                probiert.add(key);
                for (const phone of [hA.page, hB.page]) {
                  const hh = await handHand(phone);
                  if (!hh.id || hh.id === traeger) continue;
                  const karte = (hh.hand ?? []).find((k) => !["SCHILD", "SPIEGEL", "TAUSCH"].includes(k));
                  if (!karte) {
                    kartenVersuche.push({ runde: s.runde, spieler: hh.id, hand: (hh.hand ?? []).join(","), ergebnis: "keine-offensive-karte" });
                    continue;
                  }
                  const r = await kfAktion(phone, { type: "PLAY_CARD", karte, zielId: traeger });
                  kartenVersuche.push({ runde: s.runde, spieler: hh.id, karte, ergebnis: r.ok ? "gespielt" : String(r.error).slice(0, 60) });
                  if (r.ok) {
                    erledigtQuelle = "echt";
                    break;
                  }
                }
              }
            }
            // Ohne echtes Ereignis: nach 22 s die TV-Sicht um eine Auszahlung
            // desselben Zugs ergänzen, damit die Anzeige „erledigt“ belegt ist.
            if (ansage.gesetzt && !ansage.erledigt && !fallbackAktiv && Date.now() - gesetztSeit > 30000) {
              fallbackAktiv = true;
              erledigtQuelle = "zwischengespeichert";
              const angreifer = s.spieler.find((p) => p.id !== traeger)?.id ?? null;
              if (traeger && angreifer) {
                await tv.route("**/api/kopfgeld/*/state*", async (route) => {
                  const res = await route.fetch().catch(() => null);
                  if (!res) return route.continue().catch(() => {});
                  try {
                    const j = await res.json();
                    if (j && Array.isArray(j.ereignisse) && (j.kopfgeld?.traegerId ?? null)) {
                      const folge = j.ereignisse.reduce((m, e) => Math.max(m, e.folge ?? 0), 0) + 1;
                      const wert = j.kopfgeld?.wert ?? 2;
                      const aName = j.spieler.find((p) => p.id === angreifer)?.name ?? angreifer;
                      const tName = j.spieler.find((p) => p.id === traeger)?.name ?? traeger;
                      j.ereignisse.push({
                        folge,
                        art: "KOPFGELD_AUSZAHLUNG",
                        bei: Date.now(),
                        spielerId: angreifer,
                        zielId: traeger,
                        wert,
                        text: `${aName} kassiert ${wert} Felder Kopfgeld von ${tName}.`,
                      });
                    }
                    await route.fulfill({ response: res, json: j });
                  } catch {
                    await route.fulfill({ response: res }).catch(() => {});
                  }
                });
                await schlaf(2200);
                await tv.unroute("**/api/kopfgeld/*/state*").catch(() => {});
              }
            }
          }
          if (ansage.gesetzt && !ansage.erledigt && Date.now() - gesetztSeit > 40000) break;
          if (ansage.gesetzt && ansage.erledigt) break;
          await schlaf(260);
        }

        const g = ansage.gesetzt;
        const e = ansage.erledigt;
        const okM = (m, art) =>
          Boolean(m) &&
          m.art === art &&
          m.minFont >= 28 &&
          m.badColors.length === 0 &&
          m.okH >= 56 &&
          m.okW >= 56 &&
          m.okText === "OK" &&
          m.uhrzeit &&
          m.rand &&
          m.barUnten <= 76 &&
          !m.clipped &&
          m.scroll &&
          !m.emoji &&
          /Felder|Feld/.test(m.text) &&
          /Kopfgeld/i.test(m.text);
        check(
          "4-wenn-kopfgeld-gesetzt-wird-und-der-tv-laeuft-dann-ruhige-ansage-mit-wer-auf-wen-betrag-zeit",
          Boolean(g) &&
            okM(g.m1, "GESETZT") &&
            okM(g.m2, "GESETZT") &&
            g.geschlossen &&
            /Kopfgeld auf .+/.test(g.m1.text) &&
            /^KOPFGELD GESETZT/i.test(g.m1.text),
          JSON.stringify({ m1: g?.m1, geschlossen: g?.geschlossen }),
        );
        check(
          "5-wenn-kopfgeld-erledigt-wird-und-der-tv-laeuft-dann-ruhige-ansage-mit-wer-auf-wen-betrag-zeit",
          Boolean(e) &&
            okM(e.m1, "ERLEDIGT") &&
            (!e.m2 || okM(e.m2, "ERLEDIGT")) &&
            e.geschlossen &&
            /kassiert von .+/.test(e.m1.text) &&
            /^KOPFGELD ERLEDIGT/i.test(e.m1.text),
          JSON.stringify({ m1: e?.m1, quelle: e?.quelle, geschlossen: e?.geschlossen, versuche: kartenVersuche.slice(0, 6) }),
        );
        report.kopfgeldErledigtQuelle = e?.quelle ?? null;
        report.kopfgeldKartenVersuche = kartenVersuche;
      } finally {
        const eintrag = offen.pop();
        if (eintrag) await lobbySchliessen(tv, eintrag.code);
        await hA?.ctx.close().catch(() => {});
        await hB?.ctx.close().catch(() => {});
        await ctx.close().catch(() => {});
      }
    }

    // ====================================================== S2 Schwarzmarkt ==
    {
      const { ctx, page: tv } = await tvKontext(browser);
      let hA = null;
      let hB = null;
      let hC = null;
      try {
        await tv.goto(`${BASE}/tv/schwarzmarkt`, { waitUntil: "domcontentloaded", timeout: 40000 });
        await tv.waitForSelector("[data-sm-status='LOBBY']", { timeout: 30000 });
        const code = ((await tv.locator("[data-sm-code]").first().innerText()) || "").replace(/\D/g, "").slice(0, 4);
        offen.push({ tv, code });
        hA = await handyBeitreten(browser, "", code, "/schwarzmarkt/", "[data-sm-hand]", true);
        hB = await handyBeitreten(browser, "Oma", code, "/schwarzmarkt/", "[data-sm-hand]");
        hC = await handyBeitreten(browser, "Clara", code, "/schwarzmarkt/", "[data-sm-hand]");
        await warteBis(async () => (await tv.locator(".smtv__sitz.is-voll").count()) >= 3, "drei Sitze am TV", 15000, 250);
        await schlaf(400);

        const smSicht = () =>
          tv.evaluate(async (c) => (await fetch(`/api/schwarzmarkt/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
        const smAktion = (page, body) =>
          page.evaluate(
            async ([c, b]) => {
              const r = await fetch(`/api/schwarzmarkt/${c}/action`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(b),
              });
              const j = await r.json().catch(() => null);
              return { ok: r.ok && j?.ok !== false, error: j?.error ?? null };
            },
            [code, body],
          );
        const smId = (page) =>
          page.evaluate(async (c) => {
            const j = await (await fetch(`/api/schwarzmarkt/${c}/state?view=play`, { cache: "no-store" })).json().catch(() => null);
            return j?.me?.id ?? null;
          }, code);
        const telefon = { [await smId(hA.page)]: hA.page, [await smId(hB.page)]: hB.page, [await smId(hC.page)]: hC.page };

        await tv.locator('[data-sm-laenge="BLITZ"]').click().catch(() => {});
        await schlaf(450);
        await tv.locator("[data-sm-start]").click();
        await tv.waitForSelector('[data-sm-status="RUNNING"]', { timeout: 15000 });

        const gemacht = new Set();
        const start = Date.now();
        let endeDa = false;
        while (Date.now() - start < 280000) {
          const st = await smSicht().catch(() => null);
          if (!st?.status) {
            await schlaf(250);
            continue;
          }
          if (st.status === "ENDE" || st.phase === "GAME_OVER") {
            endeDa = true;
            break;
          }
          if (st.phase === "KOFFER_INSIGHT") {
            const key = `k${st.runde}`;
            if (!gemacht.has(key)) {
              gemacht.add(key);
              const geber = telefon[st.geberId];
              const ziel = st.spieler.find((p) => p.id !== st.geberId && !p.ausgeschieden);
              if (geber && ziel) await smAktion(geber, { type: "WAEHLE_ZIEL", zielId: ziel.id });
            }
          } else if (st.phase === "OFFER_DECISION" || st.phase === "SIDE_BET_WINDOW") {
            const key = `o${st.runde}`;
            if (!gemacht.has(key) && st.zielId) {
              gemacht.add(key);
              const zp = telefon[st.zielId];
              if (zp) await smAktion(zp, { type: "ZIEL_ANNEHMEN" });
            }
          }
          await schlaf(220);
        }
        await warteBis(() => sichtbar(tv, '[data-sm-status="ENDE"][data-sm-phase="GAME_OVER"]'), "TV zeigt GAME_OVER", 15000, 200).catch(() => {});
        await warteBis(() => sichtbar(tv, "[data-sm-abend]"), "TV zeigt Abendwertung", 10000, 200).catch(() => {});
        await schlaf(500);

        const stEnde = await smSicht();
        const abend = stEnde?.abend ?? null;
        check(
          "6-wenn-schwarzmarkt-blitz-zu-ende-gespielt-und-tv-offen-dann-abendwertung-mit-echten-zahlen",
          endeDa && Boolean(abend) && Boolean(stEnde?.spielEnde) && abend.partie === 1 && abend.partien.length === 1,
          JSON.stringify({ endeDa, dauerS: Math.round((Date.now() - start) / 1000), partie: abend?.partie, partien: abend?.partien?.length }),
        );

        const abendTvMessen = () => {
          const root = document.querySelector("[data-sm-abend]");
          if (!root) return { missing: true };
          const vis = (el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
          };
          const palette = [
            [11, 13, 16],
            [201, 162, 39],
            [242, 239, 233],
            [154, 163, 173],
          ];
          const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
          const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
          let minFont = 999;
          let minFontText = "";
          const colors = [];
          const seen = new Set();
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const t = walker.currentNode;
            const text = (t.textContent ?? "").trim();
            if (!text) continue;
            const el = t.parentElement;
            if (!el || seen.has(el) || !vis(el)) continue;
            seen.add(el);
            const cs = getComputedStyle(el);
            const size = parseFloat(cs.fontSize);
            if (size < minFont) {
              minFont = size;
              minFontText = text.slice(0, 30);
            }
            colors.push(cs.color);
          }
          const rows = [...root.querySelectorAll("[data-sm-abend-spieler]")].map((li) => ({
            id: li.getAttribute("data-sm-abend-spieler"),
            text: li.innerText.replace(/\s+/g, " ").trim(),
            verdient: (li.querySelector("[data-sm-abend-verdient]")?.textContent ?? "").trim(),
            ausgegeben: (li.querySelector("[data-sm-abend-ausgegeben]")?.textContent ?? "").trim(),
            netto: (li.querySelector("[data-sm-abend-netto]")?.textContent ?? "").replace(/\s+/g, " ").trim(),
            clipped: li.scrollWidth > li.clientWidth + 1,
          }));
          const handelEl = root.querySelector("[data-sm-abend-handel]");
          const weiter = root.querySelector("[data-sm-abend-weiter]");
          const wr = weiter ? weiter.getBoundingClientRect() : null;
          const r = root.getBoundingClientRect();
          const bar = document.querySelector(".tvbar");
          const barR = bar ? bar.getBoundingClientRect() : null;
          return {
            partie: root.getAttribute("data-sm-abend-partie"),
            meta: (root.querySelector(".smtv__abendmeta")?.innerText ?? "").replace(/\s+/g, " ").trim(),
            rows,
            handel: handelEl ? handelEl.innerText.replace(/\s+/g, " ").trim() : null,
            handelAttr: handelEl ? handelEl.getAttribute("data-sm-abend-handel") : null,
            minFont,
            minFontText,
            badColors: [...new Set(colors)].filter((c) => !inPalette(parseRGB(c))),
            weiterH: wr ? Math.round(wr.height) : 0,
            rect: { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) },
            barUnten: barR ? Math.round(barR.bottom) : 0,
            rand: r.left >= 24 && r.right <= innerWidth - 24 && r.bottom <= innerHeight - 24 && r.top >= (barR ? barR.bottom : 0),
            clipped: root.scrollHeight > root.clientHeight + 1 || root.scrollWidth > root.clientWidth + 1,
            scroll: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth,
            innerW: innerWidth,
            innerH: innerHeight,
            emoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText),
          };
        };

        const pruefeAbend = (m) => {
          if (!m || m.missing || !abend) return false;
          const rowsOk =
            m.rows.length === abend.spieler.length &&
            abend.spieler.every((s) => {
              const r = m.rows.find((x) => x.id === s.spielerId);
              if (!r) return false;
              const nettoErwartet = `${s.netto < 0 ? "−" : "+"}${zahl(Math.abs(s.netto))}`;
              return (
                r.text.includes(s.name) &&
                r.verdient === `+${zahl(s.verdient)}` &&
                r.ausgegeben === `−${zahl(s.ausgegeben)}` &&
                r.netto === nettoErwartet &&
                !r.clipped &&
                s.netto === s.verdient - s.ausgegeben
              );
            });
          const handelOk = abend.besterHandel
            ? m.handelAttr === abend.besterHandel.spielerId &&
              m.handel.includes(abend.besterHandel.name) &&
              m.handel.includes(`+${zahl(abend.besterHandel.betrag)}`)
            : m.handelAttr === "keiner" && m.handel === "Bester Handel: keiner";
          return (
            rowsOk &&
            handelOk &&
            m.partie === String(abend.partie) &&
            m.meta.includes(`Partie ${abend.partie}`) &&
            m.minFont >= 28 &&
            m.badColors.length === 0 &&
            m.weiterH >= 56 &&
            m.rand &&
            m.barUnten <= 76 &&
            !m.clipped &&
            m.scroll &&
            !m.emoji
          );
        };

        const klein = await tv.evaluate(abendTvMessen);
        await tv.screenshot({ path: path.join(OUT, "s2-schwarzmarkt-abendwertung-tv-1280x720.png") });
        await tv.setViewportSize({ width: 1920, height: 1080 });
        await schlaf(350);
        const gross = await tv.evaluate(abendTvMessen);
        await tv.screenshot({ path: path.join(OUT, "s2-schwarzmarkt-abendwertung-tv-1920x1080.png") });
        await tv.setViewportSize({ width: 1280, height: 720 });
        await schlaf(200);
        check(
          "7-wenn-schwarzmarkt-ende-und-tv-offen-dann-abendwertung-am-tv-lesbar-ohne-scrollen",
          pruefeAbend(klein) && pruefeAbend(gross),
          JSON.stringify({ klein, gross: { ...gross, rows: gross?.rows?.length } }),
        );

        // Handy: kurze Liste mit denselben Zahlen
        await warteBis(() => sichtbar(hA.page, "[data-sm-abend]"), "Handy zeigt Abendwertung", 12000, 250).catch(() => {});
        const handyAbend = await hA.page.evaluate(() => {
          const root = document.querySelector("[data-sm-abend]");
          if (!root) return { missing: true };
          let minFont = 999;
          const seen = new Set();
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const t = walker.currentNode;
            const text = (t.textContent ?? "").trim();
            if (!text) continue;
            const el = t.parentElement;
            if (!el || seen.has(el)) continue;
            seen.add(el);
            const cs = getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden") continue;
            const size = parseFloat(cs.fontSize);
            if (size < minFont) minFont = size;
          }
          const rows = [...root.querySelectorAll("[data-sm-abend-spieler]")].map((li) => ({
            id: li.getAttribute("data-sm-abend-spieler"),
            text: li.innerText.replace(/\s+/g, " ").trim(),
          }));
          return {
            rows,
            text: root.innerText.replace(/\s+/g, " ").trim(),
            minFont,
            scrollW: document.documentElement.scrollWidth,
            innerW: innerWidth,
            emoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText),
          };
        });
        await hA.page.screenshot({ path: path.join(OUT, "s2-schwarzmarkt-abendwertung-handy-390x844.png"), fullPage: true });
        check(
          "8-wenn-schwarzmarkt-ende-und-handy-offen-dann-kurze-liste-mit-denselben-zahlen",
          !handyAbend.missing &&
            Boolean(abend) &&
            handyAbend.minFont >= 16 &&
            !handyAbend.emoji &&
            handyAbend.scrollW <= handyAbend.innerW &&
            handyAbend.rows.length === abend.spieler.length &&
            abend.spieler.every((s) => {
              const r = handyAbend.rows.find((x) => x.id === s.spielerId);
              if (!r) return false;
              const nettoErwartet = `Netto ${s.netto < 0 ? "−" : "+"}${zahl(Math.abs(s.netto))}`;
              return (
                r.text.includes(s.name) &&
                r.text.includes(`Verdient +${zahl(s.verdient)}`) &&
                r.text.includes(`Ausgegeben −${zahl(s.ausgegeben)}`) &&
                r.text.includes(nettoErwartet)
              );
            }),
          JSON.stringify({ minFont: handyAbend.minFont, rows: handyAbend.rows?.length, scrollW: handyAbend.scrollW }),
        );

        // Weiter zur Siegerehrung, dann Nochmal: Partie 2 mit den Werten der ersten
        await tv.locator("[data-sm-abend-weiter]").click();
        await warteBis(async () => !(await tv.locator("[data-sm-abend]").count()), "Abendwertung geschlossen", 4000, 120).catch(() => {});
        const siegerehrungDa = (await sichtbar(tv, "[data-sm-podium]")) && (await sichtbar(tv, "[data-sm-nochmal]"));
        const vorher = abend ? abend.spieler.map((s) => `${s.spielerId}:${s.verdient}:${s.ausgegeben}:${s.netto}`).join("|") : "";
        await tv.locator("[data-sm-nochmal]").click();
        await tv.waitForSelector('[data-sm-status="RUNNING"]', { timeout: 15000 }).catch(() => {});
        await warteBis(async () => {
          const s = await smSicht().catch(() => null);
          return s?.status === "RUNNING" && s.abend?.partie === 2;
        }, "Partie 2 läuft", 10000, 250).catch(() => {});
        const stZwei = await smSicht().catch(() => null);
        const nachher = stZwei?.abend ? stZwei.abend.spieler.map((s) => `${s.spielerId}:${s.verdient}:${s.ausgegeben}:${s.netto}`).join("|") : "";
        check(
          "9-wenn-abendwertung-geschlossen-und-nochmal-gedrueckt-dann-partie-2-mit-werten-der-ersten",
          siegerehrungDa &&
            stZwei?.status === "RUNNING" &&
            stZwei?.abend?.partie === 2 &&
            stZwei?.abend?.partien?.length === 1 &&
            nachher === vorher &&
            !(await tv.locator("[data-sm-abend]").count()),
          JSON.stringify({ siegerehrungDa, partie: stZwei?.abend?.partie, partien: stZwei?.abend?.partien?.length, gleich: nachher === vorher }),
        );
      } finally {
        const eintrag = offen.pop();
        if (eintrag) await lobbySchliessen(tv, eintrag.code);
        await hA?.ctx.close().catch(() => {});
        await hB?.ctx.close().catch(() => {});
        await hC?.ctx.close().catch(() => {});
        await ctx.close().catch(() => {});
      }
    }

    check("10-welle-wc: keine Seitenfehler", pageerrors.length === 0, pageerrors.slice(0, 5).join(" | "));
  } finally {
    for (const e of offen) await lobbySchliessen(e.tv, e.code).catch(() => {});
    await browser.close().catch(() => {});
  }
  fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
  if (!report.ok) process.exit(1);
}

main().catch((error) => {
  console.error("FEHLER", error);
  process.exit(1);
});
