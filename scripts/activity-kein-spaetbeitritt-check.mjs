#!/usr/bin/env node
/**
 * Activity: Kein Beitritt mitten in der Partie.
 * Prüft: Während die Partie läuft, bleibt der QR am TV sichtbar; ein Scan
 * sagt ruhig „Warte, bis die Runde zu Ende ist.“ und legt niemanden an.
 * Nach dem Rundenende öffnet die Lobby wieder und der Beitritt geht sofort,
 * mit Ein-Tipp-Beitritt, Figur/Farbe/Team in der Lobby und ohne
 * Leitungs-Knöpfe für Gäste. Misst Handy 390×844 und TV 1280×450.
 *
 * Screenshots: screenshots/activity-kein-spaetbeitritt/
 * Aufruf: node scripts/activity-kein-spaetbeitritt-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-kein-spaetbeitritt");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });
const WARTE = "Warte, bis die Runde zu Ende ist.";

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1400)}`}`);
}
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

let kit = null;
let browser = null;
let BASE = "";
const ctxs = [];
const pageerrors = [];
function watch(page, name) {
  page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 140)}`));
}

async function gastContext(name) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: "de-DE",
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  ctxs.push(ctx);
  await ctx.addInitScript((n) => {
    try {
      localStorage.setItem("hausboard_guest_name", n);
      localStorage.setItem("hausboard.welcome.seen.v1", "1");
      localStorage.setItem("hausboard_device_id", `dev-${n.toLowerCase()}`);
    } catch {}
  }, name);
  return ctx;
}

function messen() {
  const root =
    document.querySelector("[data-act-stage]") ||
    document.querySelector(".act-hand") ||
    document.querySelector(".verbinden") ||
    document.body;
  const innen = { l: 0, t: 0, r: innerWidth, b: innerHeight };
  const vis = (el) => {
    if (!el) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const rect = (el) => {
    const b = el.getBoundingClientRect();
    return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height };
  };
  const scopes = [root, ...(root.matches("[data-act-stage]") ? [document.querySelector("[data-act-tv-join-qr]")].filter(Boolean) : [])];
  const texte = [];
  for (const scope of scopes) {
    const tw = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) {
      const txt = (tw.currentNode.textContent || "").replace(/\s+/g, " ").trim();
      if (!txt) continue;
      const el = tw.currentNode.parentElement;
      if (!el || el.closest("script,style,noscript,template,[aria-hidden='true']") || !vis(el)) continue;
      texte.push({ el, txt, r: rect(el), fs: parseFloat(getComputedStyle(el).fontSize) });
    }
  }
  let overlaps = 0;
  for (let i = 0; i < texte.length; i += 1) {
    for (let j = i + 1; j < texte.length; j += 1) {
      const a = texte[i];
      const b = texte[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (Math.min(a.r.r, b.r.r) - Math.max(a.r.l, b.r.l) > 2 && Math.min(a.r.b, b.r.b) - Math.max(a.r.t, b.r.t) > 2) overlaps += 1;
    }
  }
  const klein = texte.reduce((m, t) => (t.fs < m.fs ? { fs: t.fs, text: t.txt.slice(0, 28) } : m), { fs: 999, text: "" });
  const ausserhalb = texte.filter((t) => t.r.l < -1 || t.r.t < -1 || t.r.r > innerWidth + 1 || t.r.b > innerHeight + 1).length;
  const ziele = [];
  const seen = new Set();
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll("a[href], button")) {
      if (!vis(el) || seen.has(el)) continue;
      seen.add(el);
      const r = rect(el);
      ziele.push({ w: r.w, h: r.h, text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 24) });
    }
  }
  const zmin = ziele.reduce(
    (m, z) => ({ w: Math.min(m.w, z.w), h: Math.min(m.h, z.h), text: z.w < m.w || z.h < m.h ? z.text : m.text }),
    { w: 9999, h: 9999, text: "" },
  );
  return {
    minFont: +klein.fs.toFixed(1),
    minFontText: klein.text,
    minTargetW: ziele.length ? +zmin.w.toFixed(1) : null,
    minTargetH: ziele.length ? +zmin.h.toFixed(1) : null,
    targets: ziele.length,
    overlaps,
    ausserhalb,
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    innerW: innerWidth,
    innerH: innerHeight,
  };
}

async function holeState(tv, code) {
  return tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
}

async function warteAufPhase(tv, code, phase, timeout = 12000) {
  const ende = Date.now() + timeout;
  while (Date.now() < ende) {
    const s = await holeState(tv, code);
    if (s?.phase === phase) return s;
    await schlaf(200);
  }
  throw new Error(`Phase ${phase} nicht erreicht`);
}

async function lobbyBeitreten(page, qrText, label) {
  await page.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
  await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
  await schlaf(250);
}

try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
  BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  if (process.env.TV_STATE) kit.states.TV_STATE = process.env.TV_STATE;
  if (process.env.AUTH_STATE) kit.states.AUTH_STATE = process.env.AUTH_STATE;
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

  // 1. TV öffnet eine Brettrunde; Nico und Ben sind in der Lobby.
  const tvCtx = await browser.newContext({
    viewport: { width: 1280, height: 450 },
    storageState: kit.states.TV_STATE,
    locale: "de-DE",
    reducedMotion: "reduce",
  });
  ctxs.push(tvCtx);
  const tv = await tvCtx.newPage();
  watch(tv, "TV");
  await tv.goto(`${BASE}/tv/activity?start=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
  await schlaf(400);
  const code = ((await tv.locator("[data-act-lobby-code-value]").textContent()) || "").trim();
  const qrSrc = (await tv.locator("[data-act-lobby-qr]").getAttribute("src")) || "";
  const qrText = decodeURIComponent((qrSrc.split("text=")[1] ?? "").split("&")[0] ?? "");
  check("TV-Lobby: Code und QR sind bereit.", /^\d{4}$/.test(code) && qrText.includes(`code=${code}`), { code, qrText });

  const nicoCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: kit.states.AUTH_STATE,
    locale: "de-DE",
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  ctxs.push(nicoCtx);
  const nico = await nicoCtx.newPage();
  watch(nico, "Nico");
  await lobbyBeitreten(nico, qrText, "Nico");
  const benCtx = await gastContext("Ben");
  const ben = await benCtx.newPage();
  watch(ben, "Ben");
  await lobbyBeitreten(ben, qrText, "Ben");
  const lobbyState = await holeState(tv, code);
  check(
    "Lobby: Nico und Ben sind mit einem Tipp dabei.",
    lobbyState.phase === "lobby" && lobbyState.players.length === 2 && lobbyState.players.some((p) => p.name === "Nico") && lobbyState.players.some((p) => p.name === "Ben"),
    lobbyState.players.map((p) => `${p.name}:${p.teamId}:${p.figur}:${p.farbe}`),
  );

  // 2. Partie starten: TV zeigt QR weiter, ein Scan wird ruhig abgelehnt.
  await tv.evaluate(async (c) => {
    await fetch("/api/lobby/control", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: c, action: "start", party: false }),
      cache: "no-store",
    });
  }, code);
  await warteAufPhase(tv, code, "spiel");
  await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 12000 });
  await schlaf(500);

  const tvSpiel = await tv.evaluate(() => {
    const qr = document.querySelector("[data-act-tv-join-qr]");
    const img = document.querySelector("[data-act-tv-join-qr-img]");
    const sichtbar = qr ? (() => {
      const b = qr.getBoundingClientRect();
      const cs = getComputedStyle(qr);
      return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    })() : false;
    const r = qr?.getBoundingClientRect();
    return {
      qrVisible: sichtbar,
      qrImgLoaded: img ? img.naturalWidth > 100 : false,
      qrCode: (document.querySelector("[data-act-tv-join-code]")?.textContent || "").trim(),
      qrRect: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
      phase: document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? "",
    };
  });
  const tvMess = await tv.evaluate(messen);
  check(
    "TV während der Partie: QR bleibt sichtbar und geladen, Text ≥ 28 px, Ziele ≥ 56 px, keine Überlappung, kein Overflow.",
    tvSpiel.phase === "spiel" && tvSpiel.qrVisible && tvSpiel.qrImgLoaded && tvSpiel.qrCode === code &&
      tvMess.minFont >= 28 && (tvMess.minTargetW === null || (tvMess.minTargetW >= 56 && tvMess.minTargetH >= 56)) &&
      tvMess.overlaps === 0 && tvMess.ausserhalb === 0 && tvMess.scrollW <= tvMess.innerW && tvMess.scrollH <= tvMess.innerH,
    { tvSpiel, tvMess },
  );
  await tv.screenshot({ path: path.join(OUT, "tv-partie-qr-1280x450.png") });

  const maraCtx = await gastContext("Mara");
  const maraVersucht = await maraCtx.newPage();
  watch(maraVersucht, "Mara Versuch");
  await maraVersucht.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
  await maraVersucht.locator(".verbinden__error").waitFor({ state: "visible", timeout: 15000 });
  const warteText = (await maraVersucht.locator(".verbinden__error").innerText()).replace(/\s+/g, " ").trim();
  const handyWarteMess = await maraVersucht.evaluate(messen);
  const handyWarteText = (await maraVersucht.locator(".verbinden").innerText()).replace(/\s+/g, " ").trim();
  check(
    "Handy-Scan während der Partie: ruhige Meldung „Warte, bis die Runde zu Ende ist.“, kein Spieler angelegt.",
    maraVersucht.url().includes("/verbinden") && warteText === WARTE && handyWarteText.includes(WARTE),
    { url: maraVersucht.url(), warteText, text: handyWarteText.slice(0, 180) },
  );
  check(
    "Handy-Warteansicht 390×844: Text ≥ 16 px, Ziele ≥ 44 px, keine Überlappung, kein Querscrollen.",
    handyWarteMess.minFont >= 16 &&
      (handyWarteMess.minTargetW === null || (handyWarteMess.minTargetW >= 44 && handyWarteMess.minTargetH >= 44)) &&
      handyWarteMess.overlaps === 0 && handyWarteMess.ausserhalb === 0 && handyWarteMess.scrollW <= handyWarteMess.innerW,
    handyWarteMess,
  );
  await maraVersucht.screenshot({ path: path.join(OUT, "handy-warte-390x844.png") });

  const stateWaehrend = await holeState(tv, code);
  check(
    "Während der Partie bleibt die Spielerliste unverändert: Mara ist nicht dabei.",
    stateWaehrend.phase === "spiel" && stateWaehrend.players.length === 2 && !stateWaehrend.players.some((p) => p.name === "Mara"),
    stateWaehrend.players.map((p) => p.name),
  );

  // 3. Runde beenden, zurück in die Lobby: Beitritt geht sofort.
  await tv.evaluate(async (c) => {
    await fetch("/api/lobby/control", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: c, action: "end" }),
      cache: "no-store",
    });
  }, code);
  await warteAufPhase(tv, code, "ergebnis");
  await tv.evaluate(async (c) => {
    await fetch("/api/lobby/control", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: c, action: "zurLobby" }),
      cache: "no-store",
    });
  }, code);
  const lobbyWieder = await warteAufPhase(tv, code, "lobby");
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 12000 });
  check(
    "Nach dem Rundenende ist die Lobby wieder offen (Phase lobby, Code bleibt).",
    lobbyWieder.phase === "lobby" && lobbyWieder.code === code && lobbyWieder.players.length === 2,
    { phase: lobbyWieder.phase, code: lobbyWieder.code, players: lobbyWieder.players.map((p) => p.name) },
  );

  const maraCtx2 = await gastContext("Mara");
  const mara = await maraCtx2.newPage();
  watch(mara, "Mara");
  await lobbyBeitreten(mara, qrText, "Mara");
  await schlaf(500);
  const stateMitMara = await holeState(tv, code);
  const maraP = stateMitMara.players.find((p) => p.name === "Mara");
  check(
    "Nach dem Rundenende: Mara scannt denselben QR und ist sofort dabei, mit eigener Figur und Farbe.",
    stateMitMara.phase === "lobby" && stateMitMara.players.length === 3 && Boolean(maraP) &&
      Boolean(maraP?.figur) && Boolean(maraP?.farbe) && maraP?.bereit === false,
    stateMitMara.players.map((p) => `${p.name}:${p.teamId}:${p.figur}:${p.farbe}:${p.bereit}`),
  );

  // 4. Ein-Tipp in der Lobby: Figur, Farbe, Team; keine Leitungs-Knöpfe für Gäste.
  const figurVor = maraP?.figur;
  const farbeVor = maraP?.farbe;
  const teamVor = maraP?.teamId;
  const figurZiel = figurVor === "kompass" ? "tinte" : "kompass";
  const farbeZiel = farbeVor === "rost" ? "moos" : "rost";
  await mara.locator(`[data-act-figur-option="${figurZiel}"]`).click();
  await schlaf(200);
  await mara.locator(`[data-act-farbe-option="${farbeZiel}"]`).click();
  await schlaf(200);
  await mara.locator("[data-act-figur-fertig]").click();
  await schlaf(350);
  await mara.locator('[data-act-team-switch] [data-act-team-option="t2"]').click();
  await schlaf(300);
  const nachWahl = (await holeState(tv, code)).players.find((p) => p.name === "Mara");
  const adminDa = await mara.locator("[data-act-admin-bar], [data-act-admin-spielzeit], [data-act-admin-team-count], [data-act-admin-start]").count();
  const handyLobbyMess = await mara.evaluate(messen);
  check(
    "Lobby am Handy: Figur, Farbe und Team ändern sich mit je einem Tipp; Gast sieht keine Leitungs-Knöpfe.",
    nachWahl?.figur === figurZiel && nachWahl?.farbe === farbeZiel && nachWahl?.teamId === "t2" &&
      nachWahl?.teamId !== teamVor && adminDa === 0,
    { vorher: { figur: figurVor, farbe: farbeVor, team: teamVor }, nachher: { figur: nachWahl?.figur, farbe: nachWahl?.farbe, team: nachWahl?.teamId }, adminDa },
  );
  check(
    "Handy-Lobby 390×844: Text ≥ 16 px, Ziele ≥ 44 px, keine Überlappung, kein Querscrollen.",
    handyLobbyMess.minFont >= 16 &&
      (handyLobbyMess.minTargetW === null || (handyLobbyMess.minTargetW >= 44 && handyLobbyMess.minTargetH >= 44)) &&
      handyLobbyMess.overlaps === 0 && handyLobbyMess.ausserhalb === 0 && handyLobbyMess.scrollW <= handyLobbyMess.innerW,
    handyLobbyMess,
  );
  await mara.screenshot({ path: path.join(OUT, "handy-lobby-wieder-da-390x844.png") });

  fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify({ results, tv: tvMess, handyWarte: handyWarteMess, handyLobby: handyLobbyMess, tvSpiel }, null, 2));
  check("Activity Kein-Spätbeitritt: alle Prüfungen grün.", failures.length === 0, { failed: failures.map((f) => f.sentence.slice(0, 90)) });
  check("Activity Kein-Spätbeitritt: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 6) });
} catch (error) {
  check("Activity Kein-Spätbeitritt: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 1400));
  fs.writeFileSync("tmp/activity-kein-spaetbeitritt-check.json", JSON.stringify({ results, failures, pageerrors }, null, 2));
} finally {
  for (const c of ctxs) await c.close().catch(() => {});
  await browser?.close().catch(() => {});
  await kit?.cleanup?.().catch(() => {});
}
fs.writeFileSync("tmp/activity-kein-spaetbeitritt-check.json", JSON.stringify({ results, failures, pageerrors }, null, 2));
console.log(`\nERGEBNIS: ${results.filter((r) => r.ok).length}/${results.length} grün, ${failures.length} rot`);
process.exit(failures.length ? 1 : 0);
