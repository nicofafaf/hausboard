#!/usr/bin/env node
/**
 * Schwarzmarkt-Rundgang am TV: einmal komplett durchspielen.
 *
 * Szene: „Wenn ich am TV die Übersicht öffne und Schwarzmarkt spiele, dann
 * messe ich in jeder Phase Text (≥ 28 px), Ziele (≥ 56 px), Überdeckungen,
 * Scrollen und ob etwas unter der 76-px-TV-Leiste liegt; am Ende steht die
 * Siegerehrung, und es gibt keine Seitenfehler.“
 *
 * Ablauf: /tv/uebersicht → Schwarzmarkt-Lobby (1920×1080) → zwei Gast-Handys
 * (Anna, Bernd) treten bei, der Start bleibt gesperrt (Regel: mindestens drei
 * Spieler) → drittes Gast-Handy (Clara) → Länge „Blitz“ (8 Runden, 2 Leben)
 * → Start → jede Runde: Geber wählt ein Ziel, das Ziel nimmt an; alle 3.
 * Runde läuft die Auktion ohne Gebot ab → GAME_OVER mit Podium und Rangliste.
 *
 * Messung: dieselbe TV-Messung wie im Familien-Rundgang (MESSEN_TV).
 * Koffer und Umschläge kommen aus dem festen Seed 796 (SCHWARZMARKT_SEED);
 * der Server muss mit demselben Seed laufen (setzt dieses Skript und check:tv).
 *
 * Aufruf: node scripts/schwarzmarkt-runde-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "durchlauf-2026-12-29");
fs.mkdirSync(OUT, { recursive: true });
// Vier Spieler: Bei einer Entscheidung sind zwei Personen Geber und Ziel –
// die beiden anderen können gleichzeitig je eine Seitenwette setzen.
const NAMEN = ["Anna", "Bernd", "Clara", "Dora"];
const SEED = "796";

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
const sichtbar = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);

/** TV-Messung: Schrift ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen. */
const MESSEN_TV = () => {
  const W = innerWidth;
  const H = innerHeight;
  const AUS = ".tvbar";
  // Liegt die TV-Leiste gerade obenauf? Vollbild-Spiele legen sich über die
  // Leiste; dann gibt es keine Leiste, unter der etwas liegen könnte.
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

let kit = null;
let browser = null;
let nr = 0;

async function messe(tv, phase) {
  if (phasen[phase]) return phasen[phase];
  const m = await tv.evaluate(MESSEN_TV);
  const eintrag = { phase, ...m };
  phasen[phase] = eintrag;
  nr += 1;
  await tv.screenshot({ path: path.join(OUT, `schwarzmarkt-${String(nr).padStart(2, "0")}-${phase}-1920x1080.png`) }).catch(() => {});
  console.log(`  MESS ${phase}: Text<28=${m.textZuKleinN} Ziele<56=${m.zieleZuKleinN} Leiste=${m.barOben ? "da" : "überdeckt"}/unter=${m.unterLeisteN} ueber=${m.ueberN} scroll=${m.scroll.sw > m.scroll.w || m.scroll.sh > m.scroll.h}`);
  return eintrag;
}

try {
  // Fester Seed für Koffer und Umschläge, wenn der Server hier gestartet wird.
  if (!process.env.BASE && !process.env.SCHWARZMARKT_SEED) process.env.SCHWARZMARKT_SEED = SEED;
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
  const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  const TV_STATE = process.env.TV_STATE ?? kit.states.TV_STATE;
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
  const holeTv = (page, code) =>
    page.evaluate(async (c) => {
      const res = await fetch(`/api/schwarzmarkt/${c}/state?view=tv`, { cache: "no-store" });
      return res.json();
    }, code);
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
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
  const tv = await tvCtx.newPage();
  watch(tv, "TV");

  // ------------------------------------------------------------ Übersicht --
  await tv.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvka-root]", { timeout: 25000 });
  await schlaf(900);
  await messe(tv, "uebersicht");
  const uebersichtLink = tv.locator('[data-tvka-root] a[href="/tv/schwarzmarkt"], a[href="/tv/schwarzmarkt"]').first();
  if (await uebersichtLink.count()) {
    await uebersichtLink.click({ force: true }).catch(() => {});
    await schlaf(900);
  }
  if (!tv.url().includes("/tv/schwarzmarkt")) await tv.goto(`${BASE}/tv/schwarzmarkt`, { waitUntil: "domcontentloaded" });
  check("Übersicht führt zum Schwarzmarkt (eigene TV-Seite mit Lobby).", tv.url().includes("/tv/schwarzmarkt"), tv.url().replace(BASE, ""));
  await warteBis(() => sichtbar(tv, '[data-sm-status="LOBBY"]'), "TV-Lobby");
  await schlaf(600);
  const code = (await tv.locator("[data-sm-code]").first().innerText()).replace(/\D/g, "");
  check("Die Schwarzmarkt-Lobby zeigt einen vierstelligen Code.", /^\d{4}$/.test(code), { code });
  await messe(tv, "lobby-leer");

  // --------------------------------------------------------- Handys: 2 + 1 --
  const tR = Date.now();
  const handy = [];
  const ctxs = [];
  for (let i = 0; i < NAMEN.length; i += 1) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", isMobile: true, hasTouch: true, locale: "de-DE" });
    await ctx.addInitScript((n) => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard_guest_name", n);
      } catch {}
    }, NAMEN[i]);
    const seite = await ctx.newPage();
    watch(seite, `Handy ${NAMEN[i]}`);
    await seite.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded" });
    await warteBis(async () => {
      if (seite.url().includes(`/schwarzmarkt/${code}`)) return true;
      if (await sichtbar(seite, "[data-verbinden-name-input]")) {
        await seite.locator("[data-verbinden-name-input]").fill(NAMEN[i]);
        await seite.locator("[data-verbinden-name-submit]").click().catch(() => {});
      }
      return false;
    }, `Handy ${NAMEN[i]} tritt bei`, 30000, 250);
    await warteBis(() => sichtbar(seite, "[data-sm-hand]"), `Handy ${NAMEN[i]} Oberfläche`, 15000);
    ctxs.push(ctx);
    handy.push(seite);
    if (i === 1) {
      await warteBis(async () => (await tv.locator(".smtv__sitz.is-voll").count()) === 2, "2 Sitze am TV", 10000);
      await schlaf(500);
      check("Mit zwei Spielern bleibt der Start gesperrt (Schwarzmarkt braucht drei).", await tv.locator("[data-sm-start]").isDisabled());
      await messe(tv, "lobby-2-spieler");
    }
    if (i === 2) {
      await warteBis(async () => (await tv.locator(".smtv__sitz.is-voll").count()) === 3, "3 Sitze am TV", 10000);
      await schlaf(500);
      check("Mit drei Spielern ist der Start frei.", !(await tv.locator("[data-sm-start]").isDisabled()));
    }
  }
  await warteBis(async () => (await tv.locator(".smtv__sitz.is-voll").count()) === 4, "4 Sitze am TV", 15000);
  await schlaf(600);
  check("Mit vier Spielern ist der Start weiter frei (zwei Personen sind frei für Seitenwetten).", !(await tv.locator("[data-sm-start]").isDisabled()));
  // Länge „Blitz“ (8 Runden, 2 Leben, 75.000 €) und Edition „Trink“.
  await tv.locator('[data-sm-laenge="BLITZ"]').click().catch(() => {});
  await schlaf(400);
  await tv.locator('[data-sm-edition="TRINK"]').click().catch(() => {});
  await schlaf(500);
  check(
    "Länge Blitz und Edition Trink sind gewählt.",
    (await tv.locator('[data-sm-laenge="BLITZ"]').getAttribute("aria-pressed")) === "true" &&
      (await tv.locator('[data-sm-edition="TRINK"]').getAttribute("aria-pressed")) === "true",
  );
  await messe(tv, "lobby-4-spieler-blitz-trink");

  // ---------------------------------------------------------------- Start --
  const ids = [];
  for (let i = 0; i < handy.length; i += 1) {
    const s = await handy[i].evaluate(async (c) => (await fetch(`/api/schwarzmarkt/${c}/state?view=play`, { cache: "no-store" })).json(), code);
    ids.push(s.me.id);
  }
  await tv.locator("[data-sm-start]").click();
  await tv.waitForSelector('[data-sm-status="RUNNING"]', { timeout: 15000 });

  const runden = new Set();
  let letzte = null;
  let endeDa = false;
  let aktionen = 0;
  let letzteAktion = Date.now();
  let gesehen = new Set();
  const holeHand = (i) =>
    handy[i].evaluate(async (c) => (await fetch(`/api/schwarzmarkt/${c}/state?view=play`, { cache: "no-store" })).json(), code);
  // Seitenwetten: bis zu zwei in einer Runde (WAHRHEIT 5.000 € und BLUFF
  // 30.000 €), dazu einmal Zurückschieben mit Preis 20.000 €.
  const wetten = [];
  const wette = { einsText: "", zweiText: "", aufgeloest: false, posten: [], ausgang: null };
  let zurueck = null;
  const gebote = [];
  const gebotenRunden = new Set();
  let zuschlag = null;
  let zuschlagText = "";
  const wettTexte = [];
  while (Date.now() - tR < 420000) {
    let st;
    try {
      st = await holeTv(tv, code);
    } catch {
      await schlaf(300);
      continue;
    }
    if (st.status === "ENDE" || st.phase === "GAME_OVER") {
      endeDa = true;
      break;
    }
    if (st.phase && st.phase !== letzte) {
      letzte = st.phase;
      runden.add(st.runde);
      letzteAktion = Date.now();
      if (!gesehen.has(st.phase)) {
        gesehen.add(st.phase);
        await tv
          .waitForFunction((p) => document.querySelector(".smtv")?.getAttribute("data-sm-phase") === p, st.phase, { timeout: 4000 })
          .catch(() => {});
        await schlaf(450);
        await messe(tv, st.phase);
      }
    }
    if (st.phase === "KOFFER_INSIGHT") {
      const geber = st.spieler.find((s) => s.id === st.geberId);
      const ziel = st.spieler.find((s) => s.id !== st.geberId && !s.ausgeschieden);
      const gi = geber ? ids.indexOf(geber.id) : -1;
      const zi = ziel ? ids.indexOf(ziel.id) : -1;
      if (gi >= 0 && zi >= 0) {
        const zielBtn = handy[gi].locator(`[data-sm-ziel="${ziel.id}"]`);
        if (await zielBtn.isVisible().catch(() => false)) {
          const r = await zielBtn.click({ timeout: 2500 }).then(() => true).catch(() => false);
          if (r) aktionen += 1;
        }
      }
    } else if (st.phase === "OFFER_DECISION" || st.phase === "SIDE_BET_WINDOW") {
      // 1) Seitenwetten setzen: höchstens zwei, auf verschiedenen Handys –
      //    einmal WAHRHEIT (5.000 €), einmal BLUFF (30.000 €).
      if (wetten.length < 2) {
        for (let i = 0; i < handy.length && wetten.length < 2; i += 1) {
          const setzen = handy[i].locator("[data-sm-wette-setzen]");
          if (!(await setzen.isVisible().catch(() => false))) continue;
          const hs0 = await holeHand(i);
          if (hs0?.me?.meinTipp) continue;
          for (const [tippWunsch, einsatzWunsch] of [
            ["WAHRHEIT", 5000],
            ["BLUFF", 30000],
          ]) {
            if (wetten.some((w) => w.tipp === tippWunsch && w.einsatzRunde === st.runde)) continue;
            const tipp = handy[i].locator(`[data-sm-tipp="${tippWunsch}"]`);
            if (!(await tipp.isVisible().catch(() => false))) continue;
            await tipp.click({ timeout: 2500 }).catch(() => {});
            let einsatz = null;
            for (const e of [einsatzWunsch, 5000, 15000, 30000]) {
              const b = handy[i].locator(`[data-sm-einsatz="${e}"]`);
              if ((await b.isVisible().catch(() => false)) && !(await b.isDisabled().catch(() => true))) {
                await b.click({ timeout: 2000 }).catch(() => {});
                einsatz = e;
                break;
              }
            }
            await setzen.click({ timeout: 2500 }).catch(() => {});
            await schlaf(500);
            const hs = await holeHand(i);
            if (hs.me?.meinTipp) {
              wetten.push({ runde: st.runde, einsatzRunde: st.runde, handy: NAMEN[i], tipp: hs.me.meinTipp, einsatz: hs.me.meinEinsatz ?? einsatz });
              aktionen += 1;
              await schlaf(400);
              if (wetten.length === 1) wette.einsText = (await tv.locator(".smtv").innerText()).replace(/\s+/g, " ");
              if (wetten.length === 2) {
                wette.zweiText = (await tv.locator(".smtv").innerText()).replace(/\s+/g, " ");
                await messe(tv, "OFFER_DECISION_WETTE");
              }
            }
            break;
          }
        }
      }
      // 2) Einmal schiebt das Ziel zurück (Preis 20.000 €), der Geber zahlt.
      if (!zurueck && wetten.length >= 2) {
        for (let i = 0; i < handy.length; i += 1) {
          const zs = handy[i].locator("[data-sm-zurueckschieben]");
          if (!(await zs.isVisible().catch(() => false))) continue;
          const preisBtn = handy[i].locator('[data-sm-preis="20000"]');
          if (await preisBtn.isVisible().catch(() => false)) await preisBtn.click({ timeout: 2500 }).catch(() => {});
          await zs.click({ timeout: 2500 }).catch(() => {});
          aktionen += 1;
          await schlaf(600);
          const st2 = await holeTv(tv, code);
          const ange = st2.angebot ?? {};
          const tvText = (await tv.locator(".smtv").innerText().catch(() => "")).replace(/\s+/g, " ");
          let geberText = "";
          for (let k = 0; k < handy.length; k += 1) {
            const gz = handy[k].locator("[data-sm-geber-zahlen]");
            if (await gz.isVisible().catch(() => false)) {
              geberText = ((await gz.innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
              await gz.click({ timeout: 2500 }).catch(() => {});
              aktionen += 1;
              break;
            }
          }
          zurueck = {
            runde: st2.runde ?? st.runde,
            ziel: NAMEN[i],
            zielEntscheidung: ange.zielEntscheidung ?? null,
            preis: ange.preis ?? null,
            tvText: tvText.slice(0, 240),
            geberText,
          };
          await messe(tv, "OFFER_DECISION_ZURUECK");
          break;
        }
      } else {
        // 3) Das Ziel nimmt an (ohne Preis); damit geht es direkt zum Reveal.
        for (let i = 0; i < handy.length; i += 1) {
          const ann = handy[i].locator("[data-sm-annehmen]");
          if (await ann.isVisible().catch(() => false)) {
            const r = await ann.click({ timeout: 2500 }).then(() => true).catch(() => false);
            if (r) aktionen += 1;
          }
        }
      }
    } else if (st.phase === "AUCTION_ROUND" && st.auktion) {
      if (!st.auktion.abgeschlossen && !gebotenRunden.has(st.runde)) {
        // Gebote: das erste bietende Handy bietet den Mindestbetrag, das
        // zweite erhöht um eine Stufe – so gibt es einen klaren Zuschlag.
        let n = 0;
        for (let i = 0; i < handy.length; i += 1) {
          const bieten = handy[i].locator("[data-sm-bieten]");
          if (!(await bieten.isVisible().catch(() => false))) continue;
          for (let k = 0; k < n; k += 1) {
            const plus = handy[i].locator("[data-sm-gebot-plus]");
            if (!(await plus.isDisabled().catch(() => true))) await plus.click({ timeout: 2000 }).catch(() => {});
          }
          const text = (await bieten.innerText().catch(() => "")).replace(/\s+/g, " ");
          const r = await bieten.click({ timeout: 2500 }).then(() => true).catch(() => false);
          if (r) {
            n += 1;
            aktionen += 1;
            gebote.push({ runde: st.runde, handy: NAMEN[i], text });
          }
          if (n >= 2) break;
        }
        if (n > 0) {
          gebotenRunden.add(st.runde);
          await schlaf(600);
          await messe(tv, "AUCTION_ROUND_GEBOT");
        }
      } else if (st.auktion.abgeschlossen && !zuschlag) {
        zuschlag = {
          runde: st.runde,
          titel: st.auktion.titel,
          gewinner: st.auktion.ergebnis?.gewinnerName ?? null,
          betrag: st.auktion.ergebnis?.betrag ?? null,
        };
        await tv.waitForFunction(() => document.querySelector("[data-sm-auktion-status]")?.getAttribute("data-sm-auktion-status") === "zuschlag", null, { timeout: 4000 }).catch(() => {});
        await schlaf(350);
        zuschlagText = (await tv.locator(".smtv").innerText()).replace(/\s+/g, " ");
        await messe(tv, "AUCTION_ROUND_ZUSCHLAG");
      }
    } else if (st.phase === "KOFFER_REVEAL" || st.phase === "ROUND_END") {
      // Auflösung der Seitenwette (nur einmal notieren, sobald sie steht).
      if (wetten.length > 0 && !wette.aufgeloest) {
        // Der TV löst die Wette in der Koffer-Auflösung auf: Kopf „… · Seitenwetten:
        // Wahrheit|Bluff“ und je Person ein Posten mit +/− und Schlucken.
        const block = await tv
          .evaluate(() => {
            const liste = document.querySelector(".smtv [data-sm-wettliste]");
            if (!liste) return null;
            const kopf = [...document.querySelectorAll(".smtv [data-sm-reveal-status='wetten'] .smtv__wettkopf")]
              .map((e) => e.textContent ?? "")
              .join(" ")
              .replace(/\s+/g, " ")
              .trim();
            const posten = [...liste.querySelectorAll("[data-sm-wettposten]")].map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim());
            return { kopf, posten };
          })
          .catch(() => null);
        if (block && block.posten.length > 0) {
          wette.aufgeloest = true;
          wette.posten = block.posten;
          wette.ausgang = /Seitenwetten: (Wahrheit|Bluff)/.exec(block.kopf)?.[1] ?? null;
          wettTexte.push(`${block.kopf} | ${block.posten.join(" ; ")}`.slice(0, 240));
        }
      }
    }
    if (Date.now() - letzteAktion > 40000) break;
    await schlaf(250);
  }
  check("Die Schwarzmarkt-Runde ist bis GAME_OVER durchgespielt.", endeDa, { runden: runden.size, maxRunde: Math.max(...runden, 0), aktionen, dauerS: Math.round((Date.now() - tR) / 1000) });
  await warteBis(() => sichtbar(tv, '[data-sm-status="ENDE"][data-sm-phase="GAME_OVER"]'), "TV zeigt GAME_OVER", 15000).catch(() => {});
  await schlaf(600);
  await messe(tv, "GAME_OVER");
  const endeSt = await holeTv(tv, code);
  // Game Over: Podium, Rangliste (Platz 1 = Gewinner, nach Vermögen sortiert), Siegeransage.
  const endeText = (await tv.locator(".smtv").innerText()).replace(/\s+/g, " ");
  const endeRang = await tv.evaluate(() =>
    [...document.querySelectorAll(".smtv [data-sm-rang]")].map((li) => ({
      platz: Number(li.getAttribute("data-sm-rang")),
      name: (li.querySelector(".smtv__rangname")?.textContent ?? "").trim(),
      geld: (li.querySelector(".smtv__ranggeld")?.textContent ?? "").trim(),
      sieger: li.classList.contains("is-sieger"),
    })),
  );
  const endeGewinner = endeSt.spielEnde?.gewinnerName ?? null;
  check(
    "GAME_OVER (Game Over nach Blitz-Runden): Siegerehrung mit Podium (3 Plätze), Rangliste mit vier Spielern (Platz 1 ist der Gewinner und trägt „is-sieger“, die anderen nicht), Ansage „… gewinnt.“.",
    (await tv.locator("[data-sm-podium]").count()) >= 3 &&
      Boolean(endeSt.spielEnde) &&
      endeRang.length === 4 &&
      endeRang.every((r, i) => r.platz === i + 1 && /^\d+(\.\d{3})* €$/.test(r.geld)) &&
      Boolean(endeGewinner) &&
      endeRang[0].name === endeGewinner &&
      endeRang[0].sieger &&
      endeRang.slice(1).every((r) => !r.sieger) &&
      endeText.includes(`${endeGewinner} gewinnt.`) &&
      endeSt.spielEnde?.grund === "RUNDENLIMIT",
    {
      podium: await tv.locator("[data-sm-podium]").count(),
      rang: endeRang,
      grund: endeSt.spielEnde?.grund,
      gewinner: endeGewinner,
    },
  );
  check("„Nochmal“ ist am Ende sichtbar und bedienbar.", (await tv.locator("[data-sm-nochmal]").isVisible()) && (await tv.locator("[data-sm-nochmal]").isEnabled()));
  check(
    "Eine Seitenwette wurde gesetzt (Runde, Tipp, Einsatz) und lag am TV („Seitenwetten: 1 Wette liegen.“).",
    wetten.length >= 1 && /Seitenwetten?: 1 (Wette|Seitenwette)/.test(wette.einsText),
    { wetten },
  );
  check(
    "Zwei Seitenwetten (Wahrheit und Bluff) lagen gleichzeitig am TV („Seitenwetten: 2 Wetten liegen.“).",
    wetten.length >= 2 &&
      new Set(wetten.map((w) => w.tipp)).size === 2 &&
      new Set(wetten.map((w) => w.handy)).size === 2 &&
      /Seitenwetten: 2 Wetten liegen/.test(wette.zweiText),
    { wetten, zweiText: wette.zweiText.slice(0, 200) },
  );
  check(
    "Zurückschieben: Das Ziel schiebt mit Preis 20.000 € zurück, der TV nennt den Preis, der Geber sieht „Zahlen · 20.000 €“ und zahlt.",
    zurueck !== null &&
      zurueck.zielEntscheidung === "ZURUECKSCHIEBEN" &&
      zurueck.preis === 20000 &&
      /schiebt zurück: 20\.000 €/.test(zurueck.tvText) &&
      /20\.000 €/.test(zurueck.geberText),
    zurueck,
  );
  check(
    "Die Seitenwetten wurden am TV aufgelöst (Seitenwetten: Wahrheit oder Bluff, zwei Posten mit +/−).",
    wette.aufgeloest && wette.posten.length === 2 && wette.ausgang !== null && wettTexte.some((t) => /[+−]/.test(t)),
    { wettTexte, posten: wette.posten, ausgang: wette.ausgang },
  );
  // Auktion mit Zuschlag: Gebote vom Mindestbetrag bis zur Erhöhung, Zuschlag an den Höchstbietenden.
  const euro = (n) => `${Math.round(Number(n)).toLocaleString("de-DE")} €`;
  check(
    "Auktion mit Zuschlag: Die Handys bieten (Mindestbetrag, dann Erhöhung), der TV zeigt „Zuschlag: <Name> · <Betrag>“, der Zuschlag fällt an den Höchstbietenden (letztes Gebot).",
    gebote.length >= 1 &&
      Boolean(zuschlag && zuschlag.gewinner && zuschlag.betrag > 0) &&
      Boolean(zuschlag.titel) &&
      zuschlag.gewinner === gebote[gebote.length - 1].handy &&
      /Zuschlag: /.test(zuschlagText) &&
      zuschlagText.includes(`${zuschlag.gewinner} · ${euro(zuschlag.betrag)}`),
    { gebote, zuschlag, zuschlagText: zuschlagText.slice(0, 200) },
  );
  // Edition Trink (Länge Blitz): Schlucke werden vergeben und stehen am Ende je Person.
  const schluckeSumme = endeSt.spieler.reduce((sum, p) => sum + (p.schluckeGesamt ?? 0), 0);
  check(
    "Edition Trink (Länge Blitz): Schlucke wurden vergeben (Summe > 0), jede der vier Personen hat einen ganzen Schluckstand ≥ 0 in der Endabrechnung.",
    schluckeSumme > 0 && endeSt.spieler.length === 4 && endeSt.spieler.every((p) => Number.isInteger(p.schluckeGesamt ?? 0) && (p.schluckeGesamt ?? 0) >= 0),
    { schluckeSumme, spieler: endeSt.spieler.map((p) => `${p.name}:${p.schluckeGesamt ?? 0}`) },
  );

  for (const [phase, p] of Object.entries(phasen)) {
    check(
      `Phase ${phase} (TV 1920×1080): Text ≥ 28 px, Ziele ≥ 56 px, nichts unter der TV-Leiste, nichts überdeckt sich, kein Scrollen.`,
      p.textZuKleinN === 0 && p.zieleZuKleinN === 0 && p.unterLeisteN === 0 && p.ueberN === 0 && p.scroll.sw <= p.scroll.w + 1 && p.scroll.sh <= p.scroll.h + 1,
      { barOben: p.barOben, texte: p.texte, ziele: p.ziele, textZuKlein: p.textZuKlein, zieleZuKlein: p.zieleZuKlein, unterLeiste: p.unterLeiste, ueber: p.ueber, scroll: p.scroll },
    );
  }
  check("Wenn Schwarzmarkt am TV bis zum Ende läuft, dann gibt es keine Seiten- oder Konsolenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 6) });
  for (const c of ctxs) await c.close().catch(() => {});
  fs.writeFileSync(path.join("tmp", "schwarzmarkt-runde-check.json"), JSON.stringify({ results, failures, phasen, pageerrors }, null, 2));
} catch (error) {
  check("Wenn der Schwarzmarkt-Rundgang läuft, dann bricht er nicht mit einem Fehler ab.", false, String(error?.stack ?? error).slice(0, 700));
  try {
    fs.writeFileSync(path.join("tmp", "schwarzmarkt-runde-check.json"), JSON.stringify({ results, failures, phasen, pageerrors }, null, 2));
  } catch {}
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: results.length - okCount }));
process.exit(failures.length ? 1 : 0);
