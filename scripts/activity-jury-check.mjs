#!/usr/bin/env node
/**
 * Activity: Anti-Schummel-Jury in der Team-Partie.
 *
 * Szene: „Wenn ich als darstellende Person am Handy ‚Erraten‘ drücke, und die
 * anderen Handys stimmen ab, dann stoppt der Timer in diesem Moment, der
 * Begriff erscheint groß am TV, im Team-Modus stimmt nur das gegnerische Team
 * ab, Gleichstand ergibt OK, eine Mehrheit Verstoß ergibt keinen Punkt und
 * ohne Gegenstimme gilt nach 6 Sekunden automatisch OK.“
 *
 * Aufruf: node scripts/activity-jury-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

process.env.HAUSBOARD_TEST_ZIEL = process.env.HAUSBOARD_TEST_ZIEL || "9";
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
  const nutzeKit = !process.env.BASE;
  if (nutzeKit) kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "selina" } });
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
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 140)}`));
  let ctxTv = null;
  const ctxs = [];
  try {
    ctxTv = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: TV_STATE,
      reducedMotion: "reduce",
      locale: "de-DE",
    });
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");

    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 25000 });
    await schlaf(350);
    await tv.locator("[data-act-menu='neu']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(500);
    const code = await tv.evaluate(() =>
      (document.querySelector("[data-act-lobby-code-value]")?.textContent || "").replace(/\D/g, "").slice(0, 4),
    );
    offen = { tv, code };
    check("TV-Menü: Enter auf „Neue Partie“ öffnet die Team-Lobby mit Code.", /^\d{4}$/.test(code), { code });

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

    const handy = async (storage, gastName) => {
      const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
        ...(storage ? { storageState: storage } : {}),
        reducedMotion: "reduce",
        locale: "de-DE",
        isMobile: true,
        hasTouch: true,
      });
      ctxs.push(c);
      if (gastName) {
        // QR-Scan verbindet Gäste sofort; der Name kommt aus dem gemerkten Gastnamen.
        await c.addInitScript((n) => {
          try {
            window.localStorage.setItem("hausboard_guest_name", n);
          } catch {}
        }, gastName);
      }
      const page = await c.newPage();
      watch(page, `Handy ${gastName ?? "Selina"}`);
      await page.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      return page;
    };
    const waehleTeamUndBereit = async (page, teamId) => {
      const opt = page.locator(`[data-act-team-option="${teamId}"]`);
      await opt.scrollIntoViewIfNeeded();
      await opt.tap();
      await schlaf(250);
      await page.locator("[data-act-figur-fertig]").scrollIntoViewIfNeeded();
      await page.locator("[data-act-figur-fertig]").tap();
      await page.waitForFunction(
        () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
        null,
        { timeout: 10000 },
      );
    };

    // 2. Vier Handys: Selina + Nico Team A, Clara + Emil Team B.
    const selina = await handy(AUTH_STATE, null);
    const nico = await handy(null, "Nico");
    const clara = await handy(null, "Clara");
    const emil = await handy(null, "Emil");
    await warteBis(async () => (await holeSpiel()).players.length === 4, "vier Personen in der Lobby");
    await waehleTeamUndBereit(selina, "t1");
    await waehleTeamUndBereit(nico, "t1");
    await waehleTeamUndBereit(clara, "t2");
    await waehleTeamUndBereit(emil, "t2");
    const teamStand = await holeSpiel();
    check(
      "Team-Modus: Selina und Nico spielen in Team A, Clara und Emil in Team B.",
      teamStand.players.filter((p) => p.teamId === "t1").map((p) => p.name).sort().join(",") === "Nico,Selina" &&
        teamStand.players.filter((p) => p.teamId === "t2").map((p) => p.name).sort().join(",") === "Clara,Emil",
      { players: teamStand.players.map((p) => [p.name, p.teamId]) },
    );

    // 3. Start über den TV.
    await tv.waitForFunction(
      () => {
        const b = document.querySelector("[data-act-lobby-start]");
        return b instanceof HTMLButtonElement && !b.disabled;
      },
      null,
      { timeout: 10000 },
    );
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
    await schlaf(500);

    const telefone = [
      { name: "Selina", page: selina },
      { name: "Nico", page: nico },
      { name: "Clara", page: clara },
      { name: "Emil", page: emil },
    ];
    const presenterFinden = async () => {
      for (const t of telefone) {
        if ((await t.page.locator("[data-act-card]").count()) > 0) return t;
      }
      return null;
    };
    await warteBis(async () => (await presenterFinden()) !== null, "erste Karte am Handy");
    const presenters = await presenterFinden();
    const presenterId = (await holeSpiel()).presenter?.id ?? null;
    const presenterTeam = directorTeam(teamStand, presenterId);
    const gegner = telefone.filter((t) => {
      const p = teamStand.players.find((x) => x.name === t.name);
      return p && p.teamId !== presenterTeam;
    });
    const kollege = telefone.find((t) => {
      const p = teamStand.players.find((x) => x.name === t.name);
      return p && p.teamId === presenterTeam && t.name !== presenters.name;
    });
    function directorTeam(stand, id) {
      return stand.players.find((p) => p.id === id)?.teamId;
    }

    const tvJury = "[data-act-tv-jury]";
    const tvTimer = "[data-act-tv-timer]";
    const scoreTeam = async (id) => (await holeSpiel()).teams.find((t) => t.id === id)?.score ?? 0;

    // 4. Szenario A: Gleichstand (1 OK, 1 Verstoß) → OK, Punkt +1.
    const termA = (await presenters.page.locator("[data-act-term]").innerText()).replace(/\s+/g, " ").trim();
    const vorherTV = await tv.evaluate(() => ({
      jury: !!document.querySelector("[data-act-tv-jury]"),
      timer: (document.querySelector("[data-act-tv-timer]")?.textContent || "").trim(),
      text: document.body.innerText,
    }));
    check(
      "Begriff verdeckt: Vor dem Stopp zeigt der TV weder Begriff noch Jury.",
      !vorherTV.jury && !vorherTV.text.includes(termA),
      { termA, timer: vorherTV.timer },
    );
    const punkteVorA = await scoreTeam(presenterTeam);
    await presenters.page.locator("[data-act-erraten]").click();
    await tv.waitForSelector(tvJury, { timeout: 5000 });
    const tvNachStopp = await tv.evaluate(() => ({
      termEl: !!document.querySelector("[data-act-tv-jury-term], [data-act-tv-testterm], [data-act-term], [data-act-tv-aufloesung]"),
      body: document.body.innerText,
      timer: (document.querySelector("[data-act-tv-timer]")?.textContent || "").trim(),
      juryHtml: document.querySelector("[data-act-tv-jury]")?.innerHTML || "",
      juryText: document.querySelector("[data-act-tv-jury]")?.innerText || "",
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
    }));
    check(
      "Jury am TV: kein Begriff und keine Auflösung irgendwo am TV, Timer steht in diesem Moment, nichts scrollt.",
      !tvNachStopp.termEl &&
        !tvNachStopp.body.includes(termA) &&
        tvNachStopp.juryHtml.length > 0 &&
        tvNachStopp.scrollW <= 1280 &&
        tvNachStopp.scrollH <= 720,
      { termA, tvNachStopp: { termEl: tvNachStopp.termEl, timer: tvNachStopp.timer, juryText: tvNachStopp.juryText.slice(0, 120), scrollW: tvNachStopp.scrollW, scrollH: tvNachStopp.scrollH } },
    );
    const presenterJury = await presenters.page.evaluate(() => {
      const el = document.querySelector("[data-act-term]");
      return {
        term: (el?.textContent || "").trim(),
        font: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
        juryTerm: !!document.querySelector("[data-act-jury-term]"),
        cardJury: !!document.querySelector("[data-act-card-jury]"),
      };
    });
    const juryOhneTerm = [];
    for (const t of [...gegner, kollege]) {
      const stand = await t.page.evaluate((wort) => ({
        termEl: !!document.querySelector("[data-act-jury-term], [data-act-term]"),
        text: document.body.innerText.includes(wort),
      }), termA);
      juryOhneTerm.push({ name: t.name, ...stand });
    }
    check(
      "Begriff nur auf dem Handy der darstellenden Person: groß sichtbar; Jury-Handys und Teamkollege zeigen ihn nicht.",
      presenterJury.term.replace(/\s+/g, "") === termA.replace(/\s+/g, "") &&
        presenterJury.font >= 64 &&
        !presenterJury.juryTerm &&
        presenterJury.cardJury &&
        juryOhneTerm.every((g) => !g.termEl && !g.text),
      { presenterJury, juryOhneTerm },
    );
    const tvFarben = await tv.evaluate(() => {
      const jury = document.querySelector("[data-act-tv-jury]");
      const js = jury ? getComputedStyle(jury) : null;
      return { bg: js?.backgroundColor ?? "", text: jury?.innerText || "" };
    });
    await schlaf(1600);
    const timerNachher = await tv.evaluate((s) => (document.querySelector(s)?.textContent || "").trim(), tvTimer);
    check(
      "Timer stoppt serverseitig: Der TV-Timer bleibt während der Jury stehen, die Jury zeigt weiterhin keinen Begriff.",
      timerNachher === tvNachStopp.timer && !tvFarben.text.includes(termA),
      { vorher: tvNachStopp.timer, nachher: timerNachher, tvFarben: { ...tvFarben, text: tvFarben.text.slice(0, 120) } },
    );

    // Jury-Ansicht nur auf gegnerischen Handys; Teamkollege und Darsteller nicht.
    const gegnerButtons = [];
    for (const t of gegner) {
      const ziele = t.page.locator("[data-act-jury-ok], [data-act-jury-verstoss]");
      const anzahl = await ziele.count();
      const groessen = await ziele.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
      gegnerButtons.push({ name: t.name, anzahl, groessen, sichtbar: await t.page.locator("[data-act-jury]").isVisible() });
    }
    const kollegeButtons = await kollege.page.locator("[data-act-jury-ok], [data-act-jury-verstoss]").count();
    const kollegeJury = await kollege.page.locator("[data-act-jury]").isVisible();
    const presenterButtons = await presenters.page.locator("[data-act-jury-ok], [data-act-jury-verstoss]").count();
    check(
      "Team-Modus: Nur die gegnerischen Handys (Clara, Emil) sehen die Jury-Ansicht mit zwei Zielen ≥ 56 px („Stimmt (OK)“ / „Verstoß / Falsch“); Darsteller und Teamkollege sehen keine Abstimmknöpfe.",
      gegnerButtons.every((g) => g.anzahl === 2 && g.groessen.every((h) => h >= 56) && g.sichtbar) &&
        kollegeButtons === 0 && presenterButtons === 0 && kollegeJury &&
        (await gegner[0].page.locator("[data-act-jury-ok]").innerText()).trim() === "Stimmt (OK)" &&
        (await gegner[0].page.locator("[data-act-jury-verstoss]").innerText()).trim() === "Verstoß / Falsch",
      { gegnerButtons, kollegeButtons, presenterButtons, kollegeJury },
    );

    await schlaf(300);
    await tv.screenshot({ path: path.join(OUT, "01-jury-tv-1280x720.png") }).catch(() => {});
    await gegner[0].page.screenshot({ path: path.join(OUT, "02-jury-handy-390x844.png") }).catch(() => {});

    // Erste Stimme: OK von Clara, dann Verstoß von Emil → Gleichstand = OK.
    await gegner[0].page.locator("[data-act-jury-ok]").tap();
    await warteBis(async () => {
      const st = await holeSpiel();
      return st.jury?.voters?.some((v) => v.hasVoted) === true;
    }, "erste Stimme am TV verdeckt sichtbar");
    const tvStimme = await tv.evaluate(() => {
      const jury = document.querySelector("[data-act-tv-jury]");
      return {
        dots: [...document.querySelectorAll("[data-act-tv-jury-voter]")].map((el) => el.getAttribute("data-voted")),
        text: jury?.innerText || "",
        html: jury?.innerHTML || "",
      };
    });
    check(
      "Am TV während der Wahl: nur verdeckte Abstimmungspunkte (wer hat abgegeben), keine Tendenz, keine Farbe pro Stimme.",
      tvStimme.dots.filter((d) => d === "true").length === 1 &&
        !/verstoss|Stimmt \(OK\)|Verstoß|Falsch/i.test(tvStimme.text) &&
        !/rgb\(201, 162, 39\)/.test(tvStimme.html),
      { dots: tvStimme.dots, text: tvStimme.text.slice(0, 160) },
    );
    await gegner[1].page.locator("[data-act-jury-verstoss]").tap();
    await warteBis(async () => !(await holeSpiel()).jury, "Jury aufgelöst (Gleichstand)");
    await schlaf(500);
    const punkteNachA = await scoreTeam(presenterTeam);
    const juryWeg = (await tv.locator(tvJury).count()) === 0;
    check(
      "Gleichstand ergibt OK: Wenn Clara „Stimmt (OK)“ und Emil „Verstoß / Falsch“ stimmt, dann bekommt das Team des Darstellers einen Punkt und der TV zeigt wieder die normale Bühne.",
      punkteNachA === punkteVorA + 1 && juryWeg,
      { punkteVorA, punkteNachA, juryWeg },
    );

    // 5. Szenario B: Mehrheit Verstoß (beide gegnerisch) → kein Punkt.
    await warteBis(async () => (await presenterFinden()) !== null, "nächste Karte nach Gleichstand");
    const presentersB = await presenterFinden();
    const punkteVorB = await scoreTeam(presenterTeam);
    await presentersB.page.locator("[data-act-erraten]").click();
    await tv.waitForSelector(tvJury, { timeout: 5000 });
    await gegner[0].page.locator("[data-act-jury-verstoss]").tap();
    await warteBis(async () => {
      const st = await holeSpiel();
      return st.jury?.voters?.filter((v) => v.hasVoted).length === 1;
    }, "erste Gegenstimme");
    await gegner[1].page.locator("[data-act-jury-verstoss]").tap();
    await warteBis(async () => !(await holeSpiel()).jury, "Jury aufgelöst (Verstoß)");
    await schlaf(500);
    const punkteNachB = await scoreTeam(presenterTeam);
    check(
      "Mehrheit Verstoß ergibt keinen Punkt: Wenn beide gegnerischen Handys „Verstoß / Falsch“ stimmen, dann bleibt der Punktestand unverändert.",
      punkteNachB === punkteVorB,
      { punkteVorB, punkteNachB },
    );

    // 6. Szenario C: 6-Sekunden-Timeout ohne Gegenstimme → automatisch OK.
    await warteBis(async () => (await presenterFinden()) !== null, "nächste Karte vor Timeout");
    const presentersC = await presenterFinden();
    const stC = await holeSpiel();
    const teamC = stC.players.find((p) => p.id === stC.presenter?.id)?.teamId ?? presenterTeam;
    const punkteVorC = await scoreTeam(teamC);
    await presentersC.page.locator("[data-act-erraten]").click();
    await tv.waitForSelector(tvJury, { timeout: 5000 });
    const timeoutStart = Date.now();
    await schlaf(2500);
    const nochOffen = (await holeSpiel()).jury !== null;
    await warteBis(async () => !(await holeSpiel()).jury, "Jury nach 6 s Timeout aufgelöst", 9000);
    const timeoutDauer = Date.now() - timeoutStart;
    await schlaf(400);
    const punkteNachC = await scoreTeam(teamC);
    check(
      "6-Sekunden-Timeout ergibt OK: Wenn niemand gegenstimmt, dann bleibt die Jury mindestens 2,5 s offen und gibt danach automatisch einen Punkt.",
      nochOffen && punkteNachC === punkteVorC + 1 && timeoutDauer >= 5000 && timeoutDauer <= 9000,
      { nochOffen, punkteVorC, punkteNachC, timeoutDauer, teamC },
    );

    // 7. Szenario: doppelte Stimme zählt einmal und keine Änderung nach Ablauf.
    await warteBis(async () => (await presenterFinden()) !== null, "nächste Karte vor Doppelstimme");
    const presentersD = await presenterFinden();
    const stD = await holeSpiel();
    const teamD = stD.players.find((p) => p.id === stD.presenter?.id)?.teamId ?? teamC;
    const voterD = telefone.filter((t) => stD.players.find((x) => x.name === t.name)?.teamId !== teamD);
    await presentersD.page.locator("[data-act-erraten]").click();
    await tv.waitForSelector(tvJury, { timeout: 5000 });
    await voterD[0].page.locator("[data-act-jury-ok]").tap();
    await warteBis(async () => {
      const st = await holeSpiel();
      return st.jury?.voters?.filter((v) => v.hasVoted).length === 1;
    }, "erste Stimme");
    // Das Handy bekommt den neuen Stand per SSE; ihm einen Moment geben, bis
    // die Abstimmknöpfe wirklich verschwunden sind (kein Timing-Zufall).
    await voterD[0].page
      .waitForFunction(() => document.querySelectorAll("[data-act-jury-verstoss]").length === 0, null, { timeout: 4000 })
      .catch(() => {});
    const doppelt = await voterD[0].page.locator("[data-act-jury-verstoss]").count();
    const stimmenStand = (await holeSpiel()).jury?.voters?.filter((v) => v.hasVoted).length;
    check(
      "Doppelte Stimme zählt einmal: Nach der ersten Stimme verschwinden die Abstimmknöpfe auf dem Handy.",
      doppelt === 0 && stimmenStand === 1,
      { doppelt, stimmenStand },
    );
    // Restzeit: die zweite Gegenstimme OK, damit die Jury sauber auflöst.
    await voterD[1].page.locator("[data-act-jury-ok]").tap();
    await warteBis(async () => !(await holeSpiel()).jury, "Jury aufgelöst (Doppelstimme)");

    check(
      "Wenn ich als darstellende Person am Handy „Erraten“ drücke, und die anderen Handys stimmen ab, dann stoppt der Timer in diesem Moment, der Begriff bleibt groß am Handy der darstellenden Person und erscheint nirgends am TV, im Team-Modus stimmt nur das gegnerische Team ab, Gleichstand ergibt OK, eine Mehrheit Verstoß ergibt keinen Punkt und ohne Gegenstimme gilt nach 6 Sekunden automatisch OK.",
      failures.length === 0,
      { failed: failures.map((f) => f.sentence.slice(0, 90)) },
    );

    await schliesse(tv, code);
    offen = null;
  } catch (error) {
    check("Activity Jury: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 800));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const c of ctxs) await c.close().catch(() => {});
    await ctxTv?.close().catch(() => {});
  }
  check("Activity Jury: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Activity Jury: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 800));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-jury-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
