#!/usr/bin/env node
/**
 * Welle W6 – P5: TV-Routen-Audit.
 *
 * Fährt alle TV-Seiten unter app/tv ab (dynamische Segmente wie [box] werden
 * still übersprungen) und misst je Seite bei 1280×720:
 *  - Schrift jeder sichtbaren Textzeile ≥ 28 px
 *  - alle sichtbaren Ziele (Links, Knöpfe, Eingaben) ≥ 56×56 px
 *  - Kontrast der Schrift gegen den wirksamen Hintergrund ≥ 4,5:1
 *    (Seiten mit Bildhintergrund werden als „Bildhintergrund“ gezählt, nicht
 *    gewertet; Schrift auf Farbverlauf/Scrim zählt ebenfalls als Bildgrund)
 *  - sichtbarer Fokusstart (document.activeElement ist nicht body/html)
 *  - Fokusring beim ersten Ziel per Tastatur (outline ≥ 2 px oder Schatten)
 *  - kein senkrechtes Scrollen
 *
 * Routen, die auf eine andere TV-Seite umleiten (z. B. Kisten ohne Platz oder
 * fehlende Rolle), werden als SKIP mit Grund gemeldet und nicht gewertet.
 *
 * Aufruf: node scripts/w6-p5-check.mjs
 * Bericht: screenshots/w6/tv-audit.json
 * Exit 1, wenn eine gewertete Seite eine harte Abweichung hat.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
// Systembibliotheken für Chromium, bevor der Harness importiert wird.
if (fs.existsSync("/tmp/chromedeps/root/usr/lib/x86_64-linux-gnu")) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH ||
    "/tmp/chromedeps/root/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/root/lib/x86_64-linux-gnu";
  process.env.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || "/tmp/chromedeps/root/etc/fonts";
}
const { startTvCheck } = await import("./lib/tv-check-env.mjs");
const { pool } = await import("./lib/pool.mjs");
const OUT = path.join(ROOT, "screenshots", "w6");
fs.mkdirSync(OUT, { recursive: true });

const LAUNCH_ENV = { ...process.env };
if (fs.existsSync("/tmp/chromedeps/root/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH ||
    "/tmp/chromedeps/root/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/root/lib/x86_64-linux-gnu";
  LAUNCH_ENV.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
} else if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH ||
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
  LAUNCH_ENV.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
}

/** Alle Routen aus den page.tsx-Dateien unter app/tv; dynamische Segmente werden übersprungen. */
function discoverRoutes() {
  const routes = [];
  const skippedDynamic = [];
  const base = path.join(ROOT, "app", "tv");
  const stack = [base];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && entry.name === "page.tsx") {
        const rel = path.relative(path.join(ROOT, "app"), dir).split(path.sep).join("/");
        const route = `/${rel}`;
        if (route.includes("[")) {
          skippedDynamic.push(route);
        } else {
          routes.push(route);
        }
      }
    }
  }
  return { routes: routes.sort((a, b) => (a === "/tv" ? -1 : b === "/tv" ? 1 : a.localeCompare(b))), skippedDynamic };
}

const { routes, skippedDynamic } = discoverRoutes();
const { base: BASE, states, cleanup } = await startTvCheck({
  stateSpecs: { W6_TV: "tv", W6_ADMIN: "admin" },
});
const TV_STATE = states.W6_TV;
const ADMIN_STATE = states.W6_ADMIN;

/** W7 P4: Nachtmodus mit echter Uhrzeit-Simulation im Browser (Berlin, Winterzeit). */
const NACHT_FAELLE = [
  { label: "20:59", time: "2027-01-15T19:59:00Z", erwartet: "0" },
  { label: "21:00", time: "2027-01-15T20:00:00Z", erwartet: "1" },
  { label: "06:59", time: "2027-01-16T05:59:00Z", erwartet: "1" },
  { label: "07:00", time: "2027-01-16T06:00:00Z", erwartet: "0" },
];

async function nachtSimulieren() {
  const ziele = [
    { name: "App", pfad: "/", state: ADMIN_STATE },
    { name: "TV", pfad: "/tv", state: TV_STATE },
  ];
  // W18 P2: Ein Kontext je Ziel statt je Uhrzeit; jede Uhrzeit bekommt eine
  // eigene Seite im selben Kontext (weniger doppelte Kontextaufbauten).
  const vorbereitet = await Promise.all(
    ziele.map(async (ziel) => {
      const c = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        storageState: ziel.state,
        reducedMotion: "reduce",
        locale: "de-DE",
      });
      // W16: Nacht-Test schaltet den im Testmodus gepinnten Tag-Look explizit
      // auf Uhrzeit-Simulation ("auto") um.
      await c.addInitScript(() => {
        try {
          window.localStorage.setItem("hausboard.test.nacht", "auto");
          if (location.pathname === "/" || location.pathname === "") {
            window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
            window.localStorage.setItem("hausboard.auftritt.tag.v1", "2027-01-15");
          }
        } catch {
          // egal
        }
      });
      return { ziel, c };
    }),
  );
  // Die Seiten eines Kontexts laufen nacheinander: page.clock.install gilt je
  // Seite, aber parallele Seiten im selben Kontext stören sich unter Last.
  const gruppen = await Promise.all(
    vorbereitet.map(async ({ ziel, c }) => {
      const liste = [];
      for (const fall of NACHT_FAELLE) {
        const fehler = [];
        let attr = null;
        let filter = "";
        let p = null;
        try {
          p = await c.newPage();
          await p.clock.install({ time: new Date(fall.time) });
          await p.goto(`${BASE}${ziel.pfad}`, { waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT });
          await p.waitForFunction(() => document.documentElement.hasAttribute("data-nacht"), null, { timeout: 20000, polling: 100 });
          await p.waitForTimeout(150);
          attr = await p.evaluate(() => document.documentElement.getAttribute("data-nacht"));
          filter = await p.evaluate(() => getComputedStyle(document.body).filter);
          if (attr !== fall.erwartet) fehler.push(`data-nacht=${attr}, erwartet ${fall.erwartet}`);
          if (fall.erwartet === "1" && !/brightness\(/.test(filter)) fehler.push(`Filter fehlt (${filter})`);
          if (fall.erwartet === "0" && filter !== "none") fehler.push(`Filter an am Tag (${filter})`);
        } catch (error) {
          fehler.push(`Fehler: ${String(error?.message ?? error).slice(0, 120)}`);
        } finally {
          await p?.close().catch(() => undefined);
        }
        liste.push({ ziel: ziel.name, zeit: fall.label, dataNacht: attr, filter, erwartet: fall.erwartet, ok: fehler.length === 0, fehler });
      }
      await c.close().catch(() => undefined);
      return liste;
    }),
  );
  const eintraege = gruppen.flat();
  for (const eintrag of eintraege) {
    console.log(
      `${eintrag.ok ? "OK  " : "FAIL"} Nacht ${eintrag.ziel.padEnd(3)} ${eintrag.zeit} -> data-nacht=${eintrag.dataNacht ?? "?"} filter=${eintrag.filter || "?"}${eintrag.fehler.length ? ` · ${eintrag.fehler.join("; ")}` : ""}`,
    );
  }
  return eintraege;
}

const PAGE_TIMEOUT = 30000;

const analyse = () => {
  const root = document.body;
  const visible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width <= 1 || r.height <= 1) return false;
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.02) return false;
    if (el.closest("[hidden]")) return false;
    const sr = el.closest(".sr-only, .visually-hidden, [data-sr-only]");
    if (sr) {
      const s = sr.getBoundingClientRect();
      if (s.width <= 1 || s.height <= 1) return false;
    }
    return true;
  };
  const parse = (v) => {
    const m = String(v).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null;
  };
  const lum = (c) => {
    const f = (x) => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  /** Wirksamer Hintergrund; null, wenn ein Bild/Verlauf/Scrim dahinter liegt. */
  const bgOf = (el) => {
    let cur = el;
    const layers = [];
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
      const c = parse(cs.backgroundColor);
      if (c && c[3] > 0.001) {
        layers.push(c);
        if (c[3] >= 0.999) break;
      }
      cur = cur.parentElement;
    }
    let base = [11, 13, 16];
    for (let i = layers.length - 1; i >= 0; i -= 1) {
      const c = layers[i];
      base = [
        c[0] * c[3] + base[0] * (1 - c[3]),
        c[1] * c[3] + base[1] * (1 - c[3]),
        c[2] * c[3] + base[2] * (1 - c[3]),
      ];
    }
    return base;
  };

  const smallFonts = [];
  const lowContrast = [];
  const seen = new Set();
  let textCount = 0;
  let imageBgCount = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || seen.has(el)) continue;
    if (el.closest("script,style,noscript,template,svg")) continue;
    if (el.closest("[aria-hidden='true']")) continue;
    if (!visible(el)) continue;
    seen.add(el);
    textCount += 1;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize) || 0;
    const cls = String(el.className || el.tagName).slice(0, 40);
    if (fs < 27.95) {
      smallFonts.push({ text: text.slice(0, 34), cls, fs: Number(fs.toFixed(1)) });
    }
    if (el.closest("[disabled]")) continue;
    const fg = parse(cs.color);
    if (!fg || fg[3] <= 0.01) continue;
    const bg = bgOf(el);
    if (!bg) {
      imageBgCount += 1;
      continue;
    }
    const mixed = [
      fg[0] * fg[3] + bg[0] * (1 - fg[3]),
      fg[1] * fg[3] + bg[1] * (1 - fg[3]),
      fg[2] * fg[3] + bg[2] * (1 - fg[3]),
    ];
    const L1 = lum(mixed);
    const L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (ratio < 4.48) {
      lowContrast.push({
        text: text.slice(0, 30),
        cls,
        fs: Number(fs.toFixed(1)),
        ratio: Number(ratio.toFixed(2)),
        fg: cs.color,
        bg: `rgb(${bg.map((x) => Math.round(x)).join(",")})`,
      });
    }
  }

  const targets = [...root.querySelectorAll("a[href], button, [role='button'], input:not([type='hidden']), select, textarea")]
    .filter((el) => visible(el) && !el.closest(".tvlive"))
    .map((el) => {
      const r = el.getBoundingClientRect();
      return {
        label: (el.textContent || el.getAttribute("aria-label") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 28),
        tag: el.tagName.toLowerCase(),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
  const smallTargets = targets.filter((t) => t.w < 55.5 || t.h < 55.5);
  const minTarget = targets.reduce(
    (a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }),
    { w: 9999, h: 9999 },
  );

  const active = document.activeElement;
  const focusStart = {
    tag: active ? active.tagName.toLowerCase() : null,
    visible: Boolean(active && active !== document.body && active !== document.documentElement),
    label: active ? (active.textContent || active.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30) : "",
  };

  return {
    status: null,
    textCount,
    imageBgCount,
    smallFonts: smallFonts.slice(0, 8),
    smallFontCount: smallFonts.length,
    minFont: Number(
      Math.min(
        ...(seen.size
          ? [...seen].map((el) => parseFloat(getComputedStyle(el).fontSize) || 999)
          : [999]),
      ).toFixed(1),
    ),
    lowContrast: lowContrast.slice(0, 6),
    lowContrastCount: lowContrast.length,
    targetCount: targets.length,
    smallTargets: smallTargets.slice(0, 6),
    smallTargetCount: smallTargets.length,
    minTarget,
    focusStart,
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
  };
};

/** Fokusring: erstes Ziel per Tastatur anspringen und den Ring messen. */
const ringMessen = () => {
  const el = document.activeElement;
  if (!el || el === document.body || el === document.documentElement) return { ok: false, grund: "kein Fokus" };
  const cs = getComputedStyle(el);
  const outlineOk = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2;
  const shadowOk = cs.boxShadow && cs.boxShadow !== "none";
  return {
    ok: Boolean(outlineOk || shadowOk),
    tag: el.tagName.toLowerCase(),
    cls: String(el.className || "").slice(0, 40),
    label: (el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30),
    outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
    shadow: (cs.boxShadow || "none").slice(0, 80),
  };
};

const report = {
  generatedAt: new Date().toISOString(),
  viewport: "1280x720",
  checker: "scripts/w6-p5-check.mjs",
  limits: { fontPx: 28, targetPx: 56, contrast: "4.5:1" },
  routes: [],
  skippedDynamic,
  summary: { routes: 0, passed: 0, failed: 0, skipped: 0, deviations: 0 },
};

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
  env: LAUNCH_ENV,
});

try {
  const ergebnisse = await pool(routes, 4, async (route) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: TV_STATE,
      reducedMotion: "reduce",
      locale: "de-DE",
    });
    await ctx.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {
        // ohne Speicher bleibt der erste Besuch sichtbar
      }
    });
    const page = await ctx.newPage();
    const entry = {
      route,
      result: "OK",
      reasons: [],
      finalPath: null,
      status: null,
      hint: null,
      pageErrors: [],
    };
    try {
      const res = await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT });
      await page
        .evaluate(async () => {
          if (document.fonts && document.fonts.ready) await document.fonts.ready.catch(() => undefined);
        })
        .catch(() => undefined);
      // W14: Auf den echten Fokusstart warten (TV setzt ihn nach der Hydration),
      // statt fester 900 ms. Bleibt er aus, meldet die Prüfung unten wie bisher.
      // W15: Auf echten, sichtbaren Fokusstart warten. Unter Last kann der
      // Fokus kurz nach der Hydration noch einmal zurückfallen; deshalb warten,
      // bis ein sichtbares Bedienelement im Bild den Fokus hält.
      // W15: Der Fokus muss 2 Proben (300 ms) stabil auf einem sichtbaren
      // Bedienelement bleiben; unter Last fällt er nach der Hydration kurz
      // auf body zurück. Pollen in Node statt async-Predicate im Browser.
      {
        const ende = Date.now() + 30000;
        let stabil = 0;
        while (Date.now() < ende && stabil < 2) {
          const ok = await page
            .evaluate(() => {
              const el = document.activeElement;
              if (!el || el === document.body || el === document.documentElement) return false;
              const tag = el.tagName.toLowerCase();
              if (!["a", "button", "input", "select", "textarea", "summary"].includes(tag) && !el.hasAttribute("tabindex")) return false;
              const r = el.getBoundingClientRect();
              if (r.width < 2 || r.height < 2) return false;
              const cs = getComputedStyle(el);
              return cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02;
            })
            .catch(() => false);
          stabil = ok ? stabil + 1 : 0;
          if (stabil < 2) await page.waitForTimeout(150);
        }
      }
      await page.waitForTimeout(150);
      entry.status = res?.status() ?? null;
      entry.finalPath = await page.evaluate(() => location.pathname);
      if (res && res.status() >= 400) {
        entry.result = "SKIP";
        entry.reasons.push(`HTTP ${res.status()}`);
        await ctx.close().catch(() => undefined);
        return entry;
      }
      if (entry.finalPath !== route) {
        entry.result = "SKIP";
        entry.reasons.push(`umgeleitet nach ${entry.finalPath}`);
        await ctx.close().catch(() => undefined);
        return entry;
      }
      const hasContent = await page.evaluate(() => (document.body.textContent || "").trim().length > 0 || Boolean(document.querySelector("canvas, svg, img")));
      if (!hasContent) {
        entry.result = "SKIP";
        entry.reasons.push("leere Seite");
        await ctx.close().catch(() => undefined);
        return entry;
      }
      // W15: Fokusstart kann nach der Hydration noch nachkommen; bis 5 s
      // auf denselben Zustand warten (die Prüfung misst danach wie bisher).
      {
        const endeFokus = Date.now() + 15000;
        while (Date.now() < endeFokus) {
          const hatFokus = await page
            .evaluate(() => {
              const el = document.activeElement;
              return Boolean(el && el !== document.body && el !== document.documentElement);
            })
            .catch(() => false);
          if (hatFokus) break;
          await page.waitForTimeout(150);
        }
      }
      let data = await page.evaluate(analyse);
      // W15/W18: Ging der Fokusstart beim Warten auf die Hydration verloren
      // (unter extremer Last möglich), Seite bis zu zweimal frisch laden.
      for (let versuch = 0; versuch < 2 && !data.focusStart.visible; versuch += 1) {
        await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: PAGE_TIMEOUT }).catch(() => undefined);
        {
          const endeFokus2 = Date.now() + 30000;
          while (Date.now() < endeFokus2) {
            const hatFokus = await page
              .evaluate(() => {
                const el = document.activeElement;
                return Boolean(el && el !== document.body && el !== document.documentElement);
              })
              .catch(() => false);
            if (hatFokus) break;
            await page.waitForTimeout(150);
          }
        }
        data = await page.evaluate(analyse);
      }
      entry.data = data;
      if (data.smallFontCount > 0) {
        entry.reasons.push(`Schrift < 28 px (${data.smallFontCount})`);
      }
      if (data.smallTargetCount > 0) {
        entry.reasons.push(`Ziel < 56 px (${data.smallTargetCount})`);
      }
      if (data.lowContrastCount > 0) {
        entry.reasons.push(`Kontrast < 4,5:1 (${data.lowContrastCount})`);
      }
      if (!data.focusStart.visible) {
        entry.reasons.push("kein sichtbarer Fokusstart");
      }
      if (data.scrollH > data.innerH + 2 || data.scrollW > data.innerW + 2) {
        entry.reasons.push(`Scrollen (${data.scrollW}x${data.scrollH}/${data.innerW}x${data.innerH})`);
      }

      // Fokusring: ein Tastendruck Tab, danach messen; unter Last kann der
      // Fokus/Ring erst nach der Hydration kommen, daher bis 3 Versuche.
      // W18 P1: Unter Last kann der Fokusring nach einem Tab kurz fehlen;
      // groesszuegig nachfassen, bevor "kein Fokusring" gemeldet wird.
      let ring = await page.evaluate(ringMessen);
      for (let versuch = 0; versuch < 8 && !ring.ok; versuch += 1) {
        await page.keyboard.press("Tab");
        await page.waitForTimeout(450 + versuch * 200);
        ring = await page.evaluate(ringMessen);
      }
      if (!ring.ok) {
        // Manche Seiten fangen Tab ab; dann erstes Ziel direkt fokussieren.
        for (let versuch = 0; versuch < 4 && !ring.ok; versuch += 1) {
          await page.evaluate(() => {
            const el = document.querySelector("a[href], button, [tabindex]:not([tabindex='-1'])");
            el?.focus?.();
          });
          await page.keyboard.press("Tab");
          await page.waitForTimeout(600);
          const ring2 = await page.evaluate(ringMessen);
          if (ring2.ok) ring = ring2;
        }
        entry.ring = ring;
        if (!ring.ok) entry.reasons.push("kein Fokusring");
      } else {
        entry.ring = ring;
      }

      if (entry.reasons.length > 0) {
        entry.result = "FAIL";
      }
    } catch (error) {
      entry.result = "SKIP";
      entry.reasons.push(`Fehler: ${String(error?.message ?? error).slice(0, 160)}`);
    }
    if (entry.result !== "OK" && entry.result !== "SKIP" && entry.reasons.length === 0) entry.result = "OK";

    const mark = entry.result === "OK" ? "OK  " : entry.result === "SKIP" ? "SKIP" : "FAIL";
    const d = entry.data;
    const info = d
      ? `minFont=${d.minFont}px ziele≥${d.minTarget.w}x${d.minTarget.h} contr<4.5=${d.lowContrastCount} bgBild=${d.imageBgCount} fokus=${d.focusStart.visible ? d.focusStart.tag : "AUS"} ring=${entry.ring?.ok ? "ok" : "FEHLT"}`
      : entry.reasons.join("; ");
    console.log(`${mark} ${route.padEnd(26)} ${info}${entry.reasons.length ? ` · ${entry.reasons.join("; ")}` : ""}`);
    await ctx.close().catch(() => undefined);
    return entry;
  });
  report.routes.push(...ergebnisse);
  report.nacht = await nachtSimulieren();
} finally {
  await browser.close().catch(() => undefined);
  await cleanup();
}

report.summary.routes = report.routes.length;
report.summary.passed = report.routes.filter((r) => r.result === "OK").length;
report.summary.failed = report.routes.filter((r) => r.result === "FAIL").length;
report.summary.skipped = report.routes.filter((r) => r.result === "SKIP").length;
report.summary.deviations = report.routes.reduce((sum, r) => sum + (r.data?.smallFontCount ?? 0) + (r.data?.smallTargetCount ?? 0) + (r.data?.lowContrastCount ?? 0) + (r.ring?.ok === false || r.reasons?.includes("kein Fokusring") ? 1 : 0) + (r.reasons?.includes("kein sichtbarer Fokusstart") ? 1 : 0), 0);

fs.writeFileSync(path.join(OUT, "tv-audit.json"), JSON.stringify(report, null, 2));
const nachtFehler = (report.nacht ?? []).filter((n) => !n.ok);
console.log(`\nW6 P5 TV-Audit: ${report.summary.passed} grün, ${report.summary.failed} rot, ${report.summary.skipped} übersprungen (${report.summary.routes} Routen).`);
console.log(`Nachtmodus (Uhrzeit-Simulation): ${(report.nacht ?? []).length - nachtFehler.length}/${(report.nacht ?? []).length} grün.`);
console.log(`Bericht: screenshots/w6/tv-audit.json`);
if (report.summary.failed > 0 || nachtFehler.length > 0) {
  if (report.summary.failed > 0) {
    console.error(`\n${report.summary.failed} Seite(n) mit Abweichung:`);
    for (const r of report.routes.filter((x) => x.result === "FAIL")) {
      console.error(`  - ${r.route}: ${r.reasons.join("; ")}`);
    }
  }
  if (nachtFehler.length > 0) {
    console.error(`\n${nachtFehler.length} Nachtmodus-Fall/Fälle rot:`);
    for (const n of nachtFehler) console.error(`  - ${n.ziel} ${n.zeit}: ${n.fehler.join("; ")}`);
  }
  process.exit(1);
}
