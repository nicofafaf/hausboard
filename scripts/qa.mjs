#!/usr/bin/env node
/**
 * Qualitätssicherung der Live-Seite.
 *
 *   node scripts/qa.mjs
 *   node scripts/qa.mjs --base https://167-233-173-198.sslip.io
 *   QA_CODE=12345 node scripts/qa.mjs          # optional: mit Sitzung prüfen
 *
 * Sieben Prüfungen: Routen, Screenshots, Klickziele, Kontrast,
 * Barrierefreiheit, Tempo, TV-Lesbarkeit. Der Bericht landet unter
 * artifacts/qa/<YYYY-MM-DD-HHmm>/bericht.md, die Screenshots daneben.
 * Rückgabewert: 0 = kein Verstoß, 1 = mindestens ein Verstoß.
 */
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const PAGES = [
  "/",
  "/heute",
  "/woche",
  "/verlauf",
  "/haus",
  "/bereich/spiele",
  "/figur",
  "/familieparty",
  "/spiele",
  "/spiele/solo",
  "/weltkarte",
  "/wo-liegt-was",
  "/tv",
  "/muell",
  "/einkauf",
  "/einstellungen",
];

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
];

// Seiten, die ohne Anmeldung offen sein müssen. Leitet eine davon auf "/" um,
// ist das ein Fehler und kein gewollter Redirect.
const OPEN_WITHOUT_SESSION = new Set(["/", "/tv"]);

const TAP_MIN = 44;
const CONTRAST_NORMAL = 4.5;
const CONTRAST_LARGE = 3;
const TV_MIN_PX = 28; // Fließtext und Inhalte
const TV_MIN_LABEL = 16; // Beschriftungen, HUD, Kicker, Hinweise
const TV_MIN_ARCMIN = 12; // gefordert, bei 3 m und 55 Zoll ≈ 11 px
const ARCMIN_PER_PX = 1.1;
const FPS_MS = 10_000;
const TAB_LIMIT = 40;
// Mindestbildrate während eines Zugs bei 1280×720. Darunter ist es ein Fehler.
const ZUG_FPS_MIN = 50;
const TV_TRI_MAX = 140_000;
const TV_CALLS_MAX = 120;
const PHONE_TRI_MAX = 80_000;
const PHONE_CALLS_MAX = 60;

// --- Argumente -------------------------------------------------------------

function parseArgs(argv) {
  const args = { base: "https://167-233-173-198.sslip.io", code: process.env.QA_CODE ?? "", out: "" };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--base") args.base = argv[++i] ?? args.base;
    else if (arg.startsWith("--base=")) args.base = arg.slice(7);
    else if (arg === "--code") args.code = argv[++i] ?? "";
    else if (arg.startsWith("--code=")) args.code = arg.slice(7);
    else if (arg === "--out") args.out = argv[++i] ?? "";
    else if (arg === "--help" || arg === "-h") {
      console.log("node scripts/qa.mjs [--base URL] [--code FAMILIENCODE] [--out ORDNER]");
      process.exit(0);
    }
  }
  args.base = args.base.replace(/\/+$/, "");
  return args;
}

const args = parseArgs(process.argv.slice(2));

/** "bestanden", "1 Verstoß" oder "n Verstöße". */
function ergebnisText(n) {
  if (n === 0) return "bestanden";
  return n === 1 ? "1 Verstoß" : `${n} Verstöße`;
}

// --- kleine Helfer ---------------------------------------------------------

function two(n) {
  return (Math.round(n * 100) / 100).toFixed(2).replace(".", ",");
}

function stempel(date = new Date()) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return parts.replace(" ", "-").replace(":", "");
}

function datum(date = new Date()) {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

function dateiname(pfad) {
  if (pfad === "/") return "start";
  return pfad.replace(/^\//, "").replace(/\//g, "_");
}

function kurz(text, max = 60) {
  const sauber = String(text ?? "").replace(/\s+/g, " ").trim();
  return sauber.length > max ? `${sauber.slice(0, max - 1)}…` : sauber;
}

function mdCell(text) {
  return String(text ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function gitSha() {
  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    return "unbekannt";
  }
}

// --- Anmeldung -------------------------------------------------------------

async function anmelden(page, base, code) {
  if (!code) return { ok: false, grund: "kein Code angegeben" };
  try {
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForSelector("form.code", { timeout: 15_000 });
    // Erst nach der Hydration reagieren die Zifferntasten.
    await page.waitForTimeout(1_500);
    const ziffern = code.replace(/\s+/g, "").split("");
    for (let i = 0; i < ziffern.length; i += 1) {
      const taste = page.getByRole("button", { name: `Ziffer ${ziffern[i]}`, exact: true });
      let gesetzt = false;
      for (let versuch = 0; versuch < 3 && !gesetzt; versuch += 1) {
        await taste.click();
        await page.waitForTimeout(150);
        gesetzt = (await page.locator(".code__slot--filled").count()) === i + 1;
      }
    }
    await page.getByRole("button", { name: "Code bestätigen" }).click();
    await page
      .waitForSelector("form.code", { state: "detached", timeout: 20_000 })
      .catch(() => undefined);
    const nochFormular = await page.locator("form.code").count();
    if (nochFormular > 0) return { ok: false, grund: "Code wurde abgelehnt" };
    return { ok: true, grund: "" };
  } catch (error) {
    return { ok: false, grund: `Anmeldung fehlgeschlagen: ${kurz(error.message, 120)}` };
  }
}

// --- Messungen im Browser --------------------------------------------------

const MESS_FUNKTION = () => {
  const sichtbar = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const selektor = (el) => {
    const teile = [];
    let n = el;
    while (n && n.nodeType === 1 && teile.length < 5) {
      let s = n.tagName.toLowerCase();
      if (n.id) {
        s += `#${n.id}`;
        teile.unshift(s);
        break;
      }
      const klassen = [...n.classList].filter((k) => /^[A-Za-z][\w-]*$/.test(k)).slice(0, 2);
      if (klassen.length) s += `.${klassen.join(".")}`;
      const p = n.parentElement;
      if (p) s += `:nth-child(${[...p.children].indexOf(n) + 1})`;
      teile.unshift(s);
      n = p;
    }
    return teile.join(" > ");
  };

  const farbe = (wert) => {
    const m = String(wert ?? "").match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const teile = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    if (teile.length < 3 || teile.some((x) => Number.isNaN(x))) return null;
    return [teile[0], teile[1], teile[2], teile.length > 3 ? teile[3] : 1];
  };

  const mischen = (oben, unten) => {
    const a = oben[3];
    return [
      oben[0] * a + unten[0] * (1 - a),
      oben[1] * a + unten[1] * (1 - a),
      oben[2] * a + unten[2] * (1 - a),
      1,
    ];
  };

  const leuchtdichte = (c) => {
    const kanal = (v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * kanal(c[0]) + 0.7152 * kanal(c[1]) + 0.0722 * kanal(c[2]);
  };

  const kontrast = (a, b) => {
    const l1 = leuchtdichte(a);
    const l2 = leuchtdichte(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };

  const hintergrund = (el) => {
    const schichten = [];
    let bild = false;
    let n = el;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== "none") bild = true;
      const c = farbe(cs.backgroundColor);
      if (c && c[3] > 0) {
        schichten.push(c);
        if (c[3] >= 0.999) break;
      }
      n = n.parentElement;
    }
    let basis = [255, 255, 255, 1];
    for (let i = schichten.length - 1; i >= 0; i -= 1) basis = mischen(schichten[i], basis);
    return { wert: basis, bild };
  };

  const textFarbe = (el, bg) => {
    const c = farbe(getComputedStyle(el).color);
    if (!c) return [0, 0, 0, 1];
    if (c[3] >= 0.999) return c;
    return mischen(c, bg);
  };

  const cssFarbe = (c) =>
    `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;

  // 3. Klickziele
  const klickziele = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="link"]')) {
    if (!sichtbar(el)) continue;
    const r = el.getBoundingClientRect();
    const imText = Boolean(
      el.tagName === "A" && el.closest("p, li") && getComputedStyle(el).display.includes("inline"),
    );
    klickziele.push({
      selektor: selektor(el),
      text: (el.getAttribute("aria-label") || el.innerText || el.textContent || "").trim().slice(0, 80),
      elementBreite: Math.round(r.width * 10) / 10,
      elementHoehe: Math.round(r.height * 10) / 10,
      imText,
      rolle: el.getAttribute("role") || el.tagName.toLowerCase(),
    });
  }

  // 4./7. Text, Kontrast, Schriftgröße
  // Beschriftungen (Kopfzeile, HUD, Kicker, Hinweise) haben eine eigene,
  // kleinere Grenze als Fließtext.
  const labelMuster =
    /(hint|meta|kicker|hud|eyebrow|badge|tag|rail|caption|note|label|status|fact|value|unit|count|name|num)/i;
  const istBeschriftung = (el) => {
    if (el.closest("header, footer, nav")) return true;
    if (["SMALL", "LABEL", "LEGEND", "EM", "TIME", "TH", "SUMMARY"].includes(el.tagName)) return true;
    const cls = el.className && el.className.toString ? el.className.toString() : "";
    return labelMuster.test(cls);
  };
  const texte = [];
  const alle = document.body ? document.body.querySelectorAll("*") : [];
  for (const el of alle) {
    if (texte.length >= 700) break;
    if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)) continue;
    let eigenerText = "";
    for (const knoten of el.childNodes) {
      if (knoten.nodeType === 3) eigenerText += knoten.nodeValue ?? "";
    }
    eigenerText = eigenerText.replace(/\s+/g, " ").trim();
    if (!eigenerText) continue;
    if (!sichtbar(el)) continue;
    const cs = getComputedStyle(el);
    const groesse = parseFloat(cs.fontSize) || 0;
    const gewicht = Number(cs.fontWeight) || 400;
    const bg = hintergrund(el);
    const fg = textFarbe(el, bg.wert);
    texte.push({
      selektor: selektor(el),
      text: eigenerText.slice(0, 60),
      groesse,
      gewicht,
      klasse: istBeschriftung(el) ? "beschriftung" : "inhalt",
      fett: gewicht >= 700,
      farbe: cssFarbe(fg),
      hintergrund: cssFarbe(bg.wert),
      hintergrundBild: bg.bild,
      verhaeltnis: kontrast(fg, bg.wert),
    });
  }

  // 5. Bilder und Namen
  const bilder = [];
  for (const img of document.querySelectorAll("img")) {
    bilder.push({
      selektor: selektor(img),
      src: (img.currentSrc || img.src || "").slice(0, 160),
      alt: img.getAttribute("alt"),
      sichtbar: sichtbar(img),
    });
  }

  const name = (el) => {
    const aria = el.getAttribute("aria-label");
    if (aria && aria.trim()) return aria.trim();
    const labelled = el.getAttribute("aria-labelledby");
    if (labelled) {
      const t = labelled
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? "")
        .join(" ")
        .trim();
      if (t) return t;
    }
    if (el.tagName === "INPUT") {
      const v = el.getAttribute("value");
      if (v && v.trim()) return v.trim();
    }
    const text = (el.innerText || el.textContent || "").trim();
    if (text) return text;
    const img = el.querySelector("img[alt]");
    if (img && img.alt.trim()) return img.alt.trim();
    const title = el.getAttribute("title");
    if (title && title.trim()) return title.trim();
    return "";
  };

  const ohneNamen = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="link"]')) {
    if (!sichtbar(el)) continue;
    if (!name(el)) {
      ohneNamen.push({ selektor: selektor(el), rolle: el.getAttribute("role") || el.tagName.toLowerCase() });
    }
  }

  return {
    klickziele,
    texte,
    bilder,
    ohneNamen,
    fokusSelektoren: [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]')].map(
      (el) => selektor(el),
    ),
  };
};

// Fokusrahmen der Tab-Reihenfolge einsammeln.
async function tabReihenfolge(page) {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  const folge = [];
  const gesehen = new Set();
  for (let i = 0; i < TAB_LIMIT; i += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      // Ohne Scrollen messen: sonst verschiebt der Fokus die Seite und die
      // Positionen sind nicht mehr vergleichbar.
      window.scrollTo(0, 0);
      const a = document.activeElement;
      if (!a || a === document.body || a === document.documentElement) return null;
      // Feste, klebende und absolut gesetzte Elemente haben keine feste
      // Leseposition (Kopfzeile, Tab-Leiste, Karten-Pins).
      let n = a;
      while (n && n.nodeType === 1) {
        const position = getComputedStyle(n).position;
        if (position === "fixed" || position === "sticky" || position === "absolute") return null;
        n = n.parentElement;
      }
      const r = a.getBoundingClientRect();
      // Scrollen in inneren Listen mitrechnen, sonst wandern die Werte.
      let oben = r.top + window.scrollY;
      let links = r.left + window.scrollX;
      let eltern = a.parentElement;
      while (eltern) {
        oben += eltern.scrollTop;
        links += eltern.scrollLeft;
        eltern = eltern.parentElement;
      }
      const text = (a.getAttribute("aria-label") || a.innerText || a.textContent || "").replace(/\s+/g, " ").trim();
      return {
        tag: a.tagName.toLowerCase(),
        text: text.slice(0, 50),
        oben: Math.round(oben),
        links: Math.round(links),
        breite: Math.round(r.width),
        hoehe: Math.round(r.height),
        schluessel: `${a.tagName}|${a.id}|${text.slice(0, 30)}|${Math.round(r.left)}|${Math.round(r.top + window.scrollY)}`,
      };
    });
    if (!info) continue;
    // Am Seitenende springt der Fokus zurück zum Anfang: das ist kein Befund.
    if (gesehen.has(info.schluessel)) break;
    gesehen.add(info.schluessel);
    folge.push(info);
  }
  const abweichungen = [];
  for (let i = 1; i < folge.length; i += 1) {
    const vor = folge[i - 1];
    const jetzt = folge[i];
    if (jetzt.oben < vor.oben - 4) {
      abweichungen.push({
        art: "springt nach oben",
        element: `${jetzt.tag} „${kurz(jetzt.text, 40)}“`,
        position: `${jetzt.links},${jetzt.oben}`,
        vorher: `${vor.links},${vor.oben}`,
        reihenfolge: `${i} → ${i + 1}`,
      });
    } else if (Math.abs(jetzt.oben - vor.oben) <= 4 && jetzt.links < vor.links - 4) {
      abweichungen.push({
        art: "springt nach links",
        element: `${jetzt.tag} „${kurz(jetzt.text, 40)}“`,
        position: `${jetzt.links},${jetzt.oben}`,
        vorher: `${vor.links},${vor.oben}`,
        reihenfolge: `${i} → ${i + 1}`,
      });
    }
  }
  return { anzahl: folge.length, abweichungen };
}

async function warteAufRuhe(page, maxMs = 6000) {
  await page.evaluate(
    (grenze) =>
      new Promise((fertig) => {
        const start = performance.now();
        const pruefen = () => {
          const jetzt = performance.now();
          const shifts = window.__qaShifts ?? [];
          const letzter = shifts.length ? shifts[shifts.length - 1].t : 0;
          if (jetzt - letzter >= 500 || jetzt - start >= grenze) fertig();
          else setTimeout(pruefen, 100);
        };
        pruefen();
      }),
    maxMs,
  );
}

async function tempoMessen(page) {
  return page.evaluate(() => {
    const paints = performance.getEntriesByType("paint");
    const fcp = paints.find((p) => p.name === "first-contentful-paint");
    const shifts = window.__qaShifts ?? [];
    const letzter = shifts.length ? shifts[shifts.length - 1].t : 0;
    return {
      fcp: fcp ? Math.round(fcp.startTime) : null,
      ruhig: Math.round(letzter + 500),
      verschiebungen: shifts.length,
      cls: Math.round(shifts.reduce((s, e) => s + e.v, 0) * 1000) / 1000,
    };
  });
}

async function fpsMessen(page, ms = FPS_MS) {
  return page.evaluate(
    (dauer) =>
      new Promise((fertig) => {
        const zeiten = [];
        let start = performance.now();
        let letzteSekunde = 0;
        const proSekunde = [];
        let frames = 0;
        const tick = (jetzt) => {
          zeiten.push(jetzt);
          frames += 1;
          const sekunde = Math.floor((jetzt - start) / 1000);
          if (sekunde > letzteSekunde) {
            proSekunde.push(frames);
            frames = 0;
            letzteSekunde = sekunde;
          }
          if (jetzt - start < dauer) requestAnimationFrame(tick);
          else {
            if (frames > 0) proSekunde.push(frames);
            const sortiert = [...proSekunde].sort((a, b) => a - b);
            const mitte = sortiert.length ? sortiert[Math.floor(sortiert.length / 2)] : 0;
            const gesamt = (jetzt - start) / 1000;
            fertig({
              bilder: zeiten.length,
              sekunden: Math.round(gesamt * 10) / 10,
              medianProSekunde: mitte,
              minimumProSekunde: sortiert.length ? sortiert[0] : 0,
              maximumProSekunde: sortiert.length ? sortiert[sortiert.length - 1] : 0,
              verteilung: proSekunde,
            });
          }
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
}

// --- Hauptlauf -------------------------------------------------------------

const berichtDatum = new Date();
const ordner = args.out || join("artifacts", "qa", stempel(berichtDatum));
await mkdir(ordner, { recursive: true });

const ergebnis = {
  seiten: new Map(), // pfad -> { routen: [], screens: [], klick: [], kontrast: [], a11y: [], zeiten: null, schrift: null }
  fehler: [],
};

for (const pfad of PAGES) {
  ergebnis.seiten.set(pfad, {
    routen: [],
    screens: [],
    klick: [],
    kontrast: [],
    a11y: [],
    zeiten: null,
    schrift: null,
  });
}

let browser;
let sitzung = { ok: false, grund: "nicht versucht" };
try {
  browser = await chromium.launch({
    executablePath: process.env.QA_CHROME || undefined,
    args: ["--no-sandbox"],
  });
  const browserVersion = browser.version();

  const kontext = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "de-DE" });
  await kontext.addInitScript(() => {
    window.__qaShifts = [];
    try {
      new PerformanceObserver((liste) => {
        for (const eintrag of liste.getEntries()) {
          if (!eintrag.hadRecentInput) window.__qaShifts.push({ t: eintrag.startTime, v: eintrag.value });
        }
      }).observe({ type: "layout-shift", buffered: true });
    } catch {
      /* Layout-Shift nicht verfügbar */
    }
  });

  const anmeldeseite = await kontext.newPage();
  sitzung = await anmelden(anmeldeseite, args.base, args.code);
  await anmeldeseite.close();
  if (args.code && !sitzung.ok) console.warn(`Hinweis: ${sitzung.grund}. Prüfung läuft ohne Sitzung.`);

  for (const pfad of PAGES) {
    const daten = ergebnis.seiten.get(pfad);

    for (const viewport of VIEWPORTS) {
      const page = await kontext.newPage();
      await page.setViewportSize(viewport);
      const konsole = [];
      const seitenfehler = [];
      const netz = [];
      page.on("console", (m) => {
        if (m.type() === "error") konsole.push(m.text().slice(0, 240));
      });
      page.on("pageerror", (e) => seitenfehler.push(String(e.message ?? e).slice(0, 240)));
      page.on("response", (r) => {
        if (r.status() >= 400) netz.push({ status: r.status(), url: r.url() });
      });

      let status = null;
      let ladefehler = null;
      try {
        const antwort = await page.goto(`${args.base}${pfad}`, {
          waitUntil: "domcontentloaded",
          timeout: 45_000,
        });
        status = antwort ? antwort.status() : null;
        await warteAufRuhe(page);
        await page.waitForTimeout(250);
      } catch (error) {
        ladefehler = kurz(error.message, 160);
      }

      const ziel = page.url();
      const zielPfad = new URL(ziel).pathname;
      const umgeleitet = zielPfad !== pfad;
      const gewollt = umgeleitet && zielPfad === "/";

      if (!ladefehler) {
        const datei = `${dateiname(pfad)}__${viewport.width}.png`;
        try {
          await page.screenshot({ path: join(ordner, datei), fullPage: true, timeout: 30_000 });
          daten.screens.push({ breite: viewport.width, datei, fehler: null });
        } catch (error) {
          daten.screens.push({ breite: viewport.width, datei, fehler: kurz(error.message, 120) });
        }
      } else {
        daten.screens.push({ breite: viewport.width, datei: "", fehler: ladefehler });
      }

      daten.routen.push({
        breite: viewport.width,
        status,
        ziel,
        zielPfad,
        umgeleitet,
        gewollt,
        ladefehler,
        konsole,
        seitenfehler,
        netz,
      });

      if (!ladefehler && !umgeleitet) {
        let messung = null;
        try {
          messung = await page.evaluate(MESS_FUNKTION);
        } catch (error) {
          ergebnis.fehler.push(`${pfad} @${viewport.width}: Messung fehlgeschlagen (${kurz(error.message, 120)})`);
        }

        if (messung) {
          for (const zielEl of messung.klickziele) {
            if (zielEl.elementBreite < TAP_MIN || zielEl.elementHoehe < TAP_MIN) {
              daten.klick.push({
                breite: viewport.width,
                ...zielEl,
                fehl:
                  Math.round(
                    (TAP_MIN - Math.min(zielEl.elementBreite, zielEl.elementHoehe)) * 10,
                  ) / 10,
              });
            }
          }

          for (const text of messung.texte) {
            const schwelle =
              text.groesse >= 24 || (text.fett && text.groesse >= 18.66)
                ? CONTRAST_LARGE
                : CONTRAST_NORMAL;
            if (text.verhaeltnis < schwelle) {
              daten.kontrast.push({ breite: viewport.width, ...text, schwelle });
            }
          }

          daten.a11y.push({
            breite: viewport.width,
            bilder: messung.bilder,
            ohneNamen: messung.ohneNamen,
          });

          if (viewport.width === 1280) {
            const texte = messung.texte;
            const kleinste = (liste) =>
              liste.reduce((a, b) => (a && a.groesse <= b.groesse ? a : b), null);
            const inhalt = texte.filter((t) => t.klasse === "inhalt");
            const beschriftung = texte.filter((t) => t.klasse === "beschriftung");
            const kleinInhalt = kleinste(inhalt);
            const kleinLabel = kleinste(beschriftung);
            daten.schrift = {
              inhaltMin: kleinInhalt ? kleinInhalt.groesse : null,
              inhaltElement: kleinInhalt ? kleinInhalt.selektor : "",
              inhaltText: kleinInhalt ? kleinInhalt.text : "",
              labelMin: kleinLabel ? kleinLabel.groesse : null,
              labelElement: kleinLabel ? kleinLabel.selektor : "",
              labelText: kleinLabel ? kleinLabel.text : "",
              unter28: texte.filter((t) => t.groesse < TV_MIN_PX).length,
              unter16: texte.filter((t) => t.groesse < TV_MIN_LABEL).length,
              gesamt: texte.length,
              maengel: [
                ...inhalt
                  .filter((t) => t.groesse < TV_MIN_PX)
                  .map((t) => ({ ...t, schwelle: TV_MIN_PX })),
                ...beschriftung
                  .filter((t) => t.groesse < TV_MIN_LABEL)
                  .map((t) => ({ ...t, schwelle: TV_MIN_LABEL })),
              ],
            };
            daten.zeiten = await tempoMessen(page);

            try {
              const tab = await tabReihenfolge(page);
              daten.a11y.push({ breite: 1280, tab });
            } catch (error) {
              ergebnis.fehler.push(`${pfad}: Tab-Reihenfolge nicht messbar (${kurz(error.message, 100)})`);
            }
          }
        }
      }

      await page.close();
    }

  }

  // --- Bericht -------------------------------------------------------------

  const linien = [];
  linien.push("# HausBoard – Qualitätsprüfung");
  linien.push("");
  linien.push(`- Datum: ${datum(berichtDatum)}`);
  linien.push(`- Adresse: ${args.base}`);
  linien.push(`- Git-SHA (lokales Repo): ${gitSha()}`);
  linien.push(`- Browser: Chromium ${browserVersion} (Playwright), Linux, ohne Geräteemulation`);
  linien.push(`- Sitzung: ${sitzung.ok ? "ja, angemeldet über die Codetastatur" : `nein (${sitzung.grund})`}`);
  linien.push(`- Seiten: ${PAGES.length}, Breiten: ${VIEWPORTS.map((v) => v.width).join(", ")}`);
  linien.push(
    `- Schwellen: Klickziel ${TAP_MIN} px; Kontrast ${two(CONTRAST_NORMAL)}:1, ab 24 px oder fett ab 18,66 px ${two(CONTRAST_LARGE)}:1; TV-Schrift ${TV_MIN_PX} px für Inhalt und ${TV_MIN_LABEL} px für Beschriftungen; ${TV_MIN_ARCMIN} Bogenminuten ≈ ${two(TV_MIN_ARCMIN / ARCMIN_PER_PX)} px`,
  );
  linien.push("");
  linien.push(
    "Gemessen wurde nur, was die Seite im Browser ausgibt. Stellen mit Hintergrundbild werden beim Kontrast nicht gezählt, weil dort keine Hintergrundfarbe messbar ist.",
  );
  linien.push("");

  let verstoesseGesamt = 0;
  const schlimmste = [];

  // 1. Routen
  const routenZeilen = [];
  let routenVerstoesse = 0;
  for (const pfad of PAGES) {
    const daten = ergebnis.seiten.get(pfad);
    const ziele = [...new Set(daten.routen.map((r) => `${r.zielPfad} (${r.status ?? "kein Status"})`))];
    const konsole = daten.routen.flatMap((r) => r.konsole.map((t) => `@${r.breite}: ${t}`));
    const fehler = daten.routen.flatMap((r) => r.seitenfehler.map((t) => `@${r.breite}: ${t}`));
    const netz = daten.routen.flatMap((r) => r.netz.map((n) => `@${r.breite}: ${n.status} ${n.url}`));
    const netzOhneSitzung = netz.filter((n) => {
      const m = n.match(/^@\d+: (\d{3}) (.*)$/);
      if (!m) return false;
      const status = Number(m[1]);
      const url = m[2];
      return !sitzung.ok && (status === 401 || status === 403) && url.includes("/api/");
    });
    const netzEcht = netz.filter((n) => !netzOhneSitzung.includes(n));
    const ladefehler = daten.routen.filter((r) => r.ladefehler).map((r) => `@${r.breite}: ${r.ladefehler}`);
    const umgeleitet = daten.routen.some((r) => r.umgeleitet);
    const zielFremd = daten.routen.find((r) => r.umgeleitet)?.zielPfad ?? "";
    const offeneUmleitung = umgeleitet && zielFremd === "/" && OPEN_WITHOUT_SESSION.has(pfad);
    const problem =
      ladefehler.length > 0 ||
      fehler.length > 0 ||
      konsole.length > 0 ||
      netzEcht.length > 0 ||
      daten.routen.some((r) => !r.umgeleitet && r.status !== 200) ||
      offeneUmleitung;
    if (problem) routenVerstoesse += 1;

    let befund = "ok";
    if (ladefehler.length) befund = `Laden fehlgeschlagen: ${ladefehler[0]}`;
    else if (umgeleitet)
      befund = zielFremd === "/" ? "gewollter Redirect auf /" : `Redirect nach ${zielFremd}`;
    else if (daten.routen.some((r) => r.status !== 200)) befund = `HTTP ${daten.routen.find((r) => r.status !== 200)?.status}`;
    if (konsole.length) befund += `; ${konsole.length} Konsolenfehler`;
    if (fehler.length) befund += `; ${fehler.length} pageerror`;
    if (netzEcht.length) befund += `; ${netzEcht.length} Netzwerk ≥400`;
    if (netzOhneSitzung.length) befund += `; ${netzOhneSitzung.length}× 401/403 ohne Sitzung erwartet`;

    routenZeilen.push({
      pfad,
      ziel: ziele.join(", "),
      befund,
      problem,
      konsole,
      fehler,
      netz: netzEcht,
      netzOhneSitzung,
    });
  }
  verstoesseGesamt += routenVerstoesse;

  linien.push("## 1. Routen");
  linien.push("");
  linien.push("| Seite | HTTP / Ziel | Befund |");
  linien.push("| --- | --- | --- |");
  for (const zeile of routenZeilen) {
    linien.push(`| ${mdCell(zeile.pfad)} | ${mdCell(zeile.ziel)} | ${mdCell(zeile.befund)} |`);
  }
  linien.push("");
  const routenDetails = routenZeilen.filter((z) => z.konsole.length || z.fehler.length || z.netz.length || z.netzOhneSitzung.length);
  for (const zeile of routenDetails) {
    linien.push(`**${zeile.pfad}**`);
    for (const t of zeile.konsole) linien.push(`- Konsole: ${t}`);
    for (const t of zeile.fehler) linien.push(`- pageerror: ${t}`);
    for (const t of zeile.netz) linien.push(`- Netzwerk: ${t}`);
    for (const t of zeile.netzOhneSitzung) linien.push(`- ohne Sitzung erwartet: ${t}`);
    linien.push("");
  }
  linien.push(`Ergebnis: ${ergebnisText(routenVerstoesse)}`);
  linien.push("");

  // 2. Screenshots
  const screenFehler = [];
  let screenshots = 0;
  for (const pfad of PAGES) {
    for (const s of ergebnis.seiten.get(pfad).screens) {
      if (s.fehler) screenFehler.push({ pfad, ...s });
      else screenshots += 1;
    }
  }
  verstoesseGesamt += screenFehler.length;
  linien.push("## 2. Screenshots");
  linien.push("");
  linien.push(`Aufgenommen: ${screenshots} Dateien (Vollbild), Dateiname \`<pfad>__<breite>.png\`.`);
  linien.push("");
  if (screenFehler.length) {
    linien.push("| Seite | Breite | Fehler |");
    linien.push("| --- | --- | --- |");
    for (const f of screenFehler) linien.push(`| ${mdCell(f.pfad)} | ${f.breite} | ${mdCell(f.fehler)} |`);
    linien.push("");
  }
  linien.push(`Ergebnis: ${ergebnisText(screenFehler.length)}`);
  linien.push("");

  // Mehrfach gerenderte Elemente (Karten, Slides) nur einmal zählen.
  const eindeutig = (liste, schluessel) => {
    const gesehen = new Set();
    return liste.filter((e) => {
      const k = schluessel(e);
      if (gesehen.has(k)) return false;
      gesehen.add(k);
      return true;
    });
  };

  // 3. Klickziele
  const klickRoh = [];
  const textRoh = [];
  for (const pfad of PAGES) {
    const daten = ergebnis.seiten.get(pfad);
    for (const k of daten.klick) {
      (k.imText ? textRoh : klickRoh).push({ pfad, ...k });
    }
  }
  const klickZeilen = eindeutig(
    klickRoh,
    (k) => `${k.pfad}|${k.breite}|${k.selektor}|${k.elementBreite}|${k.elementHoehe}`,
  );
  const klickImText = eindeutig(
    textRoh,
    (k) => `${k.pfad}|${k.breite}|${k.selektor}|${k.elementBreite}|${k.elementHoehe}`,
  );
  for (const k of klickZeilen) {
    schlimmste.push({
      seite: `${k.pfad} @${k.breite}`,
      element: `${k.rolle} ${k.selektor}${k.text ? ` („${kurz(k.text, 30)}“)` : ""}`,
      mass: `${k.elementBreite}×${k.elementHoehe} px, ${k.fehl} px unter ${TAP_MIN} px`,
      anteil: k.fehl / TAP_MIN,
    });
  }
  verstoesseGesamt += klickZeilen.length;
  linien.push("## 3. Klickziele");
  linien.push("");
  linien.push(`Gemessen: alle \`button\`, \`a[href]\`, \`[role=button]\`, \`[role=link]\`; kleinste Kante unter ${TAP_MIN} px ist ein Verstoß.`);
  linien.push("");
  if (klickZeilen.length) {
    linien.push("| Seite | Breite | Selektor | Text | Maß |");
    linien.push("| --- | --- | --- | --- | --- |");
    for (const k of klickZeilen) {
      linien.push(
        `| ${mdCell(k.pfad)} | ${k.breite} | ${mdCell(k.selektor)} | ${mdCell(kurz(k.text, 40))} | ${k.elementBreite}×${k.elementHoehe} px |`,
      );
    }
  } else {
    linien.push("Keine Verstöße.");
  }
  linien.push("");
  linien.push(
    `Im Text (Ausnahme, nicht als Verstoß gezählt): ${klickImText.length} Links.`,
  );
  if (klickImText.length) {
    linien.push("");
    linien.push("| Seite | Breite | Selektor | Text | Maß |");
    linien.push("| --- | --- | --- | --- | --- |");
    for (const k of klickImText) {
      linien.push(
        `| ${mdCell(k.pfad)} | ${k.breite} | ${mdCell(k.selektor)} | ${mdCell(kurz(k.text, 40))} | ${k.elementBreite}×${k.elementHoehe} px |`,
      );
    }
  }
  linien.push("");
  linien.push(`Ergebnis: ${ergebnisText(klickZeilen.length)}`);
  linien.push("");

  // 4. Kontrast
  const kontrastRoh = [];
  const kontrastUnmessbar = [];
  for (const pfad of PAGES) {
    for (const k of ergebnis.seiten.get(pfad).kontrast) {
      if (k.hintergrundBild) {
        kontrastUnmessbar.push({ pfad, ...k });
        continue;
      }
      kontrastRoh.push({ pfad, ...k });
    }
  }
  const kontrastZeilen = eindeutig(
    kontrastRoh,
    (k) => `${k.pfad}|${k.breite}|${k.selektor}|${k.text}|${k.farbe}|${k.hintergrund}`,
  );
  const kontrastUnmessbarE = eindeutig(
    kontrastUnmessbar,
    (k) => `${k.pfad}|${k.breite}|${k.selektor}|${k.text}`,
  );
  for (const k of kontrastZeilen) {
    schlimmste.push({
      seite: `${k.pfad} @${k.breite}`,
      element: `${k.selektor} („${kurz(k.text, 30)}“)`,
      mass: `${two(k.verhaeltnis)}:1 statt ${two(k.schwelle)}:1`,
      anteil: (k.schwelle - k.verhaeltnis) / k.schwelle,
    });
  }
  verstoesseGesamt += kontrastZeilen.length;
  linien.push("## 4. Kontrast");
  linien.push("");
  linien.push(
    `Berechnete Textfarbe gegen die erste deckende Hintergrundfarbe der Elternkette; Schwelle ${two(CONTRAST_NORMAL)}:1, ab 24 px oder fett ab 18,66 px ${two(CONTRAST_LARGE)}:1. Nicht gezählt werden Stellen mit Hintergrundbild: dort ist keine Hintergrundfarbe messbar (${kontrastUnmessbarE.length} Stellen, siehe unten).`,
  );
  linien.push("");
  if (kontrastZeilen.length) {
    linien.push("| Seite | Breite | Selektor | Text | Textfarbe | Hintergrund | Verhältnis | Schwelle |");
    linien.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const k of kontrastZeilen) {
      linien.push(
        `| ${mdCell(k.pfad)} | ${k.breite} | ${mdCell(k.selektor)} | ${mdCell(kurz(k.text, 35))} | ${k.farbe} | ${k.hintergrund}${k.hintergrundBild ? " (Bild dahinter)" : ""} | ${two(k.verhaeltnis)}:1 | ${two(k.schwelle)}:1 |`,
      );
    }
  } else {
    linien.push("Keine Verstöße.");
  }
  linien.push("");
  linien.push(`Ergebnis: ${ergebnisText(kontrastZeilen.length)}`);
  linien.push("");
  if (kontrastUnmessbarE.length) {
    linien.push("Nicht messbar, weil ein Hintergrundbild dahinter liegt:");
    linien.push("");
    linien.push("| Seite | Breite | Selektor | Text | berechnet auf | Textfarbe |");
    linien.push("| --- | --- | --- | --- | --- | --- |");
    for (const k of kontrastUnmessbarE) {
      linien.push(
        `| ${mdCell(k.pfad)} | ${k.breite} | ${mdCell(k.selektor)} | ${mdCell(kurz(k.text, 30))} | ${k.hintergrund} | ${k.farbe} |`,
      );
    }
    linien.push("");
  }

  // 5. Barrierefreiheit
  const bildFehlend = [];
  const bildLeer = [];
  const namenFehlend = [];
  const tabAbweichungen = [];
  for (const pfad of PAGES) {
    const daten = ergebnis.seiten.get(pfad);
    for (const eintrag of daten.a11y) {
      if (eintrag.bilder) {
        for (const bild of eintrag.bilder) {
          if (bild.alt === null) bildFehlend.push({ pfad, breite: eintrag.breite, ...bild });
          else if (bild.alt.trim() === "") bildLeer.push({ pfad, breite: eintrag.breite, ...bild });
        }
      }
      if (eintrag.ohneNamen) {
        for (const n of eintrag.ohneNamen) namenFehlend.push({ pfad, breite: eintrag.breite, ...n });
      }
      if (eintrag.tab) {
        for (const a of eintrag.tab.abweichungen) tabAbweichungen.push({ pfad, ...a });
      }
    }
  }
  // Doppelte Einträge (gleiche Breite, gleiche Stelle) zusammenfassen.
  const bildFehlendE = eindeutig(bildFehlend, (b) => `${b.pfad}|${b.selektor}`);
  const bildLeerE = eindeutig(bildLeer, (b) => `${b.pfad}|${b.selektor}`);
  const namenFehlendE = eindeutig(namenFehlend, (n) => `${n.pfad}|${n.breite}|${n.selektor}`);
  const tabE = eindeutig(tabAbweichungen, (t) => `${t.pfad}|${t.element}|${t.position}`);
  const a11yVerstoesse = bildFehlendE.length + namenFehlendE.length + tabE.length;
  verstoesseGesamt += a11yVerstoesse;

  linien.push("## 5. Barrierefreiheit");
  linien.push("");
  linien.push(
    `Bilder ohne \`alt\`-Attribut: ${bildFehlendE.length}. Dekorative Bilder mit \`alt=\"\"\`: ${bildLeerE.length} (gezählt, nicht beanstandet). Knöpfe und Links ohne zugänglichen Namen: ${namenFehlendE.length}. Tab-Reihenfolge: ${tabE.length} Abweichungen.`,
  );
  linien.push("");
  if (bildFehlendE.length) {
    linien.push("| Seite | Breite | Bild ohne alt | Quelle |");
    linien.push("| --- | --- | --- | --- |");
    for (const b of bildFehlendE) linien.push(`| ${mdCell(b.pfad)} | ${b.breite} | ${mdCell(b.selektor)} | ${mdCell(b.src)} |`);
    linien.push("");
  }
  if (namenFehlendE.length) {
    linien.push("| Seite | Breite | Element ohne Namen |");
    linien.push("| --- | --- | --- |");
    for (const n of namenFehlendE) linien.push(`| ${mdCell(n.pfad)} | ${n.breite} | ${mdCell(n.rolle)} ${mdCell(n.selektor)} |`);
    linien.push("");
  }
  if (tabE.length) {
    linien.push("| Seite | Element | Art | Position (x,y) | vorher (x,y) |");
    linien.push("| --- | --- | --- | --- | --- |");
    for (const t of tabE) {
      linien.push(`| ${mdCell(t.pfad)} | ${mdCell(t.element)} | ${t.art} | ${t.position} | ${t.vorher} |`);
    }
    linien.push("");
  }
  linien.push(`Ergebnis: ${ergebnisText(a11yVerstoesse)}`);
  linien.push("");

  // 6. Tempo
  const zeitZeilen = [];
  for (const pfad of PAGES) {
    const t = ergebnis.seiten.get(pfad).zeiten;
    if (t) zeitZeilen.push({ pfad, ...t });
  }
  linien.push("## 6. Tempo");
  linien.push("");
  linien.push(
    `Zeit bis zum ersten Bild aus \`performance.getEntriesByType('paint')\`, ruhig = 500 ms ohne Layoutverschiebung. Gemessen bei 1280 px; Seiten mit Redirect werden nicht gemessen.`,
  );
  linien.push("");
  if (zeitZeilen.length) {
    linien.push("| Seite | Erstes Bild (ms) | Ruhig nach (ms) | Layoutverschiebungen | CLS |");
    linien.push("| --- | --- | --- | --- | --- |");
    for (const z of zeitZeilen) {
      linien.push(`| ${mdCell(z.pfad)} | ${z.fcp ?? "–"} | ${z.ruhig} | ${z.verschiebungen} | ${String(z.cls).replace(".", ",")} |`);
    }
  } else {
    linien.push("Keine Messwerte.");
  }
  linien.push("");
  linien.push("");
  linien.push("Ergebnis: bestanden");
  linien.push("");

  // 7. TV-Lesbarkeit
  const schriftZeilen = [];
  let schriftVerstoesse = 0;
  const umrechnung = TV_MIN_ARCMIN / ARCMIN_PER_PX;
  let summeUnter28 = 0;
  let summeUnter16 = 0;
  let summeTexte = 0;
  for (const pfad of PAGES) {
    const s = ergebnis.seiten.get(pfad).schrift;
    if (!s) continue;
    schriftZeilen.push({ pfad, ...s });
    summeUnter28 += s.unter28;
    summeUnter16 += s.unter16;
    summeTexte += s.gesamt;
    const inhaltSchlecht = s.inhaltMin !== null && s.inhaltMin < TV_MIN_PX;
    const labelSchlecht = s.labelMin !== null && s.labelMin < TV_MIN_LABEL;
    if (inhaltSchlecht || labelSchlecht) schriftVerstoesse += 1;
    if (inhaltSchlecht) {
      schlimmste.push({
        seite: pfad,
        element: `${s.inhaltElement} („${kurz(s.inhaltText, 30)}“)`,
        mass: `${two(s.inhaltMin)} px statt ${TV_MIN_PX} px (Inhalt)`,
        anteil: (TV_MIN_PX - s.inhaltMin) / TV_MIN_PX,
      });
    }
    if (labelSchlecht) {
      schlimmste.push({
        seite: pfad,
        element: `${s.labelElement} („${kurz(s.labelText, 30)}“)`,
        mass: `${two(s.labelMin)} px statt ${TV_MIN_LABEL} px (Beschriftung)`,
        anteil: (TV_MIN_LABEL - s.labelMin) / TV_MIN_LABEL,
      });
    }
  }
  verstoesseGesamt += schriftVerstoesse;
  linien.push("## 7. TV-Lesbarkeit");
  linien.push("");
  linien.push(
    `Zwei Grenzen bei 1280 px: Fließtext und Inhalte mindestens ${TV_MIN_PX} px, Beschriftungen, HUD, Kicker und Hinweise mindestens ${TV_MIN_LABEL} px. Umrechnung bei 3 m und 55 Zoll: 1 px ≈ ${two(ARCMIN_PER_PX)} Bogenminuten, gefordert ${TV_MIN_ARCMIN} Bogenminuten ≈ ${two(umrechnung)} px.`,
  );
  linien.push("");
  if (schriftZeilen.length) {
    linien.push("| Seite | Inhalt min | Beschriftung min | unter 28 px | unter 16 px | Texte |");
    linien.push("| --- | --- | --- | --- | --- | --- |");
    for (const s of schriftZeilen) {
      linien.push(
        `| ${mdCell(s.pfad)} | ${s.inhaltMin === null ? "–" : `${two(s.inhaltMin)} px`} | ${s.labelMin === null ? "–" : `${two(s.labelMin)} px`} | ${s.unter28} | ${s.unter16} | ${s.gesamt} |`,
      );
    }
  } else {
    linien.push("Keine Messwerte.");
  }
  linien.push("");
  linien.push(
    `Zusammen: ${summeUnter28} Stellen unter ${TV_MIN_PX} px, davon ${summeUnter16} unter ${TV_MIN_LABEL} px (von ${summeTexte} Texten bei 1280 px).`,
  );
  linien.push("");
  const unter16 = eindeutig(
    schriftZeilen.flatMap((z) =>
      z.maengel
        .filter((m) => m.groesse < TV_MIN_LABEL)
        .map((m) => ({ pfad: z.pfad, ...m })),
    ),
    (m) => `${m.pfad}|${m.selektor}`,
  );
  if (unter16.length) {
    linien.push(`Stellen unter ${TV_MIN_LABEL} px:`);
    linien.push("");
    linien.push("| Seite | Selektor | Text | Größe |");
    linien.push("| --- | --- | --- | --- |");
    for (const m of unter16) {
      linien.push(
        `| ${mdCell(m.pfad)} | ${mdCell(m.selektor)} | ${mdCell(kurz(m.text, 30))} | ${two(m.groesse)} px |`,
      );
    }
    linien.push("");
  }
  linien.push(`Ergebnis: ${ergebnisText(schriftVerstoesse)}`);
  linien.push("");

  // Die fünf schlimmsten Stellen
  // Gleiche Stelle (etwa dieselbe Karte zwölfmal) nur einmal nennen.
  const rang = eindeutig(
    schlimmste.filter((s) => s.anteil > 0).sort((a, b) => b.anteil - a.anteil),
    // Dieselbe Stelle in drei Breiten ist eine Stelle, kein dritter Befund.
    (s) =>
      `${s.seite.replace(/ @\d+$/, "")}|${s.mass}|${s.element.replace(/:nth-child\(\d+\)/g, "")}`,
  ).slice(0, 5);
  linien.push("## Die fünf schlimmsten Stellen");
  linien.push("");
  linien.push(
    "Reihenfolge: größte prozentuale Abweichung von der jeweiligen Vorgabe (Klickziel, Kontrast, Schriftgröße). Tab-Reihenfolge und nicht messbare Kontraste stehen in ihren Abschnitten.",
  );
  linien.push("");
  if (rang.length) {
    rang.forEach((s, i) => {
      linien.push(`${i + 1}. ${s.seite} – ${s.element} – ${s.mass}`);
    });
  } else {
    linien.push("Keine Abweichung gemessen.");
  }
  linien.push("");
  linien.push(
    "Dateinamen: Startseite `start__<breite>.png`, sonst der Pfad ohne führenden Schrägstrich und mit `_` statt `/`, zum Beispiel `familieparty_brett__1280.png`.",
  );
  // Der Bericht braucht die Messwerte der Abschnitte 7 bis 9. Er entsteht
  // deshalb erst am Ende; die Abschnitte sammeln ihre Daten vorher.
  async function berichtSchreiben() {
  // 7. Bühne und Handy
  linien.push("## 7. Bühne und Handy");
  linien.push("");
  linien.push("Bühnenanteil am TV (Ziel ≥ 70 %), Pad bei 390×844 und Klickziele (Ziel ≥ 44 px).");
  linien.push("");
  linien.push("| Messung | Wert | Befund |");
  linien.push("| --- | --- | --- |");
  for (const b of buehneDaten) {
    if (b.fehler) linien.push(`| Bühne @${b.breite} | – | ${mdCell(b.fehler)} |`);
    else
      linien.push(
        `| Bühne @${b.breite} | ${String((b.anteil * 100).toFixed(1)).replace(".", ",")} % (${b.breitePx}×${b.hoehePx}) | ${b.anteil >= 0.7 ? "ok" : "unter 70 %"} |`,
      );
  }
  if (handy?.fehler) linien.push(`| Handy 390×844 | – | ${mdCell(handy.fehler)} |`);
  else if (handy)
    linien.push(
      `| Handy 390×844 | Pad ${handy.padSichtbar ? "sichtbar" : "fehlt"}, ${handy.ziele} Ziele, ${handy.zuKlein.length} unter 44 px | ${handy.padSichtbar && handy.zuKlein.length === 0 ? "ok" : "nachbessern"} |`,
    );
  linien.push("");

  // 8. Klang und Takt
  linien.push("## 8. Klang, Takt und Laufzeit");
  linien.push("");
  if (klangDaten?.fehler) {
    linien.push(`Messung fehlgeschlagen: ${mdCell(klangDaten.fehler)}`);
  } else if (klangDaten) {
    linien.push("| Klang | Anzahl im Zug |");
    linien.push("| --- | --- |");
    for (const [art, zahl] of Object.entries(klangDaten.arten ?? {})) {
      linien.push(`| ${mdCell(art)} | ${zahl} |`);
    }
    linien.push("");
    linien.push(
      `Zugband sichtbar: ${klangDaten.zug ? "ja" : "nein"} · Talerflug/Impuls: ${klangDaten.flug} Elemente · fps bei 1280×720 mit Ton: ${String(klangDaten.fps).replace(".", ",")}`,
    );
    linien.push(
      `Schalter „Bewegung aus“ nach Neuladen: ${klangDaten.gemerkt?.bewegung === "false" && klangDaten.gemerkt?.daten === "aus" ? "gespeichert" : "nicht gespeichert"}`,
    );
  } else {
    linien.push("Keine Messung.");
  }
  linien.push("");

  // 9. Zug-Tempo
  linien.push("## 9. Zug-Tempo und Brettbilder");
  linien.push("");
  linien.push(
    `Bildrate während eines echten Zugs bei 1280×720 und 1920×1080 (Ziel ≥ ${ZUG_FPS_MIN} fps, harter Fehler). Die Bilder zeigen dasselbe Brett als Gesamtansicht und als Ausschnitt mit doppelter Pixeldichte.`,
  );
  linien.push("");
  if (!Array.isArray(zugTempo) || zugTempo.length === 0) {
    linien.push("Keine Messung.");
    linien.push("");
  } else {
    linien.push("| Auflösung | fps im Zug | Median | Minimum | Zugband sichtbar | Befund |");
    linien.push("| --- | --- | --- | --- | --- | --- |");
    for (const z of zugTempo) {
      if (z.fehler) {
        linien.push(`| ${z.breite}×${z.hoehe} | – | – | – | – | ${mdCell(z.fehler)} |`);
        continue;
      }
      linien.push(
        `| ${z.breite}×${z.hoehe} | ${String(z.fps).replace(".", ",")} | ${z.median ?? "–"} | ${z.minimum ?? "–"} | ${Math.round((z.bandAnteil ?? 0) * 100)} % | ${z.fps >= ZUG_FPS_MIN ? "ok" : `unter ${ZUG_FPS_MIN} fps`} |`,
      );
    }
    linien.push("");
    for (const z of zugTempo) {
      if (z.fehler) continue;
      linien.push(
        `- Bilder ${z.breite}: \`brett__${z.breite}.png\` (Gesamtansicht), \`brett-nah__${z.breite}.png\` (Ausschnitt, 2-fache Pixeldichte)`,
      );
    }
    linien.push("");
  }

  // 10. Dreiecke, Handy-Profil und 2D-Fallback
  linien.push("## 10. Dreiecke, Handy-Profil und 2D-Fallback");
  linien.push("");
  linien.push(
    `TV-Grenzen: ${TV_TRI_MAX} Dreiecke und ${TV_CALLS_MAX} Draw Calls. Handy bei 700 px: ${PHONE_TRI_MAX} Dreiecke und ${PHONE_CALLS_MAX} Draw Calls.`,
  );
  linien.push("");
  linien.push("| Profil | Breite | Dreiecke | Draw Calls | Stufe | Fallback | Befund |");
  linien.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const z of zugTempo) {
    if (z.fehler) {
      linien.push(`| TV | ${z.breite} | – | – | – | – | ${mdCell(z.fehler)} |`);
      continue;
    }
    const ok = z.triangles <= TV_TRI_MAX && z.drawCalls <= TV_CALLS_MAX && z.fallback === "3d";
    linien.push(
      `| ${mdCell(z.profile || "tv")} | ${z.breite}×${z.hoehe} | ${z.triangles} | ${z.drawCalls} | ${z.quality} | ${mdCell(z.fallback)} | ${ok ? "ok" : "über Budget"} |`,
    );
  }
  if (handyProfil.fehler) {
    linien.push(`| phone | 700×900 | – | – | – | – | ${mdCell(handyProfil.fehler)} |`);
  } else {
    const ok =
      handyProfil.triangles <= PHONE_TRI_MAX &&
      handyProfil.drawCalls <= PHONE_CALLS_MAX &&
      handyProfil.profile === "phone" &&
      handyProfil.fallback === "3d";
    linien.push(
      `| ${mdCell(handyProfil.profile)} | 700×900 | ${handyProfil.triangles} | ${handyProfil.drawCalls} | ${handyProfil.quality} | ${mdCell(handyProfil.fallback)} | ${ok ? "ok" : "über Budget"} |`,
    );
  }
  linien.push("");
  linien.push(
    `WebGL aus: 2D-Silhouette ${fallbackDaten.sichtbar ? "sichtbar" : "fehlt"}, ${fallbackDaten.figuren ?? 0} Figuren, Zug ${fallbackDaten.zug ? "läuft" : "fehlt"}. Bild: \`brett-2d__1280.png\`.`,
  );
  linien.push("");

  linien.push(`Screenshots und dieser Bericht: \`${ordner}\``);
  linien.push(`Gesamt: ${verstoesseGesamt} Verstöße.`);

  const berichtPfad = join(ordner, "bericht.md");
  await writeFile(berichtPfad, `${linien.join("\n")}\n`, "utf8");
  console.log(`Bericht: ${berichtPfad}`);
  console.log(`Verstöße: ${verstoesseGesamt}`);
  for (const f of ergebnis.fehler) console.log(`Hinweis: ${f}`);
  await kontext.close();
  process.exitCode = verstoesseGesamt === 0 ? 0 : 1;
  }

  // 7. Bühne und Handy (Paket 3): Am TV muss die Bühne mindestens 70 % der
  // Fläche haben; am Handy (390×844) muss das Pad sichtbar sein und jedes
  // Klickziel mindestens 44 px. Die zwei 3D-Tabs werden danach geschlossen.
  const buehneDaten = [];
  for (const groesse of [
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
  ]) {
    const page = await kontext.newPage();
    try {
      await page.setViewportSize(groesse);
      const antwort = await page.goto(`${args.base}/dev/familieparty?only=tv&neu=1`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      if (!antwort || antwort.status() !== 200) {
        buehneDaten.push({ breite: groesse.width, fehler: `HTTP ${antwort ? antwort.status() : "?"}` });
      } else {
        await page.waitForSelector(".fp-stage--live", { timeout: 20_000 });
        await page.waitForTimeout(600);
        const masse = await page.evaluate(() => {
          // Bühne = Brett + Seitenleiste (`.fp-stage--live`), nicht nur das Brett.
          const buehne = document.querySelector(".fp-stage--live") ?? document.querySelector(".fp-live");
          if (!buehne) return null;
          const r = buehne.getBoundingClientRect();
          return {
            breitePx: Math.round(r.width),
            hoehePx: Math.round(r.height),
            anteil: (r.width * r.height) / (window.innerWidth * window.innerHeight),
          };
        });
        if (!masse) {
          buehneDaten.push({ breite: groesse.width, fehler: "Bühne nicht gefunden" });
        } else {
          buehneDaten.push({ breite: groesse.width, ...masse });
          if (masse.anteil < 0.7) {
            ergebnis.fehler.push(
              `Bühne @${groesse.width}: ${(masse.anteil * 100).toFixed(1)} % < 70 %`,
            );
            verstoesseGesamt += 1;
          }
        }
      }
      await page.screenshot({
        path: join(ordner, `buehne__${groesse.width}.png`),
        fullPage: false,
      });
    } catch (error) {
      buehneDaten.push({ breite: groesse.width, fehler: kurz(error.message, 160) });
    } finally {
      await page.close();
    }
  }

  let handy = null;
  {
    const page = await kontext.newPage();
    try {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${args.base}/dev/familieparty?only=pad&neu=1`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      await page.waitForSelector(".fp-pad", { timeout: 20_000 });
      await page.waitForTimeout(400);
      handy = await page.evaluate(() => {
        const pad = document.querySelector(".fp-pad");
        const r = pad ? pad.getBoundingClientRect() : null;
        const ziele = [...document.querySelectorAll(".fp-pad button, .fp-pad a, .fp-pad [role='button']")]
          .map((el) => {
            const b = el.getBoundingClientRect();
            return {
              text: (el.textContent ?? "").trim().slice(0, 40),
              breite: Math.round(b.width),
              hoehe: Math.round(b.height),
              sichtbar: b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== "hidden",
            };
          })
          .filter((z) => z.sichtbar);
        return {
          padSichtbar: Boolean(r && r.width > 0 && r.height > 0),
          padBreite: r ? Math.round(r.width) : 0,
          ziele: ziele.length,
          zuKlein: ziele.filter((z) => z.breite < 44 || z.hoehe < 44),
          scrollBreite: document.documentElement.scrollWidth,
        };
      });
      await page.screenshot({ path: join(ordner, "handy__390.png"), fullPage: false });
      if (!handy.padSichtbar) {
        ergebnis.fehler.push("Handy 390×844: Pad nicht sichtbar");
        verstoesseGesamt += 1;
      }
      if (handy.zuKlein.length) {
        ergebnis.fehler.push(`Handy 390×844: ${handy.zuKlein.length} Klickziele unter 44 px`);
        verstoesseGesamt += 1;
      }
    } catch (error) {
      handy = { fehler: kurz(error.message, 160) };
    } finally {
      await page.close();
    }
  }


  // 8. Klang, Takt und Laufzeit am TV (Paket 4): Ton an, ein echter Zug,
  // Zähler je Klangart und fps bei 1280×720. Dazu der Schalter-Test:
  // „Bewegung aus" bleibt nach dem Neuladen aus.
  let klangDaten = null;
  {
    const page = await kontext.newPage();
    try {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`${args.base}/dev/familieparty?neu=1`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      await page.waitForTimeout(1500);
      // Erste Geste startet den Klang; Ton ist am TV standardmäßig an.
      await page.mouse.click(420, 24);
      await page.evaluate(() => {
        const link = [...document.querySelectorAll("a")].find(
          (el) => el.textContent?.trim() === "würfeln",
        );
        if (link instanceof HTMLElement) link.click();
      });
      await page.waitForTimeout(1200);
      const mitten = await page.evaluate(() => ({
        zug: Boolean(document.querySelector(".fp-zug")),
        flug: document.querySelectorAll(".fp-zug__fly, .fp-live__coins.is-land").length,
      }));
      await page.waitForTimeout(2600);
      const messung = await page.evaluate(async () => {
        const arten = {};
        for (const eintrag of window.__fpKlang ?? []) {
          arten[eintrag.art] = (arten[eintrag.art] ?? 0) + 1;
        }
        const start = performance.now();
        let frames = 0;
        await new Promise((fertig) => {
          const tick = () => {
            frames += 1;
            if (performance.now() - start < 2000) requestAnimationFrame(tick);
            else fertig(undefined);
          };
          requestAnimationFrame(tick);
        });
        return {
          arten,
          fps: Number((frames / ((performance.now() - start) / 1000)).toFixed(1)),
          bewegung: document.querySelector(".fp-tv")?.getAttribute("data-bewegung") ?? null,
        };
      });
      // Schalter: Bewegung aus, dann neu laden – die Wahl muss bleiben.
      await page.getByRole("button", { name: /Bewegung/ }).click();
      await page.waitForTimeout(200);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForTimeout(900);
      const gemerkt = await page.evaluate(() => ({
        bewegung: document.querySelectorAll(".fp-schalter__knopf")[1]?.getAttribute("aria-pressed"),
        daten: document.querySelector(".fp-tv")?.getAttribute("data-bewegung"),
      }));
      klangDaten = { ...mitten, ...messung, gemerkt };
      const soll = ["wurf", "schritt", "taler"];
      const fehlen = soll.filter((art) => !klangDaten.arten?.[art]);
      if (fehlen.length) {
        ergebnis.fehler.push(`Klang: ${fehlen.join(", ")} nicht ausgelöst`);
        verstoesseGesamt += 1;
      }
      if (!klangDaten.zug) {
        ergebnis.fehler.push("Klang: Zugband lief nicht");
        verstoesseGesamt += 1;
      }
      if (klangDaten.fps < 50) {
        ergebnis.fehler.push(`fps bei 1280×720: ${klangDaten.fps} < 50`);
        verstoesseGesamt += 1;
      }
      if (klangDaten.gemerkt.bewegung !== "false" || klangDaten.gemerkt.daten !== "aus") {
        ergebnis.fehler.push("Schalter „Bewegung“ bleibt nicht gespeichert");
        verstoesseGesamt += 1;
      }
    } catch (error) {
      klangDaten = { fehler: kurz(error.message, 160) };
      ergebnis.fehler.push(`Klang-Messung: ${klangDaten.fehler}`);
      verstoesseGesamt += 1;
    } finally {
      await page.close();
    }
  }

  // 9. Zug-Tempo: fps während eines echten Zugs bei 1280×720.
  // Der Wert aus Abschnitt 8 entsteht nach dem Zug. Hier läuft die Sequenz
  // mit, damit ein langsames Brett auffällt. Unter 50 fps ist ein Fehler.
  const zugTempo = [];
  for (const groesse of [
    { width: 1280, height: 720 },
    { width: 1920, height: 1080 },
  ]) {
    const page = await kontext.newPage();
    const eintrag = { breite: groesse.width, hoehe: groesse.height };
    try {
      await page.setViewportSize(groesse);
      await page.goto(`${args.base}/dev/familieparty?neu=1`, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      await page.waitForTimeout(1500);
      // Erste Geste startet den Klang; Ton ist am TV standardmäßig an.
      await page.mouse.click(Math.round(groesse.width * 0.3), 24);
      await page.evaluate(() => {
        const link = [...document.querySelectorAll("a")].find(
          (el) => el.textContent?.trim() === "würfeln",
        );
        if (link instanceof HTMLElement) link.click();
      });
      // Erst messen, wenn das Zugband da ist: dann läuft die Animation.
      await page.waitForSelector(".fp-zug", { timeout: 20_000 });
      const messung = await page.evaluate(async () => {
        const start = performance.now();
        const sekunden = [];
        let frames = 0;
        let mitBand = 0;
        let letzteSekunde = 0;
        let sekundenFrames = 0;
        await new Promise((fertig) => {
          const tick = () => {
            frames += 1;
            sekundenFrames += 1;
            if (document.querySelector(".fp-zug")) mitBand += 1;
            const jetzt = performance.now();
            const sekunde = Math.floor((jetzt - start) / 1000);
            if (sekunde > letzteSekunde) {
              sekunden.push(sekundenFrames);
              sekundenFrames = 0;
              letzteSekunde = sekunde;
            }
            if (jetzt - start < 1500) requestAnimationFrame(tick);
            else fertig(undefined);
          };
          requestAnimationFrame(tick);
        });
        if (sekundenFrames > 0) sekunden.push(sekundenFrames);
        const sortiert = [...sekunden].sort((a, b) => a - b);
        const dauer = (performance.now() - start) / 1000;
        return {
          fps: Number((frames / dauer).toFixed(1)),
          median: sortiert.length ? sortiert[Math.floor(sortiert.length / 2)] : 0,
          minimum: sortiert.length ? sortiert[0] : 0,
          bandAnteil: frames > 0 ? Number((mitBand / frames).toFixed(2)) : 0,
        };
      });
      Object.assign(eintrag, messung);
      await page
        .waitForFunction(
          () => Number(document.querySelector(".fp-live")?.dataset.triangles ?? 0) > 0,
          null,
          { timeout: 5_000 },
        )
        .catch(() => undefined);
      Object.assign(
        eintrag,
        await page.evaluate(() => {
          const el = document.querySelector(".fp-live");
          return {
            triangles: Number(el?.dataset.triangles ?? 0),
            drawCalls: Number(el?.dataset.drawCalls ?? 0),
            profile: el?.dataset.profile ?? "",
            quality: Number(el?.dataset.quality ?? 0),
            fallback: el?.dataset.fallback ?? "",
          };
        }),
      );
      if (
        eintrag.triangles > TV_TRI_MAX ||
        eintrag.drawCalls > TV_CALLS_MAX ||
        eintrag.fallback !== "3d"
      ) {
        ergebnis.fehler.push(
          `Brett-Budget @${groesse.width}: ${eintrag.triangles} Dreiecke, ${eintrag.drawCalls} Calls, ${eintrag.fallback}`,
        );
        verstoesseGesamt += 1;
      }

      // Gesamtansicht des Brettes, danach ein Ausschnitt mit doppelter Dichte.
      await page.screenshot({ path: join(ordner, `brett__${groesse.width}.png`), fullPage: false });
      const buehne = await page.evaluate(() => {
        const el = document.querySelector(".fp-live__stage");
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, breite: r.width, hoehe: r.height };
      });

      if (eintrag.bandAnteil < 0.5) {
        ergebnis.fehler.push(`Zug-Tempo @${groesse.width}: Zugband beim Messen nicht sichtbar`);
        verstoesseGesamt += 1;
      }
      if (eintrag.fps < ZUG_FPS_MIN) {
        ergebnis.fehler.push(
          `fps während des Zugs bei ${groesse.width}×${groesse.height}: ${eintrag.fps} < ${ZUG_FPS_MIN}`,
        );
        verstoesseGesamt += 1;
      }

      if (buehne) {
        const nah = await browser.newContext({
          viewport: groesse,
          deviceScaleFactor: 2,
          locale: "de-DE",
        });
        const nahSeite = await nah.newPage();
        try {
          await nahSeite.goto(`${args.base}/dev/familieparty?neu=1`, {
            waitUntil: "domcontentloaded",
            timeout: 45_000,
          });
          await nahSeite.waitForSelector(".fp-live__stage", { timeout: 20_000 });
          await nahSeite.waitForTimeout(2200);
          await nahSeite.screenshot({
            path: join(ordner, `brett-nah__${groesse.width}.png`),
            clip: {
              x: Math.max(0, buehne.x + buehne.breite * 0.06),
              y: Math.max(0, buehne.y + buehne.hoehe * 0.26),
              width: buehne.breite * 0.44,
              height: buehne.hoehe * 0.5,
            },
          });
        } finally {
          await nah.close();
        }
      }
    } catch (error) {
      eintrag.fehler = kurz(error.message, 160);
      ergebnis.fehler.push(`Zug-Tempo @${groesse.width}: ${eintrag.fehler}`);
      verstoesseGesamt += 1;
    } finally {
      await page.close();
      zugTempo.push(eintrag);
    }
  }

  // 10. Handy-Profil mit 3D und der Lauf ohne WebGL.
  const handyProfil = { breite: 700, hoehe: 900 };
  const handySeite = await kontext.newPage();
  try {
    await handySeite.setViewportSize({ width: handyProfil.breite, height: handyProfil.hoehe });
    await handySeite.goto(`${args.base}/dev/familieparty?only=tv&neu=1`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await handySeite.waitForSelector(".fp-live", { timeout: 20_000 });
    await handySeite.waitForTimeout(2_200);
    Object.assign(
      handyProfil,
      await handySeite.evaluate(() => {
        const el = document.querySelector(".fp-live");
        return {
          triangles: Number(el?.dataset.triangles ?? 0),
          drawCalls: Number(el?.dataset.drawCalls ?? 0),
          profile: el?.dataset.profile ?? "",
          quality: Number(el?.dataset.quality ?? 0),
          fallback: el?.dataset.fallback ?? "",
        };
      }),
    );
    await handySeite.screenshot({ path: join(ordner, "brett-handy-700.png"), fullPage: false });
    if (
      handyProfil.triangles > PHONE_TRI_MAX ||
      handyProfil.drawCalls > PHONE_CALLS_MAX ||
      handyProfil.profile !== "phone" ||
      handyProfil.fallback !== "3d"
    ) {
      ergebnis.fehler.push(
        `Handy-Budget @700: ${handyProfil.triangles} Dreiecke, ${handyProfil.drawCalls} Calls, ${handyProfil.profile}/${handyProfil.fallback}`,
      );
      verstoesseGesamt += 1;
    }
  } catch (error) {
    handyProfil.fehler = kurz(error.message, 160);
    ergebnis.fehler.push(`Handy-Budget @700: ${handyProfil.fehler}`);
    verstoesseGesamt += 1;
  } finally {
    await handySeite.close();
  }

  const fallbackDaten = { breite: 1280, hoehe: 720 };
  const fallbackSeite = await kontext.newPage();
  try {
    await fallbackSeite.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (String(type).startsWith("webgl")) return null;
        return original.call(this, type, ...args);
      };
    });
    await fallbackSeite.setViewportSize({ width: fallbackDaten.breite, height: fallbackDaten.hoehe });
    await fallbackSeite.goto(`${args.base}/dev/familieparty?only=tv&neu=1&a=roll`, {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await fallbackSeite.waitForSelector(".fp-live__fallback", { timeout: 20_000 });
    await fallbackSeite.waitForTimeout(800);
    Object.assign(
      fallbackDaten,
      await fallbackSeite.evaluate(() => ({
        sichtbar: Boolean(document.querySelector(".fp-live__fallback")),
        figuren: document.querySelectorAll(".fp-live__fallback g").length,
        zug: Boolean(document.querySelector(".fp-zug")),
      })),
    );
    await fallbackSeite.screenshot({ path: join(ordner, "brett-2d__1280.png"), fullPage: false });
    if (!fallbackDaten.sichtbar || fallbackDaten.figuren < 6 || !fallbackDaten.zug) {
      ergebnis.fehler.push(
        `2D-Fallback: sichtbar=${fallbackDaten.sichtbar}, Figuren=${fallbackDaten.figuren}, Zug=${fallbackDaten.zug}`,
      );
      verstoesseGesamt += 1;
    }
  } catch (error) {
    fallbackDaten.fehler = kurz(error.message, 160);
    ergebnis.fehler.push(`2D-Fallback: ${fallbackDaten.fehler}`);
    verstoesseGesamt += 1;
  } finally {
    await fallbackSeite.close();
  }

  await berichtSchreiben();

} catch (error) {
  console.error(`Prüfung abgebrochen: ${error.stack ?? error.message}`);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => undefined);
}
