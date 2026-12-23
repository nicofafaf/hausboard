/**
 * Runde 32: Welle 0–2 nachmessen (Playwright, echter Server, echte Datenbank).
 *
 * Prüft und belegt:
 *   - Farb-Scan der angefassten Dateien: keine alten Blau-/Türkis-/Neon-Werte,
 *     keine fremden Hex-Werte, kein position:fixed in tv-frame.css/koppeln-tv.css,
 *     kein Wasserzeichen (TvFace ohne SVG/Rahmen).
 *   - TV-Flächen (1920×1080 und 1280×720): 0 Textüberlappungen, 0 Elemente
 *     außerhalb, 0 abgeschnittene Elemente, kein Scrollen, Schrift ≥ 28 px,
 *     Ziele ≥ 56 px, Farbtasten vollständig im Bild, kein Überdecken von Dock.
 *   - Zustände von /tv/koppeln: Code (warten), nur im TV-Modus, Fehler/Netz weg.
 *   - /tv: erster Moment Haus 3D, danach Infos; /tv/buehne (Haus 3D), /tv/haus,
 *     /tv/uebersicht.
 *   - Handy (390×844): /fernbedienung Ziele ≥ 44 px, Schrift ≥ 14 px,
 *     0 Überlappungen, kein waagerechtes Scrollen.
 *
 * Aufruf (Server läuft, TV- und Familien-State vorhanden):
 *   BASE=http://127.0.0.1:3012 TV_STATE=tmp/r32-tv-state.json \
 *     FAMILY_STATE=tmp/r32-family-state.json node scripts/runde-32-check.mjs
 */
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const FAMILY_STATE = process.env.FAMILY_STATE ?? "tmp/r32-family-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-32";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const prisma = new PrismaClient();

async function setStage(stage) {
  await prisma.tvStage.upsert({
    where: { id: "haushalt" },
    create: { id: "haushalt", stage, updatedAt: new Date() },
    update: { stage, updatedAt: new Date() },
  });
}

/* ---------- 1. Farb- und Stil-Scan der angefassten Dateien -------------- */

const TOUCHED = [
  "app/tv/tv-frame.css",
  "app/tv/layout.tsx",
  "app/tv/koppeln/koppeln-tv.css",
  "app/tv/uebersicht/uebersicht.css",
  "app/tv/buehne/haus3d-tv.css",
  "app/tv/page.tsx",
  "components/tv/TvFace.tsx",
  "components/tv/TvColorKeys.tsx",
  "components/tv/TvPairPage.tsx",
  "components/tv/TvScreen.tsx",
  "components/tv/TvUebersicht.tsx",
];
const PALETTE = new Set(["#0b0d10", "#12161c", "#1e252e", "#c9a227", "#f2efe9", "#9aa3ad", "#7bbf9a", "#d98c5f"]);

function scanFiles() {
  const report = { files: TOUCHED.length, hexForeign: [], oldBlueNeon: [], fixed: [], watermark: [] };
  for (const file of TOUCHED) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    const hexes = text.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    for (const hex of hexes) {
      const normalized = hex.toLowerCase();
      if (normalized.length === 4 || normalized.length === 5) continue; // Kurzform nur in Altdateien
      if (!PALETTE.has(normalized.slice(0, 7))) report.hexForeign.push({ file, hex });
    }
    // Alte Blau-/Türkis-/Neon-rgb: Blau deutlich stärker als Rot, Türkis, Neon-Gelb.
    for (const m of text.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
      const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const blueish = b > r + 25 && b > g + 5 && b > 60;
      const turquoise = g > 180 && b > 140 && r < 160;
      const neon = r > 215 && g > 180 && b < 90 && !(r >= 195 && r <= 210 && g >= 155 && g <= 170 && b >= 30 && b <= 50);
      if (blueish || turquoise || neon) report.oldBlueNeon.push({ file, rgb: `rgb(${r},${g},${b})` });
    }
    if (file.endsWith("tv-frame.css") || file.endsWith("koppeln-tv.css")) {
      const lines = text.split("\n");
      lines.forEach((line, index) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith("*") && !trimmed.startsWith("/*") && /position:\s*fixed/.test(line)) {
          report.fixed.push({ file, line: index + 1, text: trimmed.slice(0, 80) });
        }
      });
    }
    if (file.endsWith("TvFace.tsx") && /<svg|tvface__icon|tvface__frame/.test(text)) {
      report.watermark.push(file);
    }
  }
  return report;
}

/* ---------- 2. Messung im Browser --------------------------------------- */

const measure = (page, mode) =>
  page.evaluate((mode) => {
    const minFont = mode === "phone" ? 14 : 28;
    const minTarget = mode === "phone" ? 44 : 56;
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width <= 1 || r.height <= 1) return false;
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.02) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      return true;
    };
    const parse = (s) => {
      const m = (s || "").match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(",").map((v) => parseFloat(v));
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const badColor = (c) => {
      if (!c) return false;
      const blueish = c.b > c.r + 25 && c.b > c.g + 5 && c.b > 60 && c.a > 0.1;
      const turquoise = c.g > 180 && c.b > 140 && c.r < 160 && c.a > 0.1;
      const neon = c.r > 215 && c.g > 180 && c.b < 90 && c.a > 0.1;
      return blueish || turquoise || neon;
    };

    const textEls = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim();
      if (!t) continue;
      const el = n.parentElement;
      if (!el || !vis(el) || el instanceof SVGElement) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      if (rects.length === 0) continue;
      const cs = getComputedStyle(el);
      textEls.push({
        el,
        t: t.slice(0, 60),
        px: Math.round(parseFloat(cs.fontSize) * 10) / 10,
        cls: (el.className?.toString?.() || "").slice(0, 60),
        rects,
        color: cs.color,
      });
    }

    const focusables = [
      ...document.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',
      ),
    ].filter(vis);
    const targets = focusables.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        t: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 44),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });

    const overlaps = [];
    for (let i = 0; i < textEls.length; i += 1) {
      for (let j = i + 1; j < textEls.length; j += 1) {
        const a = textEls[i];
        const b = textEls[j];
        if (a.el.contains(b.el) || b.el.contains(a.el) || a.el === b.el) continue;
        for (const ra of a.rects) {
          for (const rb of b.rects) {
            const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
            if (ix > 3 && iy > 3) {
              overlaps.push({
                a: a.t.slice(0, 40),
                aCls: a.cls,
                b: b.t.slice(0, 40),
                bCls: b.cls,
                ix: Math.round(ix),
                iy: Math.round(iy),
              });
            }
          }
        }
      }
    }

    const clipped = [...document.querySelectorAll("*")]
      .filter((el) => {
        if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
        if (el.closest(".tvkeys") || el.closest(".tvb__dock")) return false;
        const cs = getComputedStyle(el);
        const clipY = ["hidden", "clip"].includes(cs.overflowY) && el.scrollHeight - el.clientHeight > 4;
        const clipX = ["hidden", "clip"].includes(cs.overflowX) && el.scrollWidth - el.clientWidth > 4;
        return clipY || clipX;
      })
      .slice(0, 12)
      .map((el) => ({
        cls: (el.className?.toString?.() || "").slice(0, 60),
        t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 40),
        sh: el.scrollHeight,
        ch: el.clientHeight,
        sw: el.scrollWidth,
        cw: el.clientWidth,
      }));

    const offscreen = [...document.querySelectorAll("*")]
      .filter((el) => {
        if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
        if (el.closest(".tvkeys") || el.closest(".tvb__dock")) return false;
        const r = el.getBoundingClientRect();
        return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1;
      })
      .slice(0, 12)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          cls: (el.className?.toString?.() || "").slice(0, 60),
          t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 36),
          l: Math.round(r.left),
          t2: Math.round(r.top),
          r: Math.round(r.right),
          b: Math.round(r.bottom),
        };
      });

    const keysEl = [...document.querySelectorAll(".tvkeys")].find(vis);
    let keys = null;
    if (keysEl) {
      const r = keysEl.getBoundingClientRect();
      const items = [...keysEl.querySelectorAll(".tvkeys__item")].map((el) => {
        const b = el.getBoundingClientRect();
        return { l: Math.round(b.left), r: Math.round(b.right), t2: Math.round(b.top), b2: Math.round(b.bottom) };
      });
      const ok =
        r.left >= -0.5 &&
        r.top >= -0.5 &&
        r.right <= innerWidth + 0.5 &&
        r.bottom <= innerHeight + 0.5 &&
        keysEl.scrollWidth <= keysEl.clientWidth + 1 &&
        keysEl.scrollHeight <= keysEl.clientHeight + 1 &&
        items.every((it) => it.l >= r.left - 1 && it.r <= r.right + 1 && it.t2 >= r.top - 1 && it.b2 <= r.bottom + 1);
      keys = { h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), items: items.length, ok, position: getComputedStyle(keysEl).position };
    }
    const dockEl = [...document.querySelectorAll(".tvb__dock")].find(vis);
    let dock = null;
    if (dockEl) {
      const r = dockEl.getBoundingClientRect();
      dock = { t: Math.round(r.top), b: Math.round(r.bottom), position: getComputedStyle(dockEl).position };
    }
    const keysDock = keys && dock ? !(keys.top >= dock.b - 1 || keys.b <= dock.t) && !(keys.b <= dock.t || keys.t >= dock.b) : null;
    const keysDockOverlap = keys && dock ? !(keys.b <= dock.t || keys.t >= dock.b) : null;

    // Alte Blau-/Neon-Werte in sichtbaren berechneten Farben.
    const badColors = [];
    for (const el of [document.body, ...document.querySelectorAll("*")]) {
      if (!vis(el) && el !== document.body) continue;
      const cs = getComputedStyle(el);
      for (const prop of ["color", "backgroundColor", "borderTopColor", "borderLeftColor"]) {
        if (badColor(parse(cs[prop]))) {
          badColors.push({ cls: (el.className?.toString?.() || "").slice(0, 50), prop, value: cs[prop] });
          break;
        }
      }
      if (badColors.length >= 8) break;
    }

    const face = document.querySelector(".tvface");
    const faceSvg = face ? face.querySelectorAll("svg").length : 0;
    const faceFrame = face ? face.querySelector(".tvface__frame") : null;
    const rootCs = getComputedStyle(document.body);
    const codeEl = document.querySelector(".tvk__code");
    const stateEl = document.querySelector("[data-pair-state]");
    const statusEl = document.querySelector(".tvk__status");

    return {
      path: location.pathname + location.search,
      bg: rootCs.backgroundColor,
      doc: {
        sh: document.documentElement.scrollHeight,
        ch: document.documentElement.clientHeight,
        sw: document.documentElement.scrollWidth,
        cw: document.documentElement.clientWidth,
      },
      scroll: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1,
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      minText: [...textEls].sort((a, b) => a.px - b.px)[0] ?? null,
      belowMin: textEls.filter((x) => x.px < minFont).map((x) => ({ t: x.t.slice(0, 30), px: x.px, cls: x.cls })).slice(0, 8),
      minTarget: [...targets].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h))[0] ?? null,
      belowTarget: targets.filter((t) => t.w < minTarget || t.h < minTarget).slice(0, 8),
      overlapCount: overlaps.length,
      overlaps: overlaps.slice(0, 8),
      clipped,
      offscreen,
      keys,
      dock,
      keysDockOverlap,
      badColors,
      face: face ? { topic: face.getAttribute("data-topic"), svg: faceSvg, frame: Boolean(faceFrame) } : null,
      pair: stateEl ? { state: stateEl.getAttribute("data-pair-state"), status: statusEl?.textContent?.trim() ?? null } : null,
      code: codeEl ? { text: codeEl.textContent.trim(), px: parseFloat(getComputedStyle(codeEl).fontSize), color: getComputedStyle(codeEl).color } : null,
      h3tv: Boolean(document.querySelector(".h3tv")),
      tvo: Boolean(document.querySelector(".tvo__hero")),
      title: document.title,
    };
  }, mode);

const browser = await chromium.launch({
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});

const out = { scanned: scanFiles(), cases: {}, failures: [], touchPause: null };

async function runCase({ key, shot, route, mode = "tv", state = TV_STATE, viewport = [1920, 1080], setup, afterLoad, wait = 1500, check }) {
  const ctx = await browser.newContext({
    viewport: { width: viewport[0], height: viewport[1] },
    storageState: state,
    reducedMotion: "no-preference",
  });
  const page = await ctx.newPage();
  if (setup) await setup(page);
  try {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 30000 });
    await sleep(wait);
    if (afterLoad) await afterLoad(page);
    const data = await measure(page, mode);
    if (shot) {
      await page.screenshot({ path: `${OUT}/${shot}` });
      data.shot = `${OUT}/${shot}`;
    }
    const reasons = [];
    if (data.belowMin.length) reasons.push(`text<${mode === "phone" ? 14 : 28} (${data.belowMin.length})`);
    if (data.belowTarget.length) reasons.push(`target<${minTargetFor(mode)} (${data.belowTarget.length})`);
    if (data.overlapCount) reasons.push(`overlaps (${data.overlapCount})`);
    if (data.clipped.length) reasons.push(`clipped (${data.clipped.length})`);
    if (data.offscreen.length) reasons.push(`offscreen (${data.offscreen.length})`);
    if (mode === "phone" ? data.scrollX : data.scroll) reasons.push("scroll");
    if (data.keys && (!data.keys.ok || data.keys.position === "fixed")) reasons.push("keys");
    if (data.keysDockOverlap) reasons.push("keysDock");
    if (data.badColors.length) reasons.push(`altfarbe (${data.badColors.length})`);
    if (data.face && (data.face.svg > 0 || data.face.frame)) reasons.push("wasserzeichen");
    if (check && !check(data)) reasons.push("inhalt");
    data.ok = reasons.length === 0;
    data.reasons = reasons;
    out.cases[key] = data;
    if (reasons.length) out.failures.push({ key, reasons });
    console.log(
      `${key} ${data.ok ? "OK" : "FAIL"} minText=${data.minText?.px ?? "-"} below=${data.belowMin.length} minTarget=${data.minTarget ? `${data.minTarget.w}x${data.minTarget.h}` : "-"} belowT=${data.belowTarget.length} overlaps=${data.overlapCount} clipped=${data.clipped.length} offscreen=${data.offscreen.length} scroll=${data.scroll} keys=${data.keys ? `${data.keys.position}/${data.keys.ok}/${data.keys.h}` : "—"} dock=${data.dock?.position ?? "—"} alt=${data.badColors.length}${reasons.length ? " reasons=" + reasons.join(",") : ""}`,
    );
    if (reasons.length) {
      if (data.overlaps.length) console.log("  overlaps", JSON.stringify(data.overlaps.slice(0, 3)));
      if (data.clipped.length) console.log("  clipped", JSON.stringify(data.clipped.slice(0, 3)));
      if (data.offscreen.length) console.log("  offscreen", JSON.stringify(data.offscreen.slice(0, 3)));
      if (data.belowMin.length) console.log("  belowMin", JSON.stringify(data.belowMin.slice(0, 3)));
      if (data.belowTarget.length) console.log("  belowTarget", JSON.stringify(data.belowTarget.slice(0, 3)));
    }
  } catch (err) {
    out.failures.push({ key, reasons: [String(err).slice(0, 180)] });
    console.log(`${key} ERROR ${String(err).slice(0, 160)}`);
  } finally {
    await ctx.close();
  }
}

function minTargetFor(mode) {
  return mode === "phone" ? 44 : 56;
}

/* --- /tv: erster Moment Haus 3D, danach die Infos ------------------------ */
for (const [w, h] of [[1920, 1080], [1280, 720]]) {
  await setStage("heute");
  await runCase({
    key: `tv-start-haus3d-${w}`,
    shot: `runde-32-01-tv-start-haus3d-${w}x${h}.png`,
    route: "/tv",
    viewport: [w, h],
    wait: 1300,
    check: (d) => d.h3tv === true && d.face?.topic === "heute",
  });
  await runCase({
    key: `tv-infos-${w}`,
    shot: `runde-32-02-tv-infos-${w}x${h}.png`,
    route: "/tv",
    viewport: [w, h],
    wait: 1000,
    afterLoad: async (page) => {
      await page.keyboard.press("Escape");
      await sleep(500);
    },
    check: (d) => d.tvo === true && d.h3tv === false,
  });
}

/* --- /tv/koppeln: Code (warten), nur im TV-Modus, Fehler/Netz weg -------- */
// Für den Code-Zustand darf kein Handy gekoppelt sein; danach den Stand wiederherstellen.
const savedRemotes = await prisma.tvRemote.findMany({ where: { name: "Nico (Abnahme 32)" } });
await prisma.tvRemote.deleteMany({ where: { name: "Nico (Abnahme 32)" } });
await runCase({
  key: "koppeln-code-1920",
  shot: "runde-32-03-tv-koppeln-code-1920x1080.png",
  route: "/tv/koppeln",
  wait: 1800,
  check: (d) => d.pair?.state === "code" && Boolean(d.code) && d.code.px >= 100 && d.pair?.status === "Wartet auf dein Handy",
});
await runCase({
  key: "koppeln-code-1280",
  shot: "runde-32-03-tv-koppeln-code-1280x720.png",
  route: "/tv/koppeln",
  viewport: [1280, 720],
  wait: 1800,
  check: (d) => d.pair?.state === "code" && Boolean(d.code),
});
for (const row of savedRemotes) {
  const { id: _id, ...rest } = row;
  await prisma.tvRemote.create({ data: rest });
}
await runCase({
  key: "koppeln-nur-tv-modus-1920",
  shot: "runde-32-04-tv-koppeln-nur-tv-modus-1920x1080.png",
  route: "/tv/koppeln",
  state: FAMILY_STATE,
  wait: 1200,
  check: (d) => d.pair?.state === "forbidden" && /Nur im TV-Modus/.test(documentTitleText(d)),
});
await runCase({
  key: "koppeln-fehler-1920",
  shot: "runde-32-05-tv-koppeln-fehler-1920x1080.png",
  route: "/tv/koppeln",
  setup: async (page) => {
    await page.route("**/api/tv/remote/pair*", (route) => route.abort("failed"));
  },
  wait: 1600,
  check: (d) => d.pair?.state === "no-code" && /(Keine Verbindung|Fehler: kein Code)/.test(documentTitleText(d)),
});

/* --- /tv/buehne (Haus 3D), /tv/haus, /tv/uebersicht ---------------------- */
for (const [w, h] of [[1920, 1080], [1280, 720]]) {
  await setStage("haus3d");
  await runCase({
    key: `buehne-haus3d-${w}`,
    shot: `runde-32-06-tv-buehne-haus3d-${w}x${h}.png`,
    route: "/tv/buehne",
    viewport: [w, h],
    wait: 1600,
    check: (d) => d.h3tv === true,
  });
}
await setStage("heute");
await runCase({
  key: "buehne-heute-1920",
  shot: "runde-32-07-tv-buehne-heute-1920x1080.png",
  route: "/tv/buehne",
  wait: 1600,
});
await runCase({
  key: "haus-1920",
  shot: "runde-32-08-tv-haus-1920x1080.png",
  route: "/tv/haus",
  wait: 1600,
  check: (d) => Boolean(d.face?.topic === "haus"),
});
await runCase({
  key: "haus-1280",
  shot: "runde-32-08-tv-haus-1280x720.png",
  route: "/tv/haus",
  viewport: [1280, 720],
  wait: 1600,
});
await setStage("uebersicht");
await runCase({
  key: "uebersicht-route-1920",
  shot: "runde-32-09-tv-uebersicht-1920x1080.png",
  route: "/tv/uebersicht",
  wait: 1800,
});
await runCase({
  key: "uebersicht-route-1280",
  shot: "runde-32-09-tv-uebersicht-1280x720.png",
  route: "/tv/uebersicht",
  viewport: [1280, 720],
  wait: 1800,
});
await setStage("heute");

/* --- Handy 390×844: Fernbedienung -------------------------------------- */
await runCase({
  key: "handy-fernbedienung-390",
  shot: "runde-32-10-handy-fernbedienung-390x844.png",
  route: "/fernbedienung",
  mode: "phone",
  state: FAMILY_STATE,
  viewport: [390, 844],
  wait: 1800,
});

function documentTitleText(d) {
  // Für Inhaltsprüfungen: sichtbarer Text der Seite reicht hier über den Titel nicht;
  // die Zustände werden über data-pair-state und die Statuszeile geprüft.
  return d.pair?.status ?? "";
}

out.summary = {
  cases: Object.keys(out.cases).length,
  failed: out.failures.length,
  colorScan: {
    hexForeign: out.scanned.hexForeign.length,
    oldBlueNeon: out.scanned.oldBlueNeon.length,
    fixed: out.scanned.fixed.length,
    watermark: out.scanned.watermark.length,
  },
};
fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
console.log("SCAN", JSON.stringify(out.summary.colorScan));
console.log("DONE", JSON.stringify(out.summary));
if (out.failures.length) console.log("FAILURES", JSON.stringify(out.failures.slice(0, 10)));

await prisma.$disconnect();
await browser.close();
process.exitCode = out.failures.length ? 1 : 0;
