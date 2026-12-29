#!/usr/bin/env node
/**
 * Activity am Handy vollständig: Lobby (Figur und Farbe), Spielansicht mit
 * Risiko, Begriff, Joker und Buzzer, Wertung und Sieg – durchgespielt mit
 * zwei Handys (Nico angemeldet, Oma als Gast) an einer TV-Lobby im Modus
 * Klassik mit Offenen Runden.
 *
 * Szene: „Wenn ich Activity am Handy vom Lobby-Beitritt über Risiko, Begriff,
 * Joker, Buzzer und Wertung bis zum Sieg bei 390×844 und 430×932 durchspiele,
 * dann ist Text mindestens 16 px und jedes Ziel mindestens 44 px groß.“
 *
 * Damit der Lauf ohne Zufall auskommt, startet das Skript (ohne BASE) seinen
 * Server mit den Test-Seams HAUSBOARD_TEST_START_FELD=Nico=4,Oma=29:
 * - Nico steht auf Feld 5 (Doppel) → seine Runde ist offen, Oma kann buzzern.
 * - Oma steht auf Feld 30 (ein Feld vor dem Ziel) → nach „Richtig“ gewinnt
 *   sie als Rate-Team sofort, die Partie endet nach einer Runde.
 * In check-tv.mjs setzt der Lauf dieselbe Startfeld-Angabe, wenn diese
 * Prüfung gewählt ist.
 *
 * Aufruf: node scripts/activity-handy-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-handy");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });
const START_FELD = "Nico=4,Oma=29";
if (!process.env.BASE && !process.env.HAUSBOARD_TEST_START_FELD) {
  process.env.HAUSBOARD_TEST_START_FELD = START_FELD;
}
const GROESSEN = [
  [390, 844],
  [430, 932],
];

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
}

/** Handy-Schrift und -Ziele: Text ≥ 16 px, Ziele ≥ 44 px. */
const MESSEN_SCHRIFT = () => {
  const W = innerWidth;
  const H = innerHeight;
  const vis = (el) => {
    const d = el.closest("details");
    if (d && !d.open && !el.closest("summary")) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const clipOf = (el) => {
    let c = { l: 0, t: 0, r: W, b: H };
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(hidden|clip|auto|scroll)/.test(`${cs.overflowX} ${cs.overflowY}`)) {
        const b = n.getBoundingClientRect();
        c = { l: Math.max(c.l, b.left), t: Math.max(c.t, b.top), r: Math.min(c.r, b.right), b: Math.min(c.b, b.bottom) };
      }
    }
    return c;
  };
  const imBild = (r, c) => Math.min(r.right, c.r) - Math.max(r.left, c.l) >= 1 && Math.min(r.bottom, c.b) - Math.max(r.top, c.t) >= 1;
  const zuKlein = [];
  const zieleKlein = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest("script,style,noscript,template") || !vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => imBild(r, clipOf(el)));
    if (!rects.length) continue;
    if (fs < 15.5) zuKlein.push({ txt: txt.slice(0, 36), fs: +fs.toFixed(1), cls: String(el.className || el.tagName).slice(0, 44) });
  }
  for (const el of document.querySelectorAll("a[href], button, input:not([type='hidden']), select, textarea, summary, [role='button'], [role='link']")) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (!imBild(r, clipOf(el))) continue;
    if (r.width < 43.5 || r.height < 43.5) {
      zieleKlein.push({ txt: (el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30), cls: String(el.className || el.tagName).slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) });
    }
  }
  return { texte: zuKlein, ziele: zieleKlein };
};

const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const sichtbar = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-");

let kit = null;
let browser = null;
try {
  const nutzeKit = !process.env.BASE;
  if (nutzeKit) kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
  const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  const TV_STATE = process.env.TV_STATE ?? kit.states.TV_STATE;
  const AUTH_STATE = process.env.AUTH_STATE ?? kit.states.AUTH_STATE;
  const launchEnv = { ...process.env };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    launchEnv.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
    launchEnv.FONTCONFIG_PATH = launchEnv.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
  }
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl", "--disable-webgl2", "--disable-gpu"],
    env: launchEnv,
  });
  const schrift = [];
  const pageerrors = [];
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 120)}`));
  let ctxTv = null;
  let ctxA = null;
  let ctxB = null;
  try {
    ctxTv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");
    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
    await schlaf(700);
    if (await tv.locator("[data-act-menu='neu']").count()) {
      await tv.locator("[data-act-menu='neu']").focus();
      await tv.keyboard.press("Enter");
    }
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    // Klassik mit Offenen Runden: Risiko statt Würfel, Doppel-Feld öffnet die Runde.
    await tv.locator("[data-act-mode='klassik']").click();
    await tv.waitForFunction(() => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik", null, { timeout: 8000 });
    if ((await tv.locator("[data-act-offen]").getAttribute("aria-pressed")) !== "true") {
      await tv.locator("[data-act-offen]").click();
    }
    const code = await tv.evaluate(() => (document.querySelector("[data-act-lobby-code-value]")?.textContent || document.querySelector("[data-act-tv-code]")?.textContent || "").replace(/\D/g, "").slice(0, 4));
    const mach = async (storage, gast) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...(storage ? { storageState: storage } : {}), reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: true, hasTouch: true });
      await c.addInitScript((n) => {
        try {
          window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
          if (n) window.localStorage.setItem("hausboard_guest_name", n);
        } catch {}
      }, gast ?? "");
      return c;
    };
    ctxA = await mach(AUTH_STATE, "");
    ctxB = await mach(null, "Oma");
    const a = await ctxA.newPage();
    const b = await ctxB.newPage();
    watch(a, "Handy Activity A");
    watch(b, "Handy Activity B");
    await a.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await a.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await a.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await b.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    for (let i = 0; i < 40; i++) {
      if (b.url().includes("/activity/")) break;
      if (await b.locator("[data-verbinden-name-input]").isVisible().catch(() => false)) {
        await b.locator("[data-verbinden-name-input]").fill("Oma");
        await b.locator("[data-verbinden-name-submit]").click();
      }
      await schlaf(400);
    }
    await b.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });

    // Messen: jede Stelle (Titel + Handy-Kennung) einmal bei 390×844 und 430×932.
    const gemessen = new Set();
    const messe = async (titel, phone, kennung) => {
      if (gemessen.has(`${titel}|${kennung}`)) return;
      gemessen.add(`${titel}|${kennung}`);
      for (const [w, h] of GROESSEN) {
        await phone.setViewportSize({ width: w, height: h });
        await schlaf(400);
        const s = await phone.evaluate(MESSEN_SCHRIFT);
        schrift.push({ stelle: `${titel} ${w}x${h}`, handy: kennung, ...s });
        await phone.screenshot({ path: path.join(OUT, `activity-handy-${slug(titel)}-${kennung}-${w}x${h}.png`) }).catch(() => {});
      }
      await phone.setViewportSize({ width: 390, height: 844 });
      await schlaf(300);
    };

    // Lobby: Figur und Farbe wählen.
    await messe("lobby-pick", a, "a");
    await messe("lobby-pick", b, "b");
    const waehle = async (phone, figur, farbe) => {
      await phone.locator(`[data-act-figur-option="${figur}"]`).click();
      await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
      await phone.locator("[data-act-figur-fertig]").click();
      await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
    };
    await waehle(a, "feder", "messing");
    await waehle(b, "laterne", "moos");
    await tv.waitForFunction(
      (c) => {
        const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
        return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
      },
      code,
      { timeout: 15000 },
    );
    await messe("lobby-bereit", a, "a");
    const modusOk =
      (await tv.locator("[data-act-mode-anzeige]").getAttribute("data-act-mode-anzeige")) === "klassik" &&
      (await tv.locator("[data-act-offen]").getAttribute("aria-pressed")) === "true";
    check("Lobby: Nico (angemeldet) und Oma (Gast) sind bereit, Modus Klassik mit Offenen Runden ist gewählt.", modusOk && /^\d{4}$/.test(code), { code, modusOk });

    // Runde 1: Nico auf Doppel-Feld 5 (Index 4), Oma auf Feld 30 (Index 29).
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
    await a.locator("[data-act-risiko='4']").waitFor({ state: "visible", timeout: 10000 });
    const risikoOk =
      (await a.locator("[data-act-risiko]").count()) === 3 &&
      (await sichtbar(b, "[data-act-risiko-wait]")) &&
      !(await sichtbar(b, "[data-act-risiko]"));
    await messe("risiko", a, "a");
    await messe("risiko-wartet", b, "b");
    await a.locator("[data-act-risiko='4']").click();

    // Karte: Begriff zeigen, Joker einmal, Buzzer auf dem anderen Team.
    await a.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 12000 });
    await messe("karte-verdeckt", a, "a");
    await a.locator("[data-act-term-zeigen]").click();
    await a.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
    const term1 = (await a.locator("[data-act-term]").innerText()).trim();
    await messe("karte-begriff", a, "a");
    await messe("wartet-karte", b, "b");
    let jokerGewechselt = false;
    let term2 = term1;
    let jokerText = "";
    const joker = a.locator("[data-act-joker]");
    if ((await joker.count()) > 0 && (await joker.first().isVisible()) && !(await joker.first().isDisabled())) {
      await joker.first().click();
      // Nach dem Tausch blendet das Handy den neuen Begriff wieder aus:
      // erneut „Begriff zeigen“, dann muss dort ein anderer Begriff stehen.
      await schlaf(400);
      if (await sichtbar(a, "[data-act-term-zeigen]")) {
        await a.locator("[data-act-term-zeigen]").click();
      }
      await a
        .waitForFunction(
          (alt) => {
            const el = document.querySelector("[data-act-term]");
            return Boolean(el && el.getClientRects().length > 0 && (el.textContent ?? "").trim() !== alt);
          },
          term1,
          { timeout: 6000 },
        )
        .catch(() => {});
      await schlaf(250);
      term2 = ((await a.locator("[data-act-term]").innerText().catch(() => "")) || "").trim();
      jokerGewechselt = term2.length > 0 && term2 !== term1;
      jokerText = ((await joker.first().innerText().catch(() => "")) || "").trim();
      await messe("karte-joker", a, "a");
    }
    check(
      "Joker: Der Joker tauscht den Begriff genau einmal; danach ist er verbraucht.",
      jokerGewechselt && /verbraucht/i.test(jokerText),
      { term1, term2, jokerText },
    );

    // Buzzer: Oma (anderes Team) buzzert die offene Runde.
    await b.locator("[data-act-buzzer]").waitFor({ state: "visible", timeout: 6000 });
    await messe("buzzer", b, "b");
    await b.locator("[data-act-buzzer]").click();
    await b.locator("[data-act-buzzer-ergebnis]").waitFor({ state: "visible", timeout: 6000 });
    const buzzerText = ((await b.locator("[data-act-buzzer-ergebnis]").innerText()) || "").replace(/\s+/g, " ").trim();
    await tv.waitForSelector("[data-act-tv-buzzer]", { timeout: 6000 }).catch(() => {});
    const tvBuzzer = ((await tv.locator("[data-act-tv-buzzer]").innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
    await messe("buzzer-ergebnis", b, "b");
    check(
      "Buzzer: Oma (anderes Team) sieht in der offenen Runde den Buzzer, drückt ihn, bekommt die Rückmeldung und der TV zeigt „Oma“.",
      /zuerst/i.test(buzzerText) && /Oma/.test(tvBuzzer),
      { buzzerText, tvBuzzer },
    );

    // Wertung: Nico beendet die Karte, der TV fragt Richtig oder Weiter.
    await a.locator("[data-act-fertig]").click();
    await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 12000 });
    await a.locator("[data-act-step='wertung']").waitFor({ state: "visible", timeout: 8000 });
    await b.locator("[data-act-step='wertung']").waitFor({ state: "visible", timeout: 8000 });
    await schlaf(300);
    await messe("wertung", a, "a");
    await messe("wertung", b, "b");
    const wertungOk = (await sichtbar(a, "[data-act-step='wertung']")) && (await sichtbar(b, "[data-act-step='wertung']"));
    check("Wertung: Beide Handys zeigen die Wertung, während der TV Richtig oder Weiter fragt.", risikoOk && wertungOk, { risikoOk, wertungOk });

    // Richtig: Omas Figur (Feld 30) erreicht das Ziel → Sieg.
    await tv.locator("[data-act-tv-answer='richtig']").click();
    await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 12000 });
    await schlaf(700);
    await a.locator("[data-act-hand-ergebnis]").waitFor({ state: "visible", timeout: 10000 });
    await b.locator("[data-act-hand-ergebnis]").waitFor({ state: "visible", timeout: 10000 });
    const siegA = ((await a.locator("[data-act-hand-winner]").innerText().catch(() => "")) || "").trim();
    const siegB = ((await b.locator("[data-act-hand-winner]").innerText().catch(() => "")) || "").trim();
    await messe("sieg", a, "a");
    await messe("sieg", b, "b");
    check(
      "Sieg: Nach „Richtig“ gewinnt Oma; der TV zeigt das Sieg-Brett, beide Handys zeigen „Oma gewinnt“ mit Punkten.",
      /Oma/.test(siegA) && /Oma/.test(siegB) && (await sichtbar(a, "[data-act-hand-punkte]")) && (await sichtbar(tv, "[data-act-brett-sieg]")),
      { siegA, siegB },
    );

    // Aufräumen: Runde schließen (derselbe Aufruf wie „Lobby schließen“ am TV).
    const geschlossen = await tv.evaluate(async (c) => {
      const res = await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "close" }),
        cache: "no-store",
      });
      const d = await res.json().catch(() => null);
      return Boolean(res.ok && d?.ok);
    }, code);
    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" }).catch(() => {});
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 15000 }).catch(() => {});
    check(
      "Wenn die Activity-Runde am Handy durchgespielt ist, dann wird sie geschlossen und das TV-Menü steht wieder.",
      geschlossen && (await sichtbar(tv, "[data-act-menu='neu']")),
      { geschlossen },
    );

    const zuKlein = schrift.flatMap((x) => x.texte.map((t) => ({ stelle: x.stelle, ...t })));
    const zieleKlein = schrift.flatMap((x) => x.ziele.map((t) => ({ stelle: x.stelle, ...t })));
    check(
      "Activity am Handy: Vom Lobby-Beitritt über Risiko, Begriff, Joker, Buzzer und Wertung bis zum Sieg ist bei 390×844 und 430×932 Text mindestens 16 px und jedes Ziel mindestens 44 px groß.",
      zuKlein.length === 0 && zieleKlein.length === 0,
      {
        stellen: [...new Set(schrift.map((x) => x.stelle))],
        textZuKlein: zuKlein.slice(0, 12),
        textZuKleinN: zuKlein.length,
        zieleZuKlein: zieleKlein.slice(0, 12),
        zieleZuKleinN: zieleKlein.length,
      },
    );
  } catch (error) {
    check("Activity am Handy durchspielen: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 600));
  } finally {
    await ctxA?.close().catch(() => {});
    await ctxB?.close().catch(() => {});
    await ctxTv?.close().catch(() => {});
  }
  check("Activity am Handy: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 4) });
  fs.writeFileSync(path.join("tmp", "activity-handy-check.json"), JSON.stringify({ results, failures, schrift }, null, 2));
} catch (error) {
  check("Activity am Handy durchspielen: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
