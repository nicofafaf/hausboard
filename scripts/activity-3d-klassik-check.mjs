#!/usr/bin/env node
/**
 * Activity am TV im 3D-Modus, Klassik-Runde: eine volle Runde (Risiko,
 * Karte, Wertung, Sieg) mit echtem WebGL (SwiftShader) bei 1920×1080
 * und 1280×720.
 *
 * Szene: „Wenn ich am TV eine Klassik-Runde im 3D-Modus spiele, und ich in
 * jeder Phase die Bühne und den Text messe, dann rendert die 3D-Szene
 * wirklich (data-act-brett-ansicht="3d", Draw Calls > 0, kein
 * WebGL-Kontextverlust, kein Rückfall auf 2D), Text ist mindestens 28 px,
 * Ziele mindestens 56 px, nichts liegt unter der TV-Leiste, nichts überdeckt
 * sich, nichts scrollt, und die Runde läuft bis zum Sieg ohne Seitenfehler.“
 *
 * Aufbau: Chromium mit --use-gl=angle --use-angle=swiftshader
 * --enable-unsafe-swiftshader (Software-WebGL 2.0), TV ohne reduzierte
 * Bewegung – nur so wählt die Bühne die 3D-Szene. Zwei Handys: Nico
 * (angemeldet) und Gast Lukas. Test-Seams HAUSBOARD_TEST_START_FELD=Lukas=28
 * (Index 28: Runde 1 Nico wählt Risiko 4 → Index 4 Doppel-Karte, Runde 2
 * Lukas wählt Risiko 4 → 28 + 4 = 32, Deckel Ziel 31 → Sieg). Im Klassik
 * gibt es keinen Würfel; die erste Phase ist die Risiko-Wahl. „Offene Runden“
 * ist aus, damit die Runde ohne Buzzer geradeaus läuft. Der Startfeld-Eintrag
 * gilt nur für Gast Lukas; handy-rand, familien-runde-check (Oma) und
 * activity-handy-check (Clara) bleiben unberührt.
 *
 * Aufruf: node scripts/activity-3d-klassik-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-3d-klassik");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });
if (!process.env.BASE && !process.env.HAUSBOARD_TEST_START_FELD) process.env.HAUSBOARD_TEST_START_FELD = "Lukas=28";
const GROESSEN = [
  [1920, 1080],
  [1280, 720],
];
const SWIFTSHADER = [
  "--no-sandbox",
  "--disable-dev-shm-usage",
  "--use-gl=angle",
  "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader",
  "--ignore-gpu-blocklist",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
];

const results = [];
const failures = [];
const pageerrors = [];
const phasen = {};
const schluessel = new Set();
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
}
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

/** TV-Messung: Schrift ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen. */
const MESSEN_TV = () => {
  const W = innerWidth;
  const H = innerHeight;
  const AUS = ".tvbar";
  const barOben = (() => {
    const b = document.querySelector(AUS);
    if (!b) return false;
    const cs = getComputedStyle(b);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.1) return false;
    const r = b.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return false;
    const el = document.elementFromPoint(Math.min(W - 4, Math.max(4, r.left + r.width / 2)), r.top + Math.min(12, r.height / 2));
    return Boolean(el && (el === b || b.contains(el) || el.contains(b)));
  })();
  const vis = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const clipOf = (el) => {
    let c = { l: 0, t: 0, r: W, b: H };
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(hidden|clip|auto|scroll)/.test(`${cs.overflowX} ${cs.overflowY}`)) {
        const b = n.getBoundingClientRect();
        c = { l: Math.max(c.l, b.left), t: Math.max(c.t, b.top), r: Math.min(c.r, b.right), b: Math.min(c.b, b.bottom) };
      }
    }
    return c;
  };
  const sicht = (r, c) => {
    const l = Math.max(r.left, c.l);
    const t = Math.max(r.top, c.t);
    const rr = Math.min(r.right, c.r);
    const bb = Math.min(r.bottom, c.b);
    return rr - l >= 1 && bb - t >= 1 ? { l, t, r: rr, b: bb } : null;
  };
  const zuKlein = [];
  const unterLeiste = [];
  let texte = 0;
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest(`script,style,noscript,template,${AUS}`) || !vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const c = clipOf(el);
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].map((r) => sicht(r, c)).filter(Boolean);
    if (!rects.length) continue;
    texte += 1;
    if (fs < 27.5) zuKlein.push({ txt: txt.slice(0, 36), fs: +fs.toFixed(1), cls: String(el.className || el.tagName).slice(0, 48) });
    for (const s of rects) if (s.t < 75.5) unterLeiste.push({ txt: txt.slice(0, 24), t: Math.round(s.t), cls: String(el.className || el.tagName).slice(0, 32) });
  }
  const ziele = [];
  const zieleKlein = [];
  for (const el of document.querySelectorAll("a[href], button, [role='button'], input:not([type='hidden']), select, summary")) {
    if (el.closest(AUS) || !vis(el)) continue;
    const r = el.getBoundingClientRect();
    const s = sicht(r, clipOf(el));
    if (!s) continue;
    const e = {
      cls: String(el.className || el.tagName).slice(0, 44),
      txt: (el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30),
      w: Math.round(r.width),
      h: Math.round(r.height),
    };
    ziele.push({ ...e, s });
    if (r.width < 55.5 || r.height < 55.5) zieleKlein.push(e);
    if (s.t < 75.5) unterLeiste.push({ txt: `Ziel:${e.txt}`, t: Math.round(s.t), cls: e.cls });
  }
  const ueber = [];
  for (let i = 0; i < ziele.length; i++) {
    for (let j = i + 1; j < ziele.length; j++) {
      const a = ziele[i].s;
      const b = ziele[j].s;
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 4 && h > 4) ueber.push({ a: `${ziele[i].cls}:${ziele[i].txt}`, b: `${ziele[j].cls}:${ziele[j].txt}`, w: Math.round(w), h: Math.round(h) });
    }
  }
  if (!barOben) unterLeiste.length = 0;
  const de = document.documentElement;
  return {
    barOben,
    texte,
    ziele: ziele.length,
    textZuKlein: zuKlein.slice(0, 12),
    textZuKleinN: zuKlein.length,
    zieleZuKlein: zieleKlein.slice(0, 12),
    zieleZuKleinN: zieleKlein.length,
    unterLeiste: unterLeiste.slice(0, 8),
    unterLeisteN: unterLeiste.length,
    ueber: ueber.slice(0, 8),
    ueberN: ueber.length,
    scroll: { sw: de.scrollWidth, sh: de.scrollHeight, w: W, h: H },
  };
};

/** 3D-Bühne: Ansicht, Draw Calls, Dreiecke, Kontextverluste, WebGL-Renderer. */
const MESSEN_3D = () => {
  const b = document.querySelector("[data-act-brett-ansicht]");
  const c = document.createElement("canvas");
  const g = c.getContext("webgl2") || c.getContext("webgl");
  const d = g?.getExtension("WEBGL_debug_renderer_info");
  return {
    ansicht: b?.getAttribute("data-act-brett-ansicht") ?? "",
    szene: Boolean(document.querySelector("[data-act-brett-szene] canvas")),
    drawcalls: Number(b?.getAttribute("data-act-brett-drawcalls") || "0"),
    triangles: Number(b?.getAttribute("data-act-brett-triangles") || "0"),
    glVerluste: Number(window.__hbGlVerluste || 0),
    renderer: g ? (d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : null,
  };
};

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
  browser = await chromium.launch({ headless: true, args: SWIFTSHADER, env: launchEnv });
  const watch = (page, name) => {
    page.setDefaultTimeout(30000);
    page.on("pageerror", (e) => pageerrors.push(`${name}: pageerror ${String(e).slice(0, 160)}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/401|favicon/.test(m.text())) pageerrors.push(`${name}: console ${m.text().slice(0, 160)}`);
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

  for (const [w, h] of GROESSEN) {
    let ctxTv = null;
    let ctxA = null;
    let ctxB = null;
    try {
      ctxTv = await browser.newContext({ viewport: { width: w, height: h }, storageState: TV_STATE, locale: "de-DE" });
      // WebGL-Kontextverluste der 3D-Szene mitzählen (echter 3D-Betrieb).
      await ctxTv.addInitScript(() => {
        window.__hbGlVerluste = 0;
        window.addEventListener("webglcontextlost", () => { window.__hbGlVerluste += 1; }, true);
      });
      const tv = await ctxTv.newPage();
      watch(tv, `TV ${w}x${h}`);
      await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 30000 });
      await schlaf(800);
      if (await tv.locator("[data-act-menu='neu']").count()) {
        await tv.locator("[data-act-menu='neu']").focus();
        await tv.keyboard.press("Enter");
      }
      await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
      await schlaf(500);
      // Klassik-Modus, Offene Runden aus (gerader Ablauf ohne Buzzer).
      await tv.locator("[data-act-mode='klassik']").click();
      await tv.waitForFunction(() => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik", null, { timeout: 8000 });
      if ((await tv.locator("[data-act-offen]").getAttribute("aria-pressed")) === "true") await tv.locator("[data-act-offen]").click();
      await schlaf(300);
      const code = ((await tv.locator("[data-act-lobby-code-value]").first().textContent().catch(() => "")) || "").replace(/\D/g, "").slice(0, 4);
      const mach = async (storage, gast) => {
        const c = await browser.newContext({
          viewport: { width: 390, height: 844 },
          ...(storage ? { storageState: storage } : {}),
          reducedMotion: "reduce",
          deviceScaleFactor: 1,
          locale: "de-DE",
          isMobile: true,
          hasTouch: true,
        });
        await c.addInitScript((n) => {
          try {
            window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
            if (n) window.localStorage.setItem("hausboard_guest_name", n);
          } catch {}
        }, gast ?? "");
        return c;
      };
      ctxA = await mach(AUTH_STATE, "");
      ctxB = await mach(null, "Lukas");
      const a = await ctxA.newPage();
      const b = await ctxB.newPage();
      watch(a, `Handy Nico ${w}x${h}`);
      watch(b, `Handy Lukas ${w}x${h}`);
      await a.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded" });
      await a.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await a.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      await b.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded" });
      await warteBis(async () => {
        if (b.url().includes("/activity/")) return true;
        if (await sichtbar(b, "[data-verbinden-name-input]")) {
          await b.locator("[data-verbinden-name-input]").fill("Lukas");
          await b.locator("[data-verbinden-name-submit]").click();
        }
        return false;
      }, "Gast Lukas tritt bei");
      await b.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      const waehle = async (phone, figur, farbe) => {
        await phone.locator(`[data-act-figur-option="${figur}"]`).click();
        await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
        await phone.locator("[data-act-figur-fertig]").click();
        await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
      };
      await waehle(a, "feder", "messing");
      await waehle(b, "laterne", "moos");
      await tv.waitForFunction(
        (c) => {
          const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
          return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
        },
        code,
        { timeout: 15000 },
      );
      const modus = await tv.locator("[data-act-mode-anzeige]").getAttribute("data-act-mode-anzeige").catch(() => null);
      const start = await tv.evaluate(() => {
        const c = document.createElement("canvas");
        const g = c.getContext("webgl2") || c.getContext("webgl");
        const d = g?.getExtension("WEBGL_debug_renderer_info");
        return g ? (d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : null;
      });
      const offenAn = await tv.locator("[data-act-offen]").getAttribute("aria-pressed");
      check(
        `3D ${w}×${h}: Chromium rendert mit echtem WebGL (SwiftShader) – die Lobby öffnet mit Code ${code}, Modus Klassik (${modus}), Offene Runden aus, beide Handys bereit.`,
        /^[0-9]{4}$/.test(code) && modus === "klassik" && offenAn === "false" && /swiftshader/i.test(String(start)),
        { code, modus, offenAn, renderer: start },
      );

      await tv.locator("[data-act-lobby-start]").click();
      await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
      await tv.waitForSelector("[data-act-brett-board]", { timeout: 20000 });
      // Die 3D-Szene wird nachgeladen (dynamic import): warten, bis die Bühne
      // „3d“ meldet, der Szene-Canvas gemountet ist und die Kennzahlen stehen.
      await tv.waitForFunction(
        () => {
          const b = document.querySelector("[data-act-brett-ansicht]");
          return (
            b?.getAttribute("data-act-brett-ansicht") === "3d" &&
            Boolean(document.querySelector("[data-act-brett-szene] canvas")) &&
            Boolean(b.getAttribute("data-act-brett-drawcalls"))
          );
        },
        null,
        { timeout: 20000 },
      );

      // Messung je Phase (einmal je Größe und Schritt): TV-Text/Leiste/Ziele + 3D-Bühne.
      const ist = (phase) => {
        const key = `${w}x${h}|${phase}`;
        if (!schluessel.has(key)) {
          schluessel.add(key);
          return false;
        }
        return true;
      };
      const messe = async (phase) => {
        if (ist(phase)) return;
        const m = await tv.evaluate(MESSEN_TV);
        const d3 = await tv.evaluate(MESSEN_3D);
        phasen[`${w}x${h} ${phase}`] = { ...m, ...d3 };
        await tv.screenshot({ path: path.join(OUT, `activity-3d-klassik-${phase}-${w}x${h}.png`) }).catch(() => {});
        console.log(
          `  MESS 3D ${w}x${h} ${phase}: ansicht=${d3.ansicht} szene=${d3.szene} drawcalls=${d3.drawcalls} dreiecke=${d3.triangles} Text<28=${m.textZuKleinN} Ziele<56=${m.zieleZuKleinN} unterLeiste=${m.unterLeisteN} ueber=${m.ueberN} scroll=${m.scroll.sw > m.scroll.w || m.scroll.sh > m.scroll.h}`,
        );
      };
      const schritt = async () => {
        const s = await tv.evaluate(() => {
          const el = [...document.querySelectorAll("[data-act-tv-step]")].find((e) => e.getClientRects().length > 0);
          return el ? el.getAttribute("data-act-tv-step") : null;
        });
        if (!s) return null;
        return s === "laufen" || s === "feld" ? "zug" : s;
      };

      const siegEnde = Date.now() + 150000;
      let sieg = false;
      let zuege = 0;
      let letzter = "";
      let letzterWechsel = Date.now();
      let dreiDImmer = true;
      while (Date.now() < siegEnde) {
        if ((await tv.locator("[data-act-brett-sieg]").count()) > 0) {
          sieg = true;
          break;
        }
        const s = await schritt();
        if (s !== letzter) {
          letzter = s;
          letzterWechsel = Date.now();
        }
        if (Date.now() - letzterWechsel > 30000) break;
        if (s) {
          await messe(s);
          // Die Bühne muss in jedem Brett-Schritt die 3D-Szene zeigen (kein Rückfall auf 2D).
          if (s !== "sieg") {
            const ansicht = await tv.evaluate(() => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-ansicht") ?? "");
            if (ansicht !== "3d") dreiDImmer = false;
          }
        }
        // Jede Aktion erst, nachdem ihr Schritt in diesem Durchlauf gemessen
        // wurde: In Klassik folgt auf die Risiko-Wahl sofort die Karte, deshalb
        // würde ein Klick im selben Durchlauf die Karte überspringen.
        for (const ph of [a, b]) {
          if (s === "risiko") {
            // Klassik: Die Person am Zug wählt Risiko 4 (4 Punkte, 4 Schritte).
            const risiko = ph.locator("[data-act-risiko='4']");
            if ((await risiko.count()) && (await risiko.first().isVisible()) && !(await risiko.first().isDisabled())) {
              await risiko.first().click().catch(() => {});
              zuege += 1;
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
        // „Richtig“ erst, wenn die Wertung in diesem Durchlauf gemessen wurde –
        // sonst würde der Klick die Wertung überspringen, bevor sie gemessen ist.
        const antwort = tv.locator("[data-act-tv-answer='richtig']");
        if (s === "wertung" && (await antwort.count()) && (await antwort.first().isVisible()) && !(await antwort.first().isDisabled())) {
          await antwort.first().click().catch(() => {});
          await schlaf(300);
        }
        await schlaf(160);
      }
      if (sieg) {
        await schlaf(700);
        await messe("sieg");
      }
      const d3Ende = await tv.evaluate(MESSEN_3D).catch(() => null);
      check(
        `3D ${w}×${h}: Die volle Klassik-Runde läuft im 3D-Modus bis zum Sieg (Risiko, Karte, Wertung, Sieg) – die Bühne bleibt in jedem Brett-Schritt „3d“, kein WebGL-Kontextverlust, kein Rückfall auf 2D; am Ende steht das Sieg-Brett.`,
        sieg && dreiDImmer && Boolean(d3Ende) && d3Ende.glVerluste === 0 && zuege >= 2 && (await tv.locator("[data-act-brett-sieg]").count()) > 0,
        { sieg, dreiDImmer, zuege, schritte: [...schluessel].filter((k) => k.startsWith(`${w}x${h}|`)).map((k) => k.split("|")[1]), ende: d3Ende },
      );
      // Aufräumen: Runde schließen (derselbe Aufruf wie „Lobby schließen“ am TV).
      await tv
        .evaluate(async (c) => {
          await fetch("/api/lobby/control", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ code: c, action: "close" }),
            cache: "no-store",
          }).catch(() => {});
        }, code)
        .catch(() => {});
    } catch (error) {
      check(`3D ${w}×${h}: Die Runde im 3D-Modus läuft ohne Abbruch durch.`, false, String(error?.stack ?? error).slice(0, 700));
    } finally {
      await ctxA?.close().catch(() => {});
      await ctxB?.close().catch(() => {});
      await ctxTv?.close().catch(() => {});
    }
  }

  // Je gemessener Phase: 3D-Bühne rendert, Text ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen.
  for (const [key, p] of Object.entries(phasen)) {
    const istSieg = key.endsWith(" sieg");
    const basis =
      p.glVerluste === 0 &&
      p.textZuKleinN === 0 &&
      p.zieleZuKleinN === 0 &&
      p.unterLeisteN === 0 &&
      p.ueberN === 0 &&
      p.scroll.sw <= p.scroll.w + 1 &&
      p.scroll.sh <= p.scroll.h + 1;
    const szeneOk = p.ansicht === "3d" && p.szene && p.drawcalls > 0 && p.triangles > 0;
    check(
      istSieg
        ? `3D-Runde, ${key}: Sieg-Brett am TV (Bühne durch das Sieg-Brett ersetzt), Text ≥ 28 px, Ziele ≥ 56 px, nichts unter der TV-Leiste, nichts überdeckt sich, kein Scrollen.`
        : `3D-Runde, ${key}: 3D-Bühne rendert (ansicht=3d, Szene-Canvas, ${p.drawcalls} Draw Calls, ${p.triangles} Dreiecke), Text ≥ 28 px, Ziele ≥ 56 px, nichts unter der TV-Leiste, nichts überdeckt sich, kein Scrollen.`,
      basis && (istSieg ? p.ansicht === "" : szeneOk),
      {
        ansicht: p.ansicht,
        szene: p.szene,
        drawcalls: p.drawcalls,
        triangles: p.triangles,
        glVerluste: p.glVerluste,
        texte: p.texte,
        ziele: p.ziele,
        textZuKlein: p.textZuKlein,
        zieleZuKlein: p.zieleZuKlein,
        unterLeiste: p.unterLeiste,
        ueber: p.ueber,
        scroll: p.scroll,
      },
    );
  }
  // Beide Größen zusammen: Wurf, Zug, Karte, Wertung und Sieg sind gemessen.
  const phasenJe = (groesse) => new Set(Object.keys(phasen).filter((k) => k.startsWith(`${groesse} `)).map((k) => k.split(" ").slice(1).join(" ")));
  for (const [w, h] of GROESSEN) {
    const da = phasenJe(`${w}x${h}`);
    // In Klassik gibt es keinen Würfel und keinen eigenen Zug-Schritt: Auf die
    // Risiko-Wahl folgt sofort die Karte, die Figur zieht erst mit der Wertung.
    const fehlt = ["risiko", "karte", "wertung", "sieg"].filter((p) => !da.has(p));
    check(
      `3D ${w}×${h}: Risiko (Klassik statt Wurf), Karte, Wertung und Sieg sind am TV gemessen (3D-Bühne in jeder Phase; den Zug-Schritt gibt es in Klassik nicht, die Figur zieht mit der Wertung).`,
      fehlt.length === 0,
      { gemessen: [...da], fehlt },
    );
  }
  check("Activity im 3D-Modus: keine Seiten- oder Konsolenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 6) });
  fs.writeFileSync(path.join("tmp", "activity-3d-klassik-check.json"), JSON.stringify({ results, failures, phasen, pageerrors }, null, 2));
} catch (error) {
  check("Activity im 3D-Modus: Der Lauf startet und endet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 800));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
