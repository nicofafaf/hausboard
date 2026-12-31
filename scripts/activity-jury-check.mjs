#!/usr/bin/env node
/**
 * Activity: Mehrheits-Jury in der Team-Partie (Stand Schritt 4).
 *
 * Szene: „Wenn die darstellende Person am Handy ‚Erraten‘ drückt, öffnet sich
 * direkt die Mehrheits-Jury. TV und gegnerische Handys sehen den Begriff sofort,
 * das eigene Team und die darstellende Person nur den Wartestatus. Nur
 * gegnerische Handys stimmen ab; Gleichstand ergibt OK; ohne Gegenstimme gilt
 * nach 6 Sekunden automatisch OK; danach läuft die Auflösung mit Begriff.“
 *
 * Aufruf: node scripts/activity-jury-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-jury");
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
      viewport: { width: 1280, height: 720 },
      storageState: kit.states.TV_STATE,
      locale: "de-DE",
    });
    ctxs.push(ctxTv);
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");
    await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
    await schlaf(400);
    if (await tv.locator("[data-act-menu='neu']").count()) {
      await tv.locator("[data-act-menu='neu']").focus();
      await tv.keyboard.press("Enter");
    }
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(600);
    const code = ((await tv.locator("[data-act-lobby-code-value]").textContent()) || "").trim();
    const src = await tv.locator("[data-act-lobby-qr]").getAttribute("src");
    const qrText = decodeURIComponent((src.split("text=")[1] ?? "").split("&")[0] ?? "");
    offen = { tv, code };
    check("TV-Lobby: Code und QR sind da.", /^\d{4}$/.test(code) && qrText.includes("/verbinden?code="), { code });

    await tv.locator("[data-act-mode='klassik']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(
      () => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik",
      null,
      { timeout: 8000 },
    );
    await schlaf(300);

    const handy = async (name, teamId) => {
      const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
        locale: "de-DE",
        reducedMotion: "reduce",
        isMobile: true,
        hasTouch: true,
      });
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
      const opt = page.locator(`[data-act-team-option="${teamId}"]`);
      if (await opt.count()) {
        await opt.scrollIntoViewIfNeeded();
        await opt.tap();
        await schlaf(200);
      }
      await page.locator("[data-act-figur-option]").first().click();
      await page.locator("[data-act-figur-fertig]").click();
      await page.waitForFunction(
        () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
        null,
        { timeout: 10000 },
      ).catch(() => {});
      await schlaf(300);
      return page;
    };

    // Team A: Selina + Nico, Team B: Clara + Emil.
    const selina = await handy("Selina", "t1");
    const nico = await handy("Nico", "t1");
    const clara = await handy("Clara", "t2");
    const emil = await handy("Emil", "t2");
    const telefone = [
      { name: "Selina", page: selina, teamId: "t1" },
      { name: "Nico", page: nico, teamId: "t1" },
      { name: "Clara", page: clara, teamId: "t2" },
      { name: "Emil", page: emil, teamId: "t2" },
    ];
    await schlaf(500);

    const holeSpiel = () =>
      tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
    const warteBis = async (fn, was, timeout = 12000, intervall = 100) => {
      const ende = Date.now() + timeout;
      while (Date.now() < ende) {
        try {
          if (await fn()) return true;
        } catch {}
        await schlaf(intervall);
      }
      throw new Error(`Zeitüberschreitung: ${was}`);
    };
    const sichtbarAuf = async (sel) => {
      for (const t of telefone) {
        if (await t.page.locator(sel).first().isVisible().catch(() => false)) return t;
      }
      return null;
    };
    const handyTerm = (page, sel) =>
      page.evaluate((s) => document.querySelector(s)?.textContent?.trim() ?? "", sel);

    const stStart = await holeSpiel();
    check(
      "Team-Modus: Selina und Nico in Team A, Clara und Emil in Team B.",
      stStart.players.filter((p) => p.teamId === "t1").map((p) => p.name).sort().join(",") === "Nico,Selina" &&
        stStart.players.filter((p) => p.teamId === "t2").map((p) => p.name).sort().join(",") === "Clara,Emil",
      { players: stStart.players.map((p) => [p.name, p.teamId]) },
    );

    // Start über den TV.
    await tv.waitForFunction(
      () => {
        const b = document.querySelector("[data-act-lobby-start]");
        return b instanceof HTMLButtonElement && !b.disabled;
      },
      null,
      { timeout: 12000 },
    );
    await tv.locator("[data-act-lobby-start]").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 10000 });

    const zugVorbereiten = async () => {
      const risiko = await (async () => {
        await warteBis(async () => (await sichtbarAuf("[data-act-risiko='3']")) !== null, "Risiko-Auswahl am Handy");
        return sichtbarAuf("[data-act-risiko='3']");
      })();
      await risiko.page.locator("[data-act-risiko='3']").click();
      await warteBis(async () => (await sichtbarAuf("[data-act-term-zeigen]")) !== null, "Karte am Handy");
      const darsteller = await sichtbarAuf("[data-act-term-zeigen]");
      await darsteller.page.locator("[data-act-term-zeigen]").click();
      await darsteller.page.waitForSelector("[data-act-term]", { timeout: 4000 });
      const term = await handyTerm(darsteller.page, "[data-act-term]");
      return { darsteller, term };
    };

    // ---------- Jury 1: Gleichstand (1 OK, 1 Verstoß) → OK ----------
    const zug1 = await zugVorbereiten();
    const presenterId = (await holeSpiel()).presenter?.id ?? null;
    const presenterName = (await holeSpiel()).players.find((p) => p.id === presenterId)?.name ?? zug1.darsteller.name;
    const presenterTeam = directorTeam(await holeSpiel(), presenterId);
    function directorTeam(stand, id) {
      return stand.players.find((p) => p.id === id)?.teamId;
    }
    const gegner = telefone.filter((t) => t.teamId !== presenterTeam);
    const kollege = telefone.find((t) => t.teamId === presenterTeam && t.name !== presenterName);
    const term1 = zug1.term;
    const punkteVor1 = (await holeSpiel()).teams.find((t) => t.id === presenterTeam)?.score ?? 0;

    const tvVor = await tv.evaluate(() => ({
      jury: !!document.querySelector("[data-act-tv-jury]"),
      text: document.body.innerText,
      termDom: !!document.querySelector("[data-act-tv-jury-term], [data-act-tv-aufloesung-term], [data-act-tv-testterm], [data-act-term]"),
    }));
    check(
      "Vor „Erraten“: kein Jury-Overlay, kein Begriff am TV.",
      !tvVor.jury && !tvVor.termDom && !tvVor.text.includes(term1),
      { term1, jury: tvVor.jury, termDom: tvVor.termDom },
    );

    await zug1.darsteller.page.locator("[data-act-erraten]").click();
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 5000 });
    const tvJury = await tv.evaluate(() => {
      const j = document.querySelector("[data-act-tv-jury]");
      const R = (s) => {
        const el = document.querySelector(s);
        const b = el?.getBoundingClientRect();
        return b ? Math.round(b.height) : 0;
      };
      return {
        term: document.querySelector("[data-act-tv-jury-term]")?.textContent?.trim() ?? "",
        dots: [...document.querySelectorAll("[data-act-tv-jury-voter]")].map((el) => el.getAttribute("data-voted")),
        overrideOk: R("[data-act-tv-jury-override-ok]"),
        overrideVerstoss: R("[data-act-tv-jury-override-verstoss]"),
        scrollW: document.documentElement.scrollWidth,
        scrollH: document.documentElement.scrollHeight,
        text: j?.innerText || "",
      };
    });
    await tv.screenshot({ path: path.join(OUT, "01-jury-tv-1280x720.png") }).catch(() => {});
    check(
      "TV bei Jury-Öffnung: Begriff sichtbar, verdeckte Stimmpunkte (2), ruhiger Admin-Override ≥ 56 px, kein Scrollen.",
      tvJury.term === term1 && tvJury.dots.length === 2 && tvJury.dots.every((d) => d === "false") &&
        tvJury.overrideOk >= 56 && tvJury.overrideVerstoss >= 56 && tvJury.scrollW <= 1280 && tvJury.scrollH <= 720,
      { term: tvJury.term, term1, dots: tvJury.dots, overrideOk: tvJury.overrideOk, overrideVerstoss: tvJury.overrideVerstoss },
    );

    const juryHands = [];
    for (const t of telefone) {
      juryHands.push({
        name: t.name,
        term: await handyTerm(t.page, "[data-act-jury-term]"),
        ok: await t.page.locator("[data-act-jury-ok]").count(),
        verstoss: await t.page.locator("[data-act-jury-verstoss]").count(),
        wait: await t.page.locator("[data-act-jury-wait]").isVisible().catch(() => false),
        groessen: await t.page
          .locator("[data-act-jury-ok], [data-act-jury-verstoss]")
          .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height))),
      });
    }
    const gegnerHands = juryHands.filter((h) => gegner.some((g) => g.name === h.name));
    const restHands = juryHands.filter((h) => !gegner.some((g) => g.name === h.name));
    check(
      "Mehrheits-Jury: Nur gegnerische Handys sehen Begriff und zwei Abstimmknöpfe ≥ 56 px; Darsteller und eigenes Team sehen Wartestatus ohne Knöpfe.",
      gegnerHands.every((h) => h.ok === 1 && h.verstoss === 1 && h.groessen.length === 2 && h.groessen.every((x) => x >= 56)) &&
        gegnerHands.every((h) => h.term === term1) &&
        restHands.every((h) => h.ok === 0 && h.verstoss === 0 && h.wait),
      { term1, gegnerHands, restHands },
    );
    await gegner[0].page.screenshot({ path: path.join(OUT, "02-jury-handy-390x844.png") }).catch(() => {});

    // Erste Stimme OK: TV zeigt nur den Punkt, keine Tendenz.
    await gegner[0].page.locator("[data-act-jury-ok]").tap();
    await warteBis(async () => (await holeSpiel()).jury?.voters?.filter((v) => v.hasVoted).length === 1, "erste Stimme");
    const tvStimme = await tv.evaluate(() => ({
      dots: [...document.querySelectorAll("[data-act-tv-jury-voter]")].map((el) => el.getAttribute("data-voted")),
      html: document.querySelector("[data-act-tv-jury]")?.innerHTML || "",
      text: document.querySelector("[data-act-tv-jury]")?.innerText || "",
    }));
    check(
      "Nach einer Stimme am TV: nur der verdeckte Punkt, keine Tendenz und keine Stimmfarbe.",
      tvStimme.dots.filter((d) => d === "true").length === 1 &&
        !/is-ok|is-verstoss|data-vote=/.test(tvStimme.html),
      { dots: tvStimme.dots },
    );
    // Zweite Stimme Verstoß → 1:1 = Gleichstand = OK.
    await gegner[1].page.locator("[data-act-jury-verstoss]").tap();
    await tv.waitForSelector("[data-act-tv-step='aufloesung']", { timeout: 5000 });
    const aufl1 = await tv.evaluate(() => ({
      art: document.querySelector("[data-act-tv-step='aufloesung']")?.getAttribute("data-act-tv-aufloesung") ?? "",
      term: document.querySelector("[data-act-tv-aufloesung-term-text]")?.textContent?.trim() ?? "",
      handyTerm: document.querySelector("[data-act-aufloesung-term]")?.textContent?.trim() ?? "",
    }));
    const punkteNach1 = (await holeSpiel()).teams.find((t) => t.id === presenterTeam)?.score ?? 0;
    const handAufl1 = await handyTerm(gegner[0].page, "[data-act-aufloesung-term]");
    check(
      "Gleichstand (1× OK, 1× Verstoß) ergibt OK: Team bekommt die 3 Punkte, Auflösung zeigt den Begriff an TV und Handy.",
      aufl1.art === "ok" && aufl1.term === term1 && handAufl1 === term1 && punkteNach1 === punkteVor1 + 3,
      { aufl1, handAufl1, term1, punkteVor1, punkteNach1 },
    );
    await warteBis(async () => (await holeSpiel()).step !== "aufloesung", "nächster Zug nach Auflösung", 6000);

    // ---------- Jury 2: 0 Stimmen → 6-s-Timeout = OK ----------
    const zug2 = await zugVorbereiten();
    const st2 = await holeSpiel();
    const team2 = st2.players.find((p) => p.id === st2.presenter?.id)?.teamId ?? presenterTeam;
    const punkteVor2 = st2.teams.find((t) => t.id === team2)?.score ?? 0;
    await zug2.darsteller.page.locator("[data-act-erraten]").click();
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 5000 });
    const timeoutStart = Date.now();
    await schlaf(2500);
    const nochOffen = (await holeSpiel()).jury !== null;
    await warteBis(async () => !(await holeSpiel()).jury, "Jury nach 6 s Timeout aufgelöst", 9000);
    const timeoutDauer = Date.now() - timeoutStart;
    await tv.waitForSelector("[data-act-tv-step='aufloesung']", { timeout: 3000 });
    const aufl2 = await tv.evaluate(() => ({
      art: document.querySelector("[data-act-tv-step='aufloesung']")?.getAttribute("data-act-tv-aufloesung") ?? "",
      term: document.querySelector("[data-act-tv-aufloesung-term-text]")?.textContent?.trim() ?? "",
    }));
    const punkteNach2 = (await holeSpiel()).teams.find((t) => t.id === team2)?.score ?? 0;
    check(
      "6-s-Timeout ohne Stimmen ergibt OK: Jury bleibt mindestens 2,5 s offen, löst nach ~6 s auf und gibt 3 Punkte.",
      nochOffen && timeoutDauer >= 5000 && timeoutDauer <= 9000 &&
        aufl2.art === "ok" && aufl2.term === zug2.term && punkteNach2 === punkteVor2 + 3,
      { nochOffen, timeoutDauer, aufl2, term: zug2.term, punkteVor2, punkteNach2, team2 },
    );

    check("Activity Jury: alle Prüfungen grün.", failures.length === 0, { failed: failures.map((f) => f.sentence.slice(0, 90)) });
    await schliesse(tv, code);
    offen = null;
  } catch (error) {
    check("Activity Jury: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 900));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const c of ctxs) await c.close().catch(() => {});
  }
  check("Activity Jury: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Activity Jury: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-jury-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
