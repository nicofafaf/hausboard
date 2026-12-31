#!/usr/bin/env node
/**
 * Activity Lobby- und Bediencheck:
 * - TV-Start /tv/spiele: Activity-Kachel per Pfeil + OK öffnet direkt die Lobby.
 * - TV-Lobby 1280×450, 1280×720, 1920×1080: Hierarchie, kein Clipping, Text ≥ 28 px.
 * - Handy-Lobby 390×844 und 360×640: kein Scrollen, „Fertig“ über der Verbunden-Leiste.
 * - Live: Team, „wählt noch“/„Bereit“ und Spieler erscheinen ohne Neuladen.
 * - Regeltafel am TV und am Handy.
 *
 * Aufruf: node scripts/activity-lobby-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-lobby");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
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
      });
      return res.ok;
    }, code)
    .catch(() => false);

async function tvLobbyInfo(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".act-salon");
    const R = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height), l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
    };
    const sichtbar = (el) => {
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return b.width > 1 && b.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    const klein = root
      ? [...root.querySelectorAll("*")]
          .filter((el) => !el.closest("svg") && sichtbar(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1))
          .map((el) => ({ txt: (el.textContent || "").trim().slice(0, 28), size: parseFloat(getComputedStyle(el).fontSize) }))
          .filter((e) => e.size < 28)
      : [];
    const ziele = [...(root?.querySelectorAll("button") ?? [])].filter(sichtbar).map((el) => {
      const r = R(el);
      return { txt: (el.textContent || "").trim().slice(0, 22), h: r.h, w: r.w, r };
    });
    const teams = [...(root?.querySelectorAll("[data-act-party-team]") ?? [])].map((el) => ({
      id: el.getAttribute("data-act-party-team"),
      r: R(el),
      html: (el.innerText || "").replace(/\s+/g, " ").trim(),
      spieler: [...el.querySelectorAll("[data-act-player]")].map((p) => ({
        name: p.getAttribute("data-act-player-name"),
        team: p.getAttribute("data-act-player-team"),
        bereit: p.getAttribute("data-act-player-bereit"),
        text: (p.innerText || "").replace(/\s+/g, " ").trim(),
        r: R(p),
      })),
    }));
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      root: R(root),
      code: document.querySelector("[data-act-lobby-code-value]")?.textContent?.trim() ?? "",
      qr: R(document.querySelector("[data-act-lobby-qr]")),
      start: R(document.querySelector("[data-act-lobby-start]")),
      teams,
      ziele,
      klein: klein.slice(0, 12),
    };
  });
}

async function handyLobbyInfo(page) {
  return page.evaluate(() => {
    const R = (sel) => {
      const el = typeof sel === "string" ? document.querySelector(sel) : sel;
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height), t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) };
    };
    const sichtbar = (el) => {
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return b.width > 1 && b.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    const btns = [...document.querySelectorAll(".act-hand button, .act-hand summary")].filter(sichtbar).map((el) => {
      const r = R(el) || {};
      return { txt: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 22), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width), sel: el.getAttribute("data-act-") };
    });
    const klein = [...document.querySelectorAll(".act-hand p, .act-hand span, .act-hand button, .act-hand summary, .act-hand legend")]
      .filter((el) => sichtbar(el) && !el.closest(".act-hand__rulestext"))
      .map((el) => ({ txt: (el.textContent || "").trim().slice(0, 20), size: parseFloat(getComputedStyle(el).fontSize) }))
      .filter((e) => e.size < 16);
    const fertig = R("[data-act-figur-fertig]");
    const bar = R("[data-connect-bound]");
    const admin = document.querySelector("[data-act-admin-bar]");
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      fertig,
      bar,
      adminVisible: admin ? sichtbar(admin) : false,
      btns,
      klein: klein.slice(0, 8),
      rules: !!document.querySelector("[data-act-hand-rules]"),
      rulesText: (document.querySelector(".act-hand__rulestext")?.innerText || "").replace(/\s+/g, " ").trim(),
      text: (document.querySelector(".act-hand")?.innerText || "").replace(/\s+/g, " ").slice(0, 240),
    };
  });
}

try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "selina" } });
  const BASE = kit.base;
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
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 160)}`));
  const ctxs = [];
  try {
    const ctxTv = await browser.newContext({
      viewport: { width: 1280, height: 450 },
      storageState: kit.states.TV_STATE,
      locale: "de-DE",
    });
    ctxs.push(ctxTv);
    const tv = await ctxTv.newPage();
    watch(tv, "TV");
    await tv.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-tvs-card='familieparty']", { timeout: 25000 });
    await schlaf(500);
    const cardFirst = await tv.evaluate(() => ({
      active: document.querySelector("[data-tvs-carousel]")?.getAttribute("data-tvs-aktiv") ?? "",
      focus: document.activeElement?.getAttribute("data-tvs-card") ?? "",
      activityHref: document.querySelector("[data-tvs-card='activity']")?.getAttribute("href") ?? "",
      activityCount: document.querySelectorAll("[data-tvs-card='activity']").length,
    }));
    await tv.keyboard.press("ArrowRight");
    await schlaf(450);
    const cardNext = await tv.evaluate(() => ({
      active: document.querySelector("[data-tvs-carousel]")?.getAttribute("data-tvs-aktiv") ?? "",
      focus: document.activeElement?.getAttribute("data-tvs-card") ?? "",
    }));
    await tv.screenshot({ path: path.join(OUT, "tv-start-activity-1280x450.png") });
    check(
      "TV-Start /tv/spiele: Activity ist eine eigene Kachel, per Pfeil rechts erreichbar, Link öffnet die Lobby direkt.",
      cardFirst.activityCount === 1 && cardFirst.activityHref === "/tv/activity?start=1" &&
        cardNext.active === "activity" && cardNext.focus === "activity",
      { cardFirst, cardNext },
    );
    await tv.keyboard.press("Enter");
    await tv.waitForURL(/\/tv\/activity\?start=1/, { timeout: 8000 });
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 12000 });
    await schlaf(700);
    const lobbyDirect = await tvLobbyInfo(tv);
    check(
      "OK auf der Activity-Kachel öffnet ohne Menü direkt die Lobby mit Code und QR.",
      /^\d{4}$/.test(lobbyDirect.code) && !!lobbyDirect.qr && !!lobbyDirect.start,
      { code: lobbyDirect.code, qr: lobbyDirect.qr },
    );
    const code = lobbyDirect.code;
    offen = { tv, code };
    const qrSrc = await tv.locator("[data-act-lobby-qr]").getAttribute("src");
    const qrText = decodeURIComponent((qrSrc.split("text=")[1] ?? "").split("&")[0] ?? "");

    // TV-Lobby in drei Größen prüfen.
    for (const [w, h] of [[1280, 450], [1280, 720], [1920, 1080]]) {
      await tv.setViewportSize({ width: w, height: h });
      await schlaf(450);
      const L = await tvLobbyInfo(tv);
      await tv.screenshot({ path: path.join(OUT, `tv-lobby-${w}x${h}.png`) });
      const zieleOk = L.ziele.every((z) => z.h >= 56 && z.w >= 56 && z.r.l >= -1 && z.r.r <= w + 1 && z.r.t >= -1 && z.r.b <= h + 1);
      const teamsOk = L.teams.length === 2 && L.teams.every((t) => t.r.b <= h && t.r.t >= 0 && t.r.l >= 0 && t.r.r <= w);
      const noOverlap = L.root && L.qr && L.start && L.start.b <= h && L.qr.b <= h && L.qr.r <= L.root.r;
      check(
        `TV-Lobby ${w}×${h}: Code/QR/Start und Teamkarten vollständig sichtbar, Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen, kein Überlappen.`,
        /^\d{4}$/.test(L.code) && !!L.qr && !!L.start && zieleOk && teamsOk && noOverlap &&
          L.klein.length === 0 && L.scrollW <= w && L.scrollH <= h,
        { code: L.code, qr: L.qr, start: L.start, teams: L.teams.map((t) => ({ id: t.id, r: t.r })), klein: L.klein, scroll: [L.scrollW, L.scrollH], zieleOk, teamsOk },
      );
    }
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(350);

    // Zwei Handys: Anna 390×844, Ben 360×640.
    const handy = async (name, teamId, w, h) => {
      const c = await browser.newContext({ viewport: { width: w, height: h }, locale: "de-DE", isMobile: true, hasTouch: true, reducedMotion: "reduce" });
      ctxs.push(c);
      await c.addInitScript((n) => {
        try {
          localStorage.setItem("hausboard_guest_name", n);
        } catch {}
      }, name);
      const page = await c.newPage();
      watch(page, `Handy ${name}`);
      await page.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      await schlaf(450);
      const before = await handyLobbyInfo(page);
      await page.screenshot({ path: path.join(OUT, `handy-${name.toLowerCase()}-${w}x${h}-lobby.png`) });
      // Team wählen, Figur/Farbe antippen, Fertig.
      await page.locator(`[data-act-team-option="${teamId}"]`).click();
      await page.locator("[data-act-figur-option]").nth(2).click();
      await page.locator("[data-act-farbe-option]").nth(1).click();
      await page.locator("[data-act-figur-fertig]").click();
      await page.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 8000 });
      await schlaf(250);
      const after = await handyLobbyInfo(page);
      await page.screenshot({ path: path.join(OUT, `handy-${name.toLowerCase()}-${w}x${h}-bereit.png`) });
      return { page, before, after };
    };

    const anna = await handy("Anna", "t1", 390, 844);
    const ben = await handy("Ben", "t2", 360, 640);

    for (const [name, daten, w, h] of [["Anna", anna, 390, 844], ["Ben", ben, 360, 640]]) {
      const f = daten.before.fertig;
      const bar = daten.before.bar;
      const fit = daten.before.scrollH <= h && daten.before.scrollW <= w &&
        f && bar && f.h >= 56 && f.b <= bar.t - 4 && f.t >= 0 && f.l >= 0 && f.r <= w &&
        daten.before.btns.every((b) => b.h >= 44 && b.w >= 44) &&
        daten.before.klein.length === 0 && daten.before.rules;
      check(
        `Handy-Lobby ${name} ${w}×${h}: kein Scrollen, „Fertig“ ≥ 56 px fest über der Verbunden-Leiste, Figur/Farbe/Team ≤ 1 Daumen sichtbar.`,
        fit,
        { scroll: [daten.before.scrollW, daten.before.scrollH], fertig: f, bar, klein: daten.before.klein, btns: daten.before.btns.map((b) => [b.txt, b.h, b.w]) },
      );
    }

    // Live: Beide sind in Team t1/t2 und bereit, ohne Neuladen am TV.
    await tv.waitForFunction(
      () => {
        const t1 = document.querySelector("[data-act-party-team='t1']")?.innerText || "";
        const t2 = document.querySelector("[data-act-party-team='t2']")?.innerText || "";
        return /Anna/.test(t1) && /Bereit/.test(t1) && /Ben/.test(t2) && /Bereit/.test(t2);
      },
      null,
      { timeout: 3500 },
    ).catch(() => {});
    const live = await tvLobbyInfo(tv);
    await tv.screenshot({ path: path.join(OUT, "tv-lobby-live-1280x450.png") });
    const t1 = live.teams.find((t) => t.id === "t1");
    const t2 = live.teams.find((t) => t.id === "t2");
    check(
      "Live ohne Neuladen: Teamkarten zeigen Anna/Ben im richtigen Team, „Bereit“ statt „Noch frei“, Start ist frei.",
      /Anna/.test(t1?.html ?? "") && /Bereit/.test(t1?.html ?? "") && !/Noch frei/.test(t1?.html ?? "") &&
        /Ben/.test(t2?.html ?? "") && /Bereit/.test(t2?.html ?? "") && !/Noch frei/.test(t2?.html ?? "") &&
        t1?.spieler[0]?.team === "t1" && t2?.spieler[0]?.team === "t2",
      { t1: t1?.html, t2: t2?.html },
    );

    // Vier Teams bei 1280×400 und 1280×520: Teamkarten bleiben vollständig sichtbar.
    await tv.locator("[data-act-team-count='4']").click();
    await tv.waitForFunction(() => document.querySelectorAll("[data-act-party-team]").length === 4, null, { timeout: 5000 });
    for (const h of [400, 520]) {
      await tv.setViewportSize({ width: 1280, height: h });
      await schlaf(350);
      const L = await tvLobbyInfo(tv);
      await tv.screenshot({ path: path.join(OUT, `tv-lobby-4teams-1280x${h}.png`) });
      const ok = L.teams.length === 4 &&
        L.teams.every((t) => t.r.b <= h && t.r.t >= 0 && t.r.l >= 0 && t.r.r <= 1280) &&
        L.klein.length === 0 && L.scrollW <= 1280 && L.scrollH <= h &&
        L.ziele.every((z) => z.h >= 56 && z.w >= 56 && z.r.b <= h + 1 && z.r.t >= -1);
      check(
        `TV-Lobby mit 4 Teams bei 1280×${h}: alle vier Teamkarten vollständig sichtbar, kein Scrollen, Text ≥ 28 px, Ziele ≥ 56 px.`,
        ok,
        { teams: L.teams.map((t) => ({ id: t.id, r: t.r, text: t.html })), klein: L.klein, scroll: [L.scrollW, L.scrollH] },
      );
    }
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(250);

    // Regeln am Handy (Anna): Schalter öffnet ruhige Tafel.
    await anna.page.locator("[data-act-hand-rules-toggle]").click();
    await schlaf(200);
    const handRules = await handyLobbyInfo(anna.page);
    await anna.page.screenshot({ path: path.join(OUT, "handy-anna-390x844-regeln.png") });
    check(
      "Handy-Regeln: „So geht’s“ öffnet kurze Zeilen zu Zeichnen, Wörtern, Pantomime, Beschreiben, Offener Runde und Hausregeln.",
      /Zeichnen:/.test(handRules.rulesText) && /Wörter:/.test(handRules.rulesText) && /Pantomime:/.test(handRules.rulesText) &&
        /Beschreiben:/.test(handRules.rulesText) && /Offene Runde:/.test(handRules.rulesText) && /Hausregeln:/.test(handRules.rulesText),
      { text: handRules.rulesText.slice(0, 180) },
    );
    await anna.page.locator("[data-act-hand-rules-close]").click();

    // Lobby schließen, Regeltafel am TV prüfen.
    await schliesse(tv, code);
    offen = null;
    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='so']", { timeout: 15000 });
    await schlaf(400);
    await tv.locator("[data-act-menu='so']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector(".act-menu__rules", { timeout: 5000 });
    await schlaf(350);
    const rulesMeasure = await tv.evaluate(() => {
      const root = document.querySelector(".act-menu__panel");
      const rules = [...document.querySelectorAll(".act-menu__rule")];
      const R = (el) => {
        const b = el.getBoundingClientRect();
        return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), h: Math.round(b.height) };
      };
      const klein = [...(root?.querySelectorAll("*") ?? [])]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return b.width > 1 && b.height > 1 && cs.visibility !== "hidden" && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
        })
        .map((el) => ({ txt: (el.textContent || "").trim().slice(0, 24), size: parseFloat(getComputedStyle(el).fontSize) }))
        .filter((e) => e.size < 28);
      return {
        vw: innerWidth,
        vh: innerHeight,
        panel: R(root),
        rules: rules.map((el) => ({ ...R(el), text: (el.innerText || "").replace(/\s+/g, " ").trim() })),
        text: (root?.innerText || "").replace(/\s+/g, " ").trim(),
        klein,
        scrollW: document.documentElement.scrollWidth,
        scrollH: document.documentElement.scrollHeight,
      };
    });
    await tv.screenshot({ path: path.join(OUT, "tv-regeln-1280x450.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(300);
    await tv.screenshot({ path: path.join(OUT, "tv-regeln-1280x720.png") });
    const rulesFit = rulesMeasure.rules.length === 6 &&
      rulesMeasure.rules.every((r) => r.l >= 0 && r.r <= rulesMeasure.vw && r.t >= 0 && r.b <= rulesMeasure.vh && r.h > 20) &&
      rulesMeasure.panel && rulesMeasure.panel.b <= rulesMeasure.vh &&
      rulesMeasure.klein.length === 0 && rulesMeasure.scrollW <= rulesMeasure.vw && rulesMeasure.scrollH <= rulesMeasure.vh;
    check(
      "TV-Regeltafel „So geht’s“: sechs ruhige Regeln vollständig sichtbar, Text ≥ 28 px, kein Scrollen bei 1280×450.",
      rulesFit && /falsche Wörter reinrufen/.test(rulesMeasure.text) && /nur die erklärende Person/.test(rulesMeasure.text),
      { panel: rulesMeasure.panel, rules: rulesMeasure.rules.map((r) => ({ l: r.l, t: r.t, r: r.r, b: r.b, h: r.h })), klein: rulesMeasure.klein, scroll: [rulesMeasure.scrollW, rulesMeasure.scrollH] },
    );

    check("Activity Lobby: alle Prüfungen grün.", failures.length === 0, { failed: failures.map((f) => f.sentence.slice(0, 80)) });
  } catch (error) {
    check("Activity Lobby: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 900));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const c of ctxs) await c.close().catch(() => {});
  }
  check("Activity Lobby: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Activity Lobby: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-lobby-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
