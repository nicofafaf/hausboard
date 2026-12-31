#!/usr/bin/env node
/**
 * Activity: beliebig viele Teams. Lobby am TV legt Teams an, benennt um, löscht
 * und teilt Personen zu; das Handy zeigt alle Teams zur Auswahl; Punktestand,
 * Zielvorschau und Schlussbühne tragen drei Teams.
 *
 * Szene: „Wenn ich in der Activity-Lobby am TV mit der Fernbedienung ein Team
 * anlege, umbenenne, lösche und Personen zuweise, und ich am Handy zwischen
 * drei Teams wähle, dann startet die Partie mit drei Teams, und Punktestand,
 * Zielvorschau und Schlussbühne zeigen alle drei Teams.“
 *
 * Aufruf: node scripts/activity-team-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

process.env.HAUSBOARD_TEST_ZIEL = process.env.HAUSBOARD_TEST_ZIEL || "1";
const ZIEL = Math.max(1, Number(process.env.HAUSBOARD_TEST_ZIEL) || 1);
const OUT = path.join("screenshots", "activity-party");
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
      viewport: { width: 1920, height: 1080 },
      storageState: TV_STATE,
      reducedMotion: "reduce",
      locale: "de-DE",
    });
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");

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
      const page = await c.newPage();
      watch(page, `Handy ${gastName ?? "Selina"}`);
      await page.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      if (gastName) {
        const feld = page.locator("[data-verbinden-name-input]");
        const da = await feld.waitFor({ state: "visible", timeout: 6000 }).then(() => true).catch(() => false);
        if (da) {
          await feld.fill(gastName);
          await page.locator("[data-verbinden-name-submit]").click({ timeout: 4000 }).catch(() => {});
        }
      }
      await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      return page;
    };
    const bereitMachen = async (page) => {
      await page.locator("[data-act-figur-fertig]").scrollIntoViewIfNeeded();
      await page.locator("[data-act-figur-fertig]").tap();
      await page.waitForFunction(
        () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
        null,
        { timeout: 10000 },
      );
    };

    // 1. TV: Neue Partie über die Fernbedienung.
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
    check("TV-Menü: Enter auf „Neue Partie“ öffnet die Team-Lobby.", /^\d{4}$/.test(code), { code });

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
    const druckOk = () =>
      tv.evaluate(() => {
        const ziel = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
        ziel.dispatchEvent(new KeyboardEvent("keydown", { key: "OK", bubbles: true, cancelable: true }));
      });

    // 2. Selina tritt bei, ist bereit; Clara und Emil später dazu.
    const selina = await handy(AUTH_STATE, null);
    await bereitMachen(selina);
    const startTeams = await holeSpiel();
    check(
      "Lobby zu Beginn: zwei Teams (Team A, Team B), am TV als Kacheln sichtbar.",
      startTeams.teams.length === 2 &&
        (await tv.locator("[data-act-party-team]").count()) === 2,
      { teams: startTeams.teams.map((t) => t.name) },
    );

    // 3. Fernbedienung: zum Knopf „Teams“ wandern und mit OK öffnen.
    await schlaf(300);
    let fokusKey = "";
    for (let i = 0; i < 6; i += 1) {
      fokusKey = await tv.evaluate(() => {
        const a = document.activeElement;
        return a ? ([...a.attributes].map((x) => x.name).find((n) => n.startsWith("data-act-")) ?? "") : "";
      });
      if (fokusKey === "data-act-teams-open") break;
      await tv.keyboard.press("ArrowLeft");
    }
    const vorPanel = await tv.evaluate(() => document.activeElement?.hasAttribute("data-act-teams-open") === true);
    await druckOk();
    await tv.waitForSelector("[data-act-team-panel]", { timeout: 8000 });
    await schlaf(250);
    const panelFokus = await tv.evaluate(() => ({
      add: document.activeElement?.hasAttribute("data-act-team-add") === true,
      panel: !!document.querySelector("[data-act-team-panel]"),
    }));
    check(
      "TV-Fernbedienung: Pfeile führen zum Knopf „Teams“, OK öffnet die Team-Verwaltung, der Fokus steht auf „+ Team“.",
      vorPanel && panelFokus.panel && panelFokus.add,
      { fokusKey, ...panelFokus },
    );

    // 4. Team anlegen (über OK auf dem fokussierten Knopf), umbenennen.
    await druckOk();
    await warteBis(async () => (await holeSpiel()).teams.length === 3, "drittes Team angelegt");
    const team3 = (await holeSpiel()).teams[2];
    await tv.waitForSelector('[data-act-team-tile="t3"]', { timeout: 8000 });
    check(
      "Team anlegen: „+ Team“ mit OK legt „Team 3“ an, die Kachel erscheint sofort.",
      team3?.id === "t3" && /Team 3/.test((await tv.locator('[data-act-team-tile="t3"]').innerText()) || ""),
      { team3 },
    );

    await tv.locator('[data-act-team-rename="t3"]').click();
    await tv.locator("[data-act-team-rename-input]").waitFor({ state: "visible", timeout: 5000 });
    await schlaf(200);
    const inputFokus = await tv.evaluate(() => document.activeElement?.hasAttribute("data-act-team-rename-input") === true);
    await tv.locator("[data-act-team-rename-input]").fill("Die Maler");
    await tv.locator("[data-act-team-rename-save]").click();
    await warteBis(async () => (await holeSpiel()).teams.find((t) => t.id === "t3")?.name === "Die Maler", "Team 3 umbenannt");
    await schlaf(250);
    const nachUmbenennen = await tv.locator('[data-act-team-tile="t3"]').innerText();
    check(
      "Team umbenennen: Das Eingabefeld hat den Fokus, „Die Maler“ steht danach in Kachel und Server.",
      inputFokus && /Die Maler/.test(nachUmbenennen),
      { inputFokus, nachUmbenennen: nachUmbenennen.replace(/\s+/g, " ").trim() },
    );

    // 5. Viertes Team, Blättern und Löschen mit Rückfrage.
    await tv.locator("[data-act-team-add]").click();
    await warteBis(async () => (await holeSpiel()).teams.length === 4, "viertes Team angelegt");
    await tv.waitForSelector("[data-act-team-page]", { timeout: 6000 });
    const seite2 = await tv.evaluate(() => ({
      seite: (document.querySelector("[data-act-team-page]")?.textContent || "").trim(),
      tiles: [...document.querySelectorAll("[data-act-team-tile]")].map((el) => el.getAttribute("data-act-team-tile")),
      prevDa: !!document.querySelector("[data-act-team-prev]"),
    }));
    await tv.locator('[data-act-team-delete="t4"]').click();
    await tv.waitForSelector('[data-act-team-delete-confirm="t4"]', { timeout: 5000 });
    await tv.locator("[data-act-team-delete-yes]").click();
    await warteBis(async () => (await holeSpiel()).teams.length === 3, "viertes Team gelöscht");
    await schlaf(250);
    const nachLoeschen = await tv.evaluate(() => ({
      tiles: [...document.querySelectorAll("[data-act-team-tile]")].map((el) => el.textContent.replace(/\s+/g, " ").trim()),
      pager: !!document.querySelector("[data-act-team-page]"),
    }));
    check(
      "Teams löschen: Bei vier Teams blättert die Liste (Seite 2 / 2), „Löschen“ fragt nach, „Ja, löschen“ entfernt Team 4 und lässt drei Teams übrig.",
      seite2.seite.includes("2") && seite2.tiles.includes("t4") && seite2.prevDa &&
        nachLoeschen.tiles.length === 3 &&
        nachLoeschen.tiles.some((t) => /Die Maler/.test(t)),
      { seite2, nachLoeschen },
    );

    // 6. Clara und Emil treten bei (je ein eigenes Team), alle bereit.
    const clara = await handy(null, "Clara");
    const emil = await handy(null, "Emil");
    await bereitMachen(clara);
    await bereitMachen(emil);
    await warteBis(async () => (await holeSpiel()).players.length === 3, "drei Personen in der Lobby");
    const leute = await holeSpiel();
    const claraId = leute.players.find((p) => p.name === "Clara")?.id;
    const emilId = leute.players.find((p) => p.name === "Emil")?.id;
    const vonClara = leute.players.find((p) => p.id === claraId)?.teamId;
    check(
      "Beitritt: Clara und Emil landen automatisch je in einem freien Team (Team B und Die Maler).",
      vonClara === "t2" && leute.players.find((p) => p.id === emilId)?.teamId === "t3",
      { teams: leute.players.map((p) => [p.name, p.teamId]) },
    );

    // 7. Personen am TV zuweisen: Clara wandert durch alle drei Teams.
    await tv.waitForFunction(
      (id) => document.querySelector(`[data-act-assign-row="${id}"]`) !== null,
      claraId,
      { timeout: 6000 },
    );
    const teamText = (id) =>
      tv.evaluate((pid) => (document.querySelector(`[data-act-assign-team="${pid}"]`)?.textContent || "").trim(), id);
    const zuweisen = async (pid, erwartet, name) => {
      await tv.locator(`[data-act-assign="${pid}"]`).click();
      await warteBis(
        async () => (await holeSpiel()).players.find((p) => p.id === pid)?.teamId === erwartet,
        `${name} → ${erwartet}`,
      );
      await schlaf(200);
    };
    const t0 = await teamText(claraId);
    await zuweisen(claraId, "t3", "Clara");
    const t1 = await teamText(claraId);
    await zuweisen(claraId, "t1", "Clara");
    await zuweisen(claraId, "t2", "Clara");
    const tEnde = await teamText(claraId);
    check(
      "Personen zuweisen: „→“ am TV schickt Clara von Team B zu „Die Maler“, dann zu „Team A“ und zurück zu Team B; die Anzeige folgt jedes Mal.",
      t0 === "Team B" && t1 === "Die Maler" && tEnde === "Team B",
      { t0, t1, tEnde },
    );

    // 8. Panel mit Escape schließen; Fokus kehrt zu „Teams“ zurück.
    await tv.evaluate(() => document.activeElement?.blur());
    await tv.locator("[data-act-team-panel-close]").focus();
    await tv.keyboard.press("Escape");
    await tv.waitForFunction(() => !document.querySelector("[data-act-team-panel]"), null, { timeout: 5000 });
    await schlaf(250);
    const fokusNachPanel = await tv.evaluate(() => document.activeElement?.hasAttribute("data-act-teams-open") === true);

    // 9. Lobby am TV: drei Team-Kacheln, Vorschau nennt das letzte Team.
    const tvLobby = await tv.evaluate(() => ({
      teams: [...document.querySelectorAll("[data-act-party-team]")].map((el) => el.textContent.replace(/\s+/g, " ").trim()),
      vorschau: (document.querySelector("[data-act-party-vorschau]")?.textContent || "").trim(),
    }));
    check(
      "Lobby am TV: drei Team-Kacheln (Team A, Team B, Die Maler), und die Zielvorschau sagt „Letzter Zug: Die Maler“ statt fest „Team B“.",
      tvLobby.teams.length === 3 &&
        tvLobby.teams.some((t) => /Die Maler/.test(t)) &&
        tvLobby.vorschau.includes("Letzter Zug: Die Maler") &&
        /Ziel: \d+ Punkte/.test(tvLobby.vorschau) &&
        fokusNachPanel,
      { tvLobby, fokusNachPanel },
    );

    // 10. Handy-Auswahl: alle drei Teams erscheinen und lassen sich wählen.
    const telefone = [
      await selina.locator("[data-act-team-option]").evaluateAll((els) =>
        els.map((el) => ({ id: el.getAttribute("data-act-team-option"), text: el.textContent.replace(/\s+/g, " ").trim() })),
      ),
    ];
    await selina.locator('[data-act-team-option="t3"]').scrollIntoViewIfNeeded();
    await selina.locator('[data-act-team-option="t3"]').tap();
    await warteBis(async () => (await holeSpiel()).players.find((p) => p.name === "Selina")?.teamId === "t3", "Selina in Team 3");
    await selina.locator('[data-act-team-option="t1"]').scrollIntoViewIfNeeded();
    await selina.locator('[data-act-team-option="t1"]').tap();
    await warteBis(async () => (await holeSpiel()).players.find((p) => p.name === "Selina")?.teamId === "t1", "Selina zurück in Team A");
    check(
      "Handy-Auswahl: Selina sieht alle drei Teams (Team A, Team B, Die Maler), wählt „Die Maler“ und kehrt zu „Team A“ zurück.",
      telefone[0].length === 3 &&
        telefone[0].some((t) => t.id === "t3" && /Die Maler/.test(t.text)) &&
        (await holeSpiel()).players.find((p) => p.name === "Selina")?.teamId === "t1",
      { telefone: telefone[0] },
    );

    // 11. Start mit drei Teams: Punktestand zeigt alle drei, Text ≥ 28 px, kein Scrollen.
    await tv.waitForFunction(
      () => {
        const b = document.querySelector("[data-act-lobby-start]");
        return b instanceof HTMLButtonElement && !b.disabled;
      },
      null,
      { timeout: 8000 },
    );
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
    await schlaf(400);
    const spiel = await tv.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const namen = [...document.querySelectorAll("[data-act-tv-score] .act-tv__score-name")].map((el) => (el.textContent || "").trim());
      const kleinste = Math.min(
        ...[...document.querySelectorAll("[data-act-tv-score] .act-tv__score-name, [data-act-tv-score] .act-tv__score-value")].map(
          (el) => parseFloat(getComputedStyle(el).fontSize),
        ),
      );
      return {
        scores: [...document.querySelectorAll("[data-act-tv-score]")].map((el) => el.getAttribute("data-act-tv-score")),
        namen,
        mehr: !!q(".act-tv__scores--mehr"),
        kleinste,
        scrollW: document.documentElement.scrollWidth,
        scrollH: document.documentElement.scrollHeight,
      };
    });
    check(
      "Start mit drei Teams: Der Punktestand am TV zeigt drei Zeilen (Team A, Team B, Die Maler), nutzt die Mehr-Team-Ansicht, Schrift ≥ 28 px, kein Scrollen bei 1920×1080.",
      spiel.scores.length === 3 && spiel.scores.join(",") === "t1,t2,t3" &&
        spiel.namen.includes("Die Maler") && spiel.mehr && spiel.kleinste >= 28 &&
        spiel.scrollW <= 1920 && spiel.scrollH <= 1080,
      spiel,
    );

    // 12. Eine Runde bis zum Ziel (ZIEL, im Alleinlauf 1): Sieg mit drei Teams.
    let phase = (await holeSpiel()).phase;
    for (let i = 0; i < ZIEL + 4 && phase === "spiel"; i += 1) {
      let karte = null;
      for (const p of [selina, clara, emil]) {
        if ((await p.locator("[data-act-card]").count()) > 0) {
          karte = p;
          break;
        }
      }
      if (!karte) {
        await schlaf(200);
        continue;
      }
      const vor = (await holeSpiel()).teams.map((t) => t.score);
      await karte.locator("[data-act-answer-richtig]").click();
      // Anti-Schummel-Jury: die anderen Handys stimmen kurz zu, damit der
      // Treffer sofort zählt (sonst löst erst der 6-Sekunden-Timeout auf).
      for (let runde = 0; runde < 60; runde += 1) {
        const st = await holeSpiel();
        if (!st.jury) break;
        let geklickt = false;
        for (const p of [selina, clara, emil]) {
          const ok = p.locator("[data-act-jury-ok]");
          if ((await ok.count()) > 0) {
            await ok.tap().catch(() => {});
            geklickt = true;
          }
        }
        if (!geklickt) await schlaf(150);
      }
      await warteBis(async () => {
        const s = await holeSpiel();
        return s.phase !== "spiel" || s.teams.some((t, idx) => t.score > (vor[idx] ?? 0));
      }, "Treffer zählt");
      await schlaf(250);
      phase = (await holeSpiel()).phase;
    }
    await tv.waitForSelector("[data-act-team-sieg]", { timeout: 12000 });
    await schlaf(400);
    const siegOrt = await tv.evaluate(() => {
      const root = document.querySelector("[data-act-team-sieg]");
      return {
        teams: [...document.querySelectorAll("[data-act-sieg-team]")].map((el) => (el.querySelector(".act-sieg__teamname")?.textContent || "").replace(/\s+/g, " ").trim()),
        scores: [...document.querySelectorAll("[data-act-sieg-score]")].map((el) => (el.textContent || "").trim()),
        winner: (document.querySelector("[data-act-team-winner]")?.textContent || "").trim(),
        mehr: root?.classList.contains("act-sieg--mehr") === true,
        kleinsteName: Math.min(...[...document.querySelectorAll(".act-sieg__teamname, .act-sieg__members")].map((el) => parseFloat(getComputedStyle(el).fontSize))),
        aktiv: document.activeElement?.hasAttribute("data-act-sieg-nochmal") === true,
      };
    });
    await tv.keyboard.press("ArrowRight");
    const fokusClose = await tv.evaluate(() => document.activeElement?.hasAttribute("data-act-sieg-close") === true);
    await tv.keyboard.press("ArrowLeft");
    const fokusNochmal = await tv.evaluate(() => document.activeElement?.hasAttribute("data-act-sieg-nochmal") === true);
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(300);
    const klein = await tv.evaluate(() => ({
      w: document.documentElement.scrollWidth,
      h: document.documentElement.scrollHeight,
      teams: document.querySelectorAll("[data-act-sieg-team]").length,
    }));
    await tv.setViewportSize({ width: 1920, height: 1080 });
    check(
      "Schlussbühne mit drei Teams: alle drei Teams mit Punktestand (Gewinner Team A), Mehr-Team-Ansicht, Schrift ≥ 28 px, kein Scrollen bei 1280×720, Fernbedienung: Fokus auf „Nochmal“, Pfeile wechseln zu „Lobby schließen“.",
      siegOrt.teams.length === 3 &&
        siegOrt.teams.some((t) => /Die Maler/.test(t)) &&
        siegOrt.scores.join(",") === `${ZIEL},0,0` &&
        siegOrt.winner.includes("Team A") &&
        siegOrt.mehr &&
        siegOrt.kleinsteName >= 28 &&
        siegOrt.aktiv &&
        fokusClose &&
        fokusNochmal &&
        klein.teams === 3 &&
        klein.w <= 1280 &&
        klein.h <= 720,
      { ...siegOrt, fokusClose, fokusNochmal, klein },
    );

    check(
      "Wenn ich in der Activity-Lobby am TV mit der Fernbedienung ein Team anlege, umbenenne, lösche und Personen zuweise, und ich am Handy zwischen drei Teams wähle, dann startet die Partie mit drei Teams, und Punktestand, Zielvorschau und Schlussbühne zeigen alle drei Teams.",
      failures.length === 0,
      { failed: failures.map((f) => f.sentence.slice(0, 90)) },
    );

    await tv.screenshot({ path: path.join(OUT, "08-sieg-drei-teams.png") }).catch(() => {});
    await schliesse(tv, code);
    offen = null;
  } catch (error) {
    check("Activity Teams: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 800));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const c of ctxs) await c.close().catch(() => {});
    await ctxTv?.close().catch(() => {});
  }
  check("Activity Teams: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Activity Teams: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 800));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-team-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
