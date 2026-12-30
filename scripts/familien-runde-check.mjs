#!/usr/bin/env node
/**
 * Familien-Rundgang am TV (1920×1080) mit simulierten Handys.
 *
 * Szene: „Wenn die Familie am TV von der Übersicht in die Activity-Lobby geht,
 * beide am Handy Figur und Farbe wählen, die Runde startet und bis zum Sieg
 * spielt, dann bin ich zurück auf der Übersicht – und danach dasselbe mit
 * NULLSTUNDE bis zum Rundenende. In jeder Phase ist Text am TV mindestens
 * 28 px, jedes Ziel mindestens 56 px, nichts liegt unter der TV-Leiste,
 * nichts überdeckt sich, nichts scrollt, keine Konsolenfehler, kein Hänger.“
 *
 * Activity: angemeldetes Handy „Nico“ + Gast „Oma“, Figur wählbar. Der Würfel
 * ist fest (HAUSBOARD_TEST_WURF=4, nur Prüfwert), damit der Lauf wiederholbar
 * ist. NULLSTUNDE braucht laut Regel mindestens drei Spieler; darum spielt
 * dort ein drittes Gast-Handy „Lukas“ mit. Der Tresorcode wird aus den
 * Hinweisen der Loyalisten gelöst; drei falsche Ziffern lassen den Tresor
 * explodieren und beenden die Runde (Saboteur-Sieg).
 *
 * Aufruf: node scripts/familien-runde-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "durchlauf-2026-12-29");
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const failures = [];
const phasen = {};
const pageerrors = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 900)}`}`);
}
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

/** TV-Messung: Schrift ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen. */
const MESSEN_TV = () => {
  const W = innerWidth;
  const H = innerHeight;
  const AUS = ".tvbar";
  // Liegt die TV-Leiste gerade obenauf? Die Vollbild-Spiele (Activity-Brett,
  // Nullstunde) legen sich über die Leiste; dann gibt es keine Leiste, unter
  // der etwas liegen könnte, und ihr eigener Kopf oben ist gewollt.
  const barOben = (() => {
    const b = document.querySelector(AUS);
    if (!b) return false;
    const cs = getComputedStyle(b);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.1) return false;
    const r = b.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return false;
    const el = document.elementFromPoint(Math.min(W - 4, Math.max(4, r.left + r.width / 2)), r.top + Math.min(12, r.height / 2));
    return Boolean(el && (el === b || b.contains(el) || el.contains(b)));
  })();
  const vis = (el) => {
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
  const sicht = (r, c) => {
    const l = Math.max(r.left, c.l);
    const t = Math.max(r.top, c.t);
    const rr = Math.min(r.right, c.r);
    const bb = Math.min(r.bottom, c.b);
    return rr - l >= 1 && bb - t >= 1 ? { l, t, r: rr, b: bb } : null;
  };
  const zuKlein = [];
  const unterLeiste = [];
  let texte = 0;
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest(`script,style,noscript,template,${AUS}`) || !vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const c = clipOf(el);
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].map((r) => sicht(r, c)).filter(Boolean);
    if (!rects.length) continue;
    texte += 1;
    if (fs < 27.5) zuKlein.push({ txt: txt.slice(0, 36), fs: +fs.toFixed(1), cls: String(el.className || el.tagName).slice(0, 48) });
    for (const s of rects) if (s.t < 75.5) unterLeiste.push({ txt: txt.slice(0, 24), t: Math.round(s.t), cls: String(el.className || el.tagName).slice(0, 32) });
  }
  const ziele = [];
  const zieleKlein = [];
  for (const el of document.querySelectorAll("a[href], button, [role='button'], input:not([type='hidden']), select, summary")) {
    if (el.closest(AUS) || !vis(el)) continue;
    const r = el.getBoundingClientRect();
    const s = sicht(r, clipOf(el));
    if (!s) continue;
    const e = {
      cls: String(el.className || el.tagName).slice(0, 44),
      txt: (el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30),
      w: Math.round(r.width),
      h: Math.round(r.height),
    };
    ziele.push({ ...e, s });
    if (r.width < 55.5 || r.height < 55.5) zieleKlein.push(e);
    if (s.t < 75.5) unterLeiste.push({ txt: `Ziel:${e.txt}`, t: Math.round(s.t), cls: e.cls });
  }
  const ueber = [];
  for (let i = 0; i < ziele.length; i++) {
    for (let j = i + 1; j < ziele.length; j++) {
      const a = ziele[i].s;
      const b = ziele[j].s;
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 4 && h > 4) ueber.push({ a: `${ziele[i].cls}:${ziele[i].txt}`, b: `${ziele[j].cls}:${ziele[j].txt}`, w: Math.round(w), h: Math.round(h) });
    }
  }
  if (!barOben) unterLeiste.length = 0;
  const de = document.documentElement;
  return {
    barOben,
    texte,
    ziele: ziele.length,
    textZuKlein: zuKlein.slice(0, 12),
    textZuKleinN: zuKlein.length,
    zieleZuKlein: zieleKlein.slice(0, 12),
    zieleZuKleinN: zieleKlein.length,
    unterLeiste: unterLeiste.slice(0, 8),
    unterLeisteN: unterLeiste.length,
    ueber: ueber.slice(0, 8),
    ueberN: ueber.length,
    scroll: { sw: de.scrollWidth, sh: de.scrollHeight, w: W, h: H },
  };
};

// --- Nullstunde: Regelprüfung und Code-Suche (wie in nullstunde-spiel-check) ---
function regelErfuellt(regel, werte) {
  switch (regel.art) {
    case "EXAKT":
      return werte[regel.pos] === regel.wert;
    case "PARITAET":
      return werte[regel.pos] % 2 === (regel.gerade ? 0 : 1);
    case "VERGLEICH":
      return regel.groesser ? werte[regel.a] > werte[regel.b] : werte[regel.a] < werte[regel.b];
    case "SUMME":
      return regel.positionen.reduce((s, p) => s + werte[p], 0) === regel.summe;
    case "DIFFERENZ":
      return Math.abs(werte[regel.a] - werte[regel.b]) === regel.diff;
    case "AUSSCHLUSS":
      return !regel.werte.includes(werte[regel.pos]);
    case "REIHENFOLGE": {
      for (let i = 1; i < regel.ketten.length; i += 1) {
        const a = werte[regel.ketten[i - 1]];
        const b = werte[regel.ketten[i]];
        if (regel.aufsteigend ? !(a < b) : !(a > b)) return false;
      }
      return true;
    }
    default:
      return false;
  }
}
function loeseCode(regeln, stellen) {
  const treffer = [];
  const werte = new Array(stellen).fill(0);
  const rek = (pos) => {
    if (treffer.length > 1) return;
    if (pos === stellen) {
      if (regeln.every((r) => regelErfuellt(r, werte))) treffer.push(werte.slice());
      return;
    }
    for (let z = 0; z <= 9; z += 1) {
      werte[pos] = z;
      rek(pos + 1);
      if (treffer.length > 1) return;
    }
  };
  rek(0);
  return treffer;
}

let kit = null;
let browser = null;
let nr = 0;

async function messe(tv, spiel, phase, { einmal = true, shot = true } = {}) {
  const key = `${spiel}/${phase}`;
  if (einmal && phasen[key]) return phasen[key];
  const m = await tv.evaluate(MESSEN_TV);
  const eintrag = { spiel, phase, ...m };
  if (einmal) phasen[key] = eintrag;
  if (shot) {
    nr += 1;
    await tv.screenshot({ path: path.join(OUT, `familie-${String(nr).padStart(2, "0")}-${spiel}-${phase}-1920x1080.png`) }).catch(() => {});
  }
  console.log(`  MESS ${key}: Text<28=${m.textZuKleinN} Ziele<56=${m.zieleZuKleinN} Leiste=${m.barOben ? "da" : "überdeckt"}/unter=${m.unterLeisteN} ueber=${m.ueberN} scroll=${m.scroll.sw > m.scroll.w || m.scroll.sh > m.scroll.h}`);
  return eintrag;
}

try {
  // Fester Prüfwürfel für Activity (nur wenn der Server hier gestartet wird).
  if (!process.env.BASE && !process.env.HAUSBOARD_TEST_WURF) process.env.HAUSBOARD_TEST_WURF = "4";
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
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
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl", "--disable-webgl2", "--disable-gpu", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
    env: launchEnv,
  });
  const watch = (page, name) => {
    page.setDefaultTimeout(30000);
    page.on("pageerror", (e) => pageerrors.push(`${name}: pageerror ${String(e).slice(0, 160)}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/401|favicon/.test(m.text())) pageerrors.push(`${name}: console ${m.text().slice(0, 160)}`);
    });
  };
  const phoneCtx = async (storage, name) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      ...(storage ? { storageState: storage } : {}),
      reducedMotion: "reduce",
      isMobile: true,
      hasTouch: true,
      locale: "de-DE",
    });
    await ctx.addInitScript((n) => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        if (n) window.localStorage.setItem("hausboard_guest_name", n);
      } catch {}
    }, name ?? "");
    return ctx;
  };
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
  const tv = await tvCtx.newPage();
  watch(tv, "TV");

  const holeSicht = (page, spiel, code, tvView = false) =>
    page.evaluate(async ({ spiel, code, tvView }) => {
      const res = await fetch(`/api/${spiel}/${code}/state${tvView ? "?view=tv" : ""}`, { cache: "no-store" });
      return res.json();
    }, { spiel, code, tvView });
  const sichtbar = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
  const warteBis = async (fn, was, timeout = 30000, intervall = 150) => {
    const ende = Date.now() + timeout;
    while (Date.now() < ende) {
      try {
        const w = await fn();
        if (w) return w;
      } catch {}
      await schlaf(intervall);
    }
    throw new Error(`Zeitüberschreitung: ${was}`);
  };

  // ======================= 1. ACTIVITY =======================================
  let tA = Date.now();
  await tv.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvka-root]", { timeout: 25000 });
  await schlaf(900);
  await messe(tv, "activity", "uebersicht");

  await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
  await schlaf(900);
  if (await tv.locator("[data-act-menu='neu']").count()) {
    await tv.locator("[data-act-menu='neu']").focus();
    await tv.keyboard.press("Enter");
  }
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
  await schlaf(600);
  const actCode = ((await tv.locator("[data-act-lobby-code-value]").first().textContent().catch(() => "")) || (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code").catch(() => "")) || "").replace(/\D/g, "").slice(0, 4);
  check("Activity: Der TV öffnet aus dem Menü eine Lobby mit vierstelligem Code.", /^\d{4}$/.test(actCode), { actCode });
  const ctxA = await phoneCtx(AUTH_STATE, "");
  const ctxB = await phoneCtx(null, "Oma");
  const handyA = await ctxA.newPage();
  const handyB = await ctxB.newPage();
  watch(handyA, "Handy Nico");
  watch(handyB, "Handy Oma");
  await handyA.goto(`${BASE}/verbinden?code=${actCode}`, { waitUntil: "domcontentloaded" });
  await handyA.waitForURL(new RegExp(`/activity/${actCode}$`), { timeout: 25000 });
  await handyA.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
  await handyB.goto(`${BASE}/verbinden?code=${actCode}`, { waitUntil: "domcontentloaded" });
  await warteBis(async () => {
    if (handyB.url().includes(`/activity/${actCode}`)) return true;
    if (await sichtbar(handyB, "[data-verbinden-name-input]")) {
      await handyB.locator("[data-verbinden-name-input]").fill("Oma");
      await handyB.locator("[data-verbinden-name-submit]").click();
    }
    return false;
  }, "Gast Oma tritt bei");
  await handyB.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
  const waehle = async (phone, figur, farbe) => {
    await phone.locator(`[data-act-figur-option="${figur}"]`).click();
    await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
    await phone.locator("[data-act-figur-fertig]").click();
    await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
  };
  await waehle(handyA, "feder", "messing");
  await waehle(handyB, "laterne", "moos");
  await tv.waitForFunction(
    (c) => {
      const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
      return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
    },
    actCode,
    { timeout: 15000 },
  );
  await schlaf(500);
  await messe(tv, "activity", "lobby");
  check("Activity: Beide Handys (Nico angemeldet, Oma als Gast) wählen Figur und Farbe; der TV zeigt zwei bereite Spieler.", true, { actCode });
  tA = Date.now();
  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
  await tv.waitForSelector("[data-act-brett-board]", { timeout: 15000 });
  const stepVon = async () =>
    tv.evaluate(() => {
      const s = [...document.querySelectorAll("[data-act-tv-step]")].find((el) => el.getClientRects().length > 0);
      return s ? s.getAttribute("data-act-tv-step") : null;
    });
  const wurfSeen = new Set();
  let letzterWechsel = Date.now();
  let letzterStand = "";
  let rundeFertig = false;
  let zuege = 0;
  const endeA = Date.now() + 300000;
  while (Date.now() < endeA) {
    if ((await tv.locator("[data-act-brett-sieg]").count()) > 0) { rundeFertig = true; break; }
    const step = await stepVon();
    const zugText = await tv.evaluate(() => document.querySelector("[data-act-tv-turn]")?.textContent ?? "");
    const stand = `${step}|${zugText}`;
    if (stand !== letzterStand) { letzterStand = stand; letzterWechsel = Date.now(); }
    if (Date.now() - letzterWechsel > 30000) break; // Hänger
    if (step && ["wurf", "karte", "wertung", "ereignis", "laufen", "feld"].includes(step)) await messe(tv, "activity", `zug-${step}`);
    for (const ph of [handyA, handyB]) {
      const wurf = ph.locator("[data-act-wurf]");
      if ((await wurf.count()) && (await wurf.first().isVisible()) && !(await wurf.first().isDisabled())) {
        await wurf.first().click().catch(() => {});
        await schlaf(200);
      }
      const zeigen = ph.locator("[data-act-term-zeigen]");
      if ((await zeigen.count()) && (await zeigen.first().isVisible())) {
        await zeigen.first().click().catch(() => {});
        await schlaf(250);
        const fertig = ph.locator("[data-act-fertig]");
        if ((await fertig.count()) && (await fertig.first().isVisible())) {
          if (!wurfSeen.has("karte")) { wurfSeen.add("karte"); await messe(tv, "activity", "karte-begriff"); }
          await schlaf(200);
          await fertig.first().click().catch(() => {});
          await schlaf(200);
        }
      }
    }
    const antwort = tv.locator("[data-act-tv-answer='richtig']");
    if ((await antwort.count()) && (await antwort.first().isVisible()) && !(await antwort.first().isDisabled())) {
      await messe(tv, "activity", "wertung");
      await antwort.first().click().catch(() => {});
      zuege += 1;
      await schlaf(300);
    }
    await schlaf(200);
  }
  const siegDa = (await tv.locator("[data-act-brett-sieg]").count()) > 0;
  check("Activity: Die Runde läuft mit festem Würfel (4) ohne Hänger bis zum Sieg.", rundeFertig && siegDa, { dauerS: Math.round((Date.now() - tA) / 1000), zuege, step: letzterStand });
  if (siegDa) {
    await schlaf(700);
    await messe(tv, "activity", "sieg");
    const siegText = await tv.evaluate(() => (document.querySelector("[data-act-tv-winner]")?.textContent || document.body.innerText).replace(/\s+/g, " ").slice(0, 160));
    console.log("  Sieg:", siegText);
    await tv.locator("[data-act-sieg-close]").click().catch(() => {});
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 15000 }).catch(() => {});
  }
  await tv.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvka-root]", { timeout: 25000 });
  await schlaf(900);
  await messe(tv, "activity", "uebersicht-zurueck");
  await ctxA.close().catch(() => {});
  await ctxB.close().catch(() => {});

  // ======================= 2. NULLSTUNDE =====================================
  const tN = Date.now();
  await tv.goto(`${BASE}/tv/nullstunde`, { waitUntil: "domcontentloaded" });
  await warteBis(() => sichtbar(tv, '[data-nullstunde-status="LOBBY"]'), "Nullstunde-Lobby", 25000);
  const nsCode = ((await tv.locator("[data-nstv-code]").innerText()) || "").replace(/\D/g, "").slice(0, 4);
  await schlaf(600);
  await messe(tv, "nullstunde", "lobby");
  const nsHandys = [];
  const nsCtx = [];
  const nsNamen = [["Nico", AUTH_STATE], ["Oma", null], ["Lukas", null]];
  for (const [name, storage] of nsNamen) {
    const c = await phoneCtx(storage, name);
    nsCtx.push(c);
    const p = await c.newPage();
    watch(p, `Handy ${name}`);
    await p.goto(`${BASE}/verbinden?code=${nsCode}`, { waitUntil: "domcontentloaded" });
    await warteBis(async () => {
      if (p.url().includes(`/nullstunde/${nsCode}`)) return true;
      if (await sichtbar(p, "[data-verbinden-name-input]")) {
        await p.locator("[data-verbinden-name-input]").fill(name);
        await p.locator("[data-verbinden-name-submit]").click();
      }
      return false;
    }, `Handy ${name} tritt Nullstunde bei`);
    await warteBis(() => sichtbar(p, "[data-ns-hand]"), `Handy ${name} Oberfläche`);
    nsHandys.push(p);
  }
  await warteBis(async () => (await tv.locator(".nstv__sitz.is-voll").count()) === 3, "drei Sitze am TV");
  await schlaf(500);
  await messe(tv, "nullstunde", "lobby-voll");
  check("Nullstunde: Drei Handys (Nico angemeldet, Oma und Lukas als Gast) sitzen in der Lobby; der TV zeigt einen Code.", /^\d{4}$/.test(nsCode), { nsCode });
  await tv.locator("[data-nstv-start]").click();
  await warteBis(() => tv.locator('[data-nullstunde-phase="DOSSIER_DEAL"]').count(), "DOSSIER_DEAL", 10000);
  await schlaf(500);
  await messe(tv, "nullstunde", "dossier");
  await warteBis(() => tv.locator('[data-nullstunde-phase="TRESOR_ACTIVE"]').count(), "TRESOR_ACTIVE", 15000);
  await schlaf(700);
  await messe(tv, "nullstunde", "tresor");
  // Code aus den Hinweisen lösen (nur zum Einstellen einer garantiert falschen Ziffer).
  const sichten = [];
  for (const p of nsHandys) sichten.push(await holeSicht(p, "nullstunde", nsCode));
  const tvSicht = await holeSicht(tv, "nullstunde", nsCode, true);
  const alleHinweise = sichten.flatMap((s) => s.me?.hinweise ?? []);
  const treffer = loeseCode(alleHinweise.map((h) => h.regel), tvSicht.regeln?.zylinder ?? 4);
  const goldenerCode = treffer[0] ?? [0, 0, 0, 0];
  let alarmGesehen = false;
  let endeDa = false;
  let fehlversuche = 0;
  const endeN = Date.now() + 180000;
  let letzteAktion = Date.now();
  while (Date.now() < endeN) {
    if (await sichtbar(tv, '[data-nullstunde-status="ENDE"]')) { endeDa = true; break; }
    if (Date.now() - letzteAktion > 30000) break;
    for (const p of nsHandys) {
      const claim = p.locator("[data-ns-claim]");
      if ((await claim.count()) && (await claim.first().isVisible()) && !(await claim.first().isDisabled())) {
        await claim.first().click().catch(() => {});
        await schlaf(350);
      }
      const eingabe = p.locator("[data-ns-eingabe]");
      if ((await eingabe.count()) && (await eingabe.first().isVisible())) {
        const s = await holeSicht(p, "nullstunde", nsCode);
        const stelle = Number(s.me?.aktuelleStelle ?? 0);
        const falsch = (goldenerCode[stelle] + 1) % 10;
        await p.locator(`[data-ns-ziffer="${falsch}"]`).click().catch(() => {});
        fehlversuche += 1;
        letzteAktion = Date.now();
        await warteBis(() => tv.locator('[data-nullstunde-buehne][data-zustand="alarm"]').count(), "Alarm am TV", 2500, 40).catch(() => {});
        await warteBis(async () => !(await sichtbar(p, "[data-ns-eingabe]")), "Eingabe zu", 4000, 80).catch(() => {});
        if (!alarmGesehen && (await tv.locator('[data-nullstunde-buehne][data-zustand="alarm"]').count())) {
          alarmGesehen = true;
          await messe(tv, "nullstunde", "alarm");
          await schlaf(1200);
        }
        await schlaf(500);
      }
    }
    await schlaf(200);
  }
  if (!endeDa) endeDa = await sichtbar(tv, '[data-nullstunde-status="ENDE"]');
  check("Nullstunde: Drei falsche Ziffern beenden die Runde am Tresor (Saboteur-Sieg); der TV bleibt nicht hängen.", endeDa, { dauerS: Math.round((Date.now() - tN) / 1000), fehlversuche, goldenerCodeLaenge: goldenerCode.length, alarmGesehen });
  if (endeDa) {
    await warteBis(() => tv.locator("[data-nullstunde-nochmal]:not([disabled])").count(), "Protokoll fertig", 40000).catch(() => {});
    await messe(tv, "nullstunde", "ende");
    await tv.locator("[data-nullstunde-nochmal]").scrollIntoViewIfNeeded().catch(() => {});
  }
  await tv.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvka-root]", { timeout: 25000 });
  await schlaf(900);
  await messe(tv, "nullstunde", "uebersicht-zurueck");
  for (const c of nsCtx) await c.close().catch(() => {});

  // ======================= Auswertung ========================================
  for (const [key, p] of Object.entries(phasen)) {
    check(
      `Phase ${key}: Text am TV mindestens 28 px, Ziele mindestens 56 px, nichts unter der TV-Leiste, nichts überdeckt sich, kein Scrollen.`,
      p.textZuKleinN === 0 && p.zieleZuKleinN === 0 && p.unterLeisteN === 0 && p.ueberN === 0 && p.scroll.sw <= p.scroll.w + 1 && p.scroll.sh <= p.scroll.h + 1,
      { barOben: p.barOben, texte: p.texte, ziele: p.ziele, textZuKlein: p.textZuKlein, zieleZuKlein: p.zieleZuKlein, unterLeiste: p.unterLeiste, ueber: p.ueber, scroll: p.scroll },
    );
  }
  check("Wenn die Familie am TV Activity und Nullstunde spielt, dann gibt es an TV und Handys keine Seiten- oder Konsolenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 6) });
  fs.writeFileSync(path.join("tmp", "familien-runde-check.json"), JSON.stringify({ results, failures, phasen, pageerrors }, null, 2));
} catch (error) {
  check("Wenn der Familien-Rundgang läuft, dann bricht er nicht mit einem Fehler ab.", false, String(error?.stack ?? error).slice(0, 700));
  try {
    fs.writeFileSync(path.join("tmp", "familien-runde-check.json"), JSON.stringify({ results, failures, phasen, pageerrors }, null, 2));
  } catch {}
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: results.length - okCount }));
process.exit(failures.length ? 1 : 0);
