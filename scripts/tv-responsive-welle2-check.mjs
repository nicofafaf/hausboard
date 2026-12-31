#!/usr/bin/env node
/**
 * TV-Responsive Welle 2: Sichtprüfung aller restlichen TV-Seiten auf
 * 1280x400, 1280x450, 1280x520, 1280x720 und 1920x1080.
 * Prüft Scrollen, Leisten, Überlappung, Textgrößen, Ziele, Clipping,
 * Titel-Token, Spiele-Pill und Pfeiltasten-Fokus und legt Screenshots in
 * screenshots/tv-responsive-welle2/ ab.
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-responsive-welle2");
mkdirSync(OUT, { recursive: true });

const SEITEN = [
  ["buehne", "/tv/buehne"],
  ["muell", "/tv/muell"],
  ["essen", "/tv/essen"],
  ["haus", "/tv/haus"],
  ["familieparty", "/tv/familieparty"],
  ["offen", "/tv/offen"],
  ["koppeln", "/tv/koppeln"],
  ["tv", "/tv"],
  ["kisten", "/tv/kisten"],
  ["pack", "/tv/pack"],
  ["spiele", "/tv/spiele"],
  ["sammlung", "/tv/essen/sammlung"],
  ["rueckblick", "/tv/rueckblick"],
  ["lobby", "/tv/lobby"],
  ["schwarzmarkt", "/tv/schwarzmarkt"],
  ["kopfgeld", "/tv/kopfgeld"],
  ["nullstunde", "/tv/nullstunde"],
  ["activity", "/tv/activity"],
  ["duell", "/tv/essen/duell"],
];
const GROESSEN = [
  [1280, 400],
  [1280, 450],
  [1280, 520],
  [1280, 720],
  [1920, 1080],
];

let failed = 0;
const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 260)}` : ""}`);
}

const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/chromedeps/etc/fonts")) LAUNCH_ENV.FONTCONFIG_PATH = "/tmp/chromedeps/etc/fonts";
const LAUNCH = {
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--disable-webgl", "--disable-webgl2"],
  env: LAUNCH_ENV,
};

function messen() {
  const vis = (el) => {
    if (!el) return false;
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
  };
  const R = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
  };

  const roots = [...document.querySelectorAll(".tvof, .tvpair, .tvd, .tvka, .lobbytv, .smtv, .kftv, .nstv, .act-salon")].filter(vis);
  roots.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height);
  const root = roots[0] || null;
  const barEl = [...document.querySelectorAll(".tvbar")].find(vis) || null;
  const keysEl = [...document.querySelectorAll(".tvkeys")].find(vis) || null;
  const bar = R(barEl);
  const keys = R(keysEl);
  const main = R(document.querySelector(".tv-shell__main"));

  const docEl = document.documentElement;
  const scroll = [docEl.scrollWidth, docEl.scrollHeight];
  const vw = innerWidth;
  const vh = innerHeight;

  // Textgrößen: sichtbare Textknoten in Inhalt, Bereichsleiste, Farbtasten.
  const scopes = [root, keysEl, barEl].filter(Boolean);
  const textLeaves = [];
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll("*")) {
      if (el.closest("svg")) continue;
      if (!vis(el)) continue;
      const eigen = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!eigen) continue;
      textLeaves.push(el);
    }
  }
  const klein = textLeaves
    .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 27.5)
    .map((el) => ({ t: (el.textContent || "").trim().slice(0, 24), s: parseFloat(getComputedStyle(el).fontSize) }))
    .slice(0, 6);

  const ziele = [...document.querySelectorAll(".tv-shell button, .tv-shell a[href], .tv-shell [role='button']")]
    .filter(vis)
    .map((el) => ({ b: R(el), t: (el.textContent || "").trim().slice(0, 20) || el.getAttribute("aria-label") || el.tagName }))
    .filter((z) => z.b.h < 55.5 || z.b.w < 55.5)
    .slice(0, 6);

  // Inhalt muss zwischen Bereichsleiste und Farbtasten bleiben.
  const contentEls = [...(root ? root.querySelectorAll("button, a[href], li, p, h1, h2, h3, span, img, svg, strong, time, label") : [])].filter((el) => vis(el) && !el.closest(".spb"));
  const oben = bar ? bar.b : 0;
  const ueber = contentEls
    .map((el) => ({ c: (el.className || "").toString().slice(0, 24), b: R(el) }))
    .filter((x) => x.b.t < oben - 1 || (keys && x.b.b > keys.t + 1))
    .slice(0, 6)
    .map((x) => `${x.c}:${x.b.t}-${x.b.b}`);

  // Clipping: sichtbarer Inhalt in overflow:hidden-Behältern (Ellipsen ausgenommen).
  const clip = [];
  if (root) {
    for (const el of [...root.querySelectorAll("*"), root]) {
      if (!vis(el) || el.closest("svg")) continue;
      if (el === root || el.closest(".tvkeys, .tvbar")) continue;
      const cs = getComputedStyle(el);
      if (cs.overflow !== "hidden" && cs.overflowY !== "hidden" && cs.overflowX !== "hidden") continue;
      if (cs.textOverflow === "ellipsis" || cs.webkitLineClamp !== "none") continue;
      if (el.classList.contains("tvs__viewport")) continue;
      if ((el.textContent || "").trim().length === 0) continue;
      const vert = el.scrollHeight > el.clientHeight + 3 && cs.overflowY !== "visible";
      const horz = el.scrollWidth > el.clientWidth + 4 && cs.overflowX !== "visible";
      if (vert || horz) {
        clip.push({ c: (el.className || "").toString().slice(0, 22), sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth });
      }
    }
  }

  const titelEl = root?.querySelector(".tvka__title");
  const titelGroesse = titelEl && vis(titelEl) ? parseFloat(getComputedStyle(titelEl).fontSize) : null;
  const labelEl = root?.querySelector(".tvks__label, .tvpa__label");
  const labelGroesse = labelEl && vis(labelEl) ? parseFloat(getComputedStyle(labelEl).fontSize) : null;
  const grossEl = root?.querySelector(".smtv__titelgross, .kftv__titelgross, .nstv__titelgross");
  const grossGroesse = grossEl && vis(grossEl) ? parseFloat(getComputedStyle(grossEl).fontSize) : null;
  const pillEl = root?.querySelector(".tvka__pill");
  const pill = pillEl && vis(pillEl) ? R(pillEl) : null;
  const keysLabels = [...document.querySelectorAll(".tvkeys__label")].map((el) => (el.textContent || "").trim());
  const fokussierbar = root
    ? [...root.querySelectorAll("button:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])")].filter(vis).length
    : 0;

  return {
    root: R(root),
    bar,
    keys,
    main,
    scroll,
    vw,
    vh,
    klein,
    ziele,
    ueber,
    clip: clip.slice(0, 6),
    titelGroesse,
    titel: titelEl ? (titelEl.textContent || "").trim() : null,
    labelGroesse,
    grossGroesse,
    pill: pill ? { h: pill.h, w: pill.w } : null,
    keysLabels,
    fokussierbar,
  };
}

async function schliesseLobby(page, code) {
  const c = (code || "").replace(/\D/g, "").slice(0, 4);
  if (!c) return;
  await page
    .evaluate(async (c) => {
      await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "close" }),
      });
    }, c)
    .catch(() => {});
  await page.waitForTimeout(150);
}

let kit;
let browser;
try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv" } });
  browser = await chromium.launch(LAUNCH);
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 400 },
    storageState: kit.states.TV_STATE,
    locale: "de-DE",
    reducedMotion: "reduce",
  });

  for (const [w, h] of GROESSEN) {
    for (const [name, url] of SEITEN) {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(kit.base + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(400);
      const m = await page.evaluate(messen);
      const tag = `${name} ${w}x${h}`;
      await page.screenshot({ path: path.join(OUT, `${name}-${w}x${h}.png`) });

      check(`${tag}: kein Scrollen`, m.scroll[0] <= w && m.scroll[1] <= h, `scroll=${m.scroll.join("x")}`);
      check(
        `${tag}: Leisten 56/56`,
        m.keys?.h === 56 && m.keys?.b === h && (m.bar ? m.bar.h === 56 && m.bar.t === 0 : true),
        `bar=${m.bar?.h ?? "nein"} keys=${m.keys?.h}`,
      );
      check(
        `${tag}: Inhalt zwischen den Leisten`,
        Boolean(m.root && m.keys) && m.root.t >= (m.bar ? m.bar.b - 1 : -1) && m.root.b <= m.keys.t + 1,
        `root=${m.root?.t}-${m.root?.b} bar=${m.bar?.b ?? 0} keys=${m.keys?.t}`,
      );
      check(`${tag}: keine Überlappung`, m.ueber.length === 0, m.ueber.join(", "));
      check(`${tag}: kein Clipping`, m.clip.length === 0, JSON.stringify(m.clip));
      check(`${tag}: Text ab 28 px`, m.klein.length === 0, JSON.stringify(m.klein));
      check(`${tag}: Ziele ab 56 px`, m.ziele.length === 0, JSON.stringify(m.ziele));
      if (m.titelGroesse != null) {
        check(`${tag}: Titel 36-42 px`, m.titelGroesse >= 35.5 && m.titelGroesse <= 42.5, `${m.titelGroesse}px „${m.titel}“`);
      }
      if (m.grossGroesse != null) {
        check(`${tag}: Spiel-Titel 36-42 px`, m.grossGroesse >= 35.5 && m.grossGroesse <= 42.5, `${m.grossGroesse}px`);
      }
      if (name === "spiele" && m.pill) {
        check(`${tag}: Spiele-Pill mindestens 48 px`, m.pill.h >= 48, `${m.pill.h}px`);
      }
      if (name !== "tv" && name !== "koppeln") {
        check(`${tag}: Farbtasten nicht auf /tv-Fallback`, !(m.keysLabels[0] === "Folie" && m.keysLabels[1] === "Leiste" && m.keysLabels[2] === "Kopf" && m.keysLabels[3] === "Uhr") || url === "/tv/buehne", m.keysLabels.join(","));
      }

      if (m.fokussierbar > 0) {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(80);
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(110);
        const fokus = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return { ok: false, why: "kein Fokus" };
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const frame = el.querySelector('.tvka__frame, [class$="__frame"]');
          const fcs = frame ? getComputedStyle(frame) : null;
          const rahmen =
            (cs.borderTopColor === "rgb(201, 162, 39)" && parseFloat(cs.borderTopWidth) >= 2 && cs.borderTopStyle !== "none") ||
            Boolean(fcs && fcs.borderTopColor === "rgb(201, 162, 39)" && parseFloat(fcs.borderTopWidth) >= 2 && fcs.borderTopStyle !== "none");
          const sichtbar = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || (cs.boxShadow && cs.boxShadow !== "none") || rahmen;
          const keys = document.querySelector(".tvkeys")?.getBoundingClientRect();
          const bar = document.querySelector(".tvbar")?.getBoundingClientRect();
          const inLeiste = Boolean(el.closest(".tvbar, .tvkeys"));
          const verdeckt = !inLeiste && (Boolean(bar && b.top < bar.bottom - 1) || Boolean(keys && b.bottom > keys.top + 1));
          return {
            ok: sichtbar && b.width >= 2 && b.height >= 2 && b.bottom > 0 && b.top < innerHeight && !verdeckt,
            why: `${el.tagName}.${(el.className || "").toString().slice(0, 24)} rect=${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)} outline=${cs.outlineStyle}/${cs.outlineWidth} shadow=${cs.boxShadow !== "none"} border=${cs.borderTopColor}/${cs.borderTopWidth} inLeiste=${inLeiste} verdeckt=${verdeckt}`,
            text: (el.textContent || "").trim().slice(0, 24),
          };
        });
        check(`${tag}: Pfeilfokus sichtbar`, fokus.ok, `${fokus.text} · ${fokus.why}`);
      }
      await page.close();
    }

    // Activity-Lobby (Party-Salon) auf derselben Größe.
    {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(kit.base + "/tv/activity?start=1", { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
      await page.waitForTimeout(500);
      const m = await page.evaluate(messen);
      const tag = `activity-lobby ${w}x${h}`;
      await page.screenshot({ path: path.join(OUT, `activity-lobby-${w}x${h}.png`) });
      check(`${tag}: kein Scrollen`, m.scroll[0] <= w && m.scroll[1] <= h, `scroll=${m.scroll.join("x")}`);
      check(`${tag}: Leisten 56/56`, m.bar?.h === 56 && m.keys?.h === 56 && m.bar?.t === 0 && m.keys?.b === h, `bar=${m.bar?.h} keys=${m.keys?.h}`);
      check(`${tag}: Salon zwischen den Leisten`, Boolean(m.root && m.bar && m.keys) && m.root.t >= m.bar.b - 1 && m.root.b <= m.keys.t + 1, `root=${m.root?.t}-${m.root?.b}`);
      check(`${tag}: keine Überlappung`, m.ueber.length === 0, m.ueber.join(", "));
      check(`${tag}: kein Clipping`, m.clip.length === 0, JSON.stringify(m.clip));
      check(`${tag}: Text ab 28 px`, m.klein.length === 0, JSON.stringify(m.klein));
      check(`${tag}: Ziele ab 56 px`, m.ziele.length === 0, JSON.stringify(m.ziele));
      const code = await page.locator("[data-act-lobby-code-value]").first().textContent().catch(() => "");
      await schliesseLobby(page, code);
      await page.close();
    }

    // Offene Lobby in lobby-tv.css (Code, QR, Kacheln) auf derselben Größe.
    {
      const page = await ctx.newPage();
      await page.setViewportSize({ width: w, height: h });
      await page.goto(kit.base + "/tv/lobby?kind=activity", { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector("[data-lobby-open-view]", { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(500);
      if (await page.locator("[data-lobby-open-view]").count()) {
        const m = await page.evaluate(messen);
        const tag = `lobby-offen ${w}x${h}`;
        await page.screenshot({ path: path.join(OUT, `lobby-offen-${w}x${h}.png`) });
        check(`${tag}: kein Scrollen`, m.scroll[0] <= w && m.scroll[1] <= h, `scroll=${m.scroll.join("x")}`);
        check(`${tag}: Leisten 56/56`, m.bar?.h === 56 && m.keys?.h === 56 && m.bar?.t === 0 && m.keys?.b === h, `bar=${m.bar?.h} keys=${m.keys?.h}`);
        check(`${tag}: Lobby zwischen den Leisten`, Boolean(m.root && m.bar && m.keys) && m.root.t >= m.bar.b - 1 && m.root.b <= m.keys.t + 1, `root=${m.root?.t}-${m.root?.b}`);
        check(`${tag}: keine Überlappung`, m.ueber.length === 0, m.ueber.join(", "));
        check(`${tag}: kein Clipping`, m.clip.length === 0, JSON.stringify(m.clip));
        check(`${tag}: Text ab 28 px`, m.klein.length === 0, JSON.stringify(m.klein));
        check(`${tag}: Ziele ab 56 px`, m.ziele.length === 0, JSON.stringify(m.ziele));
        const code = await page.locator("[data-lobby-code-value]").first().textContent().catch(() => "");
        await schliesseLobby(page, code);
      } else {
        check(`lobby-offen ${w}x${h}: geöffnet`, false, "data-lobby-open-view fehlt");
      }
      await page.close();
    }
  }
} catch (err) {
  failed += 1;
  console.error("ABBRUCH", err);
} finally {
  await browser?.close().catch(() => {});
  await kit?.cleanup?.().catch(() => {});
}
console.log(`\nERGEBNIS: ${results.length - failed}/${results.length} grün, ${failed} rot`);
process.exit(failed ? 1 : 0);
