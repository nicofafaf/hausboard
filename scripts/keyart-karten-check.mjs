#!/usr/bin/env node
/**
 * Prüfung „Keyarts und Kartenmotive“ (Runde 2026-12-26).
 *
 * Prüft die geänderten Seiten nach dem Einbau der neuen KI-Bilder:
 *  - Bühne: /mehr, /fernbedienung, /bereich/spiele (1920×1080, 1280×720, 390×844)
 *  - Handy: /tag, /woche, /muell (1920×1080, 1280×720, 390×844)
 *  - TV: /tv/koppeln und die sechs TV-Unterseiten mit eigenem Keyart
 *    (/tv/essen/alltag, /tv/essen/sammlung, /tv/essen/duell, /tv/zug/ziehen,
 *     /tv/sonntag/ritual, /tv/erinnerung/abend) bei 1280×720 und 1920×1080
 *
 * Gemessen wird je Seite und Größe:
 *  - erwartetes Keyart bzw. erwartete Kartenmotive sind eingebunden und geladen
 *  - alle Dateien haben die richtige Größe (Keyarts 1920×1080, Karten 768×1024)
 *  - Schrift: am TV ab 28 px, sonst ab 16 px
 *  - Kontrast: ab 4,5:1 (Textfarbe inkl. Deckkraft gegen den dunklen Grund)
 *  - kein Scrollen am TV (Dokument und Wurzel), kein seitliches Scrollen sonst
 *  - nichts angeschnitten (Elemente außerhalb der Fläche ohne Scrollbehälter),
 *    kein abgeschnittener Text ohne Auslassungspunkte
 *  - Ziele ab 44 px (nur zur Information)
 *
 * Screenshots und Bericht liegen unter screenshots/keyart-karten/.
 * Aufruf: node scripts/keyart-karten-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const kit = await startTvCheck({
  stateSpecs: { FAMILY_STATE: "admin", SELINA_STATE: "selina", TV_STATE: "tv" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const FAMILY_STATE = kit.states.FAMILY_STATE;
const TV_STATE = kit.states.TV_STATE;
// Selina ist Familie, aber nicht mit dem TV gekoppelt: /fernbedienung zeigt so die Koppelseite.
const SELINA_STATE = kit.states.SELINA_STATE;
// "family_nach_tv" läuft nach den TV-Seiten: Der TV ist dann „online“, das Handy
// zeigt den Streifen „TV läuft“ oben – die Bühne muss trotzdem ganz passen.
const STATES = { family: FAMILY_STATE, selina: SELINA_STATE, tv: TV_STATE, family_nach_tv: FAMILY_STATE };
const STATE_REIHENFOLGE = ["family", "selina", "tv", "family_nach_tv"];
const OUT = path.join(process.cwd(), "screenshots", "keyart-karten");

const KA = "/art/keyart/start/";
const VIEWS_TV = [
  [1280, 720],
  [1920, 1080],
];
const VIEWS_ALL = [
  [390, 844],
  [1280, 720],
  [1920, 1080],
];

const SEITEN = [
  // --- Bühne (früher dunkle SVGs) ---
  {
    id: "mehr",
    pfad: "/mehr",
    art: "buehne",
    modus: "buehne",
    state: "family",
    bg: `${KA}mehr-detail.jpg`,
    karten: [
      { slug: "woche", art: "/art/karten/woche-v2.jpg" },
      { slug: "verlauf", art: "/art/karten/verlauf-v2.jpg" },
      { slug: "einkauf", art: "/art/karten/einkauf-v2.jpg" },
      { slug: "muell", art: "/art/karten/muell-v2.jpg" },
      { slug: "verwalten", art: "/art/karten/verwalten-v2.jpg" },
      { slug: "einstellungen", art: "/art/karten/einstellungen-v2.jpg" },
    ],
    viewports: VIEWS_ALL,
  },
  {
    // Neu seit der Ruhe-Runde: /fernbedienung ist die Koppelseite am Handy,
    // keine Big-Picture-Bühne mehr. Das alte Keyart bleibt als Datei geprüft.
    id: "fernbedienung",
    pfad: "/fernbedienung",
    art: "koppel",
    modus: "handy",
    state: "selina",
    bg: `${KA}fernbedienung-detail.jpg`,
    imBild: false,
    viewports: VIEWS_ALL,
  },
  {
    id: "bereich-spiele",
    pfad: "/bereich/spiele",
    art: "buehne",
    modus: "buehne",
    state: "family",
    bg: `${KA}spiele-bereich-detail.jpg`,
    karten: [
      { slug: "familieparty", art: "/art/karten/familieparty-v2.jpg" },
      { slug: "activity", art: "/art/karten/activity-v2.jpg" },
      { slug: "solo", art: "/art/karten/solo-v2.jpg" },
      { slug: "partie", art: "/art/karten/partie-v2.jpg" },
      { slug: "bestenliste", art: "/art/karten/bestenliste-v2.jpg" },
    ],
    viewports: VIEWS_ALL,
  },
  // --- Handy-Seiten ---
  {
    id: "tag",
    pfad: "/tag",
    art: "handy",
    modus: "handy",
    state: "family",
    bg: `${KA}tag-detail.jpg`,
    viewports: VIEWS_ALL,
  },
  {
    id: "woche",
    pfad: "/woche",
    art: "rhp",
    modus: "handy",
    state: "family",
    bg: `${KA}woche-detail.jpg`,
    imBild: false,
    viewports: VIEWS_ALL,
  },
  {
    id: "muell",
    pfad: "/muell",
    art: "rhp",
    modus: "handy",
    state: "family",
    bg: `${KA}muell-handy-detail.jpg`,
    imBild: false,
    viewports: VIEWS_ALL,
  },
  // --- TV-Unterseiten mit eigenem Keyart ---
  {
    id: "tv-essen-alltag",
    pfad: "/tv/essen/alltag",
    art: "tvka",
    modus: "tv",
    state: "tv",
    bg: `${KA}essen-box-detail.jpg`,
    viewports: VIEWS_TV,
  },
  {
    id: "tv-essen-sammlung",
    pfad: "/tv/essen/sammlung",
    art: "tvka",
    modus: "tv",
    state: "tv",
    bg: `${KA}essen-sammlung-detail.jpg`,
    viewports: VIEWS_TV,
  },
  {
    id: "tv-essen-duell",
    pfad: "/tv/essen/duell",
    art: "tvka",
    modus: "tv",
    state: "tv",
    bg: `${KA}essen-duell-detail.jpg`,
    viewports: VIEWS_TV,
  },
  {
    id: "tv-zug-ziehen",
    pfad: "/tv/zug/ziehen",
    art: "tvka",
    modus: "tv",
    state: "tv",
    bg: `${KA}zug-ziehen-detail.jpg`,
    viewports: VIEWS_TV,
  },
  {
    id: "tv-sonntag-ritual",
    pfad: "/tv/sonntag/ritual",
    art: "tvka",
    modus: "tv",
    state: "tv",
    bg: `${KA}sonntag-ritual-detail.jpg`,
    viewports: VIEWS_TV,
  },
  {
    id: "tv-erinnerung-abend",
    pfad: "/tv/erinnerung/abend",
    art: "tvka",
    modus: "tv",
    state: "tv",
    bg: `${KA}erinnerung-abend-detail.jpg`,
    viewports: VIEWS_TV,
  },
  {
    id: "tv-koppeln",
    pfad: "/tv/koppeln",
    art: "tvpair",
    modus: "tv",
    state: "tv",
    bg: `${KA}koppeln-detail.jpg`,
    viewports: VIEWS_TV,
  },
  // --- Zusatz: Bühne bei laufendem TV (Streifen „TV läuft“ über der Seite) ---
  {
    id: "mehr-tv-laeuft",
    pfad: "/mehr",
    art: "buehne",
    modus: "buehne",
    state: "family_nach_tv",
    banner: true,
    bg: `${KA}mehr-detail.jpg`,
    karten: [
      { slug: "woche", art: "/art/karten/woche-v2.jpg" },
      { slug: "verlauf", art: "/art/karten/verlauf-v2.jpg" },
      { slug: "einkauf", art: "/art/karten/einkauf-v2.jpg" },
      { slug: "muell", art: "/art/karten/muell-v2.jpg" },
      { slug: "verwalten", art: "/art/karten/verwalten-v2.jpg" },
      { slug: "einstellungen", art: "/art/karten/einstellungen-v2.jpg" },
    ],
    viewports: [[1920, 1080]],
  },
];

/** Alle neuen Dateien mit Soll-Größe (Pixel). */
const DATEIEN = [
  ...SEITEN.map((s) => ({ pfad: s.bg, w: 1920, h: 1080, rolle: "keyart" })),
  ...SEITEN.flatMap((s) => (s.karten ?? []).map((k) => ({ pfad: k.art, w: 768, h: 1024, rolle: "karte" }))),
];

const bericht = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  ok: true,
  dateien: { geprueft: 0, fehler: [] },
  seiten: [],
  kunst: null,
};
bericht.fehlschlaege = [];
const fehl = (key, detail) => {
  bericht.ok = false;
  bericht.fehlschlaege.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 600));
};

function jpegSize(file) {
  let b;
  try {
    b = fs.readFileSync(file);
  } catch {
    return null;
  }
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) {
      i++;
      continue;
    }
    const m = b[i + 1];
    if (m === 0xff) {
      i++;
      continue;
    }
    if (m === 0xd8 || m === 0xd9 || (m >= 0xd0 && m <= 0xd7)) {
      i += 2;
      continue;
    }
    if (m === 0xc0 || m === 0xc1 || m === 0xc2) {
      return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    }
    const len = b.readUInt16BE(i + 2);
    if (len < 2) break;
    i += 2 + len;
  }
  return null;
}

/** Prüft, ob alle erwarteten Dateien da sind und die richtige Größe haben. */
function pruefeDateien() {
  const gesehen = new Set();
  for (const d of DATEIEN) {
    if (gesehen.has(d.pfad)) continue;
    gesehen.add(d.pfad);
    bericht.dateien.geprueft++;
    const file = path.join(process.cwd(), "public", d.pfad);
    const size = jpegSize(file);
    if (!size) {
      bericht.dateien.fehler.push({ pfad: d.pfad, grund: "Datei fehlt oder ist kein JPEG" });
      continue;
    }
    if (size.w !== d.w || size.h !== d.h) {
      bericht.dateien.fehler.push({ pfad: d.pfad, grund: `falsche Größe ${size.w}×${size.h}, erwartet ${d.w}×${d.h}` });
    }
  }
  for (const f of bericht.dateien.fehler) fehl(`datei-${f.pfad}`, f);
}

const messen = ({ art, modus }) => {
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const lum = (rgb) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const contrast = (fg, bg) => {
    const a = fg.length >= 4 ? fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3])) : fg.slice(0, 3);
    const la = lum(a);
    const lb = lum(bg);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const backgroundOf = (el) => {
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const rgb = parseRGB(cs.backgroundColor);
      if (rgb.length >= 3 && (rgb[3] ?? 1) > 0.5) return rgb.slice(0, 3);
      cur = cur.parentElement;
    }
    return [11, 13, 16];
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const rectOf = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) };
  };
  const cls = (el) => String(el.className?.baseVal ?? el.className ?? el.tagName ?? "").slice(0, 48);

  const autoArt = () => {
    if (document.querySelector("[data-rhp-root]")) return "rhp";
    if (document.querySelector("main.koppel")) return "koppel";
    if (document.querySelector("[data-tvka-root]")) return "tvka";
    if (document.querySelector("main.tvpair")) return "tvpair";
    if (document.querySelector("main.wtv")) return "wtv";
    if (document.querySelector("[data-bp-root]")) return "buehne";
    if (document.querySelector("section.stage--detail")) return "detail";
    if (document.querySelector("[data-hpage]")) return "handy";
    return null;
  };
  const artJetzt = art === "auto" ? autoArt() : art;
  const rootSel = {
    tvka: "[data-tvka-root]",
    tvpair: "main.tvpair",
    wtv: "main.wtv",
    buehne: "[data-bp-root]",
    detail: "section.stage--detail",
    handy: "[data-hpage]",
    rhp: "[data-rhp-root]",
    koppel: "main.koppel",
  }[artJetzt];
  const root = rootSel ? document.querySelector(rootSel) : null;
  if (!root) return { fehlt: true, titel: document.title, pfad: location.pathname, artJetzt };

  // --- Text: Größe und Kontrast ---
  let minFont = 999;
  let minFontText = "";
  let minContrast = 99;
  let minContrastText = "";
  const lowContrast = [];
  const seen = new Set();
  const skipText = '[aria-hidden="true"], script, style, noscript, .bp__sr, .tvka__sr, .wtv__sr, .sr-only';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (el.closest(skipText)) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 36);
    }
    const bg = backgroundOf(el);
    const cr = Number(contrast(parseRGB(cs.color), bg).toFixed(2));
    if (cr < minContrast) {
      minContrast = cr;
      minContrastText = `${text.slice(0, 28)} (${cs.color} auf rgb(${bg.join(", ")}))`;
    }
    if (cr < 4.5) lowContrast.push({ text: text.slice(0, 30), px: size, color: cs.color, bg: `rgb(${bg.join(", ")})`, contrast: cr });
  }

  // --- Scrollen ---
  const doc = document.documentElement;
  const scrollers = [];
  for (const el of root.querySelectorAll("*")) {
    const cs = getComputedStyle(el);
    if (!["auto", "scroll"].includes(cs.overflowX) && !["auto", "scroll"].includes(cs.overflowY)) continue;
    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) {
      scrollers.push({ cls: cls(el), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight });
    }
  }
  const scroll = {
    innen: `${innerWidth}x${innerHeight}`,
    docW: doc.scrollWidth,
    docH: doc.scrollHeight,
    docScrollX: Math.round(window.scrollX),
    docScrollY: Math.round(window.scrollY),
    rootW: root.scrollWidth,
    rootH: root.scrollHeight,
    rootCW: root.clientWidth,
    rootCH: root.clientHeight,
    scrollers,
  };

  // --- Angeschnitten ---
  const deco = (el) => !!el.closest('[aria-hidden="true"]');
  const rhpScrollY = artJetzt === "rhp" && innerWidth <= 768;
  const scrollerOf = (el) => {
    let cur = el.parentElement;
    while (cur && cur !== root && cur !== document.body && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      const ox = cs.overflowX;
      const oy = cs.overflowY;
      if (["auto", "scroll"].includes(ox) || ["auto", "scroll"].includes(oy)) return cur;
      if ((ox === "hidden" || oy === "hidden") && (cur.scrollWidth > cur.clientWidth + 1 || cur.scrollHeight > cur.clientHeight + 1)) return cur;
      cur = cur.parentElement;
    }
    return null;
  };
  const cut = [];
  const peek = [];
  for (const el of root.querySelectorAll("*")) {
    const tag = el.tagName;
    if (["IMG", "SVG", "PATH", "BR", "HR", "SOURCE", "CANVAS", "VIDEO", "SCRIPT", "STYLE", "CIRCLE", "RECT", "LINE", "POLYLINE", "POLYGON"].includes(tag)) continue;
    if (deco(el)) continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const inter = r.right > 0.5 && r.left < innerWidth - 0.5 && r.bottom > 0.5 && r.top < innerHeight - 0.5;
    if (!inter) continue;
    const outV = rhpScrollY
      ? r.left < -1 || r.right > innerWidth + 1
      : r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
    const sc = scrollerOf(el);
    if (outV) {
      const info = { cls: cls(el), ...rectOf(el), scroller: sc ? cls(sc) : null };
      if (sc) peek.push(info);
      else cut.push(info);
      continue;
    }
    if (sc) {
      const s = sc.getBoundingClientRect();
      if (r.left < s.left - 2 || r.right > s.right + 2 || r.top < s.top - 2 || r.bottom > s.bottom + 2) {
        peek.push({ cls: cls(el), ...rectOf(el), scroller: cls(sc) });
      }
    }
  }

  // --- Abgeschnittener Text ---
  const clipped = [];
  const textSel = [
    ".tvka__title",
    ".tvka__status",
    ".tvka__pill",
    ".tvka__date",
    ".tvka__word",
    ".tvka__clock",
    ".tvpair__title",
    ".tvpair__kicker",
    ".tvpair__hint",
    ".tvpair__brand",
    ".bp__title",
    ".bp__hint",
    ".bp__tab",
    ".bp__foot",
    ".wtv__title",
    ".wtv__meta",
    ".wtv__page",
    ".wtv__name",
    ".wtv__meal",
    ".hstart__title",
    ".hstart__status",
    ".hstart__pill",
    ".hstart__label",
    ".htag__title",
    ".htag__points",
    ".stage__head h1",
    ".detail h1",
    ".detail h2",
    ".detail h3",
  ].join(", ");
  for (const el of root.querySelectorAll(textSel)) {
    if (el.closest(skipText)) continue;
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const clippedW = el.scrollWidth > Math.ceil(r.width) + 1;
    const clippedH = el.scrollHeight > Math.ceil(r.height) + 1 && cs.overflowY !== "visible";
    if (clippedW || clippedH) {
      clipped.push({
        cls: cls(el),
        text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40),
        sw: el.scrollWidth,
        w: Math.round(r.width),
        sh: el.scrollHeight,
        h: Math.round(r.height),
        ellipsis: cs.textOverflow === "ellipsis",
      });
    }
  }

  // --- Bilder ---
  const imgs = [...root.querySelectorAll("img")];
  const kaputt = imgs
    .filter((i) => !i.complete || i.naturalWidth === 0)
    .map((i) => i.getAttribute("src") ?? "(ohne src)");
  const pickBg = () => {
    if (artJetzt === "rhp" || artJetzt === "koppel") return null;
    if (artJetzt === "tvka") return root.querySelector(".tvka__bg.is-active img") ?? root.querySelector(".tvka__backdrop > img");
    if (artJetzt === "buehne") return root.querySelector(".bp__bgimg");
    if (artJetzt === "tvpair") return root.querySelector(".tvpair__bgimg");
    if (artJetzt === "wtv") return root.querySelector(".wtv__bgimg");
    if (artJetzt === "detail") return root.querySelector(".stage__artimg");
    if (artJetzt === "handy") return root.querySelector(".hpage__bgimg");
    return null;
  };
  const bgImg = pickBg();
  const bg = bgImg
    ? {
        src: bgImg.getAttribute("src"),
        currentSrc: bgImg.currentSrc,
        responsive: Boolean(bgImg.getAttribute("srcset")),
        complete: bgImg.complete,
        natW: bgImg.naturalWidth,
        natH: bgImg.naturalHeight,
        opacity: getComputedStyle(bgImg).opacity,
      }
    : null;
  const tvBgBilder = artJetzt === "tvka" ? [...root.querySelectorAll(".tvka__bgimg")].map((i) => i.getAttribute("src")) : null;
  const karten = [...root.querySelectorAll("[data-bp-card]")].map((c) => {
    const img = c.querySelector(".bp__img");
    return {
      slug: c.getAttribute("data-bp-card"),
      art: img?.getAttribute("src") ?? null,
      natW: img?.naturalWidth ?? 0,
      natH: img?.naturalHeight ?? 0,
      complete: img?.complete ?? false,
    };
  });
  const aktiv = root.querySelector(".bp__card.is-active")?.getAttribute("data-bp-active") ?? root.querySelector(".bp__card.is-active")?.getAttribute("data-bp-card") ?? null;
  const tvliveEl = document.querySelector(".tvlive");
  const tvlive = tvliveEl ? { h: Math.round(tvliveEl.getBoundingClientRect().height), text: (tvliveEl.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40) } : null;

  // --- Ziele (nur zur Information) ---
  const ziele = [...root.querySelectorAll('a[href], button, [role="button"], [tabindex="0"]')]
    .filter((el) => !deco(el) && visible(el))
    .map((el) => ({ text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 24), ...rectOf(el) }));
  const kleineZiele = ziele.filter((z) => z.w < 44 || z.h < 44);

  return {
    titel: document.title,
    pfad: location.pathname,
    artJetzt,
    schrift: { min: minFont, text: minFontText },
    kontrast: { min: minContrast, text: minContrastText, niedrig: lowContrast },
    scroll,
    anschnitt: { cut, peek },
    abgeschnitten: clipped,
    bilder: { anzahl: imgs.length, kaputt, bg, tvBgBilder, aktiv, karten },
    ziele: { anzahl: ziele.length, kleine: kleineZiele },
    tvlive,
  };
};

function launchEnv() {
  const ld = [
    path.join(process.cwd(), "artifacts/chromedeps/usr/lib/x86_64-linux-gnu"),
    path.join(process.cwd(), "artifacts/chromedeps/usr/lib"),
  ].filter((p) => fs.existsSync(p));
  const fontconf = path.join(process.cwd(), "artifacts/keyart/fonts.conf");
  const env = { ...process.env };
  if (ld.length) env.LD_LIBRARY_PATH = [...ld, env.LD_LIBRARY_PATH ?? ""].filter(Boolean).join(":");
  if (fs.existsSync(fontconf)) env.FONTCONFIG_FILE = fontconf;
  return env;
}

async function main() {
  for (const f of [FAMILY_STATE, SELINA_STATE, TV_STATE]) {
    if (!fs.existsSync(f)) fehl(`state-${path.basename(f)}`, { grund: "Anmelde-Zustand fehlt; zuerst artifacts/keyart-neu/make-states.mjs bzw. make-unpaired-state.mjs laufen lassen" });
  }
  pruefeDateien();
  fs.mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
    env: launchEnv(),
  });

  // Erst Familie und Selina (TV aus), dann die TV-Seiten, zuletzt die Bühne bei laufendem TV.
  for (const stateKey of STATE_REIHENFOLGE) {
    // Der Streifen „TV läuft“ braucht ein frisches Lebenszeichen (3,5 s). Im
    // langsamen Dev-Server dauert der Seitenaufbau länger als das; deshalb
    // bleibt für den Durchgang „family_nach_tv“ ein TV auf einer meldenden
    // Seite offen (im schnellen Betrieb genügt der letzte TV-Besuch).
    let tvWach = null;
    if (stateKey === "family_nach_tv") {
      const wachCtx = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        storageState: TV_STATE,
        deviceScaleFactor: 1,
      });
      const wachPage = await wachCtx.newPage();
      await wachPage.goto(`${BASE}/tv/essen/alltag`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
      await wachPage.waitForTimeout(1200);
      tvWach = wachCtx;
    }
    for (const [breite, hoehe] of VIEWS_ALL) {
      const stateFile = STATES[stateKey];
      if (!fs.existsSync(stateFile)) continue;
      const seiten = SEITEN.filter((s) => s.state === stateKey && s.viewports.some(([w, h]) => w === breite && h === hoehe));
      if (!seiten.length) continue;
      const ctx = await browser.newContext({
        viewport: { width: breite, height: hoehe },
        storageState: stateFile,
        deviceScaleFactor: 1,
      });
      for (const seite of seiten) {
        const page = await ctx.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(String(e)));
        const eintrag = {
          id: seite.id,
          pfad: seite.pfad,
          viewport: `${breite}x${hoehe}`,
          modus: seite.modus,
          screenshot: `screenshots/keyart-karten/${seite.id}-${breite}x${hoehe}.png`,
          ok: true,
          fehler: [],
        };
        const note = (key, detail) => {
          eintrag.ok = false;
          eintrag.fehler.push({ key, detail });
          fehl(`${seite.id}-${breite}x${hoehe}-${key}`, detail);
        };
        try {
          const res = await page.goto(`${BASE}${seite.pfad}`, { waitUntil: "domcontentloaded", timeout: 30000 });
          eintrag.status = res?.status() ?? 0;
          await page.waitForLoadState("load", { timeout: 10000 }).catch(() => {});
          await page.waitForTimeout(900);
          // Alle Bilder (auch nachladende) laden lassen.
          await page
            .evaluate(() => {
              for (const img of document.querySelectorAll("img")) img.loading = "eager";
            })
            .catch(() => {});
          await page
            .waitForFunction(
              () => [...document.querySelectorAll("img")].every((img) => img.complete),
              null,
              { timeout: 8000 },
            )
            .catch(() => {});
          if (seite.banner) {
            await page.waitForSelector(".tvlive", { timeout: 5000 }).catch(() => {});
            await page.waitForTimeout(400);
          }

          const m = await page.evaluate(messen, { art: seite.art, modus: seite.modus });
          eintrag.tvlive = m.tvlive ?? null;
          eintrag.art = m.artJetzt ?? seite.art;
          eintrag.seite = m.pfad ?? null;
          await page.screenshot({ path: path.join(process.cwd(), eintrag.screenshot) });

          if (eintrag.status !== 200) note("status", { status: eintrag.status });
          if (seite.banner && !(m.tvlive && m.tvlive.h > 0)) note("banner-fehlt", { grund: "Streifen „TV läuft“ war nicht sichtbar" });
          if (m.fehlt) {
            note("wurzel", { grund: "Wurzelelement der Seite nicht gefunden", titel: m.titel });
            bericht.seiten.push(eintrag);
            console.log("FAIL", eintrag.id, eintrag.viewport, JSON.stringify(eintrag.fehler).slice(0, 300));
            await page.close();
            continue;
          }
          if (new URL(page.url()).pathname !== seite.pfad) note("umleitung", { ist: new URL(page.url()).pathname, soll: seite.pfad });

          const tv = seite.modus === "tv" || (seite.art === "auto" && eintrag.art === "wtv");
          const rhp = eintrag.art === "rhp";
          const minSchrift = tv || rhp ? 28 : 16;
          eintrag.schrift = m.schrift;
          eintrag.kontrast = { min: m.kontrast.min, text: m.kontrast.text, niedrig: m.kontrast.niedrig };
          eintrag.scroll = m.scroll;
          eintrag.anschnitt = { cut: m.anschnitt.cut.length, peek: m.anschnitt.peek.length, cutListe: m.anschnitt.cut, peekListe: m.anschnitt.peek.slice(0, 12) };
          eintrag.abgeschnitten = m.abgeschnitten;
          eintrag.bilder = m.bilder;
          eintrag.ziele = { anzahl: m.ziele.anzahl, kleine: m.ziele.kleine };

          // Schrift
          if (!(m.schrift.min >= minSchrift)) note("schrift", { min: m.schrift.min, soll: minSchrift, text: m.schrift.text });
          // Kontrast
          if (!(m.kontrast.min >= 4.5)) note("kontrast", { min: m.kontrast.min, text: m.kontrast.text, niedrig: m.kontrast.niedrig.slice(0, 6) });
          // Scrollen
          const s = m.scroll;
          if (s.docW > s.innen.split("x")[0] * 1 + 1 || s.docScrollX !== 0) note("scroll-x", s);
          const schmal = Number(s.innen.split("x")[0]) <= 768;
          if (tv) {
            if (s.docH > Number(s.innen.split("x")[1]) + 1 || s.docScrollY !== 0) note("scroll-doc", s);
            if (s.rootH > s.rootCH + 1 || s.rootW > s.rootCW + 1) note("scroll-tv", s);
          } else if (rhp && schmal) {
            // Die ruhigen TV-Seiten (/muell, /woche) scrollen am Handy bewusst
            // senkrecht; waagerecht und am Fernseher bleibt Scrollen verboten.
            if (s.rootW > s.rootCW + 1) note("scroll-tv", s);
          } else if (s.docH > Number(s.innen.split("x")[1]) + 1 || s.docScrollY !== 0) {
            // Handy-Seiten: das Dokument selbst darf nicht scrollen (nur ein innerer Bereich).
            eintrag.hinweis = "Dokument scrollt";
            note("scroll-doc", { docH: s.docH, innen: s.innen, scrollers: s.scrollers });
          }
          // Angeschnitten
          if (m.anschnitt.cut.length) note("angeschnitten", m.anschnitt.cut.slice(0, 8));
          const hartAbgeschnitten = m.abgeschnitten.filter((c) => !c.ellipsis);
          if (hartAbgeschnitten.length) note("text-abgeschnitten", hartAbgeschnitten.slice(0, 6));
          // Bilder: alte Bühnen zeigen das Keyart als 1920×1080-JPG; /tag nutzt
          // srcSet (AVIF-Varianten mit 16:9, früher WebP). Die ruhigen Seiten
          // /muell, /woche und die Koppelseite /fernbedienung tragen kein
          // Keyart mehr; ihre alten Dateien bleiben trotzdem in DATEIEN geprüft.
          if (seite.imBild !== false) {
            const bg = m.bilder.bg;
            const bgPfad = bg?.currentSrc ? new URL(bg.currentSrc, BASE).pathname : "";
            const basis = seite.bg.replace(/\.jpg$/, "");
            const variantOk =
              bg?.responsive === true &&
              bgPfad.startsWith(`${basis}-`) &&
              /-\d+\.(webp|avif)$/.test(bgPfad) &&
              bg.natH > 0 &&
              Math.abs(bg.natW / bg.natH - 16 / 9) <= 0.02;
            const jpgOk = bg?.complete === true && bg?.natW === 1920 && bg?.natH === 1080;
            if (!(bg?.responsive ? variantOk : jpgOk)) {
              note("keyart", { soll: seite.bg, ist: bg });
            }
            const bgIst = bg?.src ? new URL(bg.src, BASE).pathname : null;
            if (bgIst !== seite.bg) note("keyart-pfad", { soll: seite.bg, ist: bgIst });
          }
          if (m.bilder.kaputt.length) note("bilder-kaputt", m.bilder.kaputt);
          // Karten (Bühne)
          if (seite.karten) {
            const soll = seite.karten;
            const ist = m.bilder.karten;
            if (ist.length !== soll.length) note("karten-anzahl", { soll: soll.length, ist: ist.length });
            for (const k of soll) {
              const treffer = ist.find((i) => i.slug === k.slug);
              if (!treffer) note(`karte-${k.slug}`, { grund: "Karte fehlt" });
              else if (treffer.art !== k.art) note(`karte-${k.slug}-art`, { soll: k.art, ist: treffer.art });
              else if (!treffer.complete || treffer.natW !== 768 || treffer.natH !== 1024) note(`karte-${k.slug}-bild`, treffer);
            }
            if (m.bilder.aktiv !== soll[0].slug) eintrag.aktiveKarte = m.bilder.aktiv;
          }
          // TV-Bildschichten (tvka): alle geladen, aktive Schicht ist das erwartete Keyart
          if (m.bilder.tvBgBilder) {
            const fehlend = m.bilder.tvBgBilder.filter((x) => !x);
            if (fehlend.length) note("tv-bg", fehlend);
          }
          eintrag.pageErrors = errors;
          if (errors.length) note("pageerror", errors.slice(0, 3));
        } catch (err) {
          note("ausnahme", String(err).slice(0, 400));
        }
        bericht.seiten.push(eintrag);
        console.log(
          eintrag.ok ? "ok  " : "FAIL",
          eintrag.id.padEnd(20),
          eintrag.viewport.padEnd(10),
          `schrift=${eintrag.schrift?.min ?? "-"}`,
          `kontrast=${eintrag.kontrast?.min ?? "-"}`,
          `cut=${eintrag.anschnitt?.cut ?? "-"}`,
          `peek=${eintrag.anschnitt?.peek ?? "-"}`,
          `bilder=${eintrag.bilder?.kaputt?.length ?? "-"}`,
        );
        await page.close();
      }
      await ctx.close();
    }
    if (tvWach) await tvWach.close();
  }

  // --- Galerie /dev/kunst (nur Admin): alle neuen Bilder laden ---
  if (fs.existsSync(FAMILY_STATE)) {
    try {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: FAMILY_STATE, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const res = await page.goto(`${BASE}/dev/kunst`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForLoadState("load", { timeout: 10000 }).catch(() => {});
      await page.waitForFunction(() => [...document.querySelectorAll("img")].every((img) => img.complete), null, { timeout: 15000 }).catch(() => {});
      const kunst = await page.evaluate(() => {
        const imgs = [...document.querySelectorAll("img")];
        return {
          pfad: location.pathname,
          anzahl: imgs.length,
          kaputt: imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.getAttribute("src")),
          werke: document.querySelectorAll("article.werk").length,
          groessen: [...new Set(imgs.map((i) => `${i.naturalWidth}x${i.naturalHeight}`))].sort(),
        };
      });
      bericht.kunst = { status: res?.status() ?? 0, ...kunst };
      if (bericht.kunst.status !== 200 || kunst.pfad !== "/dev/kunst") fehl("kunst-zugriff", bericht.kunst);
      if (kunst.kaputt.length) fehl("kunst-bilder", kunst.kaputt);
      // 26 Bilder aus der Keyart-Runde und das Activity-Kartenmotiv.
      if (kunst.werke !== 27) fehl("kunst-werke", { soll: 27, ist: kunst.werke });
      console.log("ok  ", "dev/kunst".padEnd(20), `werke=${kunst.werke}`, `bilder=${kunst.anzahl}`, `groessen=${kunst.groessen.join(",")}`);
      await ctx.close();
    } catch (err) {
      fehl("kunst-ausnahme", String(err).slice(0, 300));
    }
  }

  await browser.close();
  delete bericht.seiten;
  fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(bericht, null, 2));
  console.log(bericht.ok ? "\nALLES OK" : `\nFEHLER: ${bericht.fehlschlaege.length}`);
  console.log("Bericht:", path.relative(process.cwd(), path.join(OUT, "messung.json")));
  process.exit(bericht.ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
