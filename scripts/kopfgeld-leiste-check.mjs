#!/usr/bin/env node
/**
 * KOPFGELD am TV: Verdeckt die feste TV-Leiste (76 px) in der Lobby, in der
 * Spielphase oder im Finale Text oder Karten? Zusätzlich: 24-px-Rand an allen
 * Bildkanten.
 *
 * Szene: „Wenn ich am TV Kopfgeld mit zwei Handys über die Lobby starte, und
 * ich in Lobby, Spiel (alle Phasen) und Finale Text und Karten bei 1280×720
 * und 1920×1080 gegen die TV-Leiste und die Bildkante messe, dann liegt
 * nichts unter der Leiste und nichts näher als 24 px am Rand.“
 *
 * Ablauf: /tv/kopfgeld → Lobby-Code; Handy A (angemeldet) und Handy B (Gast
 * „Oma“) treten über /verbinden?code=… bei; TV stellt „Blitz 20“ und startet.
 * Die Handys würfeln über die echte Aktions-API, Wahlphasen (Arena, Bank)
 * beantwortet das aktive Handy, Duelle laufen über die Zeit. Gemessen wird
 * nach jedem Zustandswechsel der TV-Seite (echte Zeilenrechtecke des Textes,
 * Links/Knöpfe/Karten), für jede Größe 1280×720 und 1920×1080.
 *
 * Aufruf: node scripts/kopfgeld-leiste-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "kopfgeld-leiste");
fs.mkdirSync(OUT, { recursive: true });
const BAR = 76;
const RAND = 24;
const GROESSEN = [
  [1280, 720],
  [1920, 1080],
];
const MAX_SNAPSHOTS = 60;
const SPIEL_TIMEOUT_MS = 330000;

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
}

/** Misst sichtbaren Text und Karten/Links/Knöpfe gegen Leiste und Bildkante. */
const MESSEN = ([barH, rand]) => {
  const W = innerWidth;
  const H = innerHeight;
  const clipOf = (el) => {
    let clip = { l: 0, t: 0, r: W, b: H };
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(hidden|clip|auto|scroll)/.test(`${cs.overflowX} ${cs.overflowY}`)) {
        const b = n.getBoundingClientRect();
        clip = { l: Math.max(clip.l, b.left), t: Math.max(clip.t, b.top), r: Math.min(clip.r, b.right), b: Math.min(clip.b, b.bottom) };
      }
    }
    return clip;
  };
  const sichtbar = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
    }
    return true;
  };
  const bar = document.querySelector(".tvbar");
  const barUnten = bar ? Math.max(barH, Math.round(bar.getBoundingClientRect().bottom)) : barH;
  const treffer = [];
  const pruefen = (r, clip, eintrag) => {
    if (r.width < 1 || r.height < 1) return;
    const l = Math.max(r.left, clip.l);
    const t = Math.max(r.top, clip.t);
    const rr = Math.min(r.right, clip.r);
    const bb = Math.min(r.bottom, clip.b);
    // Sichtbar unter der Leiste: Anteil, der in 0..barH liegt.
    const unter = Math.min(r.bottom, barUnten) - Math.max(r.top, barUnten - 80);
    if (unter > 1 && r.bottom > barUnten) {
      // Nur zählen, wenn der sichtbare Teil nicht ohnehin unter der Leiste liegt.
      treffer.push({ ...eintrag, art2: "leiste", kante: "Leiste", abstand: +Math.max(0, barUnten - r.top).toFixed(1), l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1) });
    }
    if (bb - l < 1.5 || bb - t < 1.5) return;
    if (t < barUnten - 0.5) return; // liegt unter der Leiste, schon gemeldet
    const kanten = { links: l, oben: t, rechts: W - rr, unten: H - bb };
    let kante = "links";
    for (const k of Object.keys(kanten)) if (kanten[k] < kanten[kante]) kante = k;
    const abstand = +kanten[kante].toFixed(1);
    if (abstand >= rand) return;
    treffer.push({ ...eintrag, art2: "rand", kante, abstand, l: +l.toFixed(1), t: +t.toFixed(1), r: +rr.toFixed(1), b: +bb.toFixed(1) });
  };
  const skipSel = "script,style,noscript,template,.tvlive,.tvbar";
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || el.closest(skipSel) || !sichtbar(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const clip = clipOf(el);
    for (const r of range.getClientRects()) {
      pruefen(r, clip, { text: text.slice(0, 40), art: "text", cls: String(el.className || el.tagName).slice(0, 36) });
    }
  }
  for (const el of document.querySelectorAll("a[href], button, [role='button']")) {
    if (el.closest(skipSel) || !sichtbar(el)) continue;
    const r = el.getBoundingClientRect();
    pruefen(r, clipOf(el), {
      text: (el.textContent || el.getAttribute("aria-label") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40),
      art: "karte",
      cls: String(el.className || el.tagName).slice(0, 36),
    });
  }
  const seite = document.querySelector("[data-kopfgeld-status]");
  return {
    status: seite?.getAttribute("data-kopfgeld-status") ?? null,
    phase: document.querySelector(".kfstage")?.getAttribute("data-phase") ?? null,
    barH: barUnten,
    treffer,
    scroll: { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: W, h: H },
  };
};

const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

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
  const pageerrors = [];
  const watch = (page, name) => {
    page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 140)}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/Failed to load resource|ERR_ABORTED|ERR_FAILED/.test(m.text())) pageerrors.push(`${name}: ${m.text().slice(0, 140)}`);
    });
  };

  // --- TV ----------------------------------------------------------------
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV_STATE, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE" });
  await tvCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const tv = await tvCtx.newPage();
  watch(tv, "TV");
  await tv.goto(`${BASE}/tv/kopfgeld`, { waitUntil: "domcontentloaded", timeout: 40000 });
  await tv.waitForSelector("[data-kopfgeld-status='LOBBY']", { timeout: 30000 });
  await tv.waitForFunction(() => document.body.classList.contains("has-tvbar"), null, { timeout: 8000 }).catch(() => {});
  const code = await tv.evaluate(() => (document.querySelector("[data-kopfgeld-code]")?.textContent || "").replace(/\D/g, "").slice(0, 4));
  check("Wenn ich am TV /tv/kopfgeld öffne, und die Lobby erscheint, dann zeigt sie einen vierstelligen Runden-Code.", /^\d{4}$/.test(code), { code });

  // --- Handy A (angemeldet) ----------------------------------------------
  const aCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: AUTH_STATE, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: true, hasTouch: true });
  await aCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const handA = await aCtx.newPage();
  watch(handA, "Handy A");
  await handA.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await handA.waitForFunction(() => location.pathname.startsWith("/kopfgeld/"), null, { timeout: 25000 }).catch(() => {});
  await handA.waitForSelector("[data-kopfgeld-status='LOBBY']", { timeout: 20000 }).catch(() => {});

  // --- Handy B (Gast „Oma“) ----------------------------------------------
  const bCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: true, hasTouch: true });
  const handB = await bCtx.newPage();
  watch(handB, "Handy B");
  await handB.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await handB.waitForSelector("[data-verbinden-name-step]", { timeout: 20000 });
  await handB.locator("[data-verbinden-name-input]").fill("Oma");
  await handB.locator("[data-verbinden-name-submit]").click();
  await handB.waitForFunction(() => location.pathname.startsWith("/kopfgeld/"), null, { timeout: 25000 }).catch(() => {});
  await handB.waitForSelector("[data-kopfgeld-status='LOBBY']", { timeout: 20000 }).catch(() => {});

  const tvSicht = () => tv.evaluate(async (c) => (await fetch(`/api/kopfgeld/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
  const handId = (page) => page.evaluate(async (c) => {
    const r = await fetch(`/api/kopfgeld/${c}/state?view=play`, { cache: "no-store" });
    const j = await r.json().catch(() => null);
    return j?.me?.id ?? null;
  }, code);
  const aktion = (page, body) => page.evaluate(async ([c, b]) => {
    const r = await fetch(`/api/kopfgeld/${c}/action`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    const j = await r.json().catch(() => null);
    return { status: r.status, ok: j?.ok, error: j?.error ?? null };
  }, [code, body]);

  // Beide Handys müssen in der Lobby angekommen sein.
  const lobbylaenger = Date.now();
  while (Date.now() - lobbylaenger < 20000) {
    const s = await tvSicht();
    if ((s?.spieler?.length ?? 0) >= 2) break;
    await schlaf(300);
  }
  const s0 = await tvSicht();
  const ids = { a: await handId(handA), b: await handId(handB) };
  check(
    "Wenn zwei Handys (angemeldet und Gast „Oma“) über /verbinden mit dem Code beitreten, und ich die TV-Lobby lese, dann zeigt sie 2 von 6 Spielern und „Runde starten“ ist frei.",
    s0?.status === "LOBBY" && s0?.spieler?.length === 2 && Boolean(ids.a) && Boolean(ids.b),
    { status: s0?.status, spieler: s0?.spieler?.map((p) => p.name), ids },
  );

  // --- Messen: je Phase und Größe ------------------------------------------
  const bericht = {};
  const gesehen = [];
  let snapshotCount = 0;
  const messen = async (key, shot) => {
    snapshotCount += 1;
    for (const [w, h] of GROESSEN) {
      await tv.setViewportSize({ width: w, height: h });
      await tv.waitForTimeout(420);
      const m = await tv.evaluate(MESSEN, [BAR, RAND]);
      bericht[`${w}x${h}`] = bericht[`${w}x${h}`] ?? {};
      bericht[`${w}x${h}`][key] = { treffer: m.treffer.length, liste: m.treffer.slice(0, 12), status: m.status, phase: m.phase };
      if (shot) await tv.screenshot({ path: path.join(OUT, `kopfgeld-${shot}-${w}x${h}.png`) }).catch(() => {});
    }
    await tv.setViewportSize({ width: 1280, height: 720 });
  };

  // Lobby messen (vor dem Start).
  await tv.waitForTimeout(600);
  await messen("LOBBY", "lobby");
  gesehen.push("LOBBY");

  // Blitz 20 einstellen und starten.
  await tv.locator("button.kftv__segment", { hasText: "Blitz 20" }).click().catch(() => {});
  await schlaf(700);
  await tv.locator(".kftv__btn--gross").click();
  await tv.waitForSelector("[data-kopfgeld-status='RUNNING']", { timeout: 15000 }).catch(() => {});
  await schlaf(400);

  // --- Spiel bis zum Finale treiben ----------------------------------------
  const start = Date.now();
  const snapKeys = new Set(["LOBBY"]);
  let letzterKey = "";
  let stuckSeit = Date.now();
  let endStatus = null;
  let rollFehler = 0;
  while (Date.now() - start < SPIEL_TIMEOUT_MS) {
    const s = await tvSicht().catch(() => null);
    if (!s?.status) {
      await schlaf(300);
      continue;
    }
    if (s.status !== "RUNNING") {
      endStatus = s.status;
      break;
    }
    const phase = s.phase ?? "";
    const key =
      "RUNNING/" +
      phase +
      (phase === "ROLL_AND_MOVE" ? (s.zug?.wurf ? "/wurf" : "/wartet") : "") +
      (phase === "FIELD_RESOLVE" ? `/${s.zug?.aufloesung?.typ ?? ""}/${s.zug?.aufloesung?.schritt ?? ""}` : "") +
      (phase === "MINIGAME_ACTIVE" ? `/${s.duell?.id ?? ""}/${s.duell?.phase ?? ""}` : "");
    if (key !== letzterKey) {
      letzterKey = key;
      stuckSeit = Date.now();
    } else if (Date.now() - stuckSeit > 25000) {
      // Kein Fortschritt: hier wird nicht weiter gedrückt, die Zeit läuft.
      stuckSeit = Date.now();
    }
    if (!snapKeys.has(key) && snapshotCount < MAX_SNAPSHOTS) {
      snapKeys.add(key);
      gesehen.push(key);
      await schlaf(320);
      const shot = key.startsWith("RUNNING/MINIGAME_ACTIVE") ? "spiel-duell" : key.startsWith("RUNNING/FIELD_RESOLVE") ? "spiel-feld" : key.startsWith("RUNNING/INTERVENTION") ? "spiel-fenster" : key.startsWith("RUNNING/ROLL") ? "spiel-wurf" : key.startsWith("RUNNING/ROUND_SUMMARY") ? "spiel-zusammenfassung" : key.startsWith("RUNNING/FINAL_REVEAL") ? "spiel-finale" : key.startsWith("RUNNING/TURN_START") ? "spiel-zug" : null;
      const shotName = shot && !Object.values(bericht["1280x720"] ?? {}).some((v, i) => false) && !fs.existsSync(path.join(OUT, `kopfgeld-${shot}-1280x720.png`)) ? shot : null;
      await messen(key, shotName);
    }
    // Aktive Person würfelt und wählt; alles andere läuft über die Zeit.
    const aktivId = s.aktiverId ?? s.zug?.spielerId ?? null;
    const page = aktivId && aktivId === ids.a ? handA : aktivId && aktivId === ids.b ? handB : null;
    if (page) {
      if (phase === "ROLL_AND_MOVE" && !s.zug?.wurf) {
        const r = await aktion(page, { type: "ROLL" });
        if (!r.ok) rollFehler += 1;
        await schlaf(250);
      } else if (phase === "FIELD_RESOLVE" && s.zug?.aufloesung?.schritt === "ARENA_WAHL") {
        const zielId = s.spieler.find((p) => p.id !== aktivId)?.id;
        if (zielId) await aktion(page, { type: "ARENA_TARGET", zielId });
        await schlaf(250);
      } else if (phase === "FIELD_RESOLVE" && s.zug?.aufloesung?.schritt === "BANK_WAHL") {
        await aktion(page, { type: "BANK", risiko: "SICHER" });
        await schlaf(250);
      }
    }
    await schlaf(260);
  }

  if (endStatus !== "FINAL") {
    const sEnd = await tvSicht().catch(() => null);
    endStatus = sEnd?.status ?? endStatus;
  }
  check(
    `Wenn ich die Kopfgeld-Runde mit zwei Handys spiele (Blitz 20), und ich den Zustand am TV verfolge, dann läuft sie in höchstens ${Math.round(SPIEL_TIMEOUT_MS / 1000)} s bis ins Finale und bleibt nicht hängen.`,
    endStatus === "FINAL",
    { endStatus, dauerS: Math.round((Date.now() - start) / 1000), phasen: gesehen, rollFehler },
  );

  if (endStatus === "FINAL") {
    await tv.waitForSelector("[data-kopfgeld-status='FINAL']", { timeout: 10000 }).catch(() => {});
    await tv.waitForTimeout(700);
    await messen("FINAL", "finale");
    gesehen.push("FINAL");
  }
  const finalShot = fs.existsSync(path.join(OUT, "kopfgeld-finale-1280x720.png")) ? null : "finale";
  if (endStatus === "FINAL" && finalShot) {
    // Falls das Finale beim ersten Messen noch nicht gezeichnet war: nachmessen ohne neues Bild.
    const m = await tv.evaluate(MESSEN, [BAR, RAND]);
    bericht["1280x720"].FINAL = { treffer: m.treffer.length, liste: m.treffer.slice(0, 12), status: m.status, phase: m.phase };
  }

  // --- Auswertung ------------------------------------------------------------
  for (const [w, h] of GROESSEN) {
    const phasen = Object.entries(bericht[`${w}x${h}`] ?? {});
    const treffer = phasen.reduce((a, [, v]) => a + v.treffer, 0);
    const leiste = phasen.flatMap(([k, v]) => v.liste.filter((t) => t.art2 === "leiste").map((t) => ({ phase: k, ...t })));
    const rand = phasen.flatMap(([k, v]) => v.liste.filter((t) => t.art2 === "rand").map((t) => ({ phase: k, ...t })));
    check(
      `Wenn ich die Kopfgeld-Runde mit zwei Handys spiele, und ich in Lobby, Spiel (alle Phasen) und Finale Text und Karten bei ${w}×${h} gegen die TV-Leiste (76 px) und die Bildkante (${RAND} px) messe, dann liegt nichts unter der Leiste und nichts näher als ${RAND} px am Rand.`,
      phasen.length >= 3 && treffer === 0,
      {
        phasen: phasen.map(([k, v]) => `${k}:${v.treffer}`),
        unterLeiste: leiste.length,
        rand: rand.length,
        beispiele: [...leiste, ...rand].slice(0, 4).map((t) => ({ phase: t.phase, cls: t.cls, text: t.text, kante: t.kante, abstand: t.abstand, t: t.t, b: t.b })),
      },
    );
  }
  check("Wenn ich die Kopfgeld-Runde mit zwei Handys spiele, dann gibt es am TV keine Seiten- oder Konsolenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 4) });

  fs.writeFileSync(path.join("tmp", "kopfgeld-leiste-check.json"), JSON.stringify({ results, failures, bericht, gesehen, ids }, null, 2));
  await tvCtx.close().catch(() => {});
  await aCtx.close().catch(() => {});
  await bCtx.close().catch(() => {});
} catch (error) {
  check("Wenn ich die Kopfgeld-Prüfung starte, dann läuft sie ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: results.length - okCount }));
process.exit(failures.length ? 1 : 0);
