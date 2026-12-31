#!/usr/bin/env node
/**
 * TV-Responsive Welle 3: Feinschliff bei niedrigen Höhen (1280x400/450/520,
 * 1280x720, 1920x1080). Prüft volle Breite, Karten-/Bildhöhe, Textgrößen,
 * ruhigen Titel-Kopf, Spiele-Karte, Haus/Essen und Activity-Lobby per Messung
 * und legt Screenshots in screenshots/tv-responsive-welle3/ ab.
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-responsive-welle3");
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
  results.push({ name, ok: Boolean(ok) });
  if (!ok) failed += 1;
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 240)}` : ""}`);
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
  const T = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      fs: parseFloat(cs.fontSize),
      color: cs.color,
      r: R(el),
      text: (el.textContent || "").trim().slice(0, 48),
    };
  };
  const roots = [...document.querySelectorAll(".tvof, .tvpair, .tvd, .tvka, .lobbytv, .smtv, .kftv, .nstv, .act-salon")].filter(vis);
  roots.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height);
  const root = roots[0] || null;
  const barEl = [...document.querySelectorAll(".tvbar")].find(vis) || null;
  const keysEl = [...document.querySelectorAll(".tvkeys")].find(vis) || null;
  const bar = R(barEl);
  const keys = R(keysEl);
  const docEl = document.documentElement;
  const scroll = [docEl.scrollWidth, docEl.scrollHeight];
  const vw = innerWidth;
  const vh = innerHeight;

  const scopes = [root, keysEl, barEl].filter(Boolean);
  const textLeaves = [];
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll("*")) {
      if (el.closest("svg")) continue;
      if (!vis(el)) continue;
      const eigen = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (eigen) textLeaves.push(el);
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

  const contentEls = [...(root ? root.querySelectorAll("button, a[href], li, p, h1, h2, h3, span, img, svg, strong, time, label") : [])].filter((el) => vis(el) && !el.closest(".spb"));
  const oben = bar ? bar.b : 0;
  const ueber = contentEls
    .map((el) => ({ c: (el.className || "").toString().slice(0, 24), b: R(el) }))
    .filter((x) => x.b.t < oben - 1 || (keys && x.b.b > keys.t + 1))
    .slice(0, 6)
    .map((x) => `${x.c}:${x.b.t}-${x.b.b}`);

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
      if (vert || horz) clip.push({ c: (el.className || "").toString().slice(0, 22), sh: el.scrollHeight, ch: el.clientHeight });
    }
  }

  const out = {
    root: R(root),
    bar,
    keys,
    scroll,
    klein,
    ziele,
    ueber,
    clip,
    titel: T(root?.querySelector(".tvka__title")),
    datum: T(root?.querySelector(".tvka__date")),
    status: T(root?.querySelector(".tvka__status")),
    pill: T(root?.querySelector(".tvka__pill")),
  };
  if (root?.classList.contains("tvka")) {
    out.spiele = {
      card: R(root.querySelector(".tvs__card")),
      text: R(root.querySelector(".tvs__text")),
      bild: R(root.querySelector(".tvs__bild")),
      punkte: R(root.querySelector(".tvs__punkte")),
      viewport: R(root.querySelector(".tvs__viewport")),
      kategorie: T(root.querySelector(".tvs__kategorie")),
      label: T(root.querySelector(".tvs__label")),
      note: T(root.querySelector(".tvs__note")),
      btn: R(root.querySelector(".tvs__btn")),
    };
    const sel = root.getAttribute("data-tvka-page");
    if (sel === "haus" || sel === "essen") {
      const pre = sel === "haus" ? ".tvh" : ".tve";
      out.karten = [...root.querySelectorAll(`${pre}__card`)].map((c) => ({
        card: R(c),
        frame: R(c.querySelector(`${pre}__frame`)),
        label: T(c.querySelector(`${pre}__label`)),
        note: T(c.querySelector(`${pre}__note`)),
      }));
      out.row = R(root.querySelector(`${pre}__row`));
    }
  }
  if (root?.classList.contains("act-salon")) {
    out.salon = {
      raster: R(root.querySelector(".act-salon__raster")),
      qr: R(root.querySelector(".act-salon__qrrahmen")),
      code: T(root.querySelector(".act-salon__code")),
      teams: R(root.querySelector(".act-salon__teams")),
      team: R(root.querySelector(".act-salon__team")),
      aktionen: R(root.querySelector(".act-salon__aktionen")),
      start: R(root.querySelector("[data-act-lobby-start]")),
      zufall: R(root.querySelector("[data-act-team-zufall]")),
    };
  }
  return out;
}

async function schliesseLobby(page, codeRaw) {
  const c = String(codeRaw || "").replace(/\D/g, "").slice(0, 4);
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
      check(`${tag}: Leisten 56/56`, m.keys?.h === 56 && m.keys?.b === h && (m.bar ? m.bar.h === 56 && m.bar.t === 0 : true), `bar=${m.bar?.h ?? "nein"} keys=${m.keys?.h}`);
      check(
        `${tag}: Inhalt zwischen den Leisten`,
        Boolean(m.root && m.keys) && m.root.t >= (m.bar ? m.bar.b - 1 : -1) && m.root.b <= m.keys.t + 1,
        `root=${m.root?.t}-${m.root?.b} bar=${m.bar?.b ?? 0} keys=${m.keys?.t}`,
      );
      check(`${tag}: keine Überlappung`, m.ueber.length === 0, m.ueber.join(", "));
      check(`${tag}: kein Clipping`, m.clip.length === 0, JSON.stringify(m.clip));
      check(`${tag}: Text ab 28 px`, m.klein.length === 0, JSON.stringify(m.klein));
      check(`${tag}: Ziele ab 56 px`, m.ziele.length === 0, JSON.stringify(m.ziele));

      if (m.titel) {
        check(`${tag}: Seitentitel 40-44 px`, m.titel.fs >= 40 && m.titel.fs <= 44, `${m.titel.fs}px „${m.titel.text}“`);
        check(`${tag}: Datum über dem Titel`, Boolean(m.datum) && m.datum.r.b <= m.titel.r.t + 2, `date=${m.datum?.r.t}-${m.datum?.r.b} title=${m.titel.r.t}-${m.titel.r.b}`);
        check(`${tag}: Datum ruhig (nicht Messing)`, Boolean(m.datum) && m.datum.color !== "rgb(201, 162, 39)", m.datum?.color);
        const sichtbar = [m.status, m.pill].filter((x) => x && x.r && x.r.w > 0);
        if (m.status && m.status.r && m.status.r.w > 0) {
          check(`${tag}: Status rechts`, m.status.r.l >= m.titel.r.r + 8 && (!m.pill || m.pill.r.w === 0 || m.pill.r.r >= m.root.r - 60), `status=${m.status.r.l}-${m.status.r.r} titelR=${m.titel.r.r} pillR=${m.pill?.r.r}`);
        } else if (sichtbar.length) {
          const letztes = sichtbar[sichtbar.length - 1];
          check(`${tag}: Kopf rechts geschlossen`, letztes.r.r >= m.root.r - 60, `right=${letztes.r.r} rootR=${m.root.r}`);
        }
      }

      if (name === "spiele" && m.spiele) {
        const s = m.spiele;
        check(`${tag}: aktive Karte volle Breite`, Boolean(s.card) && s.card.w >= (h <= 520 ? m.root.w * 0.9 : h >= 1000 ? 1500 : m.root.w * 0.9), `card=${s.card?.w}/${m.root.w}`);
        check(`${tag}: Keyart rechts`, Boolean(s.bild && s.text) && s.bild.l >= s.text.r - 1 && s.bild.w >= s.card.w * 0.3, `textR=${s.text?.r} bild=${s.bild?.l}-${s.bild?.r}`);
        check(`${tag}: Kicker ≥ 28 px`, Boolean(s.kategorie) && s.kategorie.fs >= 28, `${s.kategorie?.fs}px`);
        check(`${tag}: Kartentitel ≥ 28 px`, Boolean(s.label) && s.label.fs >= 28, `${s.label?.fs}px`);
        check(`${tag}: Status ≥ 28 px`, Boolean(s.note) && s.note.fs >= 28, `${s.note?.fs}px`);
        check(`${tag}: Öffnen-Knopf 56 px`, Boolean(s.btn) && s.btn.h >= 56, `${s.btn?.h}px`);
        check(`${tag}: Punkte-Reihe unten`, Boolean(s.punkte && s.card) && s.punkte.t >= s.card.b - 1, `punkte=${s.punkte?.t} cardB=${s.card?.b}`);
        check(`${tag}: keine leere Fläche`, Boolean(s.viewport) && s.viewport.w >= Math.min(m.root.w * 0.9, 1600) && s.card.h >= 150, `viewport=${s.viewport?.w} cardH=${s.card?.h}`);
      }

      if ((name === "haus" || name === "essen") && m.karten) {
        check(`${tag}: Kartenreihe volle Breite`, Boolean(m.row) && m.row.w >= m.root.w * 0.9 && m.karten.length === 5, `row=${m.row?.w}/${m.root.w} n=${m.karten.length}`);
        if (h === 400) {
          const minBild = Math.min(...m.karten.map((k) => k.frame?.h ?? 0));
          check(`${tag}: Bilder mindestens 90 px`, minBild >= 90, `${minBild}px`);
        }
        const minBild = Math.min(...m.karten.map((k) => k.frame?.h ?? 0));
        if (h <= 520) check(`${tag}: Bilder füllen Resthöhe (≥ 90 px)`, minBild >= 90, `${minBild}px`);
        check(
          `${tag}: Beschriftungen zweizeilig, nichts abgeschnitten`,
          m.karten.every((k) => k.label?.r && k.note?.r && k.label.r.b <= k.note.r.t + 3 && k.note.r.b <= k.card.b + 3 && k.label.fs >= 28 && k.note.fs >= 28),
          JSON.stringify(m.karten.slice(0, 2).map((k) => ({ l: k.label?.r, ln: k.note?.r, c: k.card, lf: k.label?.fs, nf: k.note?.fs }))),
        );
      }

      if (name !== "tv" && name !== "koppeln") {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(70);
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(100);
        const fokus = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return { ok: false, why: "kein Fokus" };
          const b = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const frame = el.querySelector('.tvka__frame, [class$="__frame"]');
          const fcs = frame ? getComputedStyle(frame) : null;
          const rahmen = (cs.borderTopColor === "rgb(201, 162, 39)" && parseFloat(cs.borderTopWidth) >= 2) || Boolean(fcs && fcs.borderTopColor === "rgb(201, 162, 39)" && parseFloat(fcs.borderTopWidth) >= 2);
          const sichtbar = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || (cs.boxShadow && cs.boxShadow !== "none") || rahmen;
          const keys = document.querySelector(".tvkeys")?.getBoundingClientRect();
          const bar = document.querySelector(".tvbar")?.getBoundingClientRect();
          const inLeiste = Boolean(el.closest(".tvbar, .tvkeys"));
          const verdeckt = !inLeiste && (Boolean(bar && b.top < bar.bottom - 1) || Boolean(keys && b.bottom > keys.top + 1));
          return { ok: sichtbar && b.width >= 2 && b.height >= 2 && b.bottom > 0 && b.top < innerHeight && !verdeckt, why: `${el.tagName}.${(el.className || "").toString().slice(0, 24)}` };
        });
        check(`${tag}: Pfeilfokus sichtbar`, fokus.ok, fokus.why);
      }
      await page.close();
    }

    // Activity-Lobby (Party-Salon)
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
      const s = m.salon;
      check(`${tag}: QR größer (≥ 150 px)`, Boolean(s?.qr) && s.qr.w >= 150 && s.qr.h >= 150, `${s?.qr?.w}x${s?.qr?.h}`);
      check(`${tag}: Code größer (≥ 64 px)`, Boolean(s?.code) && s.code.fs >= 64, `${s?.code?.fs}px`);
      check(`${tag}: Teamkarten füllen rechte Restbreite`, Boolean(s?.teams && s.raster) && s.teams.w >= s.raster.w * 0.44 && s.teams.w >= s.raster.w * 0.44 && s.teams.l >= s.raster.l + s.raster.w * 0.45, `teams=${s?.teams?.w}/${s?.raster?.w} l=${s?.teams?.l}`);
      if (h <= 520) {
        check(`${tag}: Teams füllen die Resthöhe`, Boolean(s?.teams && s.raster) && s.teams.h >= s.raster.h * 0.85 && s.team.h >= s.raster.h * 0.35, `teamsH=${s?.teams?.h}/${s?.raster?.h} teamH=${s?.team?.h}`);
      }
      const blockOk = Boolean(s?.aktionen && s.raster && s.start && s.zufall) && s.start.h >= 56 && s.zufall.h >= 56 && s.aktionen.l < s.raster.l + s.raster.w * 0.55 &&
        (h > 520 || (s.aktionen.b <= s.raster.b + 2 && s.raster.b - s.aktionen.b <= 8));
      check(`${tag}: Start + Mischen als Block links unten`, blockOk, `akt=${JSON.stringify(s?.aktionen)} rasterB=${s?.raster?.b} startH=${s?.start?.h}`);
      const code = await page.locator("[data-act-lobby-code-value]").first().textContent().catch(() => "");
      await schliesseLobby(page, code);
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
