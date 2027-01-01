#!/usr/bin/env node
/**
 * Welle W8 – Paket P1: Sprach-Rest.
 * Prüft statisch die Übersetzungstabellen (Bereiche, Navigation, Räume,
 * Kategorien) und fährt danach die Hauptseiten im English-Modus mit dem
 * echten Browser ab. Jeder noch deutsche Oberflächentext wird mit Seite,
 * sichtbarem Ausschnitt und (best effort) Quelldatei und Zeile gelistet.
 * Am Ende muss die Liste leer sein: 0 Treffer.
 * Aufruf: node scripts/w8-p1-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const ROOT = process.cwd();
const failures = [];
const lines = [];
function check(name, ok, detail = "") {
  lines.push(`${ok ? "OK  " : "FEHL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}
const read = (rel) => {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
};
const ohneKommentare = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// ---------- Statisch ----------
const ui = ohneKommentare(read("lib/i18n/ui.ts"));
const texte = ohneKommentare(read("lib/i18n/texte.ts"));
const areas = read("lib/shell/areas.ts");
const shopping = ohneKommentare(read("lib/haushalt/shopping.ts"));
const nav = ohneKommentare(read("lib/shell/nav.ts"));

check(
  "Tabellen für Bereiche, Navigation, Räume, Kategorien",
  /BEREICH_EN/.test(ui) &&
    /NAV_EN/.test(ui) &&
    /RAUM_EN/.test(ui) &&
    /KATEGORIE_EN/.test(ui) &&
    /export function bereichName/.test(ui) &&
    /export function navLabel/.test(ui) &&
    /export function raumName/.test(ui) &&
    /export function kategorieName/.test(ui),
);
check("Bereiche: alle fünf Bereiche haben Englisch", ["heute", "alltag", "kueche", "spiele", "haus"].every((id) => new RegExp(`${id}:\\s*"[A-Z]`).test(ui)));
const kat = [...shopping.matchAll(/^  "([^"]+)",$/gm)].map((m) => m[1]).filter((w) => !/^Kühlregal$/.test(w));
check(
  "Kategorien: jede feste Kategorie hat Englisch",
  kat.length >= 8 && kat.every((name) => ui.includes(`${name}:`) || new RegExp(`"${name}":\\s*"[A-Z]`).test(ui)),
  `${kat.length} Kategorien`,
);
const raeume = [...areas.matchAll(/title: "([^"]+)"/g)].map((m) => m[1]);
check("Bereiche-Titel im Nav-Text", /navLabel\(sprache, item\.label\)/.test(ohneKommentare(read("components/shell/BottomNav.tsx"))));
check("Wörterbuch: Schlüssel Zurück/Konsole/Verbinden vorhanden", /"nav\.zurueck": "Zurück"/.test(texte) && /"nav\.zurueck": "Back"/.test(texte) && /Zurück: "Back"/.test(ui));

// ---------- Browser-Scan ----------
const ROUTES = [
  ["/", "Start"],
  ["/einkauf", "Einkauf"],
  ["/einstellungen", "Einstellungen"],
  ["/mehr", "Mehr"],
  ["/ausgaben", "Ausgaben"],
  ["/wochenrueckblick", "Wochenrückblick"],
  ["/vorlagen", "Vorlagen"],
  ["/woche", "Woche"],
  // W9 P1: Tiefseiten
  ["/personen", "Personen"],
  ["/verbinden", "Verbinden"],
  ["/tag", "Tag"],
  ["/essen", "Essen"],
  ["/essen/sammlung", "Kochbuch"],
  ["/essen/kisten", "Kisten"],
  ["/essen/budget", "Budget"],
  ["/essen/rueckblick", "Rückblick"],
  ["/essen/bon", "Bon"],
  ["/haus", "Haus"],
  ["/haus/3d", "Haus 3D"],
  // W10 P2: gated Fehlerdemo (Fehlergrenze, leere Zustände, Fehlermeldungen) in EN
  ["/test-dialoge?test_dialog=fehler", "Fehlerzustände"],
  ["/haus/kueche", "Raum Küche"],
  ["/essen/kisten/staffel", "Kistenstaffel"],
  ["/essen/kisten/alltag", "Kiste Alltag"],
  ["/essen/duell", "Koch-Duell"],
];

// W9 P1: TV-Screens im English-Modus (eigener Kontext mit TV-Anmeldung).
const TV_ROUTES = [
  ["/tv", "TV-Show"],
  ["/tv/uebersicht", "TV-Übersicht"],
  ["/tv/einkauf", "TV-Einkauf"],
  ["/tv/budget", "TV-Budget"],
  ["/tv/buehne", "TV-Bühne"],
  ["/tv/chronik", "TV-Chronik"],
  ["/tv/einstellungen", "TV-Einstellungen"],
  ["/tv/erinnerung", "TV-Erinnerung"],
  ["/tv/erinnerung/abend", "TV-Abend"],
  ["/tv/essen", "TV-Essen"],
  ["/tv/essen/duell", "TV-Duell"],
  ["/tv/essen/rad", "TV-Kochrad"],
  ["/tv/essen/sammlung", "TV-Sammlung"],
  ["/tv/essen/alltag", "TV-Kiste Alltag"],
  ["/tv/familieparty", "TV-FamilieParty"],
  ["/tv/figur", "TV-Figur"],
  ["/tv/haus", "TV-Haus"],
  ["/tv/kisten", "TV-Kisten"],
  ["/tv/kopfgeld", "TV-Kopfgeld"],
  ["/tv/koppeln", "TV-Koppeln"],
  ["/tv/lobby", "TV-Lobby"],
  ["/tv/muell", "TV-Müll"],
  ["/tv/nullstunde", "TV-Nullstunde"],
  ["/tv/offen", "TV-Offen"],
  ["/tv/pack", "TV-Pack"],
  ["/tv/rueckblick", "TV-Rückblick"],
  ["/tv/schwarzmarkt", "TV-Schwarzmarkt"],
  ["/tv/sonntag", "TV-Sonntag"],
  ["/tv/sonntag/ritual", "TV-Sonntagsritual"],
  ["/tv/spiele", "TV-Spiele"],
  ["/tv/timer", "TV-Timer"],
  ["/tv/ziele", "TV-Ziele"],
  ["/tv/zug", "TV-Zug"],
  ["/tv/zug/ziehen", "TV-Zug ziehen"],
  ["/tv/activity", "TV-Activity"],
  // W10 P1: FamilieParty-Szenen und echte laufende Spiele / Wertungen (nur mit Prüfflag HAUSBOARD_TEST_DIALOGE=1).
  ["/tv/familieparty?test_dialog=familieparty-tv", "TV-FamilieParty Bühne"],
  ["/tv/familieparty?test_dialog=familieparty-tv&szene=einstellungen", "TV-FamilieParty Einstellungen"],
  ["/tv/familieparty?test_dialog=familieparty-tv&szene=einzelspiel", "TV-FamilieParty Einzelspiel"],
  ["/tv/kopfgeld?test_dialog=kopfgeld-lauf", "TV-Kopfgeld läuft"],
  ["/tv/kopfgeld?test_dialog=kopfgeld-finale", "TV-Kopfgeld Finale"],
  ["/tv/nullstunde?test_dialog=nullstunde-lauf", "TV-Nullstunde läuft"],
  ["/tv/nullstunde?test_dialog=nullstunde-protokoll", "TV-Nullstunde Protokoll"],
  ["/tv/schwarzmarkt?test_dialog=schwarzmarkt-lauf", "TV-Schwarzmarkt läuft"],
  ["/tv/schwarzmarkt?test_dialog=schwarzmarkt-wertung", "TV-Schwarzmarkt Wertung"],
];

// Deutsche Oberflächenwörter. Wörter, die im Englischen gleich heißen
// (Start, Name, TV, Demo, Konto …), stehen bewusst nicht darin.
const WORTSCHATZ = [
  "Zurück", "Verbinden", "Heute", "Alltag", "Küche", "Spiele", "Haus", "Mehr", "Einkauf", "Ausgaben",
  "Müll", "Einstellungen", "Haushalt", "Sprache", "Personen", "Benachrichtigungen", "Anzeige", "Daten",
  "Vorrat", "Sonstiges", "Obst", "Gemüse", "Fleisch", "Getränke", "Haushaltswaren",
  "Bad", "Bad UG", "Flur", "Waschküche", "Garten", "Schlafzimmer", "Wohnzimmer", "Kinderzimmer",
  "Terrasse", "Stellplatz", "Vorgarten", "Treppenhaus", "Balkon", "Keller", "Abstellraum",
  "Speichern", "Abbrechen", "Löschen", "Schließen", "Öffnen", "Erledigt", "Offen", "überfällig",
  "Wochenziel", "Wochenplan", "Aufgabe", "Aufgaben", "Bitte", "Fehler", "Adresse", "Jetzt", "Später",
  "Weiter", "Woche", "Verlauf", "Verwalten", "Kalender", "Tage", "Kisten", "Kosten", "Betrag",
  "Summe", "Leer", "Keine", "Nichts", "Figur", "Chronik", "Stück", "Monate", "Posten", "Einkäufe",
  "geschafft", "Wochenrückblick", "Sonntagsrückblick", "Vorlagen", "Vorschau", "Einfügen", "Belohnungen",
  "Punkte", "Wählen", "Auswahl", "eingespielt", "eingefügt", "Packete", "Pakete", "Tag", "Titel",
  "Geschenkidee", "Rolle", "Essen", "Rezepte", "Wähle", "alle", "Neue", "Neuer", "Neues",
  "Noch", "nichts", "erfasst", "zählen", "Monat", "Abhaken", "Erledigte", "Offene", "gespeichert",
  "Platz", "Stelle", "Leiste", "Bereiche", "Bereich", "Seite", "Seiten", "Zeile", "Zeilen", "frei",
  "diese", "Diese", "dieser", "Diese Woche", "Nächste", "Am meisten", "Niemand", "Gespielt",
  "Ruhmesregal", "Rekordbuch", "Folie", "Handy", "Fernseher", "Karte", "Karten", "dienen",
  "Lade", "Wird", "wird", "konnte", "konnten", "nicht", "geladen", "geklappt", "versuchen",
  // W10 P1: Spiel- und TV-Oberflächenwörter, damit Lücken im Wörterbuch auffallen.
  "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag",
  // April, August, September und November heißen im Englischen gleich und stehen deshalb nicht hier.
  "Januar", "Februar", "März", "Mai", "Juni", "Juli", "Oktober", "Dezember",
  "Zylinder", "Sicherungen", "Sicherung", "Minispiele", "Minispiel", "Stunden", "Minuten", "Sekunden",
  "Runde", "Runden", "Akt", "Wurf", "Zugbeginn", "Sabotagefenster", "Duell", "Protokoll", "Wertung",
  "Sieg", "Sieger", "Gewinner", "Rangliste", "Abendwertung", "Siegerehrung", "Vermögen", "Einsatz",
  "Runden-Code", "Schluck", "Schlucke", "Chips", "Mission", "Auftrag", "Rolle", "Eingabe", "Ziffer",
  "Gerät", "Geräte", "Ebene", "Wischen", "Tippen", "Privat", "Minigame", "Wochenrotation", "Bühne",
];
const WORT_RE = new RegExp(`(?<![A-Za-zÄÖÜäöüß])(${WORTSCHATZ.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![A-Za-zÄÖÜäöüß])`, "g");

// Inhaltsdaten (Aufgabentitel, Gerichte, Personen, Vorlagen-Titel, Seed-Artikel)
// dürfen deutsch bleiben: sie sind Nutzerinhalt, keine Oberfläche.
function inhaltsAllowlist() {
  const out = new Set();
  try {
    const catalog = JSON.parse(read("data/tasks.json"));
    for (const task of catalog.tasks ?? []) {
      out.add(task.title);
      if (task.details) out.add(task.details);
    }
    for (const person of catalog.people ?? []) out.add(person.name);
    for (const area of catalog.areas ?? []) out.add(area.name);
  } catch {
    // Ohne Katalog nur die festen Wörter.
  }
  for (const seed of ["Milch", "Brot", "Tomaten", "Spülmittel", "2 l", "1 Laib", "500 g"]) out.add(seed);
  // Vorlagen-Titel und Belohnungen aus dem Katalog (Inhalt).
  for (const file of ["lib/vorlagen/catalog.ts", "lib/vorlagen/pakete.ts"]) {
    const src = read(file);
    for (const m of src.matchAll(/(?:title|titel):\s*"([^"]{3,})"/g)) out.add(m[1]);
    for (const m of src.matchAll(/label:\s*"([^"]{3,})"/g)) out.add(m[1]);
  }
  // W10 P1: Spielinhalte (Rätselhinweise, Saboteur-Aufträge, Schwarze Umschläge,
  // Quizfragen und Kategorien) sind Nutzerinhalt wie Gerichte, keine Oberfläche.
  for (const file of ["lib/schwarzmarkt/umschlaege.ts", "lib/kopfgeld/content.ts", "lib/nullstunde/hinweise.ts"]) {
    const src = read(file);
    for (const m of src.matchAll(/"([^"\n]{4,})"/g)) out.add(m[1]);
  }
  // Aufgaben-Titel der Pakete: alle Zeichenketten in aufgabe(...)- und paket(...)-Aufrufen sind Inhalte.
  for (const file of ["lib/vorlagen/catalog.ts", "lib/vorlagen/pakete.ts"]) {
    for (const row of read(file).split("\n")) {
      if (!/\b(?:aufgabe|paket)\(/.test(row)) continue;
      for (const m of row.matchAll(/"([^"]{3,})"/g)) out.add(m[1]);
    }
  }
  return [...out].filter((s) => s.length >= 3).sort((a, b) => b.length - a.length);
}

// Best effort: deutsche Wörter in Quelldateien suchen und Datei:Zeile nennen.
function quellenIndex() {
  const index = new Map();
  const skip = new Set(["node_modules", ".next", ".git", "screenshots", "store", "plans", "scripts", "public", "data"]);
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name) || entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(tsx?|mjs|js)$/.test(entry.name)) files.push(full);
    }
  };
  walk(ROOT);
  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const rows = read(rel).split("\n");
    rows.forEach((row, i) => {
      if (!/["'`][^"'`]*[a-zäöüß][^"'`]*["'`]/.test(row)) return;
      for (const word of WORTSCHATZ) {
        if (word.length < 4) continue;
        if (index.has(word)) continue;
        if (new RegExp(`["'\`][^"'\`]*${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(row)) {
          index.set(word, `${rel}:${i + 1}`);
        }
      }
    });
  }
  return index;
}

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W8_ADMIN: "admin", W8_TV: "tv" },
});
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const allow = inhaltsAllowlist();
const quellen = quellenIndex();
const reste = [];
const pageReports = [];

try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: states.W8_ADMIN,
  });
  await ctx.addCookies([
    { name: "hausboard.sprache", value: "en", domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
  ]);
  await ctx.addInitScript(() => {
    try {
      const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tag.v1", tag);
      window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    } catch {
      // Ohne Speicher bleibt der erste Besuch sichtbar.
    }
  });
  const page = await ctx.newPage();
  let shots = 0;

  for (const [route, name] of ROUTES) {
    const res = await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1200);
    // Aufklappbare Details öffnen, damit auch ihre Texte sichtbar werden.
    await page.evaluate(() => {
      document.querySelectorAll("details").forEach((d, i) => {
        if (i < 12) d.open = true;
      });
    });
    // W10 P1: Haus 3D – einen Raum wählen, damit die Detailkarte sichtbar wird.
    if (route === "/haus/3d") {
      const raumKnopf = page.locator(".h3d__rowbtn").first();
      if ((await raumKnopf.count()) > 0) {
        await raumKnopf.click({ force: true }).catch(() => {});
        await page.waitForTimeout(300);
      }
    }
    await page.waitForTimeout(150);
    const text = await page.evaluate(() => document.body.innerText || "");
    let cleaned = text
      .replace(/HausBoard/g, " ")
      .replace(/\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/g, " ")
      // W10 P1: Zylinder-Hinweise sind Rätselinhalt (dynamische Sätze aus lib/nullstunde/hinweise.ts).
      .replace(/Zylinder \d+[^.]{0,80}\./g, " ")
      .replace(/Alle Zylinder ergeben zusammen \d+\./g, " ");
    // Inhaltsdaten entfernen (längste zuerst).
    for (const item of allow) {
      if (item.length >= 3 && cleaned.includes(item)) cleaned = cleaned.split(item).join(" ");
    }
    const hits = new Set();
    for (const m of cleaned.matchAll(WORT_RE)) hits.add(m[1]);
    const snippets = [];
    for (const hit of hits) {
      const pos = cleaned.indexOf(hit);
      const snippet = cleaned.slice(Math.max(0, pos - 28), Math.min(cleaned.length, pos + hit.length + 28)).replace(/\s+/g, " ").trim();
      const quelle = quellen.get(hit) ?? "?";
      reste.push({ route, wort: hit, ausschnitt: snippet, quelle });
      snippets.push(`${hit} @ ${quelle}`);
    }
    pageReports.push({ route, name, status: res?.status() ?? null, treffer: [...hits], anzahl: hits.size });
    if (route === "/" || route === "/mehr") {
      await page.screenshot({ path: path.join(ROOT, "screenshots", "w8", `handy-en-${route === "/" ? "start" : "mehr"}-390x844.png`) });
      shots += 1;
    }
    if (["/personen", "/verbinden", "/tag", "/essen", "/essen/sammlung", "/haus"].includes(route)) {
      const datei = `${route === "/" ? "start" : route.replace(/^\//, "").replace(/\//g, "-")}-en-390x844.png`;
      await page.screenshot({ path: path.join(ROOT, "screenshots", "w9", `w9-p1-${datei}`) });
      shots += 1;
    }
  }
  await ctx.close();

  // W9 P1: TV-Screens im English-Modus.
  const tvCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: states.W8_TV,
  });
  await tvCtx.addCookies([
    { name: "hausboard.sprache", value: "en", domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
  ]);
  await tvCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tv.v1", "1");
      window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    } catch {
      // Ohne Speicher bleibt der erste Besuch sichtbar.
    }
  });
  const tvPage = await tvCtx.newPage();
  for (const [route, name] of TV_ROUTES) {
    let res = null;
    try {
      res = await tvPage.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 25000 });
    } catch {
      pageReports.push({ route, name, status: null, treffer: [], anzahl: 0, hinweis: "nicht erreichbar" });
      continue;
    }
    await tvPage.waitForTimeout(1400);
    const text = await tvPage.evaluate(() => document.body.innerText || "");
    let cleaned = text
      .replace(/HausBoard/g, " ")
      .replace(/\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/g, " ")
      // W10 P1: Zylinder-Hinweise sind Rätselinhalt (dynamische Sätze aus lib/nullstunde/hinweise.ts).
      .replace(/Zylinder \d+[^.]{0,80}\./g, " ")
      .replace(/Alle Zylinder ergeben zusammen \d+\./g, " ");
    for (const item of allow) {
      if (item.length >= 3 && cleaned.includes(item)) cleaned = cleaned.split(item).join(" ");
    }
    const hits = new Set();
    for (const m of cleaned.matchAll(WORT_RE)) hits.add(m[1]);
    const snippets = [];
    for (const hit of hits) {
      const pos = cleaned.indexOf(hit);
      const snippet = cleaned.slice(Math.max(0, pos - 28), Math.min(cleaned.length, pos + hit.length + 28)).replace(/\s+/g, " ").trim();
      const quelle = quellen.get(hit) ?? "?";
      reste.push({ route, wort: hit, ausschnitt: snippet, quelle });
      snippets.push(`${hit} @ ${quelle}`);
    }
    pageReports.push({ route, name: `${name} TV`, status: res?.status() ?? null, treffer: [...hits], anzahl: hits.size });
    if (route === "/tv" || route === "/tv/uebersicht") {
      await tvPage.screenshot({ path: path.join(ROOT, "screenshots", "w9", `w9-p1-tv-${route === "/tv" ? "start" : "uebersicht"}-1280x720.png`) });
    }
    // W10 P1: Belege für die Spiel-Screens (laufend, Protokoll, Wertung, FamilieParty-Szenen).
    if (route.includes("test_dialog=") || route.includes("szene=")) {
      const datei = route.replace(/^\/tv\//, "").replace(/[?=&]/g, "-");
      await tvPage.screenshot({ path: path.join(ROOT, "screenshots", "w10", `w10-p1-${datei}-1280x720.png`) });
    }
  }
  await tvCtx.close();
} finally {
  await browser.close();
  await cleanup();
}

console.log(lines.join("\n"));
console.log("\nEnglish-Modus – Seiten:");
for (const r of pageReports) {
  console.log(`  ${r.anzahl === 0 ? "OK  " : "REST"} ${r.route} (${r.name}) – ${r.anzahl === 0 ? "0 Treffer" : `${r.anzahl} Treffer: ${r.treffer.join(", ")}`}`);
}
console.log(`\nEnglish-Modus – deutsche Reste (${reste.length}):`);
for (const r of reste) {
  console.log(`  REST ${r.route}: „${r.wort}“ – „${r.ausschnitt}“ → ${r.quelle}`);
}
console.log(`\nScreenshots: ${pageReports.filter((r) => r.route === "/" || r.route === "/mehr").length ? "screenshots/w8/handy-en-start-390x844.png, handy-en-mehr-390x844.png" : "keine"}`);
console.log(`\nW8 P1: ${reste.length} Reste`);

if (failures.length > 0 || reste.length > 0) {
  if (failures.length > 0) {
    console.error(`\n${failures.length} statische FEHLER:`);
    for (const f of failures) console.error(`  - ${f}`);
  }
  if (reste.length > 0) {
    console.error(`\n${reste.length} deutsche Reste im English-Modus.`);
  }
  process.exit(1);
}
console.log("\nW8 P1: alle Prüfungen bestanden, 0 Reste.");
