#!/usr/bin/env node
/**
 * Activity komplett durchgespielt (Runde 17): TV plus zwei Handys, Beitritt
 * als Bewohner (Nico, angemeldet) und als Gast (Clara, ohne Anmeldung),
 * Runde starten, Begriff anzeigen, richtige Wertung mit Punkten, Runde
 * beenden, Lobby schließen und zurück zur TV-Startseite (/tv).
 *
 * Szene: „Wenn ich mit dem TV und zwei Handys (Bewohner und Gast) eine
 * Activity-Runde starte, einen Begriff zeige, die Wertung mit Punkten
 * bestätige, die Runde beende und zur TV-Startseite zurückgehe, dann läuft
 * jeder Schritt ohne Fehler, nichts überlappt sich und nichts scrollt.“
 *
 * Aufruf: node scripts/activity-durchlauf-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-durchlauf");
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

// TV-Messung: sichtbare Textblöcke und Ziele überlappen sich nicht, nichts
// läuft aus dem Bild, nichts scrollt, die Aktionsleiste liegt nicht über Text.
const MESSEN_TV = () => {
  const W = innerWidth;
  const H = innerHeight;
  const brett = document.querySelector("[data-act-brett]");
  const root = brett || document.querySelector("[data-act-stage]") || document.querySelector("[data-tvka-root]");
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
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
  };
  const ueber = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
  if (!root) return { wurzel: false, innen: `${W}x${H}`, scrollW: 0, scrollH: 0, bloecke: 0, treffer: [], ausserhalb: [], leisteUeber: [], textZuKlein: [], zieleZuKlein: [] };
  const texte = [];
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest("script,style,noscript,template,[aria-hidden='true'],.act-stage__bar") || !vis(el)) continue;
    if (getComputedStyle(el).textOverflow === "ellipsis") continue;
    texte.push({ el, txt, ...rect(el), fs: parseFloat(getComputedStyle(el).fontSize) });
  }
  const treffer = [];
  for (let i = 0; i < texte.length; i += 1) {
    for (let j = i + 1; j < texte.length; j += 1) {
      const x = texte[i];
      const y = texte[j];
      if (x.el === y.el || x.el.contains(y.el) || y.el.contains(x.el)) continue;
      if (ueber(x, y)) treffer.push({ a: x.txt.slice(0, 22), b: y.txt.slice(0, 22) });
    }
  }
  const ausserhalb = texte.filter((t) => t.l < -1 || t.t < -1 || t.r > W + 1 || t.b > H + 1).map((t) => ({ text: t.txt.slice(0, 24), l: t.l, t: t.t, r: t.r, b: t.b }));
  const leiste = root.querySelector(".act-stage__bar, .act-brett__kopf");
  const leisteUeber = leiste && vis(leiste) ? texte.filter((t) => !t.el.closest(".act-stage__bar, .act-brett__kopf") && ueber(t, rect(leiste))).map((t) => t.txt.slice(0, 24)) : [];
  const textZuKlein = texte.filter((t) => t.fs < 27.5).map((t) => ({ text: t.txt.slice(0, 24), fs: +t.fs.toFixed(1) })).slice(0, 10);
  const zieleZuKlein = [];
  for (const el of root.querySelectorAll("a[href], button")) {
    if (!vis(el) || el.closest(".act-stage__bar")) continue;
    const r = rect(el);
    if (r.r < 0 || r.b < 0 || r.l > W || r.t > H) continue;
    if (r.r - r.l < 55.5 || r.b - r.t < 55.5) zieleZuKlein.push({ ziel: (el.textContent || el.getAttribute("aria-label") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 22), w: r.r - r.l, h: r.b - r.t });
  }
  return {
    innen: `${W}x${H}`,
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    bloecke: texte.length,
    treffer: treffer.slice(0, 8),
    trefferN: treffer.length,
    ausserhalb: ausserhalb.slice(0, 6),
    leisteUeber,
    textZuKlein,
    zieleZuKlein: zieleZuKlein.slice(0, 6),
    wurzel: true,
  };
};

let kit = null;
let browser = null;
let offeneRunde = null;
const schliesseRunde = (tv, code) =>
  tv
    .evaluate(async (c) => {
      const res = await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "close" }),
        cache: "no-store",
      });
      const d = await res.json().catch(() => null);
      return Boolean(res.ok && d?.ok);
    }, code)
    .catch(() => false);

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
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 120)}`));
  let ctxTv = null;
  let ctxA = null;
  let ctxB = null;
  try {
    ctxTv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");
    const mach = async (storage, gast) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...(storage ? { storageState: storage } : {}), reducedMotion: "reduce", locale: "de-DE" });
      await c.addInitScript((n) => {
        try {
          window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
          if (n) window.localStorage.setItem("hausboard_guest_name", n);
        } catch {}
      }, gast ?? "");
      return c;
    };
    ctxA = await mach(AUTH_STATE, "");
    ctxB = await mach(null, "Clara");
    const a = await ctxA.newPage();
    const b = await ctxB.newPage();
    watch(a, "Handy Bewohner");
    watch(b, "Handy Gast");

    // 1. TV-Start und neue Lobby
    await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
    await schlaf(600);
    const menuDa = await tv.locator("[data-act-menu='neu']").count();
    if (menuDa) {
      await tv.locator("[data-act-menu='neu']").focus();
      await tv.keyboard.press("Enter");
    }
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(400);
    const code = await tv.evaluate(() => (document.querySelector("[data-act-lobby-code-value]")?.textContent || document.querySelector("[data-act-tv-code]")?.textContent || "").trim());
    offeneRunde = { tv, code };
    check("Wenn der TV Activity öffnet und „Neue Partie“ wählt, dann steht die Lobby mit 4-stelligem Code.", /^\d{4}$/.test(code), { code, menuDa });

    // 2. Bewohner tritt bei (angemeldet)
    await a.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await a.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await a.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const waehle = async (phone, figur, farbe) => {
      await phone.locator(`[data-act-figur-option="${figur}"]`).click();
      await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
      await phone.locator("[data-act-figur-fertig]").click();
      await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
    };
    await waehle(a, "feder", "messing");
    check("Wenn der Bewohner den Code am Handy eingibt und Figur sowie Farbe wählt, dann ist er in der Activity-Lobby bereit.", true, { pfad: new URL(a.url()).pathname });

    // 3. Gast tritt bei (ohne Anmeldung, Name Clara)
    await b.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    const endeB = Date.now() + 20000;
    while (Date.now() < endeB && !b.url().includes("/activity/")) {
      if (await b.locator("[data-verbinden-name-input]").isVisible().catch(() => false)) {
        await b.locator("[data-verbinden-name-input]").fill("Clara");
        await b.locator("[data-verbinden-name-submit]").click();
      }
      await schlaf(200);
    }
    await b.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await waehle(b, "laterne", "moos");
    await tv.waitForFunction(
      (c) => {
        const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
        return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
      },
      code,
      { timeout: 20000 },
    );
    const namen = await tv.locator(`[data-act-lobby-code="${code}"] [data-act-player]`).allInnerTexts();
    check("Wenn der Gast ohne Anmeldung beitritt und Figur sowie Farbe wählt, dann zeigt der TV beide Spieler bereit (Bewohner und Gast).", namen.length === 2 && namen.join(" ").includes("Clara"), { namen });

    // 4. Klassik-Modus, offene Runden aus, Runde starten
    await tv.locator("[data-act-mode='klassik']").click();
    await tv.waitForFunction(() => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik", null, { timeout: 10000 });
    if ((await tv.locator("[data-act-offen]").getAttribute("aria-pressed")) === "true") {
      await tv.locator("[data-act-offen]").click();
    }
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
    await a.locator("[data-act-risiko]").first().waitFor({ state: "visible", timeout: 15000 });
    // Foto-Nachstellung 6: Rundenansicht am TV (1280×720 und 1920×1080)
    const tvBild = [];
    for (const [w, h] of [[1280, 720], [1920, 1080]]) {
      await tv.setViewportSize({ width: w, height: h });
      await schlaf(350);
      const m = await tv.evaluate(MESSEN_TV);
      tvBild.push({ ...m, phase: "spiel" });
      await tv.screenshot({ path: path.join(OUT, `activity-runde-${w}x${h}.png`) }).catch(() => {});
    }
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await schlaf(300);
    check(
      "Wenn die Activity-Runde am TV läuft, dann liegt in der Rundenansicht (1280×720 und 1920×1080) nichts übereinander, nichts außerhalb des Bildes, die Leiste nicht über Inhalt und nichts scrollt.",
      tvBild.every((m) => m.wurzel && m.bloecke > 8 && m.trefferN === 0 && m.ausserhalb.length === 0 && m.leisteUeber.length === 0 && m.textZuKlein.length === 0 && m.zieleZuKlein.length === 0 && m.scrollW <= parseInt(m.innen) && m.scrollH <= parseInt(m.innen.split("x")[1])),
      { tvBild },
    );

    // 5. Begriff zeigen
    const stufe = (await a.locator("[data-act-risiko]").first().getAttribute("data-act-risiko")) || "2";
    await a.locator(`[data-act-risiko="${stufe}"]`).click();
    await a.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 12000 });
    await a.locator("[data-act-term-zeigen]").click();
    await a.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
    const begriff = ((await a.locator("[data-act-term]").innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
    const tvBegriff = await tv.evaluate(() => document.querySelector("[data-act-tv-category], [data-act-tv-phase='spiel']") !== null);
    check("Wenn der aktive Spieler „Begriff zeigen“ drückt, dann steht am Handy ein Begriff und der TV zeigt die Spielansicht.", begriff.length >= 2 && tvBegriff, { stufe, begriff: begriff.slice(0, 40) });

    // 6. Wertung richtig → Punkte (Zustand über die Activity-API gelesen)
    const holeSpiel = () =>
      tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
    const punkteStand = async () => ((await holeSpiel())?.players ?? []).map((p) => ({ name: p.name, punkte: p.punkte }));
    const punkteVorher = await punkteStand();
    await a.locator("[data-act-fertig]").click();
    await tv.waitForSelector("[data-act-tv-step='wertung'] [data-act-tv-answer='richtig']", { timeout: 12000 });
    await tv.locator("[data-act-tv-answer='richtig']").click();
    let punkteNachher = [];
    const endePunkte = Date.now() + 12000;
    while (Date.now() < endePunkte) {
      punkteNachher = await punkteStand();
      if (punkteNachher.some((p, i) => p.punkte > (punkteVorher[i]?.punkte ?? 0))) break;
      await schlaf(200);
    }
    check(
      "Wenn der TV die Wertung mit „Richtig“ bestätigt, dann steigt der Punktestand.",
      punkteNachher.some((p, i) => p.punkte > (punkteVorher[i]?.punkte ?? 0)),
      { punkteVorher, punkteNachher, stufe },
    );

    // 7. Runde beenden → Endstand
    await (await tv.locator("[data-act-brett] [data-act-stage-action='end']").count()
      ? tv.locator("[data-act-brett] [data-act-stage-action='end']").first()
      : tv.locator("[data-act-stage] [data-act-stage-action='end']").first()
    ).click();
    await tv.waitForFunction(() => !!document.querySelector("[data-act-brett-sieg], [data-act-tv-phase='ergebnis'], .act-tv--ergebnis"), null, { timeout: 15000 });
    await schlaf(500);
    const tvEnde = await tv.evaluate(() => ({
      sieg: !!document.querySelector("[data-act-brett-sieg]"),
      phase: document.querySelector("[data-act-stage]")?.getAttribute("data-act-stage"),
      text: (document.querySelector(".act-stage")?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120),
    }));
    await tv.screenshot({ path: path.join(OUT, "activity-runde-ende-1920x1080.png") }).catch(() => {});
    check("Wenn ich die Runde am TV beende, dann steht der Endstand (Sieg oder Ergebnis) ohne Fehler.", tvEnde.sieg || tvEnde.phase === "ergebnis" || tvEnde.text.length > 0, tvEnde);

    // 8. Lobby schließen → Hauptmenü
    const schliessen = (await tv.locator("[data-act-sieg-close]").count())
      ? tv.locator("[data-act-sieg-close]").first()
      : (await tv.locator("[data-act-brett] [data-act-stage-action='close']").count())
        ? tv.locator("[data-act-brett] [data-act-stage-action='close']").first()
        : (await tv.locator("[data-act-stage] [data-act-stage-action='close']").count())
          ? tv.locator("[data-act-stage] [data-act-stage-action='close']").first()
          : null;
    if (schliessen) {
      await schliessen.click();
    } else {
      await schliesseRunde(tv, code);
    }
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 15000 });
    await schlaf(400);
    const menue = await tv.evaluate(MESSEN_TV);
    check(
      "Wenn die Lobby geschlossen ist, dann steht das Activity-Menü am TV ohne Überlappung, ohne Scrollen und mit „Neue Partie“.",
      menue.treffer.length === 0 && menue.ausserhalb.length === 0 && menue.scrollW <= parseInt(menue.innen) && menue.scrollH <= parseInt(menue.innen.split("x")[1]) && (await tv.locator("[data-act-menu='neu']").count()) === 1,
      menue,
    );

    // 9. Zurück zur TV-Startseite
    await tv.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-tvh-root]", { timeout: 20000 });
    await schlaf(400);
    await tv.screenshot({ path: path.join(OUT, "activity-zurueck-tv-start-1920x1080.png") }).catch(() => {});
    const start = await tv.evaluate(() => ({
      pfad: location.pathname,
      ansicht: document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view"),
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
    }));
    offeneRunde = null;
    check("Wenn ich vom Activity-Menü zur TV-Startseite zurückgehe, dann steht /tv auf der ersten Folie „Wer hat was“ ohne Scrollen.", start.pfad === "/tv" && start.ansicht === "wer-was" && start.scrollW <= 1920 && start.scrollH <= 1080, start);
  } catch (error) {
    if (offeneRunde) await schliesseRunde(offeneRunde.tv, offeneRunde.code);
    check("Activity mit TV, Bewohner und Gast durchspielen: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 700));
  } finally {
    await ctxA?.close().catch(() => {});
    await ctxB?.close().catch(() => {});
    await ctxTv?.close().catch(() => {});
  }
  check("Activity-Durchlauf: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
  fs.writeFileSync(path.join("tmp", "activity-durchlauf-check.json"), JSON.stringify({ results, failures }, null, 2));
} catch (error) {
  check("Activity mit TV, Bewohner und Gast durchspielen: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
