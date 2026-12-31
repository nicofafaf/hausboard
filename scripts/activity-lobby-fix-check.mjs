#!/usr/bin/env node
/**
 * Fix 23:30: Gast sieht keinen Leitungs-Block, TV-Lobby überlappt nicht
 * (1280×400, 1280×450, 1280×520, 1920×1080, 2 und 4 Teams), Start ist mit
 * zwei Spielern in zwei Teams auch bei erst einer fertigen Person möglich,
 * und der TV sagt klar, was sonst noch fehlt.
 *
 * Screenshots: screenshots/activity-lobby-fix/
 * Aufruf: node scripts/activity-lobby-fix-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-lobby-fix");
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
    const R = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const vis = (el) => {
      if (!el) return false;
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    };
    const admin = document.querySelector("[data-act-admin-bar]");
    const farben = document.querySelector(".act-hand__farbelist");
    const figuren = document.querySelector(".act-hand__figlist");
    const pick = document.querySelector("[data-act-pick]");
    const bar = document.querySelector("[data-connect-bound]");
    const adminButtons = admin
      ? [...admin.querySelectorAll("button")].map((el) => ({ txt: (el.textContent || "").trim().slice(0, 24), r: R(el), sichtbar: vis(el) }))
      : [];
    const cs = admin ? getComputedStyle(admin) : null;
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      text: (document.querySelector(".act-hand")?.innerText || "").replace(/\s+/g, " ").trim(),
      adminVisible: vis(admin),
      adminCount: document.querySelectorAll("[data-act-admin-bar]").length,
      adminButtons: document.querySelectorAll("[data-act-admin-bar] button, [data-act-admin-team-count], [data-act-admin-start], [data-act-admin-zufall]").length,
      adminText: /Leitung\s*·\s*Admin/i.test(document.body.innerText || ""),
      admin: R(admin),
      pick: R(pick),
      figuren: R(figuren),
      farben: R(farben),
      bar: R(bar),
      adminBg: cs ? cs.backgroundColor : null,
      adminButtonsInfo: adminButtons,
    };
  });
}

async function tvInfo(page) {
  return page.evaluate(() => {
    const R = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const vis = (el) => {
      if (!el) return false;
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
      }
      const b = el.getBoundingClientRect();
      return b.width > 1 && b.height > 1;
    };
    const q = (s) => document.querySelector(s);
    const root = q(".act-salon");
    const teamsEl = q(".act-salon__teams");
    const teamEls = [...document.querySelectorAll(".act-salon__team")];
    const start = q("[data-act-lobby-start]");
    const status = q("[data-act-lobby-status]");
    const named = [
      ["felder", q(".act-salon__felder")],
      ["aktionen", q(".act-salon__aktionen")],
      ["zufall", q("[data-act-team-zufall]")],
      ["start", start],
      ["zeit", q(".act-salon__zeit")],
      ["qr", q(".act-salon__qrrahmen")],
      ["code", q(".act-salon__code")],
      ["anzahl", q(".act-salon__anzahl")],
      ["status", status],
      ["marke", q(".act-salon__marke")],
      ["clock", q(".act-salon__kopf time")],
      ...teamEls.map((el, i) => [`team${i}`, el]),
    ].map(([name, el]) => ({ name, el, r: R(el), visible: vis(el) })).filter((x) => x.visible);
    const overlap = [];
    for (let i = 0; i < named.length; i++) {
      for (let j = i + 1; j < named.length; j++) {
        const a = named[i];
        const b = named[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const ox = Math.min(a.r.r, b.r.r) - Math.max(a.r.l, b.r.l);
        const oy = Math.min(a.r.b, b.r.b) - Math.max(a.r.t, b.r.t);
        if (ox > 1 && oy > 1) overlap.push(`${a.name}×${b.name}`);
      }
    }
    const cards = teamEls.map((el) => ({ r: R(el), text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60) }));
    const teams = R(teamsEl);
    const spaltenFehler = [];
    const cols = Math.min(2, cards.length);
    const spalten = [];
    if (teams && cards.length > 0) {
      for (let c = 0; c < cols; c++) spalten.push(cards[c].r);
      for (let i = 0; i < cards.length; i++) {
        const ref = spalten[i % cols];
        const r = cards[i].r;
        if (Math.abs(r.l - ref.l) > 2 || Math.abs(r.r - ref.r) > 2) spaltenFehler.push(`Karte ${i} nicht in Spalte ${i % cols}: ${r.l}-${r.r} statt ${ref.l}-${ref.r}`);
        if (r.l < teams.l - 2 || r.r > teams.r + 2) spaltenFehler.push(`Karte ${i} verlässt Teamspalte: ${r.l}-${r.r} / ${teams.l}-${teams.r}`);
      }
    }
    const styleInfo = {};
    for (const [name, sel] of [
      ["root", ".act-salon"],
      ["raster", ".act-salon__raster"],
      ["beitritt", ".act-salon__beitritt"],
      ["steuerung", ".act-salon__steuerung"],
      ["felder", ".act-salon__felder"],
      ["aktionen", ".act-salon__aktionen"],
      ["teams", ".act-salon__teams"],
      ["team", ".act-salon__team"],
    ]) {
      const el = sel === ".act-salon__team" ? teamEls[0] : q(sel);
      if (!el) continue;
      const cs = getComputedStyle(el);
      styleInfo[name] = {
        position: cs.position,
        display: cs.display,
        margin: [cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft].map((v) => Math.round(parseFloat(v) || 0)),
        cols: cs.gridTemplateColumns,
      };
    }
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      root: R(root),
      teams,
      cards,
      felder: R(q(".act-salon__felder")),
      aktionen: R(q(".act-salon__aktionen")),
      start: R(start),
      startDisabled: start ? start.disabled : null,
      statusText: (status?.textContent || "").replace(/\s+/g, " ").trim(),
      statusVisible: vis(status),
      statusReady: status?.getAttribute("data-act-start-bereit") ?? null,
      statusRect: R(status),
      overlap,
      spaltenFehler,
      styleInfo,
      bar: R(q(".tvbar")),
      keys: R(q(".tvkeys")),
      playerTeams: [...document.querySelectorAll("[data-act-player]")].map((el) => ({
        name: el.getAttribute("data-act-player-name"),
        team: el.getAttribute("data-act-player-team"),
        bereit: el.getAttribute("data-act-player-bereit"),
      })),
    };
  });
}

try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
  const BASE = kit.base;
  const launchEnv = { ...process.env };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    launchEnv.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
    launchEnv.FONTCONFIG_PATH = launchEnv.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
  }
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--disable-webgl", "--disable-webgl2"],
    env: launchEnv,
  });
  const pageerrors = [];
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 200)}`));
  const ctxs = [];
  try {
    const ctxTv = await browser.newContext({ viewport: { width: 1280, height: 450 }, storageState: kit.states.TV_STATE, locale: "de-DE" });
    ctxs.push(ctxTv);
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");
    await tv.goto(`${BASE}/tv/activity?start=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(600);
    const code = ((await tv.locator("[data-act-lobby-code-value]").textContent()) || "").trim();
    const src = await tv.locator("[data-act-lobby-qr]").getAttribute("src");
    const qrText = decodeURIComponent((src.split("text=")[1] ?? "").split("&")[0] ?? "");
    offen = { tv, code };
    check("TV-Lobby 1: Code und QR sind da.", /^\d{4}$/.test(code) && qrText.includes("/verbinden?code="), { code, qrText });

    // 1) Leitung (Admin-Rolle) tritt bei: Block sichtbar, überdeckt nichts, Abstand ≥ 8 px.
    const ctxHost = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "de-DE",
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
      storageState: kit.states.AUTH_STATE,
    });
    ctxs.push(ctxHost);
    const host = await ctxHost.newPage();
    watch(host, "Handy Leitung");
    await host.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
    await host.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await host.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await schlaf(550);
    const hostBefore = await handyInfo(host);
    await host.screenshot({ path: path.join(OUT, "handy-leitung-390x844.png") });
    const gapFarben = hostBefore.admin && hostBefore.farben ? hostBefore.admin.t - hostBefore.farben.b : null;
    const sichtbareAdminBtns = hostBefore.adminButtonsInfo.filter((b) => b.sichtbar);
    const adminButtonsFit = sichtbareAdminBtns.length > 0 && sichtbareAdminBtns.every(
      (b) => b.r.h >= 44 && b.r.w >= 44 && hostBefore.admin && b.r.l >= hostBefore.admin.l - 1 && b.r.r <= hostBefore.admin.r + 1 && b.r.t >= hostBefore.admin.t - 1 && b.r.b <= hostBefore.admin.b + 1,
    );
    check(
      "Handy 390×844 als Leitung: „Leitung · Admin“ sichtbar, deckt Figur/Farbe nicht, Abstand zur Farb-Reihe ≥ 8 px, kein Knopf verdeckt, Hintergrund deckend.",
      hostBefore.adminVisible && hostBefore.adminText && hostingOk(hostBefore, gapFarben, adminButtonsFit),
      { admin: hostBefore.admin, farben: hostBefore.farben, gapFarben, adminBg: hostBefore.adminBg, adminButtons: hostBefore.adminButtonsInfo, scroll: [hostBefore.scrollW, hostBefore.scrollH] },
    );
    await host.locator("[data-act-figur-option]").nth(1).click();
    await host.locator("[data-act-farbe-option]").nth(1).click();
    await host.locator("[data-act-figur-fertig]").click();
    await host.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 8000 });
    await schlaf(350);

    // 2) Mit nur einem Spieler: Start grau, klares Feedback.
    const tvOne = await tvInfo(tv);
    check(
      "TV mit einem Spieler: Start ist gesperrt und der TV nennt den Grund („Noch ein Spieler fehlt“).",
      tvOne.startDisabled === true && tvOne.statusVisible && /Noch ein Spieler fehlt/.test(tvOne.statusText) && tvOne.statusReady === "false",
      { startDisabled: tvOne.startDisabled, status: tvOne.statusText, statusReady: tvOne.statusReady },
    );

    // 3) Gast tritt bei (Team 2): kein Leitungs-Block, keine grauen Leitungs-Knöpfe.
    const ctxGuest = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "de-DE",
      isMobile: true,
      hasTouch: true,
      reducedMotion: "reduce",
    });
    ctxs.push(ctxGuest);
    await ctxGuest.addInitScript(() => {
      try {
        localStorage.setItem("hausboard_guest_name", "Anna");
      } catch {}
    });
    const guest = await ctxGuest.newPage();
    watch(guest, "Handy Gast");
    await guest.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
    await guest.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await guest.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await schlaf(600);
    const guestInfo = await handyInfo(guest);
    await guest.screenshot({ path: path.join(OUT, "handy-gast-390x844.png") });
    check(
      "Handy 390×844 als Gast: kein Block „Leitung · Admin“, keine Leitungs-Knöpfe, kein grauer Knopf, kein Scrollen.",
      !guestInfo.adminVisible && guestInfo.adminCount === 0 && guestInfo.adminButtons === 0 && !guestInfo.adminText &&
        !/Leitung\s*·\s*Admin/i.test(guestInfo.text) && guestInfo.scrollW <= 390 && guestInfo.scrollH <= 844,
      { adminVisible: guestInfo.adminVisible, adminCount: guestInfo.adminCount, adminButtons: guestInfo.adminButtons, adminText: guestInfo.adminText, scroll: [guestInfo.scrollW, guestInfo.scrollH] },
    );

    // 4) Startbedingung: 2 Teams, je ein Spieler, nur die Leitung ist fertig.
    const tvTwo = await tvInfo(tv);
    check(
      "Startbedingung: 2 Teams mit je einem Spieler, nur eine Person bereit → Start ist frei, TV zeigt „Alles bereit“.",
      tvTwo.playerTeams.length === 2 &&
        new Set(tvTwo.playerTeams.map((p) => p.team)).size === 2 &&
        tvTwo.playerTeams.filter((p) => p.bereit === "true").length === 1 &&
        tvTwo.startDisabled === false &&
        tvTwo.statusReady === "true" &&
        /Alles bereit/.test(tvTwo.statusText),
      { playerTeams: tvTwo.playerTeams, startDisabled: tvTwo.startDisabled, status: tvTwo.statusText, statusReady: tvTwo.statusReady },
    );

    // 5) TV-Lobby: kein Overlap, Karten bleiben in ihrer Spalte, feste Positionen.
    const sizes = [[1280, 400], [1280, 450], [1280, 520], [1920, 1080]];
    const tvReport = [];
    const messeTv = async (anzahlLabel) => {
      for (const [w, h] of sizes) {
        await tv.setViewportSize({ width: w, height: h });
        await schlaf(320);
        const L = await tvInfo(tv);
        await tv.screenshot({ path: path.join(OUT, `tv-lobby-${anzahlLabel}-${w}x${h}.png`) });
        const fixedStyles = L.styleInfo.root?.position === "fixed" &&
          ["felder", "aktionen", "teams", "team", "raster"].every((k) => L.styleInfo[k] && !["absolute", "relative", "sticky"].includes(L.styleInfo[k].position)) &&
          ["raster", "beitritt", "steuerung", "felder", "aktionen", "teams", "team"].every((k) => (L.styleInfo[k]?.margin ?? []).every((v) => v >= 0));
        const gridOk = L.styleInfo.raster?.display === "grid";
        const inBounds = L.cards.every((c) => c.r.l >= -1 && c.r.r <= w + 1 && c.r.t >= 0 && c.r.b <= h && c.r.l >= L.teams.l - 2 && c.r.r <= L.teams.r + 2);
        const noOverlap = L.overlap.length === 0 &&
          (!L.felder || !L.teams || L.felder.r <= L.teams.l + 1) &&
          (!L.aktionen || !L.teams || L.aktionen.r <= L.teams.l + 1) &&
          L.scrollW <= w && L.scrollH <= h;
        const statusOk = L.statusVisible && L.statusText.length > 0 && Boolean(L.statusRect) &&
          L.statusRect.l >= -1 && L.statusRect.r <= w + 1 && L.statusRect.t >= 0 && L.statusRect.b <= h;
        const colsOk = L.cards.length === (anzahlLabel === "4teams" ? 4 : 2) && L.spaltenFehler.length === 0;
        const detail = { vw: L.vw, vh: L.vh, root: L.root, teams: L.teams, cards: L.cards.map((c) => c.r), felder: L.felder, aktionen: L.aktionen, start: L.start, status: L.statusText, overlap: L.overlap, spaltenFehler: L.spaltenFehler, styleInfo: L.styleInfo, scroll: [L.scrollW, L.scrollH] };
        tvReport.push({ size: `${w}x${h}`, anzahl: anzahlLabel, ...detail });
        check(
          `TV-Lobby ${anzahlLabel} ${w}×${h}: kein Element überlappt, „32 Felder“/Aktionen/Teamkarten getrennt, Karten in ihrer Spalte, feste Positionen ohne negative Ränder.`,
          noOverlap && fixedStyles && gridOk && inBounds && colsOk && statusOk,
          detail,
        );
      }
    };
    await messeTv("2teams");

    await tv.setViewportSize({ width: 1280, height: 450 });
    await tv.locator("[data-act-team-count='4']").click();
    await tv.waitForFunction(() => document.querySelectorAll("[data-act-party-team]").length === 4, null, { timeout: 5000 });
    await schlaf(350);
    await messeTv("4teams");

    // 6) Start mit zwei Spielern, obwohl nur eine Person „Fertig“ getippt hat.
    await tv.locator("[data-act-team-count='2']").click();
    await tv.waitForFunction(() => document.querySelectorAll("[data-act-party-team]").length === 2, null, { timeout: 5000 });
    await schlaf(250);
    const vorStart = await tvInfo(tv);
    await tv.locator("[data-act-lobby-start]").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector("[data-act-tv-phase='spiel']"), null, { timeout: 8000 }).catch(() => {});
    const nachStart = await tv.evaluate(() => ({
      phase: document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? "",
      body: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 220),
    }));
    check(
      "Start mit 2 Teams und je einem Spieler (nur eine Person bereit): Partie startet am TV.",
      vorStart.startDisabled === false && nachStart.phase === "spiel",
      { vorStart: vorStart.startDisabled, status: vorStart.statusText, nachStart },
    );

    check("Activity-Lobby-Fix: alle Prüfungen grün.", failures.length === 0, { failed: failures.map((f) => f.sentence.slice(0, 90)) });
    fs.writeFileSync(path.join("tmp", "activity-lobby-fix-check.json"), JSON.stringify({ results, failures, tvReport }, null, 2));
  } catch (error) {
    check("Activity-Lobby-Fix: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 1200));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const c of ctxs) await c.close().catch(() => {});
  }
  check("Activity-Lobby-Fix: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Activity-Lobby-Fix: Start und Aufbau.", false, String(error?.stack ?? error).slice(0, 1200));
} finally {
  await browser?.close().catch(() => {});
  await kit?.cleanup?.().catch(() => {});
}
console.log(`\nERGEBNIS: ${results.filter((r) => r.ok).length}/${results.length} grün, ${failures.length} rot`);
process.exit(failures.length ? 1 : 0);

function hostingOk(info, gapFarben, adminButtonsFit) {
  const opaque = info.adminBg === "rgb(20, 24, 29)" || /^rgba\(20, 24, 29, 1\)$/.test(info.adminBg || "");
  return (
    Boolean(info.admin && info.farben && info.admin.t >= info.farben.b + 8) &&
    (gapFarben === null ? false : gapFarben >= 8) &&
    adminButtonsFit &&
    opaque &&
    info.scrollW <= info.vw &&
    info.scrollH <= info.vh
  );
}
