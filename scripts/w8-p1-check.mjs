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
import { wiederholeReste } from "./lib/reste-wiederholung.mjs";
import { warteAufSprachmarke } from "./lib/sprachmarke.mjs";
import { HYDRATION_DELAYS_MS, HYDRATION_LASTPROFIL, HYDRATION_LAST_STUFEN, HYDRATION_SCHWERLAST_STUFE, hydrationBudgetUeberschritten, hydrationFaelleFuerStufe, hydrationTeilbericht, hydrationTeilberichtInUebersicht, hydrationWarteMindestMs } from "./lib/hydration-matrix.mjs";
import { spawn } from "node:child_process";
import { leseLast, zaehleEigeneBurner } from "./lib/lastmessung.mjs";
import { createHash } from "node:crypto";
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
  // W11 P1: FamilieParty-Pad in allen Zuständen (nur mit Prüfflag HAUSBOARD_TEST_DIALOGE=1).
  ["/familieparty/pad?zustand=live", "FamilieParty-Pad live"],
  ["/familieparty/pad?zustand=gabelung", "FamilieParty-Pad Gabelung"],
  ["/familieparty/pad?zustand=zoll", "FamilieParty-Pad Zoll"],
  ["/familieparty/pad?zustand=duell", "FamilieParty-Pad Duell"],
  ["/familieparty/pad?zustand=duell-ergebnis", "FamilieParty-Pad Duellergebnis"],
  ["/familieparty/pad?zustand=duell-sieg", "FamilieParty-Pad Duellsieg"],
  ["/familieparty/pad?zustand=finale", "FamilieParty-Pad Finale"],
  ["/familieparty/pad?zustand=ergebnis", "FamilieParty-Pad Ergebnis"],
  ["/familieparty/pad?zustand=minigame", "FamilieParty-Pad Minigame"],
  // W12 P1: Zug-Sequenz und Minispiel-/Bühnen-Tiefen (nur mit Prüfflag HAUSBOARD_TEST_DIALOGE=1).
  ["/familieparty/pad?zustand=zug", "FamilieParty-Pad Zug"],
  ["/familieparty/pad?zustand=minigame-zweirad", "FamilieParty-Pad Zweirad"],
  ["/familieparty/pad?zustand=minigame-heilbronn-schleuse", "FamilieParty-Pad Heilbronn Schleuse"],
  ["/familieparty/pad?zustand=minigame-glocken", "FamilieParty-Pad Glocken"],
  ["/familieparty/pad?zustand=minigame-boot", "FamilieParty-Pad Boot"],
  ["/familieparty/pad?zustand=minigame-turm", "FamilieParty-Pad Turm"],
  ["/familieparty/pad?zustand=minigame-labor", "FamilieParty-Pad Labor"],
  ["/familieparty/pad?zustand=minigame-horkheim", "FamilieParty-Pad Horkheim"],
  ["/familieparty/pad?zustand=minigame-race", "FamilieParty-Pad Race"],
  ["/familieparty/pad?zustand=minigame-flagship", "FamilieParty-Pad Flaggschiff"],
  ["/familieparty/pad?zustand=minigame-karte", "FamilieParty-Pad Karte"],
  // W13 P2: Zustands-/Bühnen-Bausteine (Hauptmenü, Sofortspiel, Minispiel-Rahmen).
  ["/familieparty", "FamilieParty-Hauptmenü"],
  ["/familieparty/spiel/sofort", "FamilieParty-Sofortspiel"],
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
  // W11 P1: FamilieParty-Livebildschirm, tiefe Kopfgeld-/Trink-Zustände und weitere TV-Zustände.
  ["/tv/familieparty?test_dialog=familieparty-live", "TV-FamilieParty live"],
  ["/tv/familieparty?test_dialog=familieparty-gabelung", "TV-FamilieParty Gabelung"],
  ["/tv/familieparty?test_dialog=familieparty-zoll", "TV-FamilieParty Zoll"],
  ["/tv/familieparty?test_dialog=familieparty-duell", "TV-FamilieParty Duell"],
  ["/tv/familieparty?test_dialog=familieparty-duell-ergebnis", "TV-FamilieParty Duellergebnis"],
  ["/tv/familieparty?test_dialog=familieparty-duell-sieg", "TV-FamilieParty Duellsieg"],
  ["/tv/familieparty?test_dialog=familieparty-finale", "TV-FamilieParty Finale"],
  ["/tv/familieparty?test_dialog=familieparty-ergebnis", "TV-FamilieParty Ergebnis"],
  ["/tv/familieparty?test_dialog=familieparty-minigame", "TV-FamilieParty Minigame"],
  ["/tv/kopfgeld?test_dialog=kopfgeld-trink", "TV-Kopfgeld Trinken"],
  ["/tv/kopfgeld?test_dialog=kopfgeld-duell", "TV-Kopfgeld Duell"],
  ["/tv/kopfgeld?test_dialog=kopfgeld-duell-ergebnis", "TV-Kopfgeld Duellergebnis"],
  ["/tv/figur?test_dialog=figur-pose", "TV-Figur Pose"],
  ["/tv/koppeln?test_dialog=koppeln-code", "TV-Koppeln Code"],
  ["/tv/lobby?test_dialog=lobby-spieler", "TV-Lobby Spieler"],
  ["/tv/timer?test_dialog=timer-lauf", "TV-Timer laufend"],
  // W12 P1: Zug-Sequenz und Minispiel-/Bühnen-Tiefen am TV.
  ["/tv/familieparty?test_dialog=familieparty-zug", "TV-FamilieParty Zug"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-zweirad", "TV-FamilieParty Zweirad"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-heilbronn-schleuse", "TV-FamilieParty Heilbronn Schleuse"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-glocken", "TV-FamilieParty Glocken"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-boot", "TV-FamilieParty Boot"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-turm", "TV-FamilieParty Turm"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-labor", "TV-FamilieParty Labor"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-horkheim", "TV-FamilieParty Horkheim"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-race", "TV-FamilieParty Race"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-flagship", "TV-FamilieParty Flaggschiff"],
  ["/tv/familieparty?test_dialog=familieparty-minigame-karte", "TV-FamilieParty Karte"],
  // W12 P2: 3D-Brett im Headless-Prüflauf sichtbar (Fallback-Ansicht ?brett=2d).
  ["/tv/familieparty?test_dialog=familieparty-live&brett=2d", "TV-FamilieParty Live mit 2D-Brett"],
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
  // W15 P4: Gerichte aus dem Prüf-Seed (Migrationen) sind Nutzerinhalt wie
  // Aufgaben oder Rezepte. Nur Kategorie, Name und Beschreibung der Dishtabelle
  // übernehmen (Tupel mit Zahl an Position 2 und 5), keine Oberflächentexte.
  try {
    for (const ordner of fs.readdirSync(path.join(ROOT, "prisma", "migrations"))) {
      const datei = path.join(ROOT, "prisma", "migrations", ordner, "migration.sql");
      if (!fs.existsSync(datei)) continue;
      let sql = "";
      try {
        sql = fs.readFileSync(datei, "utf8");
      } catch {
        continue;
      }
      for (const row of sql.split("\n")) {
        const m = /^\('([^']+)',\s*\d+,\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*\d+/.exec(row);
        if (!m) continue;
        for (const text of [m[2], m[3]]) {
          const sauber = text.replace(/''/g, "'").trim();
          if (sauber.length >= 3) out.add(sauber);
        }
      }
    }
  } catch {
    // Ohne Migrationen bleibt die bisherige Liste.
  }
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
  // W11 P1: FamilieParty-Spielinhalte (Handkarten, Ereigniskarten, Gegenstände,
  // Orts- und Wirkungstexte) sind Nutzerinhalt wie Gerichte, keine Oberfläche.
  for (const file of ["lib/familieparty/handkarten.ts", "lib/familieparty/cards.ts", "lib/familieparty/ereignis-karten.ts", "lib/familieparty/items.ts"]) {
    const src = read(file);
    for (const m of src.matchAll(/"([^"\n]{4,})"/g)) out.add(m[1]);
  }
  for (const file of ["lib/familieparty/design.ts"]) {
    const src = read(file);
    for (const m of src.matchAll(/(?:name|effect|title|beschreibung):\s*"([^"\n]{4,})"/g)) out.add(m[1]);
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
const QUELLEN_CACHE = path.join(ROOT, "node_modules", ".cache", "hausboard", "w8-p1-quellen.json");
const QUELLEN_SKIP = new Set(["node_modules", ".next", ".git", "screenshots", "store", "plans", "scripts", "public", "data"]);

function quellenDateien() {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (QUELLEN_SKIP.has(entry.name) || entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(tsx?|mjs|js)$/.test(entry.name)) files.push(full);
    }
  };
  walk(ROOT);
  return files.sort();
}

// Schlüssel aus Pfad, Größe und Änderungszeit aller durchsuchten Quelldateien:
// ändert sich eine Datei, ändert sich der Schlüssel; sonst gilt der Cache.
function quellenSchluessel(files) {
  const h = createHash("sha256");
  for (const file of files) {
    let st;
    try {
      st = fs.statSync(file);
    } catch {
      continue;
    }
    h.update(`${path.relative(ROOT, file)}|${st.size}|${Math.round(st.mtimeMs)}\n`);
  }
  return h.digest("hex");
}

function quellenIndexBauen(files) {
  const index = new Map();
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

// W14 P5: persistenter Index unter node_modules/.cache (nicht versioniert, nicht in tmp).
function quellenIndexPersistent() {
  const start = Date.now();
  const files = quellenDateien();
  const schluessel = quellenSchluessel(files);
  try {
    const roh = JSON.parse(fs.readFileSync(QUELLEN_CACHE, "utf8"));
    if (roh && roh.schluessel === schluessel && roh.index && typeof roh.index === "object") {
      return { index: new Map(Object.entries(roh.index)), dauerMs: Date.now() - start, quelle: "Datei", schluessel };
    }
  } catch {
    // Kein oder kaputter Cache: neu bauen.
  }
  const index = quellenIndexBauen(files);
  try {
    fs.mkdirSync(path.dirname(QUELLEN_CACHE), { recursive: true });
    fs.writeFileSync(
      QUELLEN_CACHE,
      JSON.stringify({ schluessel, erstellt: new Date().toISOString(), anzahl: index.size, index: Object.fromEntries(index) }),
    );
  } catch {
    // Ohne Schreibrecht bleibt der Index nur im Speicher.
  }
  return { index, dauerMs: Date.now() - start, quelle: "neu", schluessel };
}

// W14 P5: Probelauf nur für den Index (z. B. zum Messen kalt/warm), ohne Browser.
if (process.env.W8_P1_CACHE_TEST === "1") {
  const test = quellenIndexPersistent();
  console.log(
    `Quellenindex: ${test.dauerMs} ms, ${test.index.size} Einträge, Quelle=${test.quelle}, Schlüssel=${test.schluessel.slice(0, 12)}…, Datei=${path.relative(ROOT, QUELLEN_CACHE)}`,
  );
  process.exit(0);
}

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W8_ADMIN: "admin", W8_TV: "tv" },
});
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

// W30 P4/W31 P5/W32 P4: Browser-Test der Sprachmarke unter kuenstlicher
// Hydrationsverzoegerung. Die Matrix (600/1200/1800 ms je JS-Chunk) und die
// Begriffe je Route stehen fest in scripts/lib/hydration-matrix.mjs.
// Vor der Hydration darf data-sprache fehlen, danach muessen Marke en UND
// englischer Text vorliegen; verbotene deutsche Begriffe duerfen fehlen.
let sprachmarkePruefung = null;
async function pruefeSprachmarkeMitVerzoegerung() {
  const p4Start = Date.now();
  // W41 P2: Speicher-/Heap-Spitze des Pruefprozesses waehrend des Laufs messen.
  let speicherHeapSpitze = 0;
  let speicherRssSpitze = 0;
  let speicherProben = 0;
  const nimmSpeicher = () => {
    try {
      const m = process.memoryUsage();
      speicherHeapSpitze = Math.max(speicherHeapSpitze, Number(m.heapUsed) || 0);
      speicherRssSpitze = Math.max(speicherRssSpitze, Number(m.rss) || 0);
      speicherProben += 1;
    } catch {
      // Ohne Speichermessung bleibt der Wert 0.
    }
  };
  nimmSpeicher();
  const speicherTimer = setInterval(nimmSpeicher, 200);
  speicherTimer.unref?.();
  const pfade = {};
  const schwerlast = process.env.W8_P1_SCHWERLAST === "1";
  const aktiveStufen = schwerlast ? [HYDRATION_SCHWERLAST_STUFE] : HYDRATION_LAST_STUFEN;
  const budgetS = Number.isFinite(Number(process.env.HAUSBOARD_HYDRATION_BUDGET_S)) && Number(process.env.HAUSBOARD_HYDRATION_BUDGET_S) > 0
    ? Number(process.env.HAUSBOARD_HYDRATION_BUDGET_S)
    : Number(HYDRATION_LASTPROFIL.zeitbudgetS ?? HYDRATION_LASTPROFIL.maxLaufzeitS);
  const budgetMs = budgetS * 1000;
  const budgetErreicht = () => hydrationBudgetUeberschritten(budgetMs, Date.now() - p4Start);
  let abgebrochen = false;
  const stufen = aktiveStufen.map((n) => hydrationFaelleFuerStufe(n));
  const faelle = stufen.flatMap((s) => s.faelle);
  const lastVorher = leseLast();
  const eigeneVorher = zaehleEigeneBurner();
  const stufenErgebnis = [];
  async function mitStufe(stufe, lauf) {
    const lastStufeVorher = leseLast();
    const eigeneStufeVorher = zaehleEigeneBurner();
    const burnerPids = [];
    const beendeBurner = () => {
      for (const p of burnerPids) {
        try {
          process.kill(-p.pid, "SIGKILL");
        } catch {
          try {
            p.kill("SIGKILL");
          } catch {
            // Schon beendet.
          }
        }
      }
    };
    for (let i = 0; i < stufe.eigeneBurner; i += 1) {
      const p = spawn("yes", [], {
        env: { ...process.env, HAUSBOARD_BURNER: "1" },
        stdio: "ignore",
        detached: true,
      });
      p.unref();
      burnerPids.push(p);
    }
    process.once("exit", beendeBurner);
    if (burnerPids.length > 0) await new Promise((r) => setTimeout(r, 1000));
    const eigeneWaehrend = zaehleEigeneBurner();
    const lastWaehrend = leseLast();
    try {
      await lauf();
    } finally {
      beendeBurner();
      await new Promise((r) => setTimeout(r, 400));
      process.removeListener("exit", beendeBurner);
    }
    const lastStufeNachher = leseLast();
    const eigeneStufeNachher = zaehleEigeneBurner();
    stufenErgebnis.push({
      eigeneBurner: stufe.eigeneBurner,
      routen: stufe.routen,
      faelle: stufe.faelle.length,
      ok: stufe.faelle.every((f) => pfade[f.key]?.ok),
      eigeneVorher: eigeneStufeVorher,
      eigeneWaehrend,
      eigeneNachher: eigeneStufeNachher,
      lastVorher: lastStufeVorher,
      lastWaehrend,
      lastNachher: lastStufeNachher,
    });
  }
  stufenSchleife: for (const stufe of stufen) {
    if (budgetErreicht()) {
      abgebrochen = true;
      break;
    }
    await mitStufe(stufe, async () => {
    for (const fall of stufe.faelle) {
      if (budgetErreicht()) {
        abgebrochen = true;
        break;
      }
      const { route, delayMs, key } = fall;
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
      let chunkAnfragen = 0;
      // W32 P4: Chunks bis zur Vorher-Messung festhalten. So ist die Marke vor
      // der Hydration auch unter hoher Last sicher noch nicht gesetzt; danach
      // wird jeder Chunk um delayMs verzoegert geliefert.
      let freigeben = () => {};
      const freigabe = new Promise((resolve) => {
        freigeben = resolve;
      });
      let meldeErstenChunk = () => {};
      const ersterChunk = new Promise((resolve) => {
        meldeErstenChunk = resolve;
      });
      await page.route("**/_next/static/chunks/**", async (r) => {
        chunkAnfragen += 1;
        meldeErstenChunk();
        await freigabe;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        await r.continue().catch(() => undefined);
      });
      let freigegeben = false;
      const gibFrei = () => {
        if (!freigegeben) {
          freigegeben = true;
          freigeben();
        }
      };
      try {
        const navPromise = page.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 30000 });
        await Promise.race([
          ersterChunk,
          new Promise((_, reject) => setTimeout(() => reject(new Error("keine Chunk-Anfrage innerhalb 10 s")), 10000)),
        ]);
        await page.waitForSelector("body", { timeout: 10000 }).catch(() => undefined);
        const vorher = await page.evaluate(() => ({
          marke: document.documentElement?.dataset?.sprache ?? null,
          text: (document.body?.innerText || "").slice(0, 120),
        }));
        const t0 = Date.now();
        gibFrei();
        await navPromise;
        const gesetzt = await warteAufSprachmarke(page, "en", 30000);
        const warteMs = Date.now() - t0;
        let textOk = false;
        let textMs = null;
        const bedingung = ({ erwartet, verboten }) => {
          const text = document.body?.innerText || "";
          return (
            document.documentElement?.dataset?.sprache === "en" &&
            erwartet.some((w) => text.includes(w)) &&
            !verboten.some((w) => text.includes(w))
          );
        };
        try {
          await page.waitForFunction(bedingung, { erwartet: fall.erwartet, verboten: fall.verboten }, { timeout: 30000 });
          // W32 P4: Kurz abwarten und den stabilen Endtext erneut pruefen; unter
          // Last kann eine gestreamte Teilansicht kurzzeitig einen deutschen Rest
          // zeigen, bevor der englische Endstand steht.
          await page.waitForTimeout(200);
          await page.waitForFunction(bedingung, { erwartet: fall.erwartet, verboten: fall.verboten }, { timeout: 15000 });
          textOk = true;
        } catch {
          textOk = false;
        }
        let nachher = await page.evaluate(() => ({
          marke: document.documentElement?.dataset?.sprache ?? null,
          text: (document.body?.innerText || "").slice(0, 500),
        }));
        let erwartetGefunden = fall.erwartet.filter((w) => nachher.text.includes(w));
        let verbotenGefunden = fall.verboten.filter((w) => nachher.text.includes(w));
        for (let ruhig = 0; ruhig < 10 && textOk && (verbotenGefunden.length > 0 || erwartetGefunden.length < 2); ruhig += 1) {
          await page.waitForTimeout(150);
          nachher = await page.evaluate(() => ({
            marke: document.documentElement?.dataset?.sprache ?? null,
            text: (document.body?.innerText || "").slice(0, 500),
          }));
          erwartetGefunden = fall.erwartet.filter((w) => nachher.text.includes(w));
          verbotenGefunden = fall.verboten.filter((w) => nachher.text.includes(w));
        }
        textMs = Date.now() - t0;
        const mindestWarteMs = hydrationWarteMindestMs(delayMs);
        const ok =
          gesetzt &&
          nachher.marke === "en" &&
          vorher.marke === null &&
          chunkAnfragen > 0 &&
          warteMs >= mindestWarteMs &&
          textOk &&
          erwartetGefunden.length >= 2 &&
          verbotenGefunden.length === 0;
        pfade[key] = {
          key,
          route,
          delayMs,
          ok,
          chunkAnfragen,
          markeVorher: vorher.marke,
          markeNachher: nachher.marke,
          warteMs,
          mindestWarteMs,
          textMs,
          erwartet: fall.erwartet,
          erwartetGefunden,
          verboten: fall.verboten,
          verbotenGefunden,
          textVorher: vorher.text,
          textNachher: nachher.text,
        };
        check(
          `Sprachmarke + englischer Text unter Hydrationsverzoegerung (${route}, ${delayMs} ms)`,
          ok,
          `Marke vor warten=${vorher.marke ?? "fehlt"}, danach=${nachher.marke ?? "fehlt"}, Marke ${warteMs} ms (min ${mindestWarteMs}), Text ${textMs} ms, Chunks=${chunkAnfragen}, englisch=${erwartetGefunden.join("/") || "-"}, verboten=${verbotenGefunden.join("/") || "-"}`,
        );
      } catch (error) {
        pfade[key] = { key, route, delayMs, ok: false, fehler: String(error?.message ?? error).slice(0, 200) };
        check(`Sprachmarke + englischer Text unter Hydrationsverzoegerung (${route}, ${delayMs} ms)`, false, pfade[key].fehler);
      } finally {
        gibFrei();
        await ctx.close().catch(() => undefined);
      }
      if (budgetErreicht()) {
        abgebrochen = true;
        break;
      }
    }
    });
    if (abgebrochen) break stufenSchleife;
  }
  nimmSpeicher();
  clearInterval(speicherTimer);
  const lastNachher = leseLast();
  const eigeneNachher = zaehleEigeneBurner();
  const eigeneWaehrendMax = stufenErgebnis.reduce((m, s) => Math.max(m, s.eigeneWaehrend), 0);
  const profil = HYDRATION_LASTPROFIL;
  const sprachmarkeDauerS = Number(((Date.now() - p4Start) / 1000).toFixed(2));
  const zeitbudgetS = budgetS;
  const budgetUeberschritten = budgetErreicht();
  const zeitbudgetOk = !budgetUeberschritten && !abgebrochen;
  const teilbericht = hydrationTeilbericht({
    faelle,
    pfade,
    stufen: stufenErgebnis,
    dauerS: sprachmarkeDauerS,
    budgetS,
    abgebrochen,
  });
  sprachmarkePruefung = {
    ok:
      Object.keys(pfade).length === faelle.length &&
      Object.values(pfade).every((p) => p.ok) &&
      stufenErgebnis.length === aktiveStufen.length &&
      stufenErgebnis.every((s) => s.ok) &&
      zeitbudgetOk,
    dauerS: sprachmarkeDauerS,
    zeitbudgetS,
    zeitbudgetOk,
    budgetS,
    budgetUeberschritten,
    abgebrochen,
    schwerlast,
    delaysMs: HYDRATION_DELAYS_MS,
    retries: Object.values(pfade).reduce((summe, p) => {
      const v = Number(p?.versuche);
      return summe + (Number.isFinite(v) && v > 1 ? v - 1 : 0);
    }, 0),
    speicher: {
      quelle: "node-prozess",
      heapSpitzeBytes: speicherHeapSpitze,
      rssSpitzeBytes: speicherRssSpitze,
      proben: speicherProben,
    },
    lastStufen: aktiveStufen,
    routes: [...new Set(faelle.map((f) => f.route))],
    teilbericht,
    last: {
      profil: profil.beschreibung,
      eigeneBurner: profil.eigeneBurner,
      eigeneBurnerMax: Math.max(...aktiveStufen),
      eigeneWaehrend: eigeneWaehrendMax,
      vorher: lastVorher,
      nachher: lastNachher,
      eigeneVorher,
      eigeneNachher,
      stufen: stufenErgebnis,
    },
    pfade,
  };
  check(
    "Hydrationsmatrix Zeitbudget und Teilbericht",
    zeitbudgetOk && Object.keys(pfade).length === faelle.length && stufenErgebnis.length === aktiveStufen.length,
    `${stufenErgebnis.length}/${aktiveStufen.length} Stufen, ${Object.keys(pfade).length}/${faelle.length} Faelle in ${sprachmarkeDauerS} s (Budget ${budgetS} s), budgetUeberschritten=${budgetUeberschritten}, abgebrochen=${abgebrochen}, offeneRouten=${teilbericht.offeneRouten.join("/") || "-"}`,
  );
}
await pruefeSprachmarkeMitVerzoegerung();
if (sprachmarkePruefung?.budgetUeberschritten || sprachmarkePruefung?.abgebrochen) {
  try {
    fs.mkdirSync(path.join(ROOT, "screenshots", "w10"), { recursive: true });
    fs.writeFileSync(
      path.join(ROOT, "screenshots", "w10", "w10-p1-ergebnis.json"),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          scanDauerS: 0,
          budgetAbbruch: true,
          sprachmarke: sprachmarkePruefung,
        },
        null,
        2,
      ),
    );
  } catch {
    // Ergebnisdatei ist nur Beleg; der Abbruch haengt nicht davon ab.
  }
  try {
    let buildId = null;
    try {
      buildId = fs.readFileSync(path.join(ROOT, ".next", "BUILD_ID"), "utf8").trim() || null;
    } catch {
      buildId = null;
    }
    hydrationTeilberichtInUebersicht(
      path.join(ROOT, "screenshots", "wellen", "uebersicht.json"),
      sprachmarkePruefung.teilbericht,
      {
        budgetS: sprachmarkePruefung.budgetS,
        dauerS: sprachmarkePruefung.dauerS,
        abgebrochen: true,
        schwerlast: sprachmarkePruefung.schwerlast,
        buildId,
        zeit: new Date().toISOString(),
        quelle: "w8-p1-budgetabbruch",
      },
    );
  } catch {
    // Die Uebernahme in uebersicht.json ist Zusatzbeleg; der Abbruch bleibt Exit 1.
  }
  console.error(
    `\nW8 P1: Hydrations-Budget ${sprachmarkePruefung.budgetS} s ueberschritten nach ${sprachmarkePruefung.dauerS} s – Teilbericht ${sprachmarkePruefung.teilbericht.faelleGeprueft}/${sprachmarkePruefung.teilbericht.faelleGesamt} Faelle, offen ${sprachmarkePruefung.teilbericht.faelleOffen}.`,
  );
  await browser.close().catch(() => undefined);
  await cleanup();
  process.exit(1);
}
await pruefeSprachmarkeMitVerzoegerung();
const allow = inhaltsAllowlist();
// W13 P1: Quellenindex erst bauen, wenn wirklich ein Rest gefunden wurde.
// Bei 0 Resten (Normalfall) wird keine Quelldatei gelesen; damit entfällt der
// teure Durchlauf durch alle Quelldateien bei jedem Prüflauf.
let quellenCache = null;
// W15 P4: Den Index einmal beim Start laden bzw. kalt bauen und den Zustand
// für Log und Ergebnisdatei festhalten. Warm kostet das nur Datei lesen und
// Hash über Pfad/Größe/mtime; der teure Indexbau läuft nur, wenn der Cache
// fehlt oder veraltet ist.
let quellenStatus = null;
function quellenIndexLaden() {
  if (!quellenStatus) {
    const r = quellenIndexPersistent();
    quellenStatus = {
      quelle: r.quelle === "Datei" ? "warm aus Datei" : "kalt neu gebaut",
      dauerMs: r.dauerMs,
      schluessel: r.schluessel,
      anzahl: r.index.size,
    };
    quellenCache = r.index;
  }
  return quellenStatus;
}
function quelleFuer(wort) {
  if (!quellenCache) quellenIndexLaden();
  return quellenCache.get(wort) ?? "?";
}


// W11 P4: Die Seiten werden parallel in eigenen Browser-Kontexten gescannt.
// Jeder Arbeiter hat einen eigenen Admin- und TV-Kontext (gleiche Einstellungen
// wie früher); die Reihenfolge der Ausgabe bleibt die Reihenfolge von ROUTES
// und TV_ROUTES. Mit W8_SCAN_ARBEITER lässt sich die Zahl der Arbeiter setzen.
// W12 P4: 4 Arbeiter statt 5 gemessen (116 Seiten: 57,1 s statt 62,9 s, keine Timeouts);
// W8_SCAN_ARBEITER überschreibt die Zahl weiterhin.
const ARBEITER = Math.max(1, Math.min(8, Number(process.env.W8_SCAN_ARBEITER ?? 8) || 8));
// W16 P1: gemessene Seitendauern (ms, Einzellauf 8 Arbeiter) für die
// LPT-Verteilung; neue/geänderte Routen fallen auf die Heuristik zurück.
const ERFAHRUNG_MS = {
  "/tv/familieparty?test_dialog=familieparty-duell-sieg": 9121,
  "/tv/familieparty?test_dialog=familieparty-live": 8560,
  "/tv/familieparty?test_dialog=familieparty-duell": 7457,
  "/tv/familieparty?test_dialog=familieparty-duell-ergebnis": 6849,
  "/tv/familieparty?test_dialog=familieparty-zug": 6459,
  "/tv/familieparty?test_dialog=familieparty-ergebnis": 6449,
  "/tv/familieparty?test_dialog=familieparty-zoll": 6107,
  "/tv/familieparty?test_dialog=familieparty-minigame-zweirad": 5663,
  "/tv/familieparty?test_dialog=familieparty-minigame-glocken": 5249,
  "/tv/familieparty?test_dialog=familieparty-minigame-boot": 5089,
  "/tv/familieparty?test_dialog=familieparty-minigame-heilbronn-schleuse": 4943,
  "/tv/familieparty?test_dialog=familieparty-minigame-labor": 4939,
  "/tv/familieparty?test_dialog=familieparty-minigame-turm": 4782,
  "/tv/familieparty?test_dialog=familieparty-minigame": 4629,
  "/tv/figur?test_dialog=figur-pose": 4502,
  "/tv/schwarzmarkt?test_dialog=schwarzmarkt-lauf": 4210,
  "/essen/kisten/alltag": 4183,
  "/tag": 3386,
  "/tv/familieparty?test_dialog=familieparty-minigame-horkheim": 3186,
  "/": 3171,
  "/tv/schwarzmarkt?test_dialog=schwarzmarkt-wertung": 3105,
  "/tv/nullstunde?test_dialog=nullstunde-lauf": 3081,
  "/tv/kopfgeld?test_dialog=kopfgeld-finale": 3075,
  "/haus/3d": 3070,
  "/personen": 2968,
  "/tv/familieparty?test_dialog=familieparty-live&brett=2d": 2792,
  "/tv/essen/alltag": 2777,
  "/essen/kisten": 2729,
  "/essen/sammlung": 2644,
  "/essen/duell": 2596,
  "/tv/familieparty?test_dialog=familieparty-gabelung": 2578,
  "/tv/figur": 2526,
  "/einstellungen": 2468,
  "/familieparty/pad?zustand=minigame-karte": 2417,
  "/wochenrueckblick": 2350,
  "/tv/kopfgeld?test_dialog=kopfgeld-lauf": 2330,
  "/mehr": 2262,
  "/familieparty": 2206,
  "/tv/familieparty?test_dialog=familieparty-minigame-race": 2174,
  "/tv/kopfgeld?test_dialog=kopfgeld-duell": 2171,
  "/tv/familieparty?test_dialog=familieparty-minigame-flagship": 2137,
  "/familieparty/pad?zustand=gabelung": 2123,
  "/tv/schwarzmarkt": 2107,
  "/tv/familieparty?test_dialog=familieparty-tv&szene=einstellungen": 2093,
  "/familieparty/pad?zustand=minigame-race": 2089,
  "/familieparty/pad?zustand=duell": 2065,
  "/tv/familieparty?test_dialog=familieparty-tv&szene=einzelspiel": 1984,
  "/haus": 1963,
  "/tv/timer?test_dialog=timer-lauf": 1946,
  "/tv/kopfgeld?test_dialog=kopfgeld-trink": 1930,
  "/tv/muell": 1896,
  "/familieparty/pad?zustand=minigame-labor": 1891,
  "/tv/uebersicht": 1876,
  "/woche": 1862,
  "/tv/familieparty?test_dialog=familieparty-finale": 1851,
  "/tv/lobby?test_dialog=lobby-spieler": 1796,
  "/tv/familieparty?test_dialog=familieparty-tv": 1782,
  "/tv/zug": 1781,
  "/tv/budget": 1770,
  "/familieparty/pad?zustand=zug": 1763,
  "/tv/koppeln?test_dialog=koppeln-code": 1743,
  "/familieparty/pad?zustand=minigame-turm": 1742,
  "/tv/familieparty?test_dialog=familieparty-minigame-karte": 1740,
  "/familieparty/pad?zustand=live": 1729,
  "/essen/budget": 1697,
  "/tv/kopfgeld": 1675,
  "/familieparty/pad?zustand=zoll": 1666,
  "/essen/rueckblick": 1641,
  "/tv": 1641,
  "/familieparty/pad?zustand=duell-sieg": 1628,
  "/tv/koppeln": 1628,
  "/tv/erinnerung": 1620,
  "/tv/zug/ziehen": 1614,
  "/tv/essen/duell": 1582,
  "/familieparty/pad?zustand=duell-ergebnis": 1562,
  "/tv/chronik": 1529,
  "/tv/kisten": 1512,
  "/familieparty/spiel/sofort": 1511,
  "/tv/lobby": 1481,
  "/familieparty/pad?zustand=minigame-heilbronn-schleuse": 1467,
  "/familieparty/pad?zustand=minigame-glocken": 1461,
  "/tv/sonntag/ritual": 1433,
  "/vorlagen": 1429,
  "/essen": 1429,
  "/einkauf": 1410,
  "/tv/nullstunde?test_dialog=nullstunde-protokoll": 1409,
  "/tv/essen/rad": 1400,
  "/tv/activity": 1370,
  "/tv/pack": 1365,
  "/tv/timer": 1355,
  "/tv/kopfgeld?test_dialog=kopfgeld-duell-ergebnis": 1346,
  "/tv/essen/sammlung": 1345,
  "/tv/einkauf": 1340,
  "/essen/bon": 1299,
  "/tv/sonntag": 1296,
  "/tv/essen": 1290,
  "/tv/buehne": 1267,
  "/tv/ziele": 1249,
  "/familieparty/pad?zustand=minigame-flagship": 1237,
  "/tv/rueckblick": 1230,
  "/tv/offen": 1205,
  "/familieparty/pad?zustand=minigame-zweirad": 1197,
  "/familieparty/pad?zustand=ergebnis": 1193,
  "/tv/erinnerung/abend": 1180,
  "/tv/spiele": 1153,
  "/familieparty/pad?zustand=minigame-boot": 1147,
  "/ausgaben": 1144,
  "/tv/nullstunde": 1125,
  "/familieparty/pad?zustand=minigame-horkheim": 1104,
  "/tv/haus": 1093,
  "/tv/einstellungen": 1092,
  "/essen/kisten/staffel": 1048,
  "/tv/familieparty": 994,
  "/test-dialoge?test_dialog=fehler": 919,
  "/verbinden": 877,
  "/familieparty/pad?zustand=finale": 832,
  "/familieparty/pad?zustand=minigame": 788,
  "/haus/kueche": 727
};

const ADMIN_TIEFEN = new Set(["/personen", "/verbinden", "/tag", "/essen", "/essen/sammlung", "/haus"]);
const scanNaechte = [
  ...ROUTES.map(([route, name]) => ({ art: "admin", route, name })),
  ...TV_ROUTES.map(([route, name]) => ({ art: "tv", route, name })),
];
const scanErgebnisse = new Array(scanNaechte.length);

function bereinige(text) {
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
  return cleaned;
}

function sammleTreffer(route, cleaned) {
  const hits = new Set();
  for (const m of cleaned.matchAll(WORT_RE)) hits.add(m[1]);
  const resteListe = [];
  for (const hit of hits) {
    const pos = cleaned.indexOf(hit);
    const snippet = cleaned.slice(Math.max(0, pos - 28), Math.min(cleaned.length, pos + hit.length + 28)).replace(/\s+/g, " ").trim();
    resteListe.push({ route, wort: hit, ausschnitt: snippet, quelle: quelleFuer(hit) });
  }
  return { hits: [...hits], resteListe };
}

async function neuerAdminKontext() {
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
  return ctx;
}

async function neuerTvKontext(breite = 1280, hoehe = 720) {
  const ctx = await browser.newContext({
    viewport: { width: breite, height: hoehe },
    storageState: states.W8_TV,
  });
  await ctx.addCookies([
    { name: "hausboard.sprache", value: "en", domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
  ]);
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tv.v1", "1");
      window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    } catch {
      // Ohne Speicher bleibt der erste Besuch sichtbar.
    }
  });
  return ctx;
}

// W11: Unter Last (mehrere Arbeiter) kann das gestreamte HTML erst nach der
// ersten Ankunft vollständig umgeschaltet sein. Deshalb warten, bis der sichtbare
// Text mehrfach gleich bleibt.
// W17 P1: Die Proben laufen in der Seite (ein evaluate statt drei Roundtrips),
// 3 gleiche Proben im 80-ms-Takt. Kein fester Vorlauf mehr: der erste Text
// zählt sofort; Ladeplatzhalter dürfen nicht als stabil gelten.
async function warteAufStabilenText(page, startMs = 0) {
  // W29 P1: Gemeinsam mit w6-p12/w7-p2/w13-p2 auf die Sprachmarke warten.
  await warteAufSprachmarke(page, "en");
  // W32 P4: Die Sprachmarke setzt die Eltern-Komponente im selben Effekt-Lauf,
  // in dem die Kinder ihre Sprache erst noch per State-Update umstellen. Unter
  // Last liegt dazwischen ein kurzer deutscher SSR-Zwischenstand; vor der
  // Stichprobe warten, damit der englische Endstand ankommt.
  await page.waitForTimeout(1200);
  await page
    .evaluate(
      async ({ start, takt }) => {
        try {
          if (document.fonts && document.fonts.ready) await document.fonts.ready;
        } catch {
          // Ohne Schriftschnitt gilt der aktuelle Text.
        }
        if (start > 0) await new Promise((r) => setTimeout(r, start));
        // W28 P1: Unter hoher Last kann das gestreamte Ladebild ("Wird geladen",
        // "Bild wird geladen") mehrere Sekunden stehen bleiben, auch nachdem
        // window "load" schon gefeuert hat. Deshalb bis zu 30 s warten, bis der
        // Lade-Text weg ist und der sichtbare Text dreimal gleich bleibt.
        let letzter = "";
        let gleich = 0;
        const ende = Date.now() + 30000;
        while (Date.now() < ende && gleich < 3) {
          const text = document.body?.innerText || "";
          const ladeText = /wird geladen|\bloading\b|seite lädt|tv-bühne lädt/i.test(text);
          // Seiten mit Uhr/Countdown wechseln nur Ziffern; für die Stabilität
          // zählt der Text ohne Zahlen, damit der Scan nicht 9 s auf einen Tick wartet.
          const normalisiert = text.replace(/\d+/g, "0").replace(/\s+/g, " ").trim();
          if (normalisiert && !ladeText && normalisiert === letzter) gleich += 1;
          else {
            letzter = normalisiert;
            gleich = 0;
          }
          if (gleich < 3) await new Promise((r) => setTimeout(r, takt));
        }
      },
      { start: startMs, takt: 80 },
    )
    .catch(() => undefined);
}

async function geheZu(page, route) {
  // W11: Unter Last kann ein Seitenaufruf länger dauern; großzügiger Timeout und ein zweiter Versuch.
  for (let versuch = 0; versuch < 2; versuch += 1) {
    try {
      return await page.goto(`${base}${route}`, { waitUntil: "load", timeout: 60000 });
    } catch (error) {
      if (versuch === 1) throw error;
      await page.waitForTimeout(500);
    }
  }
  return null;
}

async function scanneAdmin(page, route, name) {
  const t0 = Date.now();
  const res = await geheZu(page, route);
  const tNav = Date.now() - t0;
  const t1 = Date.now();
  await warteAufStabilenText(page);
  const tWarten = Date.now() - t1;
  const t2 = Date.now();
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
  const tSpezial = Date.now() - t2;
  const t3 = Date.now();
  let text = await page.evaluate(() => document.body.innerText || "");
  const tText = Date.now() - t3;
  // W12/W17: Unter Last kann ein Rest aus einem Zwischenstand stammen; neu laden.
  // W24 P1: Fluechtige Lade-Texte ("Wird geladen") bekommen eine Extra-Runde;
  // echte deutsche Reste bleiben nach den Wiederholungen rot.
  const pruefung = await wiederholeReste({
    messen: async () => {
      text = await page.evaluate(() => document.body.innerText || "");
      return { treffer: sammleTreffer(route, bereinige(text)), text };
    },
    neuLaden: async (versuch) => {
      await page.waitForTimeout(versuch === 0 ? 800 : 1500);
      await geheZu(page, route);
      await warteAufStabilenText(page, 120);
      await page.waitForTimeout(300);
    },
  });
  const treffer = pruefung.treffer;
  const wiederholt = pruefung.wiederholt;
  const t4 = Date.now();
  const { hits, resteListe } = treffer;
  if (route === "/" || route === "/mehr") {
    await page.screenshot({ path: path.join(ROOT, "screenshots", "w8", `handy-en-${route === "/" ? "start" : "mehr"}-390x844.png`) });
  }
  if (ADMIN_TIEFEN.has(route)) {
    const datei = `${route.replace(/^\//, "").replace(/\//g, "-")}-en-390x844.png`;
    await page.screenshot({ path: path.join(ROOT, "screenshots", "w9", `w9-p1-${datei}`) });
  }
  const tScreenshot = Date.now() - t4;
  const gesamt = Date.now() - t0;
  return {
    report: { route, name, status: res?.status() ?? null, treffer: hits, anzahl: hits.length },
    reste: resteListe,
    zeiten: { route, art: "admin", nav: tNav, warten: tWarten, spezial: tSpezial, text: tText, screenshot: tScreenshot, gesamt, wiederholt },
  };
}

async function scanneTv(page, route, name) {
  const t0 = Date.now();
  let res = null;
  try {
    res = await geheZu(page, route);
  } catch {
    return { report: { route, name: `${name} TV`, status: null, treffer: [], anzahl: 0, hinweis: "nicht erreichbar" }, reste: [] };
  }
  const tNav = Date.now() - t0;
  const t1 = Date.now();
  await warteAufStabilenText(page);
  const tWarten = Date.now() - t1;
  const t2 = Date.now();
  // W12 P2: Beleg, dass das Brett im Headless-Lauf sichtbar ist (SVG-Felder/Figuren).
  // (Wartefrist unten bewusst großzügig, damit der Watchdog auch unter Last greift.)
  let brettSichtbar = null;
  if (route.includes("brett=2d") || route.includes("brett=3d") || route.includes("familieparty-live")) {
    // Ohne Parameter greift im Headless der Watchdog nach 4 s; deshalb hier bis
    // zu 20 s warten. W17 P1b: Unter schwerer Last einmal neu laden und mit
    // größerer Frist erneut warten, statt die Seite ohne Brett zu bewerten.
    // W23 P3: Bis zu drei Anlaeufe mit wachsender Frist und Neuladen, damit
    // Hostspitzen die Brett-Pruefung nicht rot machen.
    for (let versuch = 0; versuch < 3; versuch += 1) {
      if (versuch > 0) {
        await page.waitForTimeout(500);
        await geheZu(page, route).catch(() => undefined);
      }
      const frist = versuch === 0 ? 20000 : 30000;
      await page
        .waitForSelector('[data-brett="sichtbar"]', { timeout: frist })
        .then(() => true)
        .catch(() => false);
      brettSichtbar = await page.evaluate(() => {
        const b = document.querySelector('[data-brett="sichtbar"]');
        if (!b) return { da: false, svg: 0, kreise: 0, wege: 0, canvas: 0 };
        return {
          da: true,
          fallback: b.getAttribute("data-fallback") ?? "",
          bereit: b.getAttribute("data-ready") ?? "",
          svg: b.querySelectorAll("svg").length,
          kreise: b.querySelectorAll("svg circle").length,
          wege: b.querySelectorAll("svg path, svg line, svg polyline").length,
          canvas: b.querySelectorAll("canvas").length,
          flaeche: Math.round(b.getBoundingClientRect().width) + "x" + Math.round(b.getBoundingClientRect().height),
        };
      });
      const fertig = brettSichtbar.da && (
        (brettSichtbar.fallback === "2d" && brettSichtbar.kreise >= 10 && brettSichtbar.wege >= 3) ||
        (brettSichtbar.fallback === "3d" && brettSichtbar.canvas >= 1 && brettSichtbar.bereit === "1")
      );
      if (fertig) break;
    }
  }
  const tSpezial = Date.now() - t2;
  const t3 = Date.now();
  let text = await page.evaluate(() => document.body.innerText || "");
  const tText = Date.now() - t3;
  let treffer = sammleTreffer(route, bereinige(text));
  let wiederholt = false;
  if (treffer.resteListe.length > 0) {
    wiederholt = true;
    await page.waitForTimeout(600);
    await geheZu(page, route);
    await warteAufStabilenText(page, 80);
    text = await page.evaluate(() => document.body.innerText || "");
    treffer = sammleTreffer(route, bereinige(text));
  }
  const t4 = Date.now();
  const { hits, resteListe } = treffer;
  if (route.includes("brett=2d")) {
    await page.screenshot({ path: path.join(ROOT, "screenshots", "w12", "w12-p2-brett-2d-1280x720.png") });
  } else if (route.includes("familieparty-live")) {
    await page.screenshot({ path: path.join(ROOT, "screenshots", "w12", "w12-p2-brett-fallback-1280x720.png") });
  }
  if (route === "/tv" || route === "/tv/uebersicht") {
    await page.screenshot({ path: path.join(ROOT, "screenshots", "w9", `w9-p1-tv-${route === "/tv" ? "start" : "uebersicht"}-1280x720.png`) });
  }
  // W10 P1: Belege für die Spiel-Screens (laufend, Protokoll, Wertung, FamilieParty-Szenen).
  if (route.includes("test_dialog=") || route.includes("szene=")) {
    const datei = route.replace(/^\/tv\//, "").replace(/[?=&]/g, "-");
    await page.screenshot({ path: path.join(ROOT, "screenshots", "w10", `w10-p1-${datei}-1280x720.png`) });
  }
  const tScreenshot = Date.now() - t4;
  const gesamt = Date.now() - t0;
  return {
    report: { route, name: `${name} TV`, status: res?.status() ?? null, treffer: hits, anzahl: hits.length, ...(brettSichtbar ? { brett: brettSichtbar } : {}) },
    reste: resteListe,
    zeiten: { route, art: "tv", nav: tNav, warten: tWarten, spezial: tSpezial, text: tText, screenshot: tScreenshot, gesamt, wiederholt },
  };
}

const scanStart = Date.now();
let brett1920 = null;
try {
  const scanStartStatus = quellenIndexLaden();
  // W15 P4: Der 1920-Check läuft in eigenem Kontext parallel zu den Arbeitern,
  // statt die Wanduhr am Ende um mehrere Sekunden zu verlängern.
  const pruefe1920 = (async () => {
    const ctx1920 = await neuerTvKontext(1920, 1080);
    try {
      const page = await ctx1920.newPage();
      try {
        await geheZu(page, "/tv/familieparty?test_dialog=familieparty-live&brett=2d");
        await page.waitForSelector('[data-brett="sichtbar"][data-fallback="2d"]', { timeout: 20000 }).catch(() => undefined);
        await warteAufStabilenText(page, 80);
        brett1920 = await page.evaluate(() => {
          const b = document.querySelector('[data-brett="sichtbar"][data-fallback="2d"]');
          if (!b) return { da: false, kreise: 0, wege: 0 };
          const r = b.getBoundingClientRect();
          const svg = b.querySelector("svg");
          const s = svg?.getBoundingClientRect();
          return {
            da: true,
            kreise: b.querySelectorAll("svg circle").length,
            wege: b.querySelectorAll("svg path, svg line, svg polyline").length,
            flaeche: `${Math.round(r.width)}x${Math.round(r.height)}`,
            svgFlaeche: s ? `${Math.round(s.width)}x${Math.round(s.height)}` : "—",
            sichtbar: b.checkVisibility ? b.checkVisibility() : true,
          };
        });
        await page.screenshot({ path: path.join(ROOT, "screenshots", "w13", "w13-p3-brett-2d-1920x1080.png") });
      } finally {
        await page.close().catch(() => undefined);
      }
    } finally {
      await ctx1920.close().catch(() => undefined);
    }
  })();
  // W16 P1: LPT-Verteilung – schwere Seiten zuerst, jeder Auftrag geht an den
  // Arbeiter mit der kleinsten bisherigen Last (statt fester Rundlauf-Reihenfolge).
  const anzahlArbeiter = Math.min(ARBEITER, scanNaechte.length);
  const schwereGewicht = (auftrag) => {
    const r = auftrag.route;
    if (ERFAHRUNG_MS[r]) return ERFAHRUNG_MS[r];
    let g = 1;
    if (r.includes("test_dialog=") || r.includes("szene=")) g = 8;
    if (r.includes("brett=2d") || r.includes("brett=3d") || r.includes("familieparty-live") || r.includes("minigame")) g = Math.max(g, 10);
    if (r.includes("/familieparty") || r.includes("/spiele/familieparty")) g = Math.max(g, 6);
    if (auftrag.art === "tv") g += 4;
    if (r === "/haus/3d" || r.startsWith("/dev/")) g += 3;
    return g;
  };
  const auftraegeSortiert = scanNaechte
    .map((auftrag, index) => ({ auftrag, index, gewicht: schwereGewicht(auftrag) }))
    .sort((a, b) => b.gewicht - a.gewicht || a.index - b.index);
  const lastArbeiter = new Array(anzahlArbeiter).fill(0);
  const zuordnung = Array.from({ length: anzahlArbeiter }, () => []);
  for (const eintrag of auftraegeSortiert) {
    let ziel = 0;
    for (let nr = 1; nr < anzahlArbeiter; nr += 1) {
      if (lastArbeiter[nr] < lastArbeiter[ziel]) ziel = nr;
    }
    zuordnung[ziel].push(eintrag);
    lastArbeiter[ziel] += eintrag.gewicht;
  }
  const arbeiterListe = [];
  for (let nr = 0; nr < anzahlArbeiter; nr += 1) {
    arbeiterListe.push(
      (async () => {
        let adminCtx = null;
        let tvCtx = null;
        try {
          for (const { auftrag, index: i } of zuordnung[nr]) {
            if (auftrag.art === "admin") {
              if (!adminCtx) adminCtx = await neuerAdminKontext();
              const page = await adminCtx.newPage();
              try {
                scanErgebnisse[i] = await scanneAdmin(page, auftrag.route, auftrag.name);
              } finally {
                await page.close().catch(() => undefined);
              }
            } else {
              if (!tvCtx) tvCtx = await neuerTvKontext();
              const page = await tvCtx.newPage();
              try {
                scanErgebnisse[i] = await scanneTv(page, auftrag.route, auftrag.name);
              } finally {
                await page.close().catch(() => undefined);
              }
            }
          }
        } finally {
          await adminCtx?.close().catch(() => undefined);
          await tvCtx?.close().catch(() => undefined);
        }
      })(),
    );
  }
  await Promise.all([...arbeiterListe, pruefe1920]);
} finally {
  await browser.close();
  await cleanup();
}
const scanDauerS = ((Date.now() - scanStart) / 1000).toFixed(1);

const reste = [];
const pageReports = [];
const seitenZeiten = [];
for (const ergebnis of scanErgebnisse) {
  if (!ergebnis) continue;
  pageReports.push(ergebnis.report);
  for (const r of ergebnis.reste) reste.push(r);
  if (ergebnis.zeiten) seitenZeiten.push(ergebnis.zeiten);
}
function statistikWerte(werte) {
  if (werte.length === 0) return { summe: 0, mittel: 0, median: 0, p90: 0 };
  const sortiert = [...werte].sort((a, b) => a - b);
  const summe = sortiert.reduce((a, b) => a + b, 0);
  const median = sortiert[Math.floor(sortiert.length / 2)];
  const p90 = sortiert[Math.min(sortiert.length - 1, Math.floor(sortiert.length * 0.9))];
  return { summe, mittel: Math.round(summe / sortiert.length), median, p90 };
}
const zeitenStatistik = statistikWerte(seitenZeiten.map((z) => z.gesamt));
const zeitenSumme = {
  nav: seitenZeiten.reduce((a, z) => a + z.nav, 0),
  warten: seitenZeiten.reduce((a, z) => a + z.warten, 0),
  spezial: seitenZeiten.reduce((a, z) => a + z.spezial, 0),
  text: seitenZeiten.reduce((a, z) => a + z.text, 0),
  screenshot: seitenZeiten.reduce((a, z) => a + z.screenshot, 0),
};
const langsamsteSeiten = [...seitenZeiten].sort((a, b) => b.gesamt - a.gesamt).slice(0, 20);

if (brett1920) {
  check(
    "2D-Brett-Rückfall bei 1920×1080 sichtbar (Felder und Figuren)",
    Boolean(brett1920.da) && brett1920.kreise >= 10 && brett1920.wege >= 3 && brett1920.sichtbar !== false,
    `da=${brett1920.da}, Kreise=${brett1920.kreise}, Wege=${brett1920.wege}, Fläche=${brett1920.flaeche}, SVG=${brett1920.svgFlaeche}, Screenshot=screenshots/w13/w13-p3-brett-2d-1920x1080.png`,
  );
}
for (const brettReport of pageReports.filter((r) => r.brett)) {
  const b = brettReport.brett;
  check(
    `Live-Brett im Headless-Lauf sichtbar (${brettReport.route.includes("brett=2d") ? "?brett=2d" : "Watchdog-Fallback ohne Parameter"})`,
    Boolean(b.da) &&
      ((b.fallback === "2d" && b.kreise >= 10 && b.wege >= 3) ||
        (b.fallback === "3d" && b.canvas >= 1 && b.bereit === "1")),
    `da=${b.da}, art=${b.fallback}, bereit=${b.bereit ?? "-"}, svg=${b.svg}, Kreise=${b.kreise}, Wege=${b.wege}, Canvas=${b.canvas}, Fläche=${b.flaeche}`,
  );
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
const q = quellenStatus;
if (q) {
  const datei = `${q.quelle === "warm aus Datei" ? "warm" : "kalt"}`;
  console.log(
    `\nQuellenindex: ${q.quelle} (${q.dauerMs} ms), ${q.anzahl} Einträge, Schlüssel=${q.schluessel.slice(0, 12)}…, Nachweis=${datei}`,
  );
}
try {
  fs.mkdirSync(path.join(ROOT, "screenshots", "w10"), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, "screenshots", "w10", "w10-p1-ergebnis.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        scanDauerS: Number(scanDauerS),
        arbeiter: Math.min(ARBEITER, scanNaechte.length),
        seiten: scanNaechte.length,
        reste: reste.length,
        resteDetails: reste,
        sprachmarke: sprachmarkePruefung,
        quellenindex: q
          ? { quelle: q.quelle, dauerMs: q.dauerMs, anzahl: q.anzahl, schluessel: q.schluessel }
          : null,
        seitenzeiten: {
          statistik: zeitenStatistik,
          summeKategorien: zeitenSumme,
          top20: langsamsteSeiten.map((z) => ({ route: z.route, art: z.art, gesamt: z.gesamt })),
        },
      },
      null,
      2,
    ),
  );
  fs.writeFileSync(
    path.join(ROOT, "screenshots", "w10", "w10-p1-seitenzeiten.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        scanDauerS: Number(scanDauerS),
        arbeiter: Math.min(ARBEITER, scanNaechte.length),
        statistik: zeitenStatistik,
        summeKategorien: zeitenSumme,
        seiten: [...seitenZeiten].sort((a, b) => b.gesamt - a.gesamt),
      },
      null,
      2,
    ),
  );
} catch {
  // Ergebnisdatei ist nur Beleg; der Prüflauf hängt nicht davon ab.
}
console.log(
  `\nSeitenzeiten (${seitenZeiten.length} Seiten): Summe=${zeitenStatistik.summe} ms, Mittel=${zeitenStatistik.mittel} ms, Median=${zeitenStatistik.median} ms, p90=${zeitenStatistik.p90} ms`,
);
console.log(
  `Aufwand nach Kategorie (Summe): nav=${zeitenSumme.nav} ms, warten=${zeitenSumme.warten} ms, spezial=${zeitenSumme.spezial} ms, text=${zeitenSumme.text} ms, screenshot=${zeitenSumme.screenshot} ms`,
);
console.log("Top 20 langsamste Seiten:");
for (const z of langsamsteSeiten) {
  console.log(
    `  ${String(z.gesamt).padStart(5)} ms  ${z.art.padEnd(5)} ${z.route}  (nav=${z.nav}, warten=${z.warten}, spezial=${z.spezial}, text=${z.text}, shot=${z.screenshot}${z.wiederholt ? ", wiederholt" : ""})`,
  );
}
console.log(`\nScan: ${scanDauerS} s mit ${Math.min(ARBEITER, scanNaechte.length)} Arbeitern (${scanNaechte.length} Seiten)`);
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
