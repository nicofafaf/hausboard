#!/usr/bin/env node
/**
 * prefers-reduced-motion am TV: Bei reduzierter Bewegung (TV und Handys mit
 * `reducedMotion: "reduce"`) darf in Activity, FamilieParty und Schwarzmarkt
 * keine Animation laufen – und alles muss bedienbar bleiben.
 *
 * Szene: „Wenn am TV reduzierte Bewegung eingestellt ist, und ich Activity,
 * FamilieParty und Schwarzmarkt öffne und spiele, dann laufen in jeder Phase
 * null Animationen und Übergänge, und trotzdem öffnet die Lobby, die Handys
 * treten bei, die Runde läuft und die Knöpfe reagieren.“
 *
 * Aufbau: Ein TV (1920×1080, TV-Sitzung, reducedMotion: reduce) und Gasthandys
 * (390×844, reducedMotion: reduce). Gemessen wird nach kurzer Ruhe mit
 * `document.getAnimations()` (nur `playState === "running"` zählt) sowie den
 * Ruhig-Merkmalen (Activity-Brett 2D/ohne Intro/Zoom, Schwarzmarkt-Bühne
 * `is-ruhig`, keine Münzen-/Rauch-Effekte im DOM).
 *
 * Activity: Modus Solo, Test-Seams HAUSBOARD_TEST_WURF=4 und
 * HAUSBOARD_TEST_START_FELD=Lukas=28 (Nico würfelt 4 → Doppel-Karte, Lukas
 * würfelt 4 → 28 + 4 = 32, Deckel Ziel 31 → Sieg), danach „Nochmal“.
 * FamilieParty: Kachel „Partie“ → Lobby → zwei Gasthandys mit Code → Bühne.
 * Schwarzmarkt: Lobby → drei Gasthandys → Start → erste Runde bis ROUND_END.
 *
 * Aufruf: node scripts/tv-ruhe-spiele-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { resetTvState } from "./lib/tv-reset.mjs";

const OUT = path.join("screenshots", "tv-ruhe");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });
if (!process.env.BASE && !process.env.HAUSBOARD_TEST_WURF) process.env.HAUSBOARD_TEST_WURF = "4";
if (!process.env.BASE && !process.env.HAUSBOARD_TEST_START_FELD) process.env.HAUSBOARD_TEST_START_FELD = "Lukas=28";

const results = [];
const failures = [];
const pageerrors = [];
const messungen = {};
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1100)}`}`);
}
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

let kit = null;
let browser = null;
try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
  const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  const TV_STATE = process.env.TV_STATE ?? kit.states.TV_STATE;
  const AUTH_STATE = process.env.AUTH_STATE ?? kit.states.AUTH_STATE;
  const launchEnv = { ...process.env };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    launchEnv.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
    launchEnv.FONTCONFIG_PATH = launchEnv.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
  }
  // Kein WebGL: Die Prüfung misst reduzierte Bewegung; WebGL ist hier nicht Thema.
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl", "--disable-webgl2", "--disable-gpu", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
    env: launchEnv,
  });
  const watch = (page, name) => {
    page.setDefaultTimeout(30000);
    page.on("pageerror", (e) => pageerrors.push(`${name} @${page.url().replace(/^https?:\/\/[^/]+/, "")}: pageerror ${String(e).slice(0, 200)}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/401|favicon|WebGL/.test(m.text())) pageerrors.push(`${name}: console ${m.text().slice(0, 160)}`);
    });
  };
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

  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
  const tv = await tvCtx.newPage();
  watch(tv, "TV");

  /** Laufende Animationen und Übergänge im ganzen Dokument. */
  const laufende = () =>
    tv.evaluate(() =>
      document.getAnimations()
        .filter((a) => a.playState === "running")
        .map((a) => ({
          art: a.constructor?.name ?? "",
          name: a.animationName ?? a.transitionProperty ?? "",
          ziel: String(a.effect?.target?.className ?? a.effect?.target?.tagName ?? "").slice(0, 60),
        })),
    );

  /** Misst eine Stelle: laufende Animationen, Ruhig-Merkmale, Screenshot. */
  const messe = async (bereich, label) => {
    await schlaf(480);
    const anim = await laufende();
    const basis = await tv.evaluate(() => {
      const b = document.querySelector("[data-act-brett-ansicht]");
      const buehne = document.querySelector(".smb");
      return {
        brett: b
          ? {
              ansicht: b.getAttribute("data-act-brett-ansicht"),
              reduziert: b.getAttribute("data-act-brett-reduziert"),
              intro: b.getAttribute("data-act-brett-intro"),
              zoom: b.getAttribute("data-act-brett-zoom"),
              canvas: b.querySelectorAll("canvas").length,
            }
          : null,
        smRuhig: buehne ? buehne.classList.contains("is-ruhig") : null,
        smEffekte: document.querySelectorAll(".smb__muenze, .smb__rauch").length,
        scroll: {
          sw: document.documentElement.scrollWidth,
          sh: document.documentElement.scrollHeight,
          w: innerWidth,
          h: innerHeight,
        },
      };
    });
    const eintrag = { bereich, label, anim, ...basis };
    messungen[`${bereich}:${label}`] = eintrag;
    await tv.screenshot({ path: path.join(OUT, `tv-ruhe-${bereich}-${label}-1920x1080.png`) }).catch(() => {});
    console.log(
      `  MESS ${bereich}:${label} anim=${anim.length}${anim.length ? ` (${anim.map((a) => `${a.art}/${a.name}/${a.ziel}`).join(", ")})` : ""}` +
        `${basis.brett ? ` brett=${basis.brett.ansicht}/${basis.brett.reduziert}/intro:${basis.brett.intro}/zoom:${basis.brett.zoom}/canvas:${basis.brett.canvas}` : ""}` +
        `${basis.smRuhig !== null ? ` smRuhig=${basis.smRuhig} smEffekte=${basis.smEffekte}` : ""}` +
        ` scroll=${basis.scroll.sw > basis.scroll.w || basis.scroll.sh > basis.scroll.h ? "ja" : "nein"}`,
    );
    return eintrag;
  };

  /** Gasthandy (390×844, reduzierte Bewegung). */
  const gast = async (name) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: true, hasTouch: true });
    await c.addInitScript((n) => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        if (n) window.localStorage.setItem("hausboard_guest_name", n);
      } catch {}
    }, name);
    const page = await c.newPage();
    watch(page, `Handy ${name}`);
    return { ctx: c, page, name };
  };
  /** Handy tritt über /verbinden mit Code bei und wartet auf die Ziel-Seite. */
  const verbinde = async (page, code, zielPfad) => {
    await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
    await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
    await page.locator("#verbinden-code").fill(code);
    const nameStep = await page
      .locator("[data-verbinden-name-step]")
      .waitFor({ state: "visible", timeout: 1200 })
      .then(() => true)
      .catch(() => false);
    if (nameStep) await page.locator("[data-verbinden-name-submit]").click();
    await page.waitForURL((u) => u.pathname.startsWith(zielPfad), { timeout: 25000 });
  };
  const naechsterSchritt = () =>
    tv.evaluate(() => {
      const el = [...document.querySelectorAll("[data-act-tv-step]")].find((e) => e.getClientRects().length > 0);
      return el ? el.getAttribute("data-act-tv-step") : null;
    });

  // ======================= A) Activity (Solo, reduzierte Bewegung) ===========
  let handyA = null;
  let handyB = null;
  try {
    await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
    await schlaf(700);
    await messe("activity", "menue");
    if (await tv.locator("[data-act-menu='neu']").count()) {
      await tv.locator("[data-act-menu='neu']").focus();
      await tv.keyboard.press("Enter");
    }
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(500);
    const code = ((await tv.locator("[data-act-lobby-code-value]").first().textContent().catch(() => "")) || "").replace(/\D/g, "").slice(0, 4);
    const ctxA = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: AUTH_STATE, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: true, hasTouch: true });
    await ctxA.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    handyA = { ctx: ctxA, page: await ctxA.newPage(), name: "Nico" };
    watch(handyA.page, "Handy Nico");
    handyB = await gast("Lukas");
    await handyA.page.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded" });
    await handyA.page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await handyA.page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await handyB.page.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded" });
    await warteBis(async () => {
      if (handyB.page.url().includes("/activity/")) return true;
      if (await sichtbar(handyB.page, "[data-verbinden-name-input]")) {
        await handyB.page.locator("[data-verbinden-name-input]").fill("Lukas");
        await handyB.page.locator("[data-verbinden-name-submit]").click();
      }
      return false;
    }, "Gast Lukas tritt bei");
    await handyB.page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const waehle = async (phone, figur, farbe) => {
      await phone.locator(`[data-act-figur-option="${figur}"]`).click();
      await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
      await phone.locator("[data-act-figur-fertig]").click();
      await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
    };
    await waehle(handyA.page, "feder", "messing");
    await waehle(handyB.page, "laterne", "moos");
    await tv.waitForFunction(
      (c) => {
        const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
        return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
      },
      code,
      { timeout: 15000 },
    );
    await messe("activity", "lobby");
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-brett-board]", { timeout: 20000 });
    const gesehen = new Set();
    let letzter = "";
    let wechsel = Date.now();
    const ende = Date.now() + 60000;
    while (Date.now() < ende) {
      if ((await tv.locator("[data-act-brett-sieg]").count()) > 0) break;
      const s = await naechsterSchritt();
      if (s !== letzter) {
        letzter = s;
        wechsel = Date.now();
      }
      if (Date.now() - wechsel > 20000) break;
      if (s && !gesehen.has(s)) {
        gesehen.add(s);
        await messe("activity", s);
      }
      // Jede Aktion erst, nachdem ihr Schritt gemessen wurde (sonst überspringt
      // ein Klick die nächste Phase, bevor sie gemessen ist).
      for (const ph of [handyA.page, handyB.page]) {
        if (s === "wurf") {
          const wurf = ph.locator("[data-act-wurf]");
          if ((await wurf.count()) && (await wurf.first().isVisible()) && !(await wurf.first().isDisabled())) {
            await wurf.first().click().catch(() => {});
            await schlaf(200);
          }
        }
        if (s === "karte") {
          const zeigen = ph.locator("[data-act-term-zeigen]");
          if ((await zeigen.count()) && (await zeigen.first().isVisible())) {
            await zeigen.first().click().catch(() => {});
            await schlaf(250);
            const fertig = ph.locator("[data-act-fertig]");
            if ((await fertig.count()) && (await fertig.first().isVisible())) {
              await fertig.first().click().catch(() => {});
              await schlaf(200);
            }
          }
        }
      }
      const antwort = tv.locator("[data-act-tv-answer='richtig']");
      if (s === "wertung" && (await antwort.count()) && (await antwort.first().isVisible()) && !(await antwort.first().isDisabled())) {
        await antwort.first().click().catch(() => {});
        await schlaf(250);
      }
      await schlaf(140);
    }
    const siegDa = (await tv.locator("[data-act-brett-sieg]").count()) > 0;
    if (siegDa) await messe("activity", "sieg");
    // „Nochmal“: startet dieselbe Runde neu (Solo: Zug 1, Würfel wieder am Handy A).
    let nochmalOk = false;
    if (siegDa) {
      await tv.locator("[data-act-sieg-nochmal]").click();
      try {
        await tv.waitForFunction(() => (document.querySelector("[data-act-brett-sieg]")?.getClientRects().length ?? 0) === 0, null, { timeout: 10000 });
        await handyA.page.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 15000 });
        nochmalOk = true;
        await messe("activity", "nochmal");
      } catch {}
    }
    const act = Object.entries(messungen).filter(([k]) => k.startsWith("activity:"));
    check(
      "Activity am TV mit reduzierter Bewegung: In jeder Phase (Menü, Lobby, Wurf, Karte, Wertung, Sieg, Nochmal) laufen 0 Animationen und 0 Übergänge.",
      act.length >= 6 && act.every(([, m]) => m.anim.length === 0),
      { phasen: act.map(([k, m]) => `${k}=${m.anim.length}`), anim: act.flatMap(([, m]) => m.anim).slice(0, 8) },
    );
    const brettStellen = act.filter(([k]) => !k.endsWith(":menue") && !k.endsWith(":lobby") && !k.endsWith(":sieg"));
    const brettOk = brettStellen.length >= 3 && brettStellen.every(([, m]) => m.brett && m.brett.ansicht === "2d" && m.brett.reduziert === "true" && m.brett.intro === "aus" && m.brett.zoom === "aus" && m.brett.canvas === 0);
    const siegRuhig = act.some(([k, m]) => k.endsWith(":sieg") && m.brett === null);
    check(
      "Activity am TV mit reduzierter Bewegung: Das Brett bleibt ruhig (2D, reduziert=true, kein Intro, kein Zoom, kein WebGL-Canvas); die Runde läuft bis zum Sieg (Sieg-Brett ohne Bühne), „Nochmal“ startet neu (Würfel wieder am Handy A).",
      brettOk && siegRuhig && siegDa && nochmalOk && gesehen.has("wurf") && gesehen.has("laufen") && gesehen.has("karte") && gesehen.has("wertung"),
      { brettOk, siegRuhig, siegDa, nochmalOk, gesehen: [...gesehen], brett: act.map(([k, m]) => `${k}:${m.brett ? `${m.brett.ansicht}/${m.brett.reduziert}/${m.brett.intro}/${m.brett.zoom}/${m.brett.canvas}` : "-"}`) },
    );
  } catch (error) {
    check("Activity am TV mit reduzierter Bewegung: Der Ablauf startet und endet ohne Abbruch.", false, String(error?.stack ?? error).slice(0, 700));
  } finally {
    await handyA?.ctx.close().catch(() => {});
    await handyB?.ctx.close().catch(() => {});
    await resetTvState(BASE, TV_STATE).catch(() => {});
  }

  // ======================= B) FamilieParty am TV =============================
  {
    let fpA = null;
    let fpB = null;
    try {
      await tv.goto(`${BASE}/tv/familieparty`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await tv.locator('[data-tvfa-card="partie"]').waitFor({ state: "visible", timeout: 25000 });
      await schlaf(700);
      await messe("familieparty", "start");
      await tv.locator('[data-tvfa-card="partie"]').click();
      await tv.locator('[data-lobby-open-view][data-lobby-kind="spiel"]').waitFor({ state: "visible", timeout: 15000 });
      const fpCode = await tv.locator("[data-lobby-code]").first().getAttribute("data-lobby-code");
      await schlaf(500);
      await messe("familieparty", "lobby");
      fpA = await gast("Nico");
      fpB = await gast("Lukas");
      await verbinde(fpA.page, fpCode, "/spiele/familieparty/");
      await verbinde(fpB.page, fpCode, "/spiele/familieparty/");
      // Zwei Personen im Raum: FamilieParty startet von selbst, der TV geht zur Bühne.
      await tv.waitForURL((u) => u.pathname === "/tv/familieparty" && Boolean(u.searchParams.get("code")), { timeout: 25000 });
      await tv.locator('[data-spiel-shell="true"]').waitFor({ state: "visible", timeout: 20000 });
      await tv.waitForFunction(() => document.querySelector('[data-spiel-shell="true"]')?.getAttribute("data-live") === "true", null, { timeout: 20000 });
      await schlaf(900);
      await messe("familieparty", "buehne");
      const stageText = (await tv.locator("body").innerText()).replace(/\s+/g, " ");
      const fpLive = /würfelt am Handy/i.test(stageText) || /ist dran/i.test(stageText);
      const fp = Object.entries(messungen).filter(([k]) => k.startsWith("familieparty:"));
      check(
        "FamilieParty am TV mit reduzierter Bewegung: Startbild, Lobby und Bühne laufen mit 0 Animationen und 0 Übergängen.",
        fp.length === 3 && fp.every(([, m]) => m.anim.length === 0),
        { phasen: fp.map(([k, m]) => `${k}=${m.anim.length}`), anim: fp.flatMap(([, m]) => m.anim).slice(0, 8) },
      );
      check(
        "FamilieParty am TV mit reduzierter Bewegung bleibt bedienbar: Kachel öffnet die Lobby mit Code, zwei Handys treten bei, die Partie startet von selbst und die Bühne ist live.",
        /^\d{4}$/.test(fpCode ?? "") && fpLive && !/Verbindung verloren/i.test(stageText),
        { fpCode, stageText: stageText.slice(0, 160) },
      );
    } catch (error) {
      check("FamilieParty am TV mit reduzierter Bewegung: Der Ablauf startet und endet ohne Abbruch.", false, String(error?.stack ?? error).slice(0, 700));
    } finally {
      await fpA?.ctx.close().catch(() => {});
      await fpB?.ctx.close().catch(() => {});
      await resetTvState(BASE, TV_STATE).catch(() => {});
    }
  }

  // ======================= C) Schwarzmarkt am TV =============================
  {
    const ctxs = [];
    try {
      await tv.goto(`${BASE}/tv/schwarzmarkt`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await warteBis(() => sichtbar(tv, '[data-sm-status="LOBBY"]'), "TV-Lobby Schwarzmarkt", 25000);
      await schlaf(600);
      const smCode = ((await tv.locator("[data-sm-code]").first().innerText()) || "").replace(/\D/g, "").slice(0, 4);
      await messe("schwarzmarkt", "lobby");
      const handy = [];
      for (const name of ["Anna", "Bernd", "Clara"]) {
        const g = await gast(name);
        ctxs.push(g.ctx);
        await verbinde(g.page, smCode, `/schwarzmarkt/${smCode}`);
        await g.page.locator("[data-sm-hand]").first().waitFor({ state: "visible", timeout: 15000 });
        handy.push(g.page);
      }
      await warteBis(async () => !(await tv.locator("[data-sm-start]").isDisabled().catch(() => true)), "Start frei (drei Spieler)", 15000);
      const holeTv = () =>
        tv.evaluate(async (c) => (await fetch(`/api/schwarzmarkt/${c}/state?view=tv`, { cache: "no-store" })).json(), smCode);
      const holeHand = (i) =>
        handy[i].evaluate(async (c) => (await fetch(`/api/schwarzmarkt/${c}/state?view=play`, { cache: "no-store" })).json(), smCode);
      const ids = [];
      for (let i = 0; i < handy.length; i += 1) ids.push((await holeHand(i)).me.id);
      await tv.locator("[data-sm-start]").click();
      await tv.waitForSelector('[data-sm-status="RUNNING"]', { timeout: 15000 });
      const gesehen = new Set();
      let letzte = "";
      let letzteAktion = Date.now();
      let rundenEnde = false;
      const ende = Date.now() + 70000;
      while (Date.now() < ende) {
        let st;
        try {
          st = await holeTv();
        } catch {
          await schlaf(300);
          continue;
        }
        if (st.status === "ENDE" || st.phase === "GAME_OVER") break;
        if (st.phase && st.phase !== letzte) {
          letzte = st.phase;
          letzteAktion = Date.now();
          if (!gesehen.has(st.phase)) {
            gesehen.add(st.phase);
            await tv.waitForFunction((p) => document.querySelector(".smtv")?.getAttribute("data-sm-phase") === p, st.phase, { timeout: 4000 }).catch(() => {});
            await messe("schwarzmarkt", st.phase);
          }
          if (st.phase === "ROUND_END") {
            rundenEnde = true;
            break;
          }
        }
        if (st.phase === "KOFFER_INSIGHT") {
          const geber = st.spieler.find((s) => s.id === st.geberId);
          const ziel = st.spieler.find((s) => s.id !== st.geberId && !s.ausgeschieden);
          const gi = geber ? ids.indexOf(geber.id) : -1;
          if (gi >= 0 && ziel) {
            const zielBtn = handy[gi].locator(`[data-sm-ziel="${ziel.id}"]`);
            if (await zielBtn.isVisible().catch(() => false)) {
              await zielBtn.click({ timeout: 2500 }).catch(() => {});
              letzteAktion = Date.now();
            }
          }
        } else if (st.phase === "OFFER_DECISION" || st.phase === "SIDE_BET_WINDOW") {
          for (let i = 0; i < handy.length; i += 1) {
            const ann = handy[i].locator("[data-sm-annehmen]");
            if (await ann.isVisible().catch(() => false)) {
              await ann.click({ timeout: 2500 }).catch(() => {});
              letzteAktion = Date.now();
            }
          }
        }
        if (Date.now() - letzteAktion > 30000) break;
        await schlaf(220);
      }
      const sm = Object.entries(messungen).filter(([k]) => k.startsWith("schwarzmarkt:"));
      check(
        "Schwarzmarkt am TV mit reduzierter Bewegung: In Lobby, Koffer-Einblick, Entscheidung, Auflösung und Rundenende laufen 0 Animationen und 0 Übergänge; die Bühne ist ruhig (is-ruhig) und zeigt keine Münzen- oder Rauch-Effekte.",
        sm.length >= 4 &&
          sm.every(([, m]) => m.anim.length === 0 && m.smEffekte === 0 && (m.smRuhig === null || m.smRuhig === true)),
        { phasen: sm.map(([k, m]) => `${k}=anim:${m.anim.length}/ruhig:${m.smRuhig}/effekte:${m.smEffekte}`), anim: sm.flatMap(([, m]) => m.anim).slice(0, 8) },
      );
      check(
        "Schwarzmarkt am TV mit reduzierter Bewegung bleibt bedienbar: Lobby öffnet, drei Handys treten mit dem Code bei, die Runde läuft bis ROUND_END (Geber wählt das Ziel, das Ziel nimmt an).",
        rundenEnde && /^\d{4}$/.test(smCode ?? "") && gesehen.has("KOFFER_INSIGHT") && gesehen.has("OFFER_DECISION") && gesehen.has("KOFFER_REVEAL"),
        { smCode, rundenEnde, gesehen: [...gesehen] },
      );
    } catch (error) {
      check("Schwarzmarkt am TV mit reduzierter Bewegung: Der Ablauf startet und endet ohne Abbruch.", false, String(error?.stack ?? error).slice(0, 700));
    } finally {
      for (const c of ctxs) await c.close().catch(() => {});
      await resetTvState(BASE, TV_STATE).catch(() => {});
    }
  }

  check("Reduzierte Bewegung am TV (Activity, FamilieParty, Schwarzmarkt): keine Seiten- oder Konsolenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 6) });
  fs.writeFileSync(path.join("tmp", "tv-ruhe-spiele-check.json"), JSON.stringify({ results, failures, messungen, pageerrors }, null, 2));
} catch (error) {
  check("Reduzierte Bewegung am TV: Der Lauf startet und endet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 800));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
