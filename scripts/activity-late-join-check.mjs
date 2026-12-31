#!/usr/bin/env node
/**
 * Activity: Beitritt mitten in die laufende Runde und Ein-Tipp-Beitritt für Gäste.
 * Prüft Beitritt in Begriff-, Zeichen-, Jury- und Auflösungsphase, den Spieler
 * am TV (Teamkarte, 0 Punkte), den kurzen TV-Hinweis, den sichtbaren QR, das
 * Ändern von Figur/Farbe/Team mit einem Tipp und 0 Doppelspieler nach Reload.
 *
 * Screenshots: screenshots/activity-late-join/
 * Aufruf: HAUSBOARD_TEST_DARSTELLUNG=zeichnen node scripts/activity-late-join-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

if (!process.env.BASE && !process.env.HAUSBOARD_TEST_DARSTELLUNG) {
  process.env.HAUSBOARD_TEST_DARSTELLUNG = "zeichnen";
}
const OUT = path.join("screenshots", "activity-late-join");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });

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
let offen = null;
const schliesse = (tv, code) =>
  tv
    .evaluate(async (c) => {
      const res = await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "close" }),
        cache: "no-store",
      }).catch(() => null);
      return res?.ok ?? false;
    }, code)
    .catch(() => false);

async function handyInfo(page) {
  return page.evaluate(() => {
    const R = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const sichtbar = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    };
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      path: location.pathname,
      text: (document.querySelector(".act-hand")?.innerText || "").replace(/\s+/g, " ").trim(),
      late: sichtbar("[data-act-late-join]"),
      lateText: (document.querySelector("[data-act-late-join-text]")?.textContent || "").replace(/\s+/g, " ").trim(),
      fertigPicker: !!document.querySelector("[data-act-figur-fertig]"),
      pick: !!document.querySelector("[data-act-pick]"),
      figurBtn: R("[data-act-late-figur]"),
      farbeBtn: R("[data-act-late-farbe]"),
      teamBtns: [...document.querySelectorAll("[data-act-team-option]")].map((el) => R(`[data-act-team-option="${el.getAttribute("data-act-team-option")}"]`)).filter(Boolean),
      fingerprint: (() => { try { return localStorage.getItem("hausboard_activity_fingerprint") || ""; } catch { return ""; } })(),
    };
  });
}

async function tvInfo(page) {
  return page.evaluate(() => {
    const R = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const qr = document.querySelector("[data-act-tv-join-qr]");
    const qrImg = document.querySelector("[data-act-tv-join-qr-img]");
    const qrVis = qr ? (() => {
      const b = qr.getBoundingClientRect();
      const cs = getComputedStyle(qr);
      return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    })() : false;
    return {
      vw: innerWidth,
      vh: innerHeight,
      phase: document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? "",
      step: document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step") ?? "",
      category: (document.querySelector("[data-act-tv-category]")?.textContent || "").trim(),
      qrVisible: qrVis,
      qrImgLoaded: qrImg ? qrImg.naturalWidth > 100 : false,
      qrSrc: qrImg?.getAttribute("src") ?? "",
      qrCode: (document.querySelector("[data-act-tv-join-code]")?.textContent || "").trim(),
      qrRect: R("[data-act-tv-join-qr]"),
      toast: (document.querySelector("[data-act-tv-late-toast]")?.textContent || "").replace(/\s+/g, " ").trim(),
      toastRect: R("[data-act-tv-late-toast]"),
      members: [...document.querySelectorAll("[data-act-team-members]")].map((el) => (el.textContent || "").replace(/\s+/g, " ").trim()),
      teamRows: [...document.querySelectorAll(".act-brett__teamzeile")].map((el) => (el.innerText || "").replace(/\s+/g, " ").trim()),
      body: (document.body.innerText || "").replace(/\s+/g, " ").trim(),
      startDisabled: (() => { const b = document.querySelector("[data-act-lobby-start]"); return b ? b.disabled : null; })(),
    };
  });
}

async function holeState(tv, code) {
  return tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
}

async function neueTvSeite(brett = false) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 450 },
    storageState: kit.states.TV_STATE,
    locale: "de-DE",
    reducedMotion: "no-preference",
  });
  const page = await ctx.newPage();
  watch(page, "TV Activity");
  await page.goto(`${BASE}/tv/activity?start=1${brett ? "&brett=1" : ""}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
  await schlaf(500);
  const code = ((await page.locator("[data-act-lobby-code-value]").textContent()) || "").trim();
  const src = (await page.locator("[data-act-lobby-qr]").getAttribute("src")) || "";
  const qrText = decodeURIComponent((src.split("text=")[1] ?? "").split("&")[0] ?? "");
  offen = { tv: page, code };
  return { ctx, page, code, qrText };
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

/** Echter Ein-Tipp-Beitritt über den QR/Codelink: eine Seite, kein Figur→Farbe→Fertig. */
async function qrBeitritt(name, qrText) {
  const ctx = await gastContext(name);
  const page = await ctx.newPage();
  watch(page, `Handy ${name}`);
  await page.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
  await page.locator("[data-act-late-join]").waitFor({ state: "visible", timeout: 15000 });
  await schlaf(300);
  return page;
}

/** Vorgewärmtes Handy für sehr kurze Phasen (Jury/Auflösung): nur noch ein Redeem-Tipp. */
async function vorwaermen(name) {
  const ctx = await gastContext(name);
  const page = await ctx.newPage();
  watch(page, `Handy ${name}`);
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await schlaf(250);
  return page;
}

async function schnellBeitritt(page, name, code) {
  await page.evaluate(async ({ c, n }) => {
    const res = await fetch("/api/connect/redeem", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: c, name: n, deviceId: `dev-${n.toLowerCase()}` }),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (data?.href) window.location.assign(data.href);
  }, { c: code, n: name });
  await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 15000 });
  await page.locator("[data-act-late-join]").waitFor({ state: "visible", timeout: 8000 });
  await schlaf(150);
}

async function lobbyBeitreten(page, qrText, isAdmin) {
  await page.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
  await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  await schlaf(300);
}

async function checkeJoin(tv, page, code, name, label, phaseName, screenshotBase) {
  await tv.waitForSelector("[data-act-tv-late-toast]", { timeout: 1400 }).catch(() => {});
  const handy = await handyInfo(page);
  const tvI = await tvInfo(tv);
  const state = await holeState(tv, code);
  const spieler = (state.players || []).filter((p) => p.name === name);
  const p = spieler[0];
  const team = state.teams.find((t) => t.id === p?.teamId);
  const andere = (state.players || []).filter((entry) => entry.id !== p?.id);
  const figurFrei = p ? !andere.some((entry) => entry.figur === p.figur) : false;
  const farbeFrei = p ? !andere.some((entry) => entry.farbe === p.farbe) : false;
  const presenterId = state.presenter?.id ?? null;
  const liveTurn = presenterId !== p?.id && state.turnPlayerId !== p?.id;
  check(
    `${label} (${phaseName}): ${name} ist mit einem Tipp dabei, ohne Figur→Farbe→Fertig, Hinweis „Du bist dabei … nächste Runde“, Handy 390×844 ohne waagerechtes Scrollen.`,
    handy.late && !handy.fertigPicker && !handy.pick &&
      /^Du bist dabei, .+\. Du zeichnest\/errätst in der nächsten Runde\.$/.test(handy.lateText) &&
      handy.scrollW <= handy.vw,
    { lateText: handy.lateText, pick: handy.pick, fertig: handy.fertigPicker, scroll: [handy.scrollW, handy.scrollH], label },
  );
  check(
    `${label} (${phaseName}): ${name} erscheint sofort in der Partie und am TV mit 0 Punkten, freier Figur und freier Farbe, ohne den laufenden Zug zu übernehmen.`,
    spieler.length === 1 && p?.punkte === 0 && p?.feld === 0 && Boolean(team) &&
      Boolean(p?.figur) && Boolean(p?.farbe) && figurFrei && farbeFrei && liveTurn &&
      (tvI.body.includes(name) || tvI.members.some((m) => m.includes(name)) || tvI.toast.includes(name)),
    {
      spieler: spieler.map((entry) => ({ name: entry.name, punkte: entry.punkte, teamId: entry.teamId, figur: entry.figur, farbe: entry.farbe })),
      team: team?.name ?? null, figurFrei, farbeFrei, presenterId, turnPlayerId: state.turnPlayerId,
      toast: tvI.toast, members: tvI.members, bodyHit: tvI.body.includes(name),
    },
  );
  check(
    `${label} (${phaseName}): kurzer TV-Hinweis „${name} ist dazugekommen“ und QR bleibt während der Partie sichtbar.`,
    tvI.toast === `${name} ist dazugekommen` && tvI.qrVisible && tvI.qrImgLoaded && tvI.qrCode === code,
    { toast: tvI.toast, qrVisible: tvI.qrVisible, qrImgLoaded: tvI.qrImgLoaded, qrCode: tvI.qrCode, qrRect: tvI.qrRect },
  );
  if (screenshotBase) {
    await page.screenshot({ path: path.join(OUT, `handy-${screenshotBase}-390x844.png`) });
    await tv.screenshot({ path: path.join(OUT, `tv-${screenshotBase}-1280x450.png`) });
  }
  return { handy, tvI, state, p };
}

function watch(page, name) {
  page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 120)}`));
}

const ctxs = [];
const pageerrors = [];
let BASE = "";
let laufendeTv = null;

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

  // ===== 1. Zeichnen-, Jury- und Auflösungsphase im Brettspiel =====
  {
    const ctxStart = ctxs.length;
    const { ctx, page: tv, code, qrText } = await neueTvSeite(true);
    ctxs.push(ctx);
    laufendeTv = { tv, code };
    await tv.locator("[data-act-mode='klassik']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik", null, { timeout: 8000 });
    await schlaf(250);
    const ctxNico = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", isMobile: true, hasTouch: true, reducedMotion: "reduce", storageState: kit.states.AUTH_STATE });
    ctxs.push(ctxNico);
    const nico = await ctxNico.newPage();
    watch(nico, "Handy Nico");
    await lobbyBeitreten(nico, qrText, true);
    const benCtx = await gastContext("Ben");
    const ben = await benCtx.newPage();
    watch(ben, "Handy Ben");
    await lobbyBeitreten(ben, qrText, false);
    await tv.waitForFunction(() => {
      const b = document.querySelector("[data-act-lobby-start]");
      return b && !b.disabled;
    }, null, { timeout: 12000 });

    // Brettspiel (Klassik) starten; Nico wählt Risiko 4 → Karte mit Zeichnen.
    await tv.evaluate(async (c) => {
      await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "start", party: false }),
        cache: "no-store",
      });
    }, code);
    await tv.waitForFunction(() => document.querySelector("[data-act-tv-step='risiko'], [data-act-tv-step='karte']"), null, { timeout: 10000 });
    await nico.locator("[data-act-risiko='4']").waitFor({ state: "visible", timeout: 10000 });
    await nico.locator("[data-act-risiko='4']").click();
    await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 10000 });
    await nico.locator("[data-act-karte]").waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
    await schlaf(300);
    const tvZeichnen = await tvInfo(tv);
    check("Zeichnen-Phase läuft: Karte am TV ist „Zeichnen“, QR bleibt sichtbar.", tvZeichnen.step === "karte" && tvZeichnen.category === "Zeichnen" && tvZeichnen.qrVisible && tvZeichnen.qrImgLoaded, { step: tvZeichnen.step, category: tvZeichnen.category, qr: tvZeichnen.qrVisible });

    // 2a) Beitritt während Zeichnen (QR, ein Tipp) + Ein-Tipp-Änderungen + Reload.
    const mara = await qrBeitritt("Mara", qrText);
    await schlaf(900);
    const zeichnen = await checkeJoin(tv, mara, code, "Mara", "Beitritt Zeichnen", "Zeichnen", "zeichnen-mara");
    const tvMitMara = await tvInfo(tv);
    check(
      "TV-Teamkarte zeigt Mara sofort mit 0 Punkten.",
      tvMitMara.members.some((m) => /Mara\s+0/.test(m)) && tvMitMara.teamRows.some((r) => /Mara\s+0/.test(r)),
      { members: tvMitMara.members, teamRows: tvMitMara.teamRows },
    );
    const pMara = zeichnen.p;
    const handyVor = await handyInfo(mara);
    await mara.locator("[data-act-late-figur]").click();
    await mara.waitForFunction((alt) => {
      const s = document.querySelector("[data-act-team-option]");
      return !!s && !document.querySelector("[data-act-late-figur]")?.hasAttribute("disabled");
    }, pMara?.figur ?? "", { timeout: 4000 }).catch(() => {});
    await schlaf(450);
    const stateNachFigur = await holeState(tv, code);
    const nachFigur = stateNachFigur.players.find((p) => p.name === "Mara");
    await mara.locator("[data-act-late-farbe]").click();
    await schlaf(450);
    const stateNachFarbe = await holeState(tv, code);
    const nachFarbe = stateNachFarbe.players.find((p) => p.name === "Mara");
    const teamOptionen = await mara.locator("[data-act-team-option]").evaluateAll((els) => els.map((el) => el.getAttribute("data-act-team-option")));
    const anderesTeam = teamOptionen.find((id) => id && id !== nachFarbe?.teamId);
    if (anderesTeam) {
      await mara.locator(`[data-act-team-option="${anderesTeam}"]`).scrollIntoViewIfNeeded().catch(() => {});
      await mara.locator(`[data-act-team-option="${anderesTeam}"]`).click();
      await schlaf(450);
    }
    const stateNachTeam = await holeState(tv, code);
    const nachTeam = stateNachTeam.players.find((p) => p.name === "Mara");
    check(
      "Ein-Tipp-Änderung in der laufenden Zeichnen-Phase: Figur, Farbe und Team ändern sich mit je einem Tipp, ohne die Runde zu verlassen.",
      Boolean(nachFigur && nachFigur.figur !== pMara?.figur) &&
        Boolean(nachFarbe && nachFarbe.farbe !== pMara?.farbe) &&
        Boolean(anderesTeam && nachTeam?.teamId === anderesTeam) &&
        stateNachTeam.step === "karte" && stateNachTeam.presenter?.id === zeichnen.state.presenter?.id,
      {
        vorher: { figur: pMara?.figur, farbe: pMara?.farbe, team: pMara?.teamId },
        nachFigur: { figur: nachFigur?.figur, farbe: nachFigur?.farbe },
        nachFarbe: { figur: nachFarbe?.figur, farbe: nachFarbe?.farbe },
        nachTeam: { team: nachTeam?.teamId, erwartet: anderesTeam },
        step: stateNachTeam.step, presenter: [zeichnen.state.presenter?.id, stateNachTeam.presenter?.id],
        buttons: { figur: handyVor.figurBtn, farbe: handyVor.farbeBtn },
      },
    );
    const tapFit = [handyVor.figurBtn, handyVor.farbeBtn, ...handyVor.teamBtns].filter(Boolean).every((b) => b.h >= 44 && b.w >= 44);
    check("Ein-Tipp-Ziele am Handy sind mindestens 44 px hoch und breit.", tapFit && handyVor.teamBtns.length >= 2, { figur: handyVor.figurBtn, farbe: handyVor.farbeBtn, teams: handyVor.teamBtns });
    await mara.screenshot({ path: path.join(OUT, "handy-zeichnen-mara-geaendert-390x844.png") });

    const vorReload = await holeState(tv, code);
    const anzahlVor = vorReload.players.length;
    const fpVor = (await handyInfo(mara)).fingerprint;
    await mara.reload({ waitUntil: "domcontentloaded" });
    await mara.locator("[data-act-late-join]").waitFor({ state: "visible", timeout: 12000 }).catch(() => {});
    await schlaf(500);
    const nachReload = await holeState(tv, code);
    const maraReload = nachReload.players.filter((p) => p.name === "Mara");
    const handyReload = await handyInfo(mara);
    check(
      "Reload bleibt dieselbe Person: Fingerabdruck im localStorage, gleiche Figur/Farbe/Team, 0 Doppelspieler im Raum.",
      fpVor.length >= 8 && handyReload.fingerprint === fpVor && nachReload.players.length === anzahlVor &&
        maraReload.length === 1 && maraReload[0].figur === nachTeam?.figur && maraReload[0].farbe === nachTeam?.farbe && maraReload[0].teamId === nachTeam?.teamId,
      { fingerprint: [fpVor, handyReload.fingerprint], anzahl: [anzahlVor, nachReload.players.length], mara: maraReload.length, late: handyReload.late },
    );

    // 2b) Jury-Phase: Jonas kommt dazu, während die Jury läuft.
    const jonas = await vorwaermen("Jonas");
    await nico.locator("[data-act-term-zeigen]").click();
    await nico.waitForSelector("[data-act-term]", { timeout: 4000 });
    await nico.locator("[data-act-erraten]").click();
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 5000 });
    await schnellBeitritt(jonas, "Jonas", code);
    const juryBeimBeitritt = await tv.evaluate(() => ({
      jury: !!document.querySelector("[data-act-tv-jury]"),
      phase: document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? "",
    }));
    check("Beitritt fällt in die laufende Jury-Phase.", juryBeimBeitritt.jury && juryBeimBeitritt.phase === "spiel", juryBeimBeitritt);
    await checkeJoin(tv, jonas, code, "Jonas", "Beitritt Jury", "Jury", "jury-jonas");

    // 2c) Auflösung: Ben stimmt zu, dann kommt Lina mitten in die Auflösung.
    const lina = await vorwaermen("Lina");
    await tv.locator("[data-act-tv-jury-override-ok]").waitFor({ state: "visible", timeout: 4000 });
    await tv.locator("[data-act-tv-jury-override-ok]").click();
    await tv.waitForSelector("[data-act-tv-step='aufloesung']", { timeout: 5000 });
    await schnellBeitritt(lina, "Lina", code);
    const aufloesungBeimBeitritt = await tv.evaluate(() => ({
      step: document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step") ?? "",
      phase: document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? "",
    }));
    check("Beitritt fällt in die laufende Auflösungsphase.", aufloesungBeimBeitritt.step === "aufloesung" && aufloesungBeimBeitritt.phase === "spiel", aufloesungBeimBeitritt);
    await checkeJoin(tv, lina, code, "Lina", "Beitritt Auflösung", "Auflösung", "aufloesung-lina");

    await tv.screenshot({ path: path.join(OUT, "tv-partie-1280x450.png") });
    await schliesse(tv, code);
    laufendeTv = null;
    for (const c of ctxs.splice(ctxStart)) await c.close().catch(() => {});
  }

  // ===== 2. Begriff-Phase: laufende Team-Partie, Clara kommt per QR dazu =====
  {
    const ctxStart = ctxs.length;
    const { ctx, page: tv, code, qrText } = await neueTvSeite();
    ctxs.push(ctx);
    laufendeTv = { tv, code };
    const startState = await tvInfo(tv);
    check("Lobby: QR und Code sind da, bevor die Partie startet.", /^\d{4}$/.test(code) && startState.qrCode === "" && qrText.includes(`code=${code}`), { code, qrText });

    const ctxNico = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", isMobile: true, hasTouch: true, reducedMotion: "reduce", storageState: kit.states.AUTH_STATE });
    ctxs.push(ctxNico);
    const nico = await ctxNico.newPage();
    watch(nico, "Handy Nico");
    await lobbyBeitreten(nico, qrText, true);
    // Die aus der Brettrunde mitgenommenen Handys sind schon in den Teams;
    // Nico übernimmt seine bestehende Figur, weitere Personen kommen nicht dazu.
    await tv.waitForFunction(() => {
      const b = document.querySelector("[data-act-lobby-start]");
      return b && !b.disabled;
    }, null, { timeout: 12000 });

    // Team-Partie starten (Begriff-Runde, kein Brett).
    await tv.evaluate(async (c) => {
      await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "start", party: true }),
        cache: "no-store",
      });
    }, code);
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 12000 });
    await nico.locator("[data-act-card]").waitFor({ state: "visible", timeout: 12000 }).catch(() => {});
    await schlaf(250);
    const vorBegriff = await tvInfo(tv);
    check("Begriff-Phase läuft: TV zeigt die Partie, QR bleibt sichtbar.", vorBegriff.phase === "spiel" && vorBegriff.qrVisible && vorBegriff.qrImgLoaded, { phase: vorBegriff.phase, qr: vorBegriff.qrVisible, loaded: vorBegriff.qrImgLoaded });

    const clara = await qrBeitritt("Clara", qrText);
    await schlaf(900);
    const begriff = await checkeJoin(tv, clara, code, "Clara", "Beitritt Begriff", "Begriff", "begriff-clara");
    await schliesse(tv, code);
    laufendeTv = null;
    for (const c of ctxs.splice(ctxStart)) await c.close().catch(() => {});
  }

  check("Activity Late-Join: alle Prüfungen grün.", failures.length === 0, { failed: failures.map((f) => f.sentence.slice(0, 90)) });
  fs.writeFileSync(path.join("tmp", "activity-late-join-check.json"), JSON.stringify({ results, failures, pageerrors }, null, 2));
} catch (error) {
  check("Activity Late-Join: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 1400));
  if (laufendeTv) await schliesse(laufendeTv.tv, laufendeTv.code);
  fs.writeFileSync(path.join("tmp", "activity-late-join-check.json"), JSON.stringify({ results, failures, pageerrors }, null, 2));
} finally {
  for (const c of ctxs) await c.close().catch(() => {});
  check("Activity Late-Join: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 6) });
  await browser?.close().catch(() => {});
  await kit?.cleanup?.().catch(() => {});
}
console.log(`\nERGEBNIS: ${results.filter((r) => r.ok).length}/${results.length} grün, ${failures.length} rot`);
process.exit(failures.length ? 1 : 0);
