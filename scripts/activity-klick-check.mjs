#!/usr/bin/env node
/**
 * Activity: Handy-Auswahl reagiert sofort, „Fertig“ wird angenommen, und die
 * TV-Fernbedienung (Pfeile, OK) bedient die Team-Lobby.
 *
 * Szene: „Wenn ich als Selina einer Activity-Party beitrete und auf Bereit bin,
 * und ich eine Figur oder eine Farbe wähle, dann ändert sich die Auswahl
 * sofort; und ein Tipp auf Fertig wird angenommen. Wenn die Lobby am TV offen
 * ist, und ich mit den Pfeilen navigiere und OK drücke, dann reagieren die
 * Knöpfe der Lobby.“
 *
 * Aufruf: node scripts/activity-klick-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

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
  let ctxS = null;
  let ctxG = null;
  try {
    ctxTv = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: TV_STATE,
      reducedMotion: "reduce",
      locale: "de-DE",
    });
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");
    ctxS = await browser.newContext({
      viewport: { width: 390, height: 844 },
      storageState: AUTH_STATE,
      reducedMotion: "reduce",
      locale: "de-DE",
      isMobile: true,
      hasTouch: true,
    });
    const phone = await ctxS.newPage();
    watch(phone, "Handy Selina");

    // TV: Neue Partie über die Fernbedienung öffnen (Enter auf dem Starteintrag).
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
    check("TV-Menü: Enter auf „Neue Partie“ öffnet die Team-Lobby mit vierstelligem Code.", /^\d{4}$/.test(code), { code });

    const holeSpiel = () =>
      tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
    const warteBis = async (fn, was, timeout = 10000, intervall = 100) => {
      const ende = Date.now() + timeout;
      while (Date.now() < ende) {
        try {
          if (await fn()) return true;
        } catch {}
        await schlaf(intervall);
      }
      throw new Error(`Zeitüberschreitung: ${was}`);
    };

    // Selina tritt über den QR-Weg bei.
    await phone.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await phone.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await phone.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await schlaf(500);

    const zustand = () =>
      phone.evaluate(() => {
        const pick = document.querySelector("[data-act-pick]");
        if (!pick) return null;
        const btn = (sel) => document.querySelector(sel);
        return {
          ready: pick.getAttribute("data-act-ready"),
          title: document.querySelector(".act-hand__title")?.textContent ?? null,
          meta: document.querySelector("[data-act-pick-meta]")?.textContent ?? null,
          status: document.querySelector("[data-act-pick-status]")?.textContent ?? null,
          figs: [...document.querySelectorAll("[data-act-figur-option]")].map((b) => ({
            key: b.getAttribute("data-act-figur-option"),
            pressed: b.getAttribute("aria-pressed"),
            disabled: b.disabled,
          })),
          farben: [...document.querySelectorAll("[data-act-farbe-option]")].map((b) => ({
            key: b.getAttribute("data-act-farbe-option"),
            pressed: b.getAttribute("aria-pressed"),
            disabled: b.disabled,
          })),
          fertig: btn("[data-act-figur-fertig]") ? { disabled: btn("[data-act-figur-fertig]").disabled } : null,
          teams: [...document.querySelectorAll("[data-act-team-option]")].map((b) => ({
            key: b.getAttribute("data-act-team-option"),
            pressed: b.getAttribute("aria-pressed"),
            disabled: b.disabled,
          })),
        };
      });

    // 1. Auf „Bereit“: Fertig annehmen.
    const vorher = await zustand();
    await phone.locator("[data-act-figur-fertig]").scrollIntoViewIfNeeded();
    await phone.locator("[data-act-figur-fertig]").tap();
    await phone.waitForFunction(
      () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
      null,
      { timeout: 8000 },
    );
    const bereit = await zustand();
    await warteBis(async () => {
      const s = await holeSpiel();
      const p = s.players?.find((x) => x.name === "Selina");
      return p?.bereit === true;
    }, "Server kennt Selina als bereit");
    check(
      "Bereit: Ein Tipp auf „Fertig“ setzt den Zustand sofort auf „Bereit“ und der Server übernimmt ihn.",
      vorher?.ready === "false" && bereit?.ready === "true" && bereit?.title === "Bereit" && bereit?.status === "Bereit",
      { vorher: vorher?.ready, bereit: bereit?.ready, title: bereit?.title, status: bereit?.status },
    );

    // 2. Figur wählen: Auswahl ändert sich sofort (ohne Server-Runde).
    const vorFigur = await holeSpiel();
    await phone.locator('[data-act-figur-option="feder"]').scrollIntoViewIfNeeded();
    await phone.locator('[data-act-figur-option="feder"]').tap();
    await warteBis(
      async () => (await phone.locator('[data-act-figur-option="feder"]').getAttribute("aria-pressed")) === "true",
      "Figur Feder ist sofort gewählt",
      1500,
      30,
    );
    const nachFigur = await zustand();
    const serverVorFertig = await holeSpiel();
    const figurSofort =
      nachFigur.figs.find((f) => f.key === "feder")?.pressed === "true" &&
      nachFigur.figs.find((f) => f.key === "funke")?.pressed === "false" &&
      /Figur Feder/.test(nachFigur.meta ?? "") &&
      !nachFigur.figs.some((f) => f.disabled) &&
      serverVorFertig.players.find((p) => p.name === "Selina")?.figur ===
        vorFigur.players.find((p) => p.name === "Selina")?.figur;

    // 3. Farbe wählen: Auswahl ändert sich sofort.
    await phone.locator('[data-act-farbe-option="moos"]').scrollIntoViewIfNeeded();
    await phone.locator('[data-act-farbe-option="moos"]').tap();
    await warteBis(
      async () => (await phone.locator('[data-act-farbe-option="moos"]').getAttribute("aria-pressed")) === "true",
      "Farbe Moos ist sofort gewählt",
      1500,
      30,
    );
    const nachFarbe = await zustand();
    const farbeSofort =
      nachFarbe.farben.find((f) => f.key === "moos")?.pressed === "true" &&
      nachFarbe.farben.find((f) => f.key === "messing")?.pressed === "false" &&
      /Moos/.test(nachFarbe.meta ?? "") &&
      /Figur Feder/.test(nachFarbe.meta ?? "");
    check(
      "Auswahl sofort: Ein Tipp auf Figur „Feder“ und Farbe „Moos“ ändert die Anzeige unmittelbar (Knöpfe aktiv, Auswahl hervorgehoben, noch ohne Server-Runde).",
      figurSofort && farbeSofort,
      { figurSofort, farbeSofort, meta: nachFarbe.meta },
    );

    // 4. Fertig nimmt die gewählte Figur und Farbe an.
    await phone.locator("[data-act-figur-fertig]").scrollIntoViewIfNeeded();
    await phone.locator("[data-act-figur-fertig]").tap();
    await warteBis(async () => {
      const p = (await holeSpiel()).players?.find((x) => x.name === "Selina");
      return p?.figur === "feder" && p?.farbe === "moos" && p?.bereit === true;
    }, "Server übernimmt Figur Feder und Farbe Moos");
    const nachFertig = await holeSpiel();
    const pFertig = nachFertig.players.find((p) => p.name === "Selina");
    const handyNachFertig = await zustand();
    const handyFehler = await phone.locator(".act-hand__error").count();
    check(
      "Fertig angenommen: Nach dem Tipp auf „Fertig“ stehen Figur Feder und Farbe Moos auf dem Server, die Anzeige bleibt „Bereit“, kein Fehler am Handy.",
      pFertig?.figur === "feder" &&
        pFertig?.farbe === "moos" &&
        pFertig?.bereit === true &&
        handyNachFertig?.ready === "true" &&
        handyFehler === 0,
      { figur: pFertig?.figur, farbe: pFertig?.farbe, bereit: pFertig?.bereit, handyFehler },
    );

    // 5. Keine Schicht fängt die Klicks ab.
    const schichten = await phone.evaluate(() => {
      const result = [];
      for (const el of document.querySelectorAll(
        "[data-act-figur-option], [data-act-farbe-option], [data-act-figur-fertig], [data-act-team-option]",
      )) {
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        const x = Math.min(innerWidth - 2, Math.max(2, r.left + r.width / 2));
        const y = Math.min(innerHeight - 2, Math.max(2, r.top + r.height / 2));
        const hit = document.elementFromPoint(x, y);
        result.push({
          kind: el.getAttribute("data-act-figur-option")
            ? "figur"
            : el.getAttribute("data-act-farbe-option")
              ? "farbe"
              : el.hasAttribute("data-act-figur-fertig")
                ? "fertig"
                : "team",
          covered: !(hit === el || el.contains(hit)),
          hit: hit ? `${hit.tagName}.${String(hit.className).slice(0, 40)}` : null,
          disabled: el.disabled === true,
        });
      }
      const flach = [...document.querySelectorAll("body *")]
        .filter((el) => {
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return (
            cs.position === "fixed" &&
            r.width > innerWidth * 0.9 &&
            r.height > innerHeight * 0.9 &&
            cs.display !== "none" &&
            cs.visibility !== "hidden" &&
            Number(cs.opacity) > 0 &&
            cs.pointerEvents !== "none"
          );
        })
        .map((el) => `${el.tagName}.${String(el.className).slice(0, 40)}`);
      return { result, flach };
    });
    check(
      "Keine Schicht: Jeder sichtbare Knopf (Figur, Farbe, Fertig, Teams) liegt frei an der Oberfläche, keiner ist deaktiviert, und keine Vollbild-Schicht fängt Zeiger ab.",
      schichten.result.length > 0 &&
        schichten.result.every((s) => !s.covered && !s.disabled) &&
        schichten.flach.length === 0,
      {
        geprueft: schichten.result.length,
        verdeckt: schichten.result.filter((s) => s.covered).slice(0, 4),
        deaktiviert: schichten.result.filter((s) => s.disabled).slice(0, 4),
        flach: schichten.flach,
      },
    );

    // 6. Team A / Team B reagieren.
    await phone.locator('[data-act-team-option="t2"]').scrollIntoViewIfNeeded();
    await phone.locator('[data-act-team-option="t2"]').tap();
    await warteBis(async () => (await holeSpiel()).players.find((p) => p.name === "Selina")?.teamId === "t2", "Team B gewählt");
    const teamB = await holeSpiel();
    await phone.locator('[data-act-team-option="t1"]').scrollIntoViewIfNeeded();
    await phone.locator('[data-act-team-option="t1"]').tap();
    await warteBis(async () => (await holeSpiel()).players.find((p) => p.name === "Selina")?.teamId === "t1", "Team A gewählt");
    check(
      "Teamwahl am Handy: Ein Tipp auf „Team B“ und „Team A“ wechselt das Team sofort auf dem Server.",
      teamB.players.find((p) => p.name === "Selina")?.teamId === "t2" &&
        (await holeSpiel()).players.find((p) => p.name === "Selina")?.teamId === "t1",
      { nachB: teamB.players.find((p) => p.name === "Selina")?.teamId },
    );

    // 7. Zweite Person (Gast Clara) tritt bei und ist bereit, damit Start und
    // Zufall bedienbar sind. Danach die Fernbedienung prüfen.
    ctxG = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
      locale: "de-DE",
      isMobile: true,
      hasTouch: true,
    });
    const gast = await ctxG.newPage();
    watch(gast, "Handy Gast");
    await gast.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    const nameFeld = gast.locator("[data-verbinden-name-input]");
    const feldDa = await nameFeld.waitFor({ state: "visible", timeout: 6000 }).then(() => true).catch(() => false);
    if (feldDa) {
      await nameFeld.fill("Clara");
      await gast.locator("[data-verbinden-name-submit]").click({ timeout: 4000 }).catch(() => {});
    }
    await gast.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await gast.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await gast.locator("[data-act-figur-fertig]").scrollIntoViewIfNeeded();
    await gast.locator("[data-act-figur-fertig]").tap();
    await warteBis(async () => {
      const s = await holeSpiel();
      const c = s.players?.find((p) => p.name === "Clara");
      return c?.bereit === true && s.teams?.filter((t) => s.players.some((p) => p.teamId === t.id && p.bereit)).length >= 2;
    }, "Clara ist bereit, zwei Teams sind besetzt");
    await tv.waitForFunction(
      () => {
        const b = document.querySelector("[data-act-lobby-start]");
        return b instanceof HTMLButtonElement && !b.disabled;
      },
      null,
      { timeout: 8000 },
    );
    await schlaf(400);
    const liesFokus = () =>
      tv.evaluate(() => {
        const a = document.activeElement;
        const root = document.querySelector(".act-party");
        return {
          tag: a?.tagName ?? null,
          inside: Boolean(a && root?.contains(a)),
          pause: a?.hasAttribute("data-act-pause-aufloesung") === true,
          zufall: a?.hasAttribute("data-act-team-zufall") === true,
          start: a?.hasAttribute("data-act-lobby-start") === true,
          key: a
            ? ([...a.attributes].map((x) => x.name).find((n) => n.startsWith("data-act-")) ?? "")
            : "",
        };
      });
    const fokusStart = await liesFokus();
    const gesehen = new Set([fokusStart.key]);
    for (const taste of ["ArrowRight", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft", "ArrowLeft"]) {
      await tv.keyboard.press(taste);
      const f = await liesFokus();
      gesehen.add(f.key);
      if (f.pause) break;
    }
    const fokusPause = await liesFokus();
    const vorSchalter = await tv.locator("[data-act-pause-aufloesung]").getAttribute("aria-pressed");
    const druckOk = () =>
      tv.evaluate(() => {
        const ziel = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
        ziel.dispatchEvent(new KeyboardEvent("keydown", { key: "OK", bubbles: true, cancelable: true }));
      });
    await druckOk();
    await tv.waitForFunction(
      (alt) => document.querySelector("[data-act-pause-aufloesung]")?.getAttribute("aria-pressed") !== alt,
      vorSchalter,
      { timeout: 6000 },
    );
    const nachSchalter = await tv.locator("[data-act-pause-aufloesung]").getAttribute("aria-pressed");
    await tv.waitForFunction(
      () => document.activeElement?.hasAttribute("data-act-pause-aufloesung") === true,
      null,
      { timeout: 6000 },
    );
    const fokusZurueck = await liesFokus();
    await druckOk();
    await tv.waitForFunction(
      (alt) => document.querySelector("[data-act-pause-aufloesung]")?.getAttribute("aria-pressed") !== alt,
      nachSchalter,
      { timeout: 6000 },
    );
    const endSchalter = await tv.locator("[data-act-pause-aufloesung]").getAttribute("aria-pressed");
    check(
      "TV-Fernbedienung: In der Team-Lobby liegt der Fokus auf einem Knopf, Pfeile bewegen ihn innerhalb der Lobby, OK schaltet „Begriff in Pause“ um, der Fokus kehrt zum Knopf zurück und ein zweites OK schaltet zurück.",
      fokusStart.inside &&
        fokusStart.tag === "BUTTON" &&
        gesehen.size >= 2 &&
        fokusPause.pause &&
        nachSchalter === "false" &&
        fokusZurueck.pause &&
        endSchalter === vorSchalter,
      { fokusStart, gesehen: [...gesehen], fokusPause, vorSchalter, nachSchalter, fokusZurueck, endSchalter },
    );

    check(
      "Wenn ich als Selina einer Activity-Party beitrete und auf „Bereit“ bin, und ich eine Figur oder Farbe wähle, dann ändert sich die Auswahl sofort und ein Tipp auf „Fertig“ wird angenommen; und wenn die Lobby am TV offen ist, dann bedient die Fernbedienung sie mit Pfeilen und OK.",
      failures.length === 0,
      { failed: failures.map((f) => f.sentence.slice(0, 80)) },
    );

    await schliesse(tv, code);
    offen = null;
  } catch (error) {
    check("Activity Klicks: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 700));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    await ctxG?.close().catch(() => {});
    await ctxS?.close().catch(() => {});
    await ctxTv?.close().catch(() => {});
  }
  check("Activity Klicks: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 4) });
} catch (error) {
  check("Activity Klicks: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.mkdirSync("tmp", { recursive: true });
fs.writeFileSync(path.join("tmp", "activity-klick-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
