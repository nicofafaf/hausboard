#!/usr/bin/env node
/**
 * TV-Spielübergänge: Vom Spielemenü in ein Spiel, ein Spiel beenden und das
 * nächste öffnen. Geprüft wird: dunkler Zwischenschritt mit Messingstrich und
 * Spielnamen, volle Abdeckung ohne Flackern, Dauer 300–500 ms, danach die
 * nächste Seite; prefers-reduced-motion ohne Bewegung, nur Ausblenden.
 * Legt Screenshots und Messwerte unter screenshots/tv-spieluebergang ab.
 *
 * Aufruf ohne BASE: eigenes Prüf-Tool baut Datenbank, Server und TV-Zustand.
 * Mit BASE und TV_STATE: nutzt den laufenden Server.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join(process.cwd(), "screenshots", "tv-spieluebergang");
const report = { generatedAt: new Date().toISOString(), base: "", breiten: [], ok: true, failures: [] };

const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 600));
};

let base = process.env.BASE ?? "";
let statePath = process.env.TV_STATE ?? "";
let cleanup = async () => {};
if (!base || !statePath || !fs.existsSync(statePath)) {
  const kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv" } });
  base = kit.base;
  statePath = kit.states.TV_STATE;
  cleanup = kit.cleanup;
}
report.base = base;

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const messeUebergang = () => {
  const el = document.querySelector("[data-tv-uebergang]");
  if (!el) return { missing: true };
  const cs = getComputedStyle(el);
  const name = el.querySelector("[data-tv-uebergang-titel]");
  const kicker = el.querySelector(".tvue__kicker");
  const linien = [...el.querySelectorAll(".tvue__linie")];
  const ncs = name ? getComputedStyle(name) : null;
  const kcs = kicker ? getComputedStyle(kicker) : null;
  const r = el.getBoundingClientRect();
  const nr = name ? name.getBoundingClientRect() : null;
  return {
    phase: el.getAttribute("data-tv-uebergang"),
    name: (name?.textContent ?? "").trim(),
    opacity: Number(cs.opacity),
    visibility: cs.visibility,
    background: cs.backgroundColor,
    zIndex: Number(cs.zIndex),
    rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    viewport: { w: innerWidth, h: innerHeight },
    nameSize: ncs ? parseFloat(ncs.fontSize) : 0,
    nameColor: ncs?.color ?? "",
    nameTransform: ncs?.transform ?? "",
    nameTransition: ncs ? `${ncs.transitionProperty} ${ncs.transitionDuration}` : "",
    kickerSize: kcs ? parseFloat(kcs.fontSize) : 0,
    kickerColor: kcs?.color ?? "",
    lineColor: linien[0] ? getComputedStyle(linien[0]).backgroundColor : "",
    lineTransform: linien[0] ? getComputedStyle(linien[0]).transform : "",
    lineTransition: linien[0] ? `${getComputedStyle(linien[0]).transitionProperty} ${getComputedStyle(linien[0]).transitionDuration}` : "",
    rootTransition: `${cs.transitionProperty} ${cs.transitionDuration}`,
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    nameRect: nr ? { w: Math.round(nr.width), h: Math.round(nr.height), x: Math.round(nr.x), y: Math.round(nr.y) } : null,
  };
};

function farbe(rgb) {
  const m = rgb.match(/[\d.]+/g);
  return m ? m.slice(0, 3).map(Number) : [];
}
function kontrast(a, b) {
  const lum = (c) => {
    const f = (v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const la = lum(a);
  const lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

async function waehleSpiel(page, slug) {
  for (let i = 0; i < 8; i += 1) {
    const cur = await page.locator(".tvs__card.is-active").getAttribute("data-tvs-card").catch(() => null);
    if (cur === slug) break;
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(180);
  }
  // Gleiten der Karte abwarten, damit der Klick auf ruhiger Karte landet.
  await page.waitForTimeout(420);
  await page.locator(`[data-tvs-card="${slug}"].is-active`).click();
}

async function uebergangMessen(page, klick, zielPfad, name, opts = {}) {
  // Zeitachse und Messbild im Browser selbst aufnehmen. So stören weder
  // Screenshot-Pausen noch ein langsamer Prüfrahmen die Messung.
  await page.evaluate((fnSrc) => {
    const messe = (0, eval)(`(${fnSrc})`);
    window.__tvueT = { click: 0, show: 0, out: 0, idle: 0 };
    window.__tvueSnap = null;
    window.__tvueCovered = false;
    window.__tvueLastActive = null;
    if (!window.__tvueObs) {
      document.addEventListener(
        "click",
        () => {
          if (window.__tvueT && !window.__tvueT.click) window.__tvueT.click = performance.now();
        },
        true,
      );
      window.__tvueObs = true;
    }
    const el = document.querySelector("[data-tv-uebergang]");
    if (el) {
      const rec = () => {
        const phase = el.getAttribute("data-tv-uebergang");
        if (phase in window.__tvueT && !window.__tvueT[phase]) window.__tvueT[phase] = performance.now();
      };
      new MutationObserver(rec).observe(el, { attributes: true, attributeFilter: ["data-tv-uebergang"] });
    }
    const tick = () => {
      const cur = document.querySelector("[data-tv-uebergang]");
      if (cur && window.__tvueT && window.__tvueT.click) {
        const phase = cur.getAttribute("data-tv-uebergang");
        const opacity = Number(getComputedStyle(cur).opacity);
        if (phase in window.__tvueT && !window.__tvueT[phase]) window.__tvueT[phase] = performance.now();
        if (phase === "show" || phase === "out") {
          window.__tvueLastActive = { phase, opacity };
        }
        // Auch der erste Bildpunkt des Ausblendens zählt: startet es mit
        // Deckkraft 1, war der Zwischenschritt vollständig sichtbar.
        if ((phase === "show" || phase === "out") && opacity >= 0.9) {
          window.__tvueCovered = true;
          if (!window.__tvueSnap) window.__tvueSnap = messe();
        }
      }
      if (window.__tvueT && !window.__tvueT.idle) requestAnimationFrame(tick);
    };
    if (el) requestAnimationFrame(tick);
  }, messeUebergang.toString());
  await klick();
  await page.waitForSelector('[data-tv-uebergang="show"]', { timeout: 3000 });
  if (opts.reduziert) await page.waitForTimeout(20);
  if (opts.screenshot) {
    // Bild des Zwischenschritts für die Sichtprüfung; die Messung läuft im Browser weiter.
    await page.screenshot({ path: opts.screenshot }).catch(() => {});
  }
  await page.waitForURL((u) => u.pathname === zielPfad, { timeout: 10000 });
  await page.waitForSelector('[data-tv-uebergang="idle"]', { state: "attached", timeout: 4000 });
  const daten = await page.evaluate(() => ({
    t: window.__tvueT ?? null,
    snap: window.__tvueSnap ?? null,
    covered: window.__tvueCovered === true,
    lastActive: window.__tvueLastActive ?? null,
  }));
  const t = daten.t;
  const m = daten.snap ?? (await page.evaluate(messeUebergang));
  const dauer = t && t.click && t.idle ? Math.round(t.idle - t.click) : -1;
  const sichtbar = await page.evaluate(() => {
    const main = document.querySelector("main");
    const text = (document.body.innerText ?? "").trim();
    return { main: !!main, textLaenge: text.length, fehler: /application error|unhandled|500/i.test(text), scrollW: document.documentElement.scrollWidth, innerW: innerWidth };
  });
  return {
    zielPfad,
    erwarteterName: name,
    m,
    vorUrl: daten.lastActive ?? { phase: "unbekannt", opacity: 0 },
    covered: daten.covered,
    dauer,
    zeitachse: t,
    sichtbar,
    ok: true,
  };
}

function pruefeUebergang(key, r, erwartet, opts = {}) {
  const m = r.m;
  const fehler = [];
  if (m.missing) fehler.push("Zwischenschritt fehlt");
  else {
    if (m.name !== erwartet) fehler.push(`Name ${m.name} statt ${erwartet}`);
    if (m.background !== "rgb(11, 13, 16)") fehler.push(`Hintergrund ${m.background}`);
    if (m.opacity < 0.85) fehler.push(`Deckkraft ${m.opacity}`);
    if (m.rect.w !== m.viewport.w || m.rect.h !== m.viewport.h) fehler.push("nicht bildschirmfüllend");
    if (m.zIndex < 1000) fehler.push(`z-index ${m.zIndex}`);
    if (m.nameSize < 28) fehler.push(`Name ${m.nameSize}px`);
    if (m.kickerSize < 28) fehler.push(`Kicker ${m.kickerSize}px`);
    if (kontrast(farbe(m.nameColor), [11, 13, 16]) < 4.5) fehler.push("Kontrast Name");
    if (m.lineColor !== "rgb(201, 162, 39)") fehler.push(`Messingstrich ${m.lineColor}`);
    if (m.docScrollW > m.viewport.w + 1) fehler.push("waagerechter Überlauf");
    if (m.nameRect && (m.nameRect.x < 0 || m.nameRect.y < 0 || m.nameRect.x + m.nameRect.w > m.viewport.w || m.nameRect.y + m.nameRect.h > m.viewport.h)) fehler.push("Name abgeschnitten");
  }
  if (!r.covered) fehler.push("Zwischenschritt nie mit Deckkraft >= 0,9 gesehen");
  if (r.vorUrl.phase !== "show" && r.vorUrl.phase !== "out") fehler.push(`vor Navigation ${r.vorUrl.phase}`);
  if (r.vorUrl.opacity < 0.8) fehler.push(`vor Navigation Deckkraft ${r.vorUrl.opacity}`);
  if (r.sichtbar.fehler || r.sichtbar.textLaenge < 5) fehler.push("Zielseite leer oder Fehler");
  if (r.dauer < 300 || r.dauer > 560) fehler.push(`Dauer ${r.dauer} ms außerhalb 300–500 ms`);
  if (opts.reduziert) {
    if (m.nameTransform !== "none") fehler.push(`reduziert: Name bewegt (${m.nameTransform})`);
    if (m.lineTransform !== "matrix(1, 0, 0, 1, 0, 0)" && m.lineTransform !== "none") fehler.push(`reduziert: Strich skaliert (${m.lineTransform})`);
    if (!/^none 0s|opacity/.test(m.rootTransition) && !m.rootTransition.includes("opacity")) fehler.push(`reduziert: Übergang ${m.rootTransition}`);
    if (m.nameTransition && !m.nameTransition.endsWith(" 0s")) fehler.push(`reduziert: Name-Übergang ${m.nameTransition}`);
    if (m.lineTransition && !m.lineTransition.endsWith(" 0s")) fehler.push(`reduziert: Strich-Übergang ${m.lineTransition}`);
  }
  if (fehler.length > 0) {
    r.ok = false;
    fail(key, { fehler, messung: m, dauer: r.dauer, vorUrl: r.vorUrl, nachNav: r.nachNav });
  }
  return fehler;
}

fs.mkdirSync(OUT, { recursive: true });
try {
  for (const [breite, hoehe] of [
    [1920, 1080],
    [1280, 720],
  ]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, uebergaenge: [], reduziert: null };
    const ctx = await browser.newContext({
      viewport: { width: breite, height: hoehe },
      storageState: statePath,
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    await page.goto(`${base}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvka-root]", { timeout: 30000 });
    await page
      .waitForFunction(
        () => [...document.querySelectorAll("[data-tvs-card] img")].every((img) => img.complete && img.naturalWidth > 0),
        null,
        { timeout: 20000 },
      )
      .catch(() => {});
    await page.waitForTimeout(400);

    // 1. Vom Spielemenü ins Spiel Schwarzmarkt.
    const r1 = await uebergangMessen(
      page,
      () => waehleSpiel(page, "schwarzmarkt"),
      "/tv/schwarzmarkt",
      "Schwarzmarkt",
      { screenshot: path.join(OUT, `uebergang-${breite}-menue-zu-schwarzmarkt.png`) },
    );
    r1.fehler = pruefeUebergang(`${breite}-menue-schwarzmarkt`, r1, "Schwarzmarkt");
    if (r1.fehler.length > 0) eintrag.ok = false;
    await page.waitForSelector('[data-sm-status="LOBBY"]', { timeout: 30000 });
    eintrag.uebergaenge.push(r1);

    // 2. Spiel beenden (Lobby schließen) → TV-Spiele → nächstes Spiel (Kopfgeld).
    await page.locator("[data-sm-close]").click();
    await page.waitForSelector("[data-sm-ende]", { timeout: 15000 });
    await page.waitForTimeout(150);
    const r2 = await uebergangMessen(
      page,
      () => page.locator('[data-sm-ende] a[href="/tv/spiele"]').click(),
      "/tv/spiele",
      "Spiele",
    );
    r2.fehler = pruefeUebergang(`${breite}-ende-zu-spiele`, r2, "Spiele");
    if (r2.fehler.length > 0) eintrag.ok = false;
    await page.waitForSelector("[data-tvka-root]", { timeout: 30000 });
    await page.waitForTimeout(350);
    eintrag.uebergaenge.push(r2);

    const r3 = await uebergangMessen(
      page,
      () => waehleSpiel(page, "kopfgeld"),
      "/tv/kopfgeld",
      "Kopfgeld",
    );
    r3.fehler = pruefeUebergang(`${breite}-spiele-zu-kopfgeld`, r3, "Kopfgeld");
    if (r3.fehler.length > 0) eintrag.ok = false;
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, `ziel-${breite}-kopfgeld.png`) });
    eintrag.uebergaenge.push(r3);
    if (pageErrors.length > 0) {
      eintrag.ok = false;
      fail(`${breite}-pageerror`, pageErrors.slice(0, 3));
    }
    await ctx.close();

    // 3. prefers-reduced-motion: kein Gleiten, kein Skalieren, nur Ausblenden.
    const rmCtx = await browser.newContext({
      viewport: { width: breite, height: hoehe },
      storageState: statePath,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const rmPage = await rmCtx.newPage();
    const rmErrors = [];
    rmPage.on("pageerror", (e) => rmErrors.push(String(e)));
    await rmPage.goto(`${base}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await rmPage.waitForSelector("[data-tvka-root]", { timeout: 30000 });
    await rmPage.waitForTimeout(400);
    const rmName = "Kopfgeld";
    const rr = await uebergangMessen(
      rmPage,
      () => waehleSpiel(rmPage, "kopfgeld"),
      "/tv/kopfgeld",
      rmName,
      { reduziert: true, screenshot: path.join(OUT, `uebergang-${breite}-reduziert.png`) },
    );
    rr.fehler = pruefeUebergang(`${breite}-reduziert`, rr, rmName, { reduziert: true });
    if (rr.fehler.length > 0) eintrag.ok = false;
    if (rmErrors.length > 0) {
      eintrag.ok = false;
      fail(`${breite}-reduziert-pageerror`, rmErrors.slice(0, 3));
    }
    eintrag.reduziert = rr;
    await rmCtx.close();
    await browser.close();

    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      eintrag.uebergaenge.map((u) => `${u.m.name}:${u.dauer}ms`).join(" · "),
      `reduziert:${eintrag.reduziert.m.name}:${eintrag.reduziert.dauer}ms`,
    );
  }
} catch (error) {
  fail("browser", String(error?.stack ?? error));
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
await cleanup().catch(() => {});
if (!report.ok) process.exit(1);
