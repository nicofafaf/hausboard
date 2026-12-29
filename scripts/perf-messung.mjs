#!/usr/bin/env node
/**
 * Performance-Messung für HausBoard mit Playwright (echter Browser, kein
 * Schätzwert). Gemessen werden drei Ansichten:
 *
 *   /                        390×844   (Handy)
 *   /tv                     1920×1080  (TV)
 *   /fernbedienung/steuern  390×844   (Handy)
 *
 * Je Ansicht und Lauf (Standard: 3 Läufe, je frischer Browser-Kontext ohne
 * Cache):
 *   - LCP  (PerformanceObserver "largest-contentful-paint", buffered)
 *   - CLS  (PerformanceObserver "layout-shift", ohne hadRecentInput)
 *   - Anzahl Requests und übertragene Bytes (Navigation + Ressourcen,
 *     Summe transferSize laut Resource Timing; Kopfzeilen + komprimierter Rumpf)
 *   - DOMContentLoaded und load (Navigation Timing, ab Navigationsstart)
 *   - Ersatzwert für INP: echter Tastendruck (ArrowDown) auf der wichtigsten
 *     fokussierbaren Stelle bis zum nächsten Frame nach der Reaktion
 *     (Fokuswechsel, Scrollbewegung oder DOM-Änderung innerhalb von 400 ms;
 *     Uhr-Ticks und Verbindungsstatus zählen nicht). Das ist KEIN echter
 *     INP aus Nutzerdaten, sondern eine grobe Näherung im leeren Browser.
 *   - Aufgerufene /api/-Routen; danach 3 Zeitstempel-Läufe je GET-Route
 *     (performance.now() um Request + Body) und /api/health.
 *
 * Dazu die Top 5 der größten Bundles aus der Routen-Tabelle von
 * `npm run build` (Spalte "First Load JS").
 *
 * Aufruf:
 *   npm run perf:messung
 *       → misst die Live-Seite https://hausnsu.de (anonym, ohne Anmeldung)
 *   PERF_BASE=http://127.0.0.1:3000 npm run perf:messung
 *       → misst eine laufende lokale Instanz; optional mit
 *         PERF_AUTH_STATE=<state.json> (Admin) und PERF_TV_STATE=<state.json>
 *         (TV), dann wird die Fernbedienung über /fernbedienung gekoppelt
 *   PERF_LOKAL=1 npm run perf:messung
 *       → startet eine eigene lokale Instanz (Datenbank, Build, Server),
 *         meldet Admin und TV an und koppelt die Fernbedienung
 *
 * Weitere Umgebungsvariablen: PERF_LAEUFE (Standard 3), PERF_JSON (Standard
 * tmp/perf-messung.json), PERF_MD (Markdown-Ausgabe in Datei), PERF_BUILD_LOG
 * (bestehendes Build-Protokoll statt `npm run build`).
 *
 * Es wird nichts geschätzt: Was nicht gemessen werden kann (z. B. keine
 * Reaktion auf den Tastendruck), steht als "nicht messbar" mit Grund im Bericht.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
import { ROOT, ensureChromium, startTvCheck } from "./lib/tv-check-env.mjs";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const LIVE_BASE = "https://hausnsu.de";
const LOKAL = process.env.PERF_LOKAL === "1";
const BASE = LOKAL ? null : (process.env.PERF_BASE ?? LIVE_BASE).replace(/\/+$/, "");
const LAEUFE = Math.max(1, Number.parseInt(process.env.PERF_LAEUFE ?? "3", 10) || 3);
const RUHE_MS = 2500; // Wartezeit nach `load` für späte LCP-/CLS-Einträge
const REAKTION_MS = 400; // Fenster: so lange nach dem Tastendruck zählt eine Reaktion
const JSON_OUT = process.env.PERF_JSON ?? path.join(ROOT, "tmp", "perf-messung.json");
const MD_OUT = process.env.PERF_MD ?? "";

const ANSICHTEN = [
  {
    id: "start",
    pfad: "/",
    label: "/",
    viewport: { width: 390, height: 844 },
    groesse: "390×844",
    fokus: "[data-hstart-field]",
    fallbackFokus: "[data-person-id], button, a, input, [tabindex]",
    key: "ArrowDown",
  },
  {
    id: "tv",
    pfad: "/tv",
    label: "/tv",
    viewport: { width: 1920, height: 1080 },
    groesse: "1920×1080",
    // Überfällig-Hinweis (falls vorhanden): ArrowDown wechselt auf „Übersicht öffnen“.
    // Ohne Hinweis bleibt nichts fokussiert; ArrowDown holt die Aktion in den Fokus.
    fokus: "[data-tvh-overdue]",
    fallbackFokus: "",
    key: "ArrowDown",
  },
  {
    id: "fernbedienung",
    pfad: "/fernbedienung/steuern",
    label: "/fernbedienung/steuern",
    viewport: { width: 390, height: 844 },
    groesse: "390×844",
    fokus: "[data-tvrc-mirror]",
    fallbackFokus: "[data-person-id], button, a, input, [tabindex]",
    key: "ArrowDown",
    // Zusatzmessung: die Fernbedienung reagiert auf Pfeil links/rechts, nicht auf ArrowDown.
    extra: { fokus: "[data-tvrc-mirror]", key: "ArrowRight" },
  },
];

// ---------------------------------------------------------------------------
// Hilfen
// ---------------------------------------------------------------------------

const fmtInt = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n).toLocaleString("de-DE") : "–");
const fmtBytes = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n).toLocaleString("de-DE") : "–");
const fmtCls = (n) => (typeof n === "number" && Number.isFinite(n) ? n.toFixed(5) : "–");
const fmtMs1 = (n) => (typeof n === "number" && Number.isFinite(n) ? n.toFixed(1) : "–");
const fmtMs0 = (n) => (typeof n === "number" && Number.isFinite(n) ? String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "–");
const r1 = (n) => Math.round(n * 10) / 10;

function median(werte) {
  const a = werte.filter((v) => typeof v === "number" && Number.isFinite(v)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

const md = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");

// ---------------------------------------------------------------------------
// 1. Build-Routen-Tabelle (Top 5 Bundles nach First Load JS)
// ---------------------------------------------------------------------------

function groesseInKb(text) {
  const m = String(text).match(/([\d.,]+)\s*(kB|MB|B)/i);
  if (!m) return null;
  const v = Number.parseFloat(m[1].replace(",", "."));
  const einheit = m[2].toLowerCase();
  if (einheit === "mb") return v * 1000;
  if (einheit === "b") return v / 1000;
  return v;
}

function messeBuild() {
  const protokoll = process.env.PERF_BUILD_LOG;
  let text = "";
  let dauerS = null;
  if (protokoll && fs.existsSync(protokoll)) {
    text = fs.readFileSync(protokoll, "utf8");
  } else {
    const t0 = Date.now();
    const res = spawnSync("npm", ["run", "build"], {
      cwd: ROOT,
      env: { ...process.env, NODE_ENV: "production" },
      encoding: "utf8",
      timeout: 540000,
      maxBuffer: 64 * 1024 * 1024,
    });
    text = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
    dauerS = r1((Date.now() - t0) / 1000);
    if (res.status !== 0) {
      throw new Error(`npm run build fehlgeschlagen (Exit ${res.status}):\n${text.trim().split("\n").slice(-12).join("\n")}`);
    }
  }

  const routen = [];
  const re = /^[├└┌│]\s+[ƒλ○●◐]\s+(\S+)\s+([\d.,]+\s*(?:kB|MB|B))\s+([\d.,]+\s*(?:kB|MB|B))\s*$/;
  for (const zeile of text.split(/\r?\n/)) {
    const m = zeile.match(re);
    if (!m) continue;
    routen.push({
      route: m[1],
      size: m[2].replace(/\s+/g, " "),
      firstLoad: m[3].replace(/\s+/g, " "),
      firstLoadKb: groesseInKb(m[3]),
      sizeKb: groesseInKb(m[2]),
    });
  }
  const top = [...routen]
    .filter((r) => typeof r.firstLoadKb === "number")
    .sort((a, b) => b.firstLoadKb - a.firstLoadKb || a.route.localeCompare(b.route))
    .slice(0, 5);
  return { dauerS, routenAnzahl: routen.length, top5: top };
}

// ---------------------------------------------------------------------------
// 2. Browser-Messung
// ---------------------------------------------------------------------------

/** Läuft vor jedem Seitenskript: Erstbesuch-Begrüßung ausblenden, LCP/CLS sammeln. */
function INIT() {
  try {
    window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
  } catch {
    // Ohne Speicher bleibt die Begrüßung offen; das würde in der Messung sichtbar.
  }
  const perf = { lcp: null, cls: 0, shifts: 0, fehler: null };
  window.__hbPerf = perf;
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        const el = e.element || null;
        let name = null;
        if (el) {
          name = el.tagName ? el.tagName.toLowerCase() : null;
          if (name && typeof el.className === "string" && el.className.trim()) {
            name += "." + el.className.trim().split(/\s+/).slice(0, 2).join(".");
          }
        }
        perf.lcp = { startTime: e.startTime, size: e.size, element: name };
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.hadRecentInput) {
          perf.cls += e.value;
          perf.shifts += 1;
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch (error) {
    perf.fehler = String((error && error.message) || error);
  }
}

function seiteErkennen(ansicht, marken, titel) {
  const gate = marken.gate ? "Anmelde-Gate (Personenwahl)" : null;
  if (ansicht.id === "tv") return marken.tv ? "TV-Haushalt (/tv)" : gate ?? "andere Seite";
  if (ansicht.id === "start") return marken.start ? "Start (HandyStart, angemeldet)" : gate ?? "andere Seite";
  if (ansicht.id === "fernbedienung") {
    return marken.fernbedienung ? "Fernbedienung (angemeldet/gekoppelt)" : gate ?? "andere Seite";
  }
  return titel || "andere Seite";
}

/** Ein Lauf: frischer Kontext, Seite laden, Werte lesen, dann Tastendruck-Ersatzwert. */
async function einLauf(browser, base, ansicht, storageState) {
  const ctx = await browser.newContext({
    viewport: ansicht.viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
    storageState,
  });
  await ctx.addInitScript(INIT);
  const page = await ctx.newPage();
  const apiBeobachtet = [];
  page.on("response", (res) => {
    const req = res.request();
    let p = "";
    try {
      p = new URL(res.url()).pathname;
    } catch {
      return;
    }
    if (!p.startsWith("/api/")) return;
    if (!apiBeobachtet.some((a) => a.pfad === p)) {
      apiBeobachtet.push({ pfad: p, url: res.url(), methode: req.method(), status: res.status() });
    }
  });

  const lauf = { fehler: null };
  try {
    await page.goto(base + ansicht.pfad, { waitUntil: "load", timeout: 45000 });
  } catch (error) {
    lauf.fehler = "Navigation: " + String((error && error.message) || error).split("\n")[0];
  }
  await page.waitForTimeout(RUHE_MS);

  let daten = null;
  try {
    daten = await page.evaluate(() => {
      const per = window.__hbPerf || {};
      const nav = performance.getEntriesByType("navigation")[0] || null;
      const res = performance.getEntriesByType("resource");
      const sum = (feld) => res.reduce((a, r) => a + (Number(r[feld]) || 0), 0);
      const sichtbar = (el) => !!el && el.getClientRects().length > 0;
      const marken = {
        start: sichtbar(document.querySelector("[data-hstart-field]")),
        startRoot: !!document.querySelector(".hstart"),
        tv: !!document.querySelector("[data-tvh-root]"),
        fernbedienung: !!document.querySelector("[data-tvrc]"),
        gate: !!document.querySelector("[data-person-id], [data-login-step], [data-login-chosen]"),
        begruessung: !!document.querySelector("[data-firstvisit=open]"),
      };
      const api = res
        .filter((r) => {
          try {
            return new URL(r.name).pathname.startsWith("/api/");
          } catch {
            return false;
          }
        })
        .map((r) => {
          let p = "";
          try {
            p = new URL(r.name).pathname;
          } catch {
            p = r.name;
          }
          return {
            pfad: p,
            dauerMs: Math.max(0, r.responseEnd - r.requestStart),
            bytes: r.transferSize || 0,
            status: typeof r.responseStatus === "number" ? r.responseStatus : null,
          };
        });
      return {
        pfad: location.pathname,
        titel: document.title,
        h1: (document.querySelector("h1")?.innerText || "").trim().slice(0, 80),
        marken,
        lcpMs: per.lcp ? per.lcp.startTime : null,
        lcpElement: per.lcp ? per.lcp.element : null,
        lcpSize: per.lcp ? per.lcp.size : null,
        cls: typeof per.cls === "number" ? per.cls : null,
        shifts: typeof per.shifts === "number" ? per.shifts : null,
        ttfbMs: nav ? nav.responseStart : null,
        dclMs: nav ? nav.domContentLoadedEventEnd : null,
        loadMs: nav ? nav.loadEventEnd : null,
        navBytes: nav ? nav.transferSize || 0 : 0,
        resAnzahl: res.length,
        resBytes: sum("transferSize"),
        requests: res.length + (nav ? 1 : 0),
        bytes: (nav ? nav.transferSize || 0 : 0) + sum("transferSize"),
        api,
        protokoll: location.protocol,
      };
    });
  } catch (error) {
    lauf.fehler = (lauf.fehler ? lauf.fehler + " | " : "") + "Lesen: " + String((error && error.message) || error).split("\n")[0];
  }

  if (daten) {
    Object.assign(lauf, daten);
    lauf.seite = seiteErkennen(ansicht, daten.marken, daten.titel);
    lauf.key = await messeTastenReaktion(page, ansicht.fokus, ansicht.key, ansicht.fallbackFokus);
    if (ansicht.extra) {
      lauf.extra = await messeTastenReaktion(page, ansicht.extra.fokus, ansicht.extra.key, ansicht.fallbackFokus);
    }
  }
  lauf.apiBeobachtet = apiBeobachtet;
  await ctx.close();
  return lauf;
}

/**
 * Ersatzwert für INP: echten Tastendruck (ArrowDown) senden, ab dem keydown
 * bis zum nächsten Frame nach der ersten Reaktion messen.
 *
 * Reaktion heißt: Fokus wechselt, Seite scrollt oder DOM ändert sich
 * (Elemente/Aufbau oder Attribute; Uhr-Ticks und der Verbindungsstatus der
 * Fernbedienung zählen nicht) innerhalb von REAKTION_MS. Gemessen wird bis
 * zum ersten requestAnimationFrame nach der Reaktion (Zeitstempel
 * performance.now() im Callback). Ohne Reaktion: "nicht messbar".
 */
async function messeTastenReaktion(page, selektor, key, fallbackSelektor) {
  const prep = await page.evaluate(
    ({ selektor, key, fallbackSelektor, windowMs }) => {
      const WINDOW_MS = windowMs;
      const sichtbar = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
      const attrs = [
        "data-hstart-field",
        "data-tvh-uebersicht",
        "data-tvh-overdue",
        "data-tvrc-mirror",
        "data-tvrc-open",
        "data-tvrc-card",
        "data-person-id",
      ];
      const beschreibung = (e) => {
        if (!e || e === document.body) return "body";
        if (e === document.documentElement) return "html";
        const tag = e.tagName ? e.tagName.toLowerCase() : "?";
        const a = attrs.find((x) => e.hasAttribute && e.hasAttribute(x));
        if (a) {
          const v = e.getAttribute(a);
          return `${tag}[${a}${v ? "=" + v : ""}]`;
        }
        const cls = typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
        return tag + cls;
      };
      let el = null;
      for (const s of String(selektor || "").split(",").map((x) => x.trim()).filter(Boolean)) {
        const c = document.querySelector(s);
        if (sichtbar(c)) {
          el = c;
          break;
        }
      }
      let fokusArt = "Fokus auf Hauptelement";
      if (el) {
        el.focus({ preventScroll: true });
      } else if (fallbackSelektor) {
        const kandidaten = [...document.querySelectorAll(fallbackSelektor)].filter(sichtbar);
        el = kandidaten[0] || null;
        fokusArt = "Fokus auf Ersatz-Element";
        if (el) el.focus({ preventScroll: true });
      } else {
        // Nichts fokussieren: der Tastendruck selbst holt die Aktion in den Fokus.
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        fokusArt = "kein Fokus (Taste holt die Aktion in den Fokus)";
      }
      const startFokus = document.activeElement || document.body;
      const sx = window.scrollX;
      const sy = window.scrollY;
      const st = { hit: null, ziel: null, keyTs: null, frameTs: null };
      st.done = new Promise((resolve) => {
        st.resolve = resolve;
      });
      window.__hbInp = st;
      const mark = (art, ziel) => {
        if (st.keyTs === null || st.hit) return;
        if (performance.now() - st.keyTs > WINDOW_MS) return;
        st.hit = art;
        st.ziel = ziel || null;
        requestAnimationFrame(() => {
          // performance.now() im Frame-Callback, nicht der vsync-Zeitstempel:
          // der kann vor dem keydown-Zeitstempel liegen, wenn Reaktion und
          // Frame im selben Frame passieren.
          if (st.frameTs === null) st.frameTs = performance.now();
          st.resolve();
        });
      };
      window.addEventListener(
        "keydown",
        (e) => {
          if (e.key === key && st.keyTs === null) st.keyTs = e.timeStamp;
        },
        true,
      );
      document.addEventListener(
        "focusin",
        (e) => {
          if (e.target !== startFokus) mark("Fokuswechsel", beschreibung(e.target));
        },
        true,
      );
      window.addEventListener(
        "scroll",
        () => {
          if (window.scrollX !== sx || window.scrollY !== sy) mark("Scrollbewegung", null);
        },
        true,
      );
      const unruhig = (node) => {
        const el = node && node.nodeType === 1 ? node : node && node.parentElement;
        if (!el || !el.closest) return false;
        if (el.closest("time, [class*='clock'], [class*='uhr']")) return true;
        if (el.matches("[data-tvrc-connection], [data-tvrc-lock], [data-tvrc-lost]")) return true;
        if (el.closest("[data-tvrc-lock], [data-tvrc-lost]")) return true;
        return false;
      };
      const mo = new MutationObserver((recs) => {
        for (const r of recs) {
          if (r.type !== "attributes" && r.type !== "childList") continue;
          if (r.type === "attributes" && (r.attributeName === "data-lost" || r.attributeName === "data-view")) continue;
          if (unruhig(r.target)) continue;
          const ziel = r.type === "attributes" ? `${beschreibung(r.target)} @${r.attributeName}` : `Kind von ${beschreibung(r.target)}`;
          mark("DOM-Änderung", ziel);
          break;
        }
      });
      mo.observe(document.body, { subtree: true, childList: true, attributes: true });
      return {
        ok: true,
        element: beschreibung(el || startFokus),
        fokusArt,
        vorher: beschreibung(startFokus),
      };
    },
    { selektor, key, fallbackSelektor, windowMs: REAKTION_MS },
  );

  if (!prep.ok) {
    return { ok: false, key, element: null, fokusArt: null, reaktion: null, ms: null, grund: "kein fokussierbares Element" };
  }

  await page.keyboard.press(key);

  const res = await page.evaluate(async (timeout) => {
    const st = window.__hbInp;
    await Promise.race([st.done, new Promise((resolve) => setTimeout(resolve, timeout))]);
    return {
      hit: st.hit,
      ziel: st.ziel,
      keyTs: st.keyTs,
      frameTs: st.frameTs,
      delta: st.hit && st.frameTs !== null && st.keyTs !== null ? st.frameTs - st.keyTs : null,
    };
  }, REAKTION_MS + 100);

  if (res.keyTs === null) {
    return { ok: false, key, element: prep.element, fokusArt: prep.fokusArt, reaktion: null, ms: null, grund: `Tastendruck ${key} kam nicht an` };
  }
  if (!res.hit) {
    return {
      ok: false,
      key,
      element: prep.element,
      fokusArt: prep.fokusArt,
      reaktion: null,
      ms: null,
      grund: `keine Reaktion auf ${key} in ${REAKTION_MS} ms`,
      
    };
  }
  return {
    ok: res.delta !== null,
    key,
    element: prep.element,
    fokusArt: prep.fokusArt,
    reaktion: res.hit + (res.ziel ? ` → ${res.ziel}` : ""),
    ms: res.delta === null ? null : r1(res.delta),
    grund: res.delta === null ? "Reaktion erkannt, aber kein Frame-Zeitstempel" : null,
  };
}

// ---------------------------------------------------------------------------
// 3. API-Zeitstempel
// ---------------------------------------------------------------------------

/** Cookie-Kopfzeile aus einer Playwright-Zustandsdatei (nur Cookies für den Zielhost). */
function cookieHeader(storageState, zielUrl) {
  if (!storageState) return {};
  try {
    const state = typeof storageState === "string" ? JSON.parse(fs.readFileSync(storageState, "utf8")) : storageState;
    const host = new URL(zielUrl).hostname;
    const cookies = (state.cookies || []).filter((c) => {
      const d = String(c.domain || "").replace(/^\./, "");
      return d === host || host.endsWith("." + d);
    });
    if (!cookies.length) return {};
    return { cookie: cookies.map((c) => `${c.name}=${c.value}`).join("; ") };
  } catch {
    return {};
  }
}

/**
 * Zeitstempel je Request: performance.now() um fetch + Body lesen.
 * SSE-Streams (/api/events) enden nie; dort wird die Zeit bis zum ersten
 * Datenpaket gemessen und der Stream danach abgebrochen.
 */
async function probeApi(url, storageState, laeufe) {
  const headers = { ...cookieHeader(storageState, url), "cache-control": "no-store" };
  const werte = [];
  for (let i = 0; i < laeufe; i += 1) {
    const t0 = performance.now();
    let res;
    try {
      res = await fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(15000) });
    } catch (error) {
      werte.push({ ms: r1(performance.now() - t0), status: null, typ: "fehler", bytes: null, fehler: String((error && error.message) || error).split("\n")[0] });
      continue;
    }
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("text/event-stream")) {
      try {
        const reader = res.body.getReader();
        const { value } = await reader.read();
        const ms = r1(performance.now() - t0);
        await reader.cancel().catch(() => {});
        werte.push({ ms, status: res.status, typ: "sse", bytes: value ? value.length : 0, fehler: null });
      } catch (error) {
        werte.push({ ms: r1(performance.now() - t0), status: res.status, typ: "sse", bytes: null, fehler: String((error && error.message) || error).split("\n")[0] });
      }
    } else {
      try {
        const buf = await res.arrayBuffer();
        werte.push({ ms: r1(performance.now() - t0), status: res.status, typ: "antwort", bytes: buf.byteLength, fehler: null });
      } catch (error) {
        werte.push({ ms: r1(performance.now() - t0), status: res.status, typ: "antwort", bytes: null, fehler: String((error && error.message) || error).split("\n")[0] });
      }
    }
  }
  return werte;
}

// ---------------------------------------------------------------------------
// Ablauf
// ---------------------------------------------------------------------------

async function main() {
  const report = {
    erstellt: new Date().toISOString(),
    modus: LOKAL ? "lokal, eigene Instanz (PERF_LOKAL=1)" : BASE === LIVE_BASE ? "live" : "lokal, PERF_BASE",
    base: null,
    browser: null,
    geraet: {
      plattform: `${os.type()} ${os.release()} ${os.arch()}`,
      kerne: os.cpus().length,
      cpu: os.cpus()[0]?.model ?? null,
      ramGiB: r1(os.totalmem() / 1024 ** 3),
      node: process.version,
    },
    laeufe: LAEUFE,
    ruheMs: RUHE_MS,
    reaktionMs: REAKTION_MS,
    build: null,
    ansichten: [],
    api: [],
    zustaende: { start: "anonym", tv: "anonym", fernbedienung: "anonym" },
    hinweise: [],
  };

  console.log("[perf] Build-Routen-Tabelle holen (npm run build) …");
  report.build = messeBuild();
  console.log(
    `[perf] Build: ${report.build.routenAnzahl} Routen, Top 5 nach First Load JS: ` +
      report.build.top5.map((r) => `${r.route} (${r.firstLoad})`).join(", "),
  );

  await ensureChromium();

  let base = BASE;
  let adminState;
  let tvState;
  let remoteState;
  let lokale = null;
  let browser = null;
  let tvKontext = null;
  let exitCode = 0;

  try {
    if (LOKAL) {
      console.log("[perf] Starte eigene lokale Instanz (Datenbank, Build, Server) …");
      lokale = await startTvCheck({
        chromium: false,
        stateSpecs: { PERF_AUTH_STATE: "admin", PERF_TV_STATE: "tv" },
      });
      base = lokale.base;
      adminState = lokale.states.PERF_AUTH_STATE;
      tvState = lokale.states.PERF_TV_STATE;
    } else {
      if (process.env.PERF_AUTH_STATE && fs.existsSync(process.env.PERF_AUTH_STATE)) adminState = process.env.PERF_AUTH_STATE;
      if (process.env.PERF_TV_STATE && fs.existsSync(process.env.PERF_TV_STATE)) tvState = process.env.PERF_TV_STATE;
    }
    report.base = base;

    browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
    report.browser = `Chromium ${browser.version()} (Playwright, headless)`;

    // Fernbedienung koppeln, wenn Admin- und TV-Zustand vorliegen.
    if (adminState && tvState) {
      console.log("[perf] Koppele Fernbedienung über /fernbedienung …");
      const pair = await pairRemote(browser, base, { adminState, tvState });
      remoteState = await pair.phoneCtx.storageState();
      await pair.phoneCtx.close();
      // TV-Seite offen lassen, damit die Fernbedienung während der Messung
      // gekoppelt bleibt (sonst erscheint der Hinweis „TV nicht erreichbar“).
      tvKontext = pair.tvCtx;
      report.zustaende.fernbedienung = "gekoppelt (Fernbedienungs-Cookie)";
    } else if (adminState) {
      report.zustaende.start = "Admin angemeldet";
    }
    if (adminState) report.zustaende.start = "Admin angemeldet";
    if (!remoteState) report.zustaende.fernbedienung = "anonym";

    const zustand = { start: adminState, tv: undefined, fernbedienung: remoteState };

    for (const ansicht of ANSICHTEN) {
      console.log(`[perf] Messe ${ansicht.pfad} (${ansicht.groesse}), ${LAEUFE} Läufe …`);
      const ergebnis = {
        id: ansicht.id,
        pfad: ansicht.pfad,
        viewport: ansicht.groesse,
        zustand: report.zustaende[ansicht.id],
        laeufe: [],
        median: {},
        key: null,
        extra: null,
        api: [],
      };
      for (let i = 1; i <= LAEUFE; i += 1) {
        const lauf = await einLauf(browser, base, ansicht, zustand[ansicht.id]);
        lauf.lauf = i;
        ergebnis.laeufe.push(lauf);
        const text = lauf.fehler
          ? "FEHLER " + lauf.fehler
          : lauf.seite +
            " | LCP " + fmtMs1(lauf.lcpMs) + " ms | CLS " + fmtCls(lauf.cls) +
            " | " + lauf.requests + " Requests | " + lauf.bytes + " Bytes | DCL " + fmtMs1(lauf.dclMs) +
            " | load " + fmtMs1(lauf.loadMs) + " | " + (lauf.key?.key ?? "–") + " " +
            (lauf.key?.ok ? lauf.key.ms + " ms (" + lauf.key.reaktion + ")" : "nicht messbar: " + lauf.key?.grund);
        console.log(`[perf]   Lauf ${i}: ${text}`);
      }
      const okLaeufe = ergebnis.laeufe.filter((l) => !l.fehler || l.lcpMs !== null);
      for (const feld of ["lcpMs", "cls", "requests", "bytes", "dclMs", "loadMs", "ttfbMs"]) {
        ergebnis.median[feld] = median(okLaeufe.map((l) => l[feld]));
      }
      ergebnis.median.requests = median(okLaeufe.map((l) => l.requests));
      ergebnis.median.bytes = median(okLaeufe.map((l) => l.bytes));

      // Ersatzwert: Median der gemessenen Läufe, Reaktion aus dem mittleren Lauf.
      const keyWerte = okLaeufe.map((l) => (l.key && l.key.ok ? l.key.ms : null));
      const keyGrund = okLaeufe.find((l) => l.key && !l.key.ok)?.key?.grund ?? null;
      const keyEl = okLaeufe[0]?.key?.element ?? null;
      const reaktionen = okLaeufe.map((l) => (l.key && l.key.ok ? l.key.reaktion : null)).filter(Boolean);
      ergebnis.key = {
        taste: ansicht.key,
        element: keyEl,
        fokusArt: okLaeufe[0]?.key?.fokusArt ?? null,
        reaktion: reaktionen[0] ?? null,
        ms: median(keyWerte),
        werte: keyWerte,
        grund: median(keyWerte) === null ? keyGrund ?? "nicht gemessen" : null,
      };
      if (ansicht.extra) {
        const extraWerte = okLaeufe.map((l) => (l.extra && l.extra.ok ? l.extra.ms : null));
        const extraGrund = okLaeufe.find((l) => l.extra && !l.extra.ok)?.extra?.grund ?? null;
        const extraReaktionen = okLaeufe.map((l) => (l.extra && l.extra.ok ? l.extra.reaktion : null)).filter(Boolean);
        ergebnis.extra = {
          taste: ansicht.extra.key,
          element: okLaeufe[0]?.extra?.element ?? null,
          reaktion: extraReaktionen[0] ?? null,
          ms: median(extraWerte),
          werte: extraWerte,
          grund: median(extraWerte) === null ? extraGrund ?? "nicht gemessen" : null,
        };
      }

      // API-Routen, die diese Ansicht wirklich aufgerufen hat (nur GET), mit Zeitstempel messen.
      const gesehen = new Map();
      for (const lauf of okLaeufe) {
        for (const a of lauf.apiBeobachtet || []) {
          if (a.methode === "GET" && !gesehen.has(a.pfad)) gesehen.set(a.pfad, a);
        }
      }
      for (const a of gesehen.values()) {
        console.log(`[perf]   Messe API ${a.url} (${LAEUFE} Zeitstempel) …`);
        const werte = await probeApi(a.url, zustand[ansicht.id], LAEUFE);
        ergebnis.api.push({
          pfad: a.pfad,
          url: a.url,
          ansicht: ansicht.id,
          beobachtet: laufApiBeobachtet(okLaeufe, a.pfad),
          probe: werte,
          typ: werte.find((w) => w.typ)?.typ ?? null,
          medianMs: median(werte.map((w) => w.ms)),
          status: werte.find((w) => w.status !== null)?.status ?? a.status ?? null,
        });
      }
      report.ansichten.push(ergebnis);
    }

    // /api/health immer mitmessen (Lebenszeichen, eine Route ohne Anmeldung).
    if (!report.ansichten.some((a) => a.api.some((x) => x.pfad === "/api/health"))) {
      console.log("[perf] Messe /api/health …");
      const ansicht = ANSICHTEN[0];
      const url = base + "/api/health";
      const werte = await probeApi(url, undefined, LAEUFE);
      report.ansichten[0].api.push({
        pfad: "/api/health",
        url,
        ansicht: "start",
        beobachtet: null,
        probe: werte,
        typ: werte.find((w) => w.typ)?.typ ?? null,
        medianMs: median(werte.map((w) => w.ms)),
        status: werte.find((w) => w.status !== null)?.status ?? null,
      });
    }

    // Alle API-Routen zusammenführen, langsamste zuerst (Median der Zeitstempel).
    const alle = new Map();
    for (const a of report.ansichten) {
      for (const e of a.api) {
        if (!alle.has(e.pfad)) alle.set(e.pfad, { ...e, ansicht: a.id });
      }
    }
    report.api = [...alle.values()].sort((x, y) => (y.medianMs ?? -1) - (x.medianMs ?? -1));

    const antwortRouten = report.api.filter((e) => e.typ !== "sse" && typeof e.medianMs === "number");
    if (antwortRouten.length < 3) {
      report.hinweise.push(
        `Nur ${antwortRouten.length} API-Route(n) mit normaler Antwort wurden von den gemessenen Seiten aufgerufen; eine dritte langsame Route ist nicht messbar. SSE-Streams (/api/events) enden nie und stehen deshalb nur mit der Zeit bis zum ersten Datenpaket in der Tabelle.`,
      );
    }
  } catch (error) {
    exitCode = 1;
    report.fehler = String((error && error.stack) || error);
    console.error("[perf] Fehler:", report.fehler);
  } finally {
    if (tvKontext) await tvKontext.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    if (lokale) await lokale.cleanup().catch(() => {});
  }

  fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true });
  fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));
  const markdown = renderMarkdown(report);
  if (MD_OUT) {
    fs.mkdirSync(path.dirname(MD_OUT), { recursive: true });
    fs.writeFileSync(MD_OUT, markdown);
  }
  console.log("\n" + markdown);
  console.log(`\n[perf] JSON: ${JSON_OUT}${MD_OUT ? `, Markdown: ${MD_OUT}` : ""}`);
  process.exit(exitCode);
}

function laufApiBeobachtet(laeufe, pfad) {
  const werte = [];
  for (const l of laeufe) {
    for (const e of l.api || []) {
      if (e.pfad === pfad) werte.push({ ms: r1(e.dauerMs), bytes: e.bytes, status: e.status });
    }
  }
  const ms = werte.map((w) => w.ms);
  return { werte, medianMs: median(ms), status: werte[0]?.status ?? null };
}

// ---------------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------------

function renderMarkdown(report) {
  const out = [];
  const datum = new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(report.erstellt));
  const zielText =
    report.modus === "live" ? `${report.base} (Live)` : `${report.base} (${report.modus})`;

  out.push(`### Messung: ${report.modus === "live" ? "Live" : "Lokal"}`);
  out.push("");
  out.push("| Feld | Wert |");
  out.push("|---|---|");
  out.push(`| Datum | ${datum} (Europe/Berlin) |`);
  out.push(`| Ziel | ${md(zielText)} |`);
  out.push(`| Browser | ${md(report.browser ?? "–")} |`);
  out.push(
    `| Gerät | ${md(`${report.geraet.plattform}, ${report.geraet.kerne} CPU-Kerne${report.geraet.cpu ? ` (${report.geraet.cpu})` : ""}, ${report.geraet.ramGiB} GiB RAM`)} |`,
  );
  out.push(`| Läufe | ${report.laeufe} je Ansicht, je frischer Browser-Kontext (kein Cache), Viewport wie angegeben, deviceScaleFactor 1 |`);
  out.push(`| Messfenster | bis \`load\` + ${report.ruheMs} ms Wartezeit (für späte LCP-/CLS-Einträge) |`);
  out.push(
    `| Tastendruck-Ersatzwert (kein echter INP) | echter Tastendruck per CDP; Reaktion = Fokuswechsel, Scrollbewegung oder DOM-Änderung binnen ${report.reaktionMs} ms (Uhr-Ticks und Verbindungsstatus zählen nicht); gemessen bis zum ersten \`requestAnimationFrame\` danach |`,
  );
  out.push(
    `| Zustände | Start: ${report.zustaende.start}; TV: ${report.zustaende.tv}; Fernbedienung: ${report.zustaende.fernbedienung} |`,
  );
  out.push("");

  out.push("#### Ansichten (Median aus " + report.laeufe + " Läufen)");
  out.push("");
  out.push(
    "| Ansicht | Viewport | Geladene Seite | LCP (ms) | CLS | Requests | Übertragen (Bytes) | DOMContentLoaded (ms) | load (ms) | ArrowDown-Reaktion | Tastendruck → nächster Frame (ms) |",
  );
  out.push("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const a of report.ansichten) {
    const seiten = [...new Set(a.laeufe.map((l) => l.seite || "–"))].join(" / ");
    const keys = a.laeufe.map((l) => l.key).filter(Boolean);
    const reakt = a.key?.ms !== null ? `${a.key?.element ?? "?"}: ${a.key?.reaktion ?? "Reaktion"}` : `nicht messbar (${md(a.key?.grund ?? "kein Wert")})`;
    void keys;
    out.push(
      `| \`${a.pfad}\` | ${a.viewport} | ${md(seiten)} | ${fmtMs0(a.median.lcpMs)} | ${fmtCls(a.median.cls)} | ${fmtInt(a.median.requests)} | ${fmtBytes(a.median.bytes)} | ${fmtMs0(a.median.dclMs)} | ${fmtMs0(a.median.loadMs)} | ${md(reakt)} | ${a.key?.ms !== null ? fmtMs1(a.key.ms) : "nicht messbar"} |`,
    );
  }
  out.push("");

  out.push("#### Rohwerte (alle Läufe)");
  out.push("");
  out.push(
    "| Ansicht | Lauf | Geladene Seite | LCP (ms) | CLS | Requests | Bytes | DOMContentLoaded (ms) | load (ms) | Tastendruck | Reaktion | Tastendruck → Frame (ms) |",
  );
  out.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const a of report.ansichten) {
    for (const l of a.laeufe) {
      if (l.fehler && l.lcpMs === null) {
        out.push(`| \`${a.pfad}\` | ${l.lauf} | Fehler: ${md(l.fehler)} | – | – | – | – | – | – | – | – | – |`);
        continue;
      }
      const k = l.key;
      const reakt = k?.ok ? k.reaktion : `nicht messbar (${k?.grund ?? "kein Wert"})`;
      out.push(
        `| \`${a.pfad}\` | ${l.lauf} | ${md(l.seite)} | ${fmtMs1(l.lcpMs)} | ${fmtCls(l.cls)} | ${fmtInt(l.requests)} | ${fmtBytes(l.bytes)} | ${fmtMs1(l.dclMs)} | ${fmtMs1(l.loadMs)} | ${k?.key ?? "–"} | ${md(reakt)} | ${k?.ok ? fmtMs1(k.ms) : "nicht messbar"} |`,
      );
    }
  }
  out.push("");

  const extras = report.ansichten.filter((a) => a.extra);
  if (extras.length) {
    out.push("#### Zusatzmessung (nicht gefordert, gleiche Methode, andere Taste)");
    out.push("");
    out.push("| Ansicht | Taste | Element | Reaktion | Läufe (ms) | Median (ms) |");
    out.push("|---|---|---|---|---|---|");
    for (const a of extras) {
      const e = a.extra;
      out.push(
        `| \`${a.pfad}\` | ${e.taste} | ${md(e.element ?? "–")} | ${md(e.ms !== null ? e.reaktion ?? "–" : `nicht messbar (${e.grund ?? "kein Wert"})`)} | ${e.werte.map((w) => (w === null ? "–" : fmtMs1(w))).join(" / ")} | ${e.ms !== null ? fmtMs1(e.ms) : "nicht messbar"} |`,
      );
    }
    out.push("");
  }

  out.push("#### Top 5 Bundles laut Build-Routen-Tabelle (First Load JS)");
  out.push("");
  out.push(`Quelle: \`npm run build\`${report.build?.dauerS ? `, Build dauerte ${fmtMs1(report.build.dauerS)} s` : ""}, Spalte „First Load JS“ der Routen-Tabelle (${report.build?.routenAnzahl ?? 0} Routen).`);
  out.push("");
  out.push("| Rang | Route | Size (Build) | First Load JS (Build) |");
  out.push("|---|---|---|---|");
  report.build?.top5?.forEach((r, i) => {
    out.push(`| ${i + 1} | \`${r.route}\` | ${r.size} | ${r.firstLoad} |`);
  });
  out.push("");

  out.push("#### API-Routen (Zeitstempel je Request, mit performance.now() um Request + Body)");
  out.push("");
  out.push("| Rang | Route | Aufgerufen von | Art | HTTP-Status | Läufe (ms) | Median (ms) | Body (Bytes) | Beobachtet in der Seite (Resource Timing, Median ms) |");
  out.push("|---|---|---|---|---|---|---|---|---|");
  let antwortRang = 0;
  report.api.forEach((e) => {
    const typ = e.typ === "sse" ? "SSE-Stream (Zeit bis 1. Datenpaket)" : e.typ === "fehler" ? "Fehler" : "Antwort";
    const rang = e.typ === "sse" || typeof e.medianMs !== "number" ? "–" : String((antwortRang += 1));
    const status = e.status ?? "–";
    const bytes = e.probe.map((w) => w.bytes).find((b) => typeof b === "number");
    const beob = e.beobachtet ? (e.beobachtet.medianMs !== null ? fmtMs1(e.beobachtet.medianMs) : "–") : "nicht beobachtet (direkt aufgerufen)";
    out.push(
      `| ${rang} | \`${e.pfad}\` | \`${e.ansicht === "start" ? "/" : e.ansicht === "tv" ? "/tv" : "/fernbedienung/steuern"}\` | ${typ} | ${status} | ${e.probe.map((w) => fmtMs1(w.ms)).join(" / ")} | ${e.medianMs !== null ? fmtMs1(e.medianMs) : "nicht messbar"} | ${bytes !== undefined ? fmtBytes(bytes) : "–"} | ${beob} |`,
    );
  });
  out.push("");
  const top3 = report.api.filter((e) => e.typ !== "sse" && typeof e.medianMs === "number").slice(0, 3);
  if (top3.length) {
    out.push(
      `Die ${top3.length === 3 ? "drei" : top3.length} langsamste${top3.length === 1 ? "" : "n"} API-Route${top3.length === 1 ? "" : "n"} mit normaler Antwort (Median): ` +
        top3.map((e, i) => `${i + 1}. \`${e.pfad}\` ${fmtMs1(e.medianMs)} ms`).join(", ") +
        ".",
    );
  } else {
    out.push("Keine API-Route mit normaler Antwort war messbar.");
  }
  out.push("");
  for (const h of report.hinweise) out.push(`- Hinweis: ${h}`);
  if (report.fehler) out.push(`- Abbruch: ${md(report.fehler)}`);
  return out.join("\n") + "\n";
}

main().catch((error) => {
  console.error("[perf] Unerwarteter Fehler:", error);
  process.exit(1);
});
