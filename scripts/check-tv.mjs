#!/usr/bin/env node
/**
 * Alle TV-Prüfungen mit einem Befehl (npm run check:tv).
 *
 * Baut selbst auf: eigene Postgres-Datenbank (Migrationen und Seed), Build,
 * Server mit HAUSBOARD_FERNBED_TESTFEHLER=1, Anmeldezustände je Prüfskript,
 * Chromium (und installiert den Browser bei Bedarf nach). Danach laufen alle
 * TV-Prüfskripte nacheinander, jedes gegen denselben Server. Am Ende steht
 * eine grün/rot-Liste. Exit-Code 1, sobald ein Lauf rot ist.
 *
 * Optionen:
 *   --only=runde-ruhe2,keyart   nur die genannten Prüfungen
 *   --list                      Prüfungen auflisten und beenden
 *
 * Alles Aufgebaute (Server, Datenbank, Sitzungen, Zustandsdateien) wird wieder
 * entfernt. Screenshots und Berichte unter screenshots/ bleiben liegen.
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { ROOT, ensureDatabase, startTvCheck } from "./lib/tv-check-env.mjs";
import { resetTvState, ressourcen } from "./lib/tv-reset.mjs";

const CHECKS = [
  { name: "runde-58-check", script: "scripts/runde-58-check.mjs", note: "Design-Bibel und Assets" },
  { name: "runde-59-check", script: "scripts/runde-59-check.mjs", note: "Keyarts /dev/kunst" },
  { name: "runde-60-check", script: "scripts/runde-60-check.mjs", note: "Kartenmotive 1–7" },
  { name: "runde-60b-check", script: "scripts/runde-60b-check.mjs", note: "Kartenmotive 8–14" },
  { name: "runde-61-check", script: "scripts/runde-61-check.mjs", note: "Start /" },
  { name: "runde-62-check", script: "scripts/runde-62-check.mjs", note: "Bühnen /bereich/spiele, /fernbedienung, /mehr" },
  { name: "runde-63-check", script: "scripts/runde-63-check.mjs", note: "TV-Start und Bühne" },
  { name: "runde-ruhe-check", script: "scripts/runde-ruhe-check.mjs", note: "Müll, Woche, Fernbedienung" },
  { name: "runde-ruhe2-check", script: "scripts/runde-ruhe2-check.mjs", note: "Ruhe 2 mit Fehlerzustand und Screenshots" },
  { name: "keyart-karten-check", script: "scripts/keyart-karten-check.mjs", note: "Keyarts und Kartenmotive" },
  { name: "fernbedienung-ruhig-check", script: "scripts/fernbedienung-ruhig-check.mjs", note: "Fernbedienung: Takt, Pause, Backoff, Maße" },
  { name: "fernbedienung-aufgaben-check", script: "scripts/fernbedienung-aufgaben-check.mjs", note: "Fernbedienung: Aufgabenliste, Suche, Filter, Blättern" },
  { name: "tv-offen-check", script: "scripts/tv-offen-check.mjs", note: "TV Offen: Zahlen, überfällige Aufgaben, nichts überfällig, Handy-Knopf" },
  {
    name: "tv-ueberfaellig-check",
    script: "scripts/tv-ueberfaellig-check.mjs",
    note: "TV überfällig: Ansage auf /tv/offen; auf /tv (W2-Dia-Show) Kopf ohne Hinweis, Aufgabe und Zähler in Gelb, Gelb nur für überfällig, Pfeiltasten/Zurück/OK",
  },
  { name: "tv-alle-seiten-check", script: "scripts/tv-alle-seiten-check.mjs", note: "Alle TV-Seiten: 28/56 px, Kontrast, kein Scrollen; Activity-Lobby bei 960×540, 1280×600 und 1280×720: QR mit Abstand zum Logo, Code im eigenen Block mit Abstand zur Zielvorschau, feste Knopfreihe ohne Überlappung, Begriff nirgends am TV (auch nicht bei „Begriff in Pause: An“)" },
  {
    name: "tv-uebersicht-start-check",
    script: "scripts/tv-uebersicht-start-check.mjs",
    note: "TV-Übersicht: 12 Karten, Pfeile, Esc/Backspace, Maße, TV-Leiste",
    states: { TV_STATE: "tv" },
  },
  {
    name: "tv-erreichbarkeit-check",
    script: "scripts/tv-erreichbarkeit-check.mjs",
    note: "TV erreichbar (W2): drei Ziele (Haus, Heute, Spiele), Fokus auf Heute, Pfeiltasten/Zurück/OK, /tv/haus und /tv/spiele mit Karten und TV-Leiste, Handy-Aktion Übersicht",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  { name: "handy-fehlwege-check", script: "scripts/handy-fehlwege-check.mjs", note: "Handy: falscher/abgelaufener Code, Netz weg, TV aus" },
  {
    name: "tv-spieluebergang-check",
    script: "scripts/tv-spieluebergang-check.mjs",
    note: "TV-Spieleübergänge: ruhiger Zwischenschritt, Dauer, reduzierte Bewegung",
    states: { TV_STATE: "tv" },
  },
  {
    name: "durchlauf-check",
    script: "scripts/durchlauf-check.mjs",
    note: "Durchlauf: Titelblock über Karten, Verbinden-Kasten, Handy-Start, Einstellungen",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "activity-brett-rand-check",
    script: "scripts/activity-brett-rand-check.mjs",
    note: "Activity-Brett am TV: alle 32 Feldnamen stehen ganz in ihrem Feld und im Bild, nichts näher als 24 px an der Bildkante (1280×720, 1920×1080, 1024×576) – im 2D-Rückfall und mit echtem WebGL (3D über SwiftShader, data-act-brett-ansicht=3d, Draw Calls > 0)",
    states: { TV_STATE: "tv" },
  },
  {
    name: "tv-rand-check",
    script: "scripts/tv-rand-check.mjs",
    note: "Alle 31 TV-Seiten: sichtbarer Text und Karten bleiben mindestens 24 px von der Bildkante entfernt (1280×720, 1920×1080)",
    states: { TV_STATE: "tv" },
  },
  {
    name: "kopfgeld-leiste-check",
    script: "scripts/kopfgeld-leiste-check.mjs",
    note: "Kopfgeld am TV mit zwei Handys: Lobby, Spiel (alle Phasen) und Finale liegen nicht unter der TV-Leiste und halten 24 px Rand ein (1280×720, 1920×1080)",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "kopfgeld-handy-check",
    script: "scripts/kopfgeld-handy-check.mjs",
    note: "Kopfgeld am Handy und TV (Seed 10641, 3 Runden Blitz 20 Trink): alle fünf Duelle, Arena, Bank SICHER/HOCH/ALL-IN, Sabotage inkl. Tausch, Konter, Karten halten, Finale, Nochmal über die echten Handy-Knöpfe; Handy 390×844 Text ≥ 16 px, Ziele ≥ 44 px, nichts abgeschnitten/überlaufen/überdeckt, kein Scrollen; TV 1280×720/1920×1080 Text ≥ 28 px, Ziele ≥ 56 px, Leiste frei, Bildrate ≥ 50 fps Median; TV-Sicht ohne Hände/Missionen",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "handy-rand-check",
    script: "scripts/handy-rand-check.mjs",
    note: "12 Seiten (/, /fernbedienung, /fernbedienung/steuern, /verbinden, /bereich/spiele, /muell, /woche, /einstellungen, /mehr, /familieparty, /essen, Activity-Lobby) bei 390×844 und 430×932, dazu Desktop 1440×900 mit 13 Seiten inkl. /haus sowie die Activity-Spielansicht einer laufenden Runde (Wurf, Warten, Begriff, Wertung) bei den Handy-Größen: Text und Knöpfe halten 24 px Rand, nichts scrollt waagerecht; Activity-Handyseiten: Text ≥ 16 px, Ziele ≥ 44 px (390×844)",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "activity-handy-check",
    script: "scripts/activity-handy-check.mjs",
    note: "Activity am Handy vollständig (Solo mit Ereigniskarte, Klassik mit Offenen Runden, Startfeld Clara=24): Lobby, Würfel, Ereigniskarte, Risiko, Begriff, Joker, Buzzer, TV-Verstoß, Wertung, Sieg, Nochmal; Text ≥ 16 px, Ziele ≥ 44 px bei 390×844 und 430×932",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "activity-3d-runde-check",
    script: "scripts/activity-3d-runde-check.mjs",
    note: "Activity am TV im 3D-Modus (WebGL über SwiftShader): volle Runde Wurf, Zug, Karte, Wertung, Sieg bei 1920×1080 und 1280×720 mit zwei Handys (Gast Lukas auf Startfeld 28), 3D-Bühne rendert (Ansicht 3d, Draw Calls > 0, kein Kontextverlust, kein Rückfall auf 2D): je Phase Text ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen, keine Fehler",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "activity-3d-klassik-check",
    script: "scripts/activity-3d-klassik-check.mjs",
    note: "Activity am TV im 3D-Modus, Klassik-Runde (WebGL über SwiftShader): volle Klassik-Runde Risiko, Karte, Wertung, Sieg (den Zug-Schritt gibt es in Klassik nicht) bei 1920×1080 und 1280×720 mit zwei Handys (Gast Lukas auf Startfeld 28), Offene Runden aus; 3D-Bühne rendert (Ansicht 3d, Draw Calls > 0, kein Kontextverlust, kein Rückfall auf 2D): je Phase Text ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen, keine Fehler",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "tv-ruhe-spiele-check",
    script: "scripts/tv-ruhe-spiele-check.mjs",
    note: "prefers-reduced-motion am TV (TV und Handys mit reduzierter Bewegung): Activity (Solo bis Sieg und „Nochmal“), FamilieParty (Kachel → Lobby → Bühne) und Schwarzmarkt (Lobby → Runde bis ROUND_END) laufen mit 0 Animationen und 0 Übergängen, bleiben aber bedienbar; Activity-Brett 2D ohne Intro/Zoom/Canvas, Schwarzmarkt-Bühne is-ruhig ohne Münzen/Rauch",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "familien-runde-check",
    script: "scripts/familien-runde-check.mjs",
    note: "Familien-Rundgang am TV 1920×1080 mit zwei Handys (Activity bis zum Sieg, fester Würfel 4) und drei Handys (Nullstunde bis zum Rundenende): je Phase Text ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen, keine Fehler, kein Hänger",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "schwarzmarkt-runde-check",
    script: "scripts/schwarzmarkt-runde-check.mjs",
    note: "Schwarzmarkt am TV 1920×1080: Übersicht → Lobby (Länge Blitz, Edition Trink) → vier Handys (Start erst ab 3 Spielern) → Blitz-Runde bis GAME_OVER mit zwei gleichzeitigen Seitenwetten (Wahrheit und Bluff, verschiedene Handys), Zurückschieben mit Preis 20.000 €, Geboten mit Zuschlag und Schlucken der Trink-Edition: je Phase Text ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen, keine Fehler, kein Hänger",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "tv-buehne-push-check",
    script: "scripts/tv-buehne-push-check.mjs",
    note: "TV-Bühne per Signal statt 150-ms-Takt: /tv 1920×1080 mit gekoppeltem Handy; im Leerlauf (10 s) höchstens 6 Abfragen an /api/tv/buehne (vorher ~60), sechs Kartenwahlen am Handy kommen an, im Median ≤ 60 ms nach der Server-Antwort am TV (Gesamtzeit ≤ 600 ms), eine Bereicheingabe („Spiele“) führt den TV in unter 1,5 s auf /tv/spiele; keine Seiten-/Konsolenfehler",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "sse-haerten-check",
    script: "scripts/sse-haerten-check.mjs",
    note: "SSE-Härtung für die TV-Bühne: /tv 1920×1080 mit gekoppeltem Handy; Netz weg (5 s) und zurück: Strom verbindet sich in unter 8 s neu, genau ein Strom offen, danach Leerlauf im Sicherheitstakt und Kartenwahl wieder per Signal (Bühnenabfrage binnen 500 ms nach dem Drücken).",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "testgeraete-check",
    script: "scripts/testgeraete-check.mjs",
    note: "Testkopplungen aufräumen: zwei Test-Handys (HausBoard-Test-Handy/1.0) und ein echtes iPhone werden gekoppelt; GET/DELETE /api/tv/remote/testgeraete entfernt nur die zwei Testkopplungen (Admin), TV bekommt 403, das echte Handy bleibt gekoppelt.",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "gaeste-freigabe-check",
    script: "scripts/gaeste-freigabe-check.mjs",
    note: "Gäste-Freigabe: Gastschalter am TV (56 px/28 px) und in der Bewohner-Fernbedienung (44 px/16 px); Gast gesperrt → liest die Sperre; Freigeben → Gast tritt bei und drückt „Spiele“ → TV wechselt auf Spiele; Sperren → Gast drückt „Heute“ → TV bleibt auf Spiele; Schalter am TV gibt frei und sperrt wieder.",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "geraeteweg-check",
    script: "scripts/geraeteweg-check.mjs",
    note: "Geräteweg am TV ohne Bewohner-Konto: /tv/koppeln gibt dem frischen Browser das TV-Cookie (180 Tage), Code + QR + Gastschalter; /verbinden leitet das TV-Gerät auf /tv; Handy tritt über /verbinden?code=… bei, TV wechselt auf /tv; Karte „Spiele“ → /tv/spiele; Gast freigeben → TV „Gäste dürfen steuern“, Gast tritt bei und darf steuern; Gast sperren → TV „Gäste sind gesperrt“, Gast liest die Sperre (403); Aufräumen (Testkopplungen, TV-Testgerät).",
    states: { AUTH_STATE: "admin" },
  },
  {
    name: "tv-buehne-stabil-check",
    script: "scripts/tv-buehne-stabil-check.mjs",
    note: "TV-Bühne ohne Ruckeln (1280×720): zwei Folienwechsel der Dia-Show mit 60 fps (Median ≤ 17 ms, p95 ≤ 34 ms, längstes Bild ≤ 50 ms), Kopf 84 px, Bühne, Leiste 88 px und drei Ziele springen nicht; zwei Datenwechsel (eine, dann zwei gelbe überfällige Zeilen) ohne Positions-/Größenänderung.",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "tv-leer-netz-check",
    script: "scripts/tv-leer-netz-check.mjs",
    note: "Leer- und Fehlerzustände am TV (1280×720): keine Aufgaben (/tv/offen „Nichts überfällig“, „0 offen“, „Alles ist erledigt.“; /tv „Nichts offen.“), kein Müll („Keine Termine gepflegt.“, „Kein Termin“), keine Kopplung (503 → „Kein Code verfügbar.“ + „Erneut versuchen“; Netz weg → „Keine Verbindung.“ und Code von selbst), Netz weg auf /tv/offen → Ansage in 28 px, nach Rückkehr ohne Neuladen aktuelle Daten.",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "fernbedienung-weltklasse-check",
    script: "scripts/fernbedienung-weltklasse-check.mjs",
    note: "Fernbedienung am Handy (390×844): jeder sichtbare Knopf ≥ 44×44 px, jede Berührung zeigt unter 150 ms den gedrückt-Zustand und vibriert, kein toter Knopf („Zurück“/„Start“ auf der Startseite sichtbar abgeschaltet), TV-Wechsel unter 300 ms bei Karten, „Am TV öffnen“, Aktionen, „Offene Aufgaben am TV“, „Zurück“, „Start“ und „Aufgabe zeigen“; Aufgabendialog und Gast-Schalter einzeln.",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "tv-ruhe-takt-check",
    script: "scripts/tv-ruhe-takt-check.mjs",
    note: "Ruhe-Takt der W2-Dia-Show mit vorgestellter Uhr: Wechsel alle 12 s, kein Hinweistext, Berührung pausiert 10 Minuten, danach weiter an derselben Folie, Umlauf über sechs Folien",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "tv-fotos-17-check",
    script: "scripts/tv-fotos-17-check.mjs",
    note: "Runde 17, sechs Fotofälle vom Sony-TV bei 1280×720 und 1920×1080: /tv, /tv/koppeln, /tv/muell, /tv/essen, /tv/spiele, /tv/activity – feste Zeilen ohne Überlappung, kein Scrollen, kein abgeschnittener Inhalt, QR nur auf /tv/koppeln (dort nur QR, Code, Gast-Schalter), keine Hinweistexte, Text ≥ 28 px, Ziele ≥ 56 px",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "activity-durchlauf-check",
    script: "scripts/activity-durchlauf-check.mjs",
    note: "Activity komplett mit TV und zwei Handys (Bewohner und Gast): Neue Partie, Beitritt beider, Klassik-Runde starten, Begriff, Punkte, Runde beenden, Lobby schließen, zurück zu /tv; Begriff nur am Handy der darstellenden Person, nie am TV; Rundenansicht am TV ohne Überlappung bei 1280×720 und 1920×1080",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "activity-party-durchlauf-check",
    script: "scripts/activity-party-durchlauf-check.mjs",
    note: "Team-Partie: Lobby minimal, Handy-Teamwahl live, Zufallsrad 4–6 s + 1,5 s Ruhe, Karte, Erraten mit Jury (Gegner stimmt zu), Nächste Karte, Runde, Sieg, Nochmal",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "activity-scan-check",
    script: "scripts/activity-scan-check.mjs",
    note: "Activity Scan-Kopplung: QR-Inhalt = /verbinden?code=CODE, Testhandy mit TV-Cookie und frischer Kamera-Scan landen sofort in /activity/CODE (ohne /tv, ohne Name, ohne „TV verbinden“), nach „Lobby schließen“ + „Neue Partie“ folgen beide Handys automatisch in die neue Lobby",
    states: { TV_STATE: "tv", AUTH_STATE: "selina" },
  },
  {
    name: "activity-solo-check",
    script: "scripts/activity-solo-check.mjs",
    note: "Activity Testrunde für eine Person: am TV per Pfeiltasten/OK und am Handy durch Lobby, Begriff, Erraten, Timer, Jury, Enthüllung, Punkte, Rundenende, Sieg, zurück zur Lobby ohne Reste; der Begriff steht nur am Handy der darstellenden Person, nie am TV (Spiel, Jury, Punkte); TV 1280×720/960×540/1920×1080 ohne Scrollen, Text ≥ 28 px, Ziele ≥ 56 px; Handy 390×844 ≥ 16 px/44 px; prefers-reduced-motion",
    states: { TV_STATE: "tv", AUTH_STATE: "selina" },
  },
  {
    name: "activity-karte-lesbar-check",
    script: "scripts/activity-karte-lesbar-check.mjs",
    note: "Handy-Karte: Begriff ≥ 88 px, höchstens 2 Zeilen, kein Clipping, kein Scrollen, Buttons in der Daumenzone",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "activity-klick-check",
    script: "scripts/activity-klick-check.mjs",
    note: "Activity-Handy als Selina: Figur/Farbe sofort, Fertig angenommen, keine Schicht über den Knöpfen, Teamwahl; TV-Fernbedienung (Pfeile, OK) in der Team-Lobby",
    states: { TV_STATE: "tv", AUTH_STATE: "selina" },
  },
  {
    name: "activity-team-check",
    script: "scripts/activity-team-check.mjs",
    note: "Activity-Teams: TV legt Teams an, benennt um, löscht, weist Personen zu; Handy zeigt alle Teams; Start mit drei Teams; Punktestand, Zielvorschau „Letzter Zug“ und Schlussbühne mit drei Teams",
    states: { TV_STATE: "tv", AUTH_STATE: "selina" },
  },
  {
    name: "activity-jury-check",
    script: "scripts/activity-jury-check.mjs",
    note: "Activity Anti-Schummel-Jury: Wenn der Darsteller „Erraten“ drückt, und die Gegner abstimmen, dann stoppt der Timer, der Begriff bleibt groß am Handy der darstellenden Person und erscheint nirgends am TV, nur das gegnerische Team stimmt ab, Gleichstand = OK, Mehrheit Verstoß = kein Punkt, 6-s-Timeout = OK",
    states: { TV_STATE: "tv", AUTH_STATE: "selina" },
  },
  {
    name: "tv-diashow-check",
    script: "scripts/tv-diashow-check.mjs",
    note: "W2-Dia-Show am TV: 6 Folien (12 s, 600 ms Überblendung), Pause 10 min bei OK, Leiste 64 px mit 3 Zielen (≥ 184×56, Symbole 28 px, Label 28 px), Fokus/Pfeile/Zurück, Schrift 28–96 px, Gelb #e8c34a für überfällig, 1280×720 und 1920×1080, prefers-reduced-motion hart, offline ruhig",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "vorlagen-check",
    script: "scripts/vorlagen-check.mjs",
    note: "W2-Vorlagen: 30 Aufgabenpakete + 10 Belohnungen idempotent (zweimal einspielen doppelt nichts), Sonntagsrückblick zeigt gespeicherte Vorwoche (Woche gewechselt), Sonntagsfolie am TV",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "welle-wa-check",
    script: "scripts/welle-wa-check.mjs",
    note: "Welle W-A: Wenn eine beendete Partie in der Chronik steht, und ich den TV-Spiele-Hub öffne, dann nennt er „Letzte Partie“ mit Sieger und Datum (1920×1080, 1280×720; 28 px, kein Scrollen); Sonntagsrückblick zeigt „Gespielt“ mit Datum, Sieger und Teilnehmern ohne Gäste; Ruhmesregal und Rekordbuch am Handy zeigen Auszeichnungen, Missionen, Titel (Zähler, letztes Datum, kein Countdown) in den sechs Figuren-Fächern und Bestwerte je Person mit Datum (Text ≥ 16 px, kein waagerechtes Scrollen); leer ruhig „Noch leer.“",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "welle-wb-check",
    script: "scripts/welle-wb-check.mjs",
    note: "Welle W-B: Wenn eine Team-Partie in der Lobby steht, und ich den TV und das Handy öffne, dann zeigen beide Ziel, Siegpunkte und letzten Zug (TV 28 px, kein Scrollen, kein Emoji); in der Pause lösen TV und Handy den gesuchten Begriff mit einer Zeile auf, der Schalter ist Standard an und lässt sich in der Lobby aus- und einschalten; am Ende nennt die Schlussbühne Sieger und letzten Zug. Wenn Karten im Album liegen, und ich den TV-Start FamilieParty und das Ruhmesregal öffne, dann steht am TV „X von 30“ je Person ohne Scrollen und am Handy das Raster mit 30 Karten je Person, gefüllt und offen, mit Weg zur Chronik (Text ≥ 16 px, Ziele ≥ 44 px).",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "welle-wc-check",
    script: "scripts/welle-wc-check.mjs",
    note: "Welle W-C: Wenn ich die Nullstunde-Lobby öffne, und zwei Handys beitreten, dann ist der Tarn-Hinweis Standard an, TV und Handy zeigen die ruhige Ansage (TV ≥ 28 px, Handy ≥ 16 px, kein Emoji, kein Countdown) und der Schalter aus/an blendet sie auf beiden aus und ein. Wenn ich Kopfgeld (Blitz 20) spiele, und ein Kopfgeld gesetzt oder erledigt wird, dann zeigt der TV die ruhige Ansage mit wer, auf wen, Betrag und Uhrzeit (≥ 28 px, OK ≥ 56 px, unter der TV-Leiste, kein Scrollen, mit OK schließbar). Wenn ich Schwarzmarkt (Blitz) mit drei Handys zu Ende spiele, und das Spielende kommt, dann zeigt der TV die Abendwertung mit verdient, ausgegeben, Netto, Partien und bestem Handel aus den echten Abenddaten (kein Scrollen, ≥ 28 px), das Handy dieselbe Liste (≥ 16 px), und „Nochmal“ führt Partie 2 mit den Werten der ersten.",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
  {
    name: "spiele-veredelung-check",
    script: "scripts/spiele-veredelung-check.mjs",
    note: "Spiele-Veredelung: /tv/spiele als große Karte je Spiel im abgesegneten Design, kompakt für Sony-TV/Silk (Kopf einzeilig: Spiele mit Datum links, Uhrzeit und Pill 7 Spiele rechts, ohne HAUSBOARD und Letzte Partie, dunkler Grund dahinter; Karte #14181d mit Messingrahmen, Kategorie/Name/Status/Knopf Öffnen links, Charakterbild rechts, ohne Beschreibung; sieben Punkte, keine Pfeile; Pfeiltasten und Wischen; alle Größen aus der Viewport-Höhe, Karte und Punkte ganz im Bild bei 960×400, 1024×480, 1280×520, 1280×600, 1280×720, 1366×650, 1920×900, 1920×1080; reduzierte Bewegung); /bereich/spiele am Handy mit Figuren, Siegeln, Klang-/Haptik-Anbindung und Stumm-Schalter; Muster „Wenn ich …, und …, dann …“",
    states: { TV_STATE: "tv", AUTH_STATE: "admin" },
  },
];

function parseArgs(argv) {
  const options = { only: null, list: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--list") options.list = true;
    else if (arg === "--only") options.only = (argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    else if (arg.startsWith("--only=")) options.only = arg.slice(7).split(",").map((s) => s.trim()).filter(Boolean);
    else throw new Error(`Unbekannte Option: ${arg}. Erlaubt sind --only=... und --list.`);
  }
  return options;
}

function runCheck(check, env) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, [path.join(ROOT, check.script)], {
      cwd: ROOT,
      env,
      stdio: "inherit",
    });
    child.on("error", () => resolve({ ok: false, seconds: (Date.now() - started) / 1000 }));
    child.on("exit", (code, signal) =>
      resolve({ ok: code === 0 && !signal, seconds: (Date.now() - started) / 1000 }),
    );
  });
}

function clock(seconds) {
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, "0")} min` : `${s} s`;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.list) {
    for (const check of CHECKS) console.log(`${check.name}  ${check.note}`);
    return 0;
  }
  const selected = options.only
    ? CHECKS.filter((c) => options.only.includes(c.name))
    : CHECKS;
  if (selected.length === 0) {
    console.error(`FEHLER: Keine Prüfung gewählt. Erlaubt: ${CHECKS.map((c) => c.name).join(", ")}`);
    return 1;
  }
  for (const check of selected) {
    if (!fs.existsSync(path.join(ROOT, check.script))) {
      console.error(`FEHLER: Prüfskript fehlt: ${check.script}`);
      return 1;
    }
  }

  let kit;
  try {
    // Bei gesetztem BASE muss die Datenbank zum laufenden Server gehören.
    const db = await ensureDatabase();
    if (process.env.BASE && db.own) {
      throw new Error(
        "BASE ist gesetzt, aber keine erreichbare DATABASE_URL. Setze DATABASE_URL auf die Datenbank des laufenden Servers oder starte ohne BASE.",
      );
    }
    const stateSpecs = {};
    for (const check of selected) Object.assign(stateSpecs, check.states ?? {});
    // Die TV-Sitzung braucht der Lauf immer: damit setzt er vor und nach jeder
    // Prüfung die Lobby zurück (offene Lobbys/Runden schließen, Gäste trennen).
    if (!stateSpecs.TV_STATE) stateSpecs.TV_STATE = "tv";
    // Fester Prüfwürfel (4) für den Familien-Rundgang: Activity würfelt
    // serverseitig, der Prüfwert macht den Lauf wiederholbar.
    if (
      selected.some(
        (c) =>
          c.name === "familien-runde-check" ||
          c.name === "activity-handy-check" ||
          c.name === "activity-3d-runde-check" ||
          c.name === "tv-ruhe-spiele-check",
      ) &&
      !process.env.HAUSBOARD_TEST_WURF
    ) {
      process.env.HAUSBOARD_TEST_WURF = "4";
    }
    // Niedrige Zielpunktzahl für die Team-Partie: der Sieg kommt im Prüflauf
    // nach drei Treffern statt nach 15; der Server muss mit demselben Wert laufen.
    if (selected.some((c) => c.name === "activity-party-durchlauf-check") && !process.env.HAUSBOARD_TEST_ZIEL) {
      process.env.HAUSBOARD_TEST_ZIEL = "3";
    }
    // Welle W-B: Team-Partie mit Ziel 2, damit die Schlussbühne im Prüflauf
    // nach zwei Treffern kommt; der Server muss mit demselben Wert laufen.
    if (selected.some((c) => c.name === "welle-wb-check") && !process.env.HAUSBOARD_TEST_ZIEL) {
      process.env.HAUSBOARD_TEST_ZIEL = "2";
    }
    // Anti-Schummel-Jury: genug Punkte für drei OK-Runden in einer Partie.
    if (selected.some((c) => c.name === "activity-jury-check") && !process.env.HAUSBOARD_TEST_ZIEL) {
      process.env.HAUSBOARD_TEST_ZIEL = "9";
    }
    // Festes Startfeld nur für Gäste der Activity-Prüfungen: Clara auf Index 24
    // (Handy: nach drei Runden Doppel/Buzzer und Sieg) und Lukas auf Index 28
    // (3D-Runde am TV: Zug 2 erreicht mit 4 das Ziel 31). Oma, Nico und familien-
    // check bleiben unberührt; jede Prüfung nennt nur ihren eigenen Gast.
    const startFelder = [];
    if (selected.some((c) => c.name === "activity-handy-check")) startFelder.push("Clara=24");
    if (selected.some((c) => c.name === "activity-3d-runde-check" || c.name === "activity-3d-klassik-check" || c.name === "tv-ruhe-spiele-check")) {
      startFelder.push("Lukas=28");
    }
    if (startFelder.length && !process.env.HAUSBOARD_TEST_START_FELD) {
      process.env.HAUSBOARD_TEST_START_FELD = startFelder.join(",");
    }
    // Fester Schwarzmarkt-Seed (796) für den Schwarzmarkt-Rundgang: Koffer und
    // Umschläge sind damit wiederholbar, der Server muss mit demselben Seed laufen.
    if (selected.some((c) => c.name === "schwarzmarkt-runde-check") && !process.env.SCHWARZMARKT_SEED) {
      process.env.SCHWARZMARKT_SEED = "796";
    }
    // Fester Kopfgeld-Seed (10641) für die Handyprüfung: In drei Runden Blitz 20
    // (Trink) erscheinen alle fünf Duelle, alle drei Bankstufen, Tausch und Konter.
    if (selected.some((c) => c.name === "kopfgeld-handy-check") && !process.env.KOPFGELD_SEED) {
      process.env.KOPFGELD_SEED = "10641";
    }
    kit = await startTvCheck({ testfehler: true, stateSpecs });
  } catch (error) {
    console.error(`FEHLER: ${error.message}`);
    return 1;
  }

  const childEnv = {
    ...process.env,
    BASE: kit.base,
    DATABASE_URL: kit.env.DATABASE_URL,
    SESSION_SECRET: kit.env.SESSION_SECRET,
    HAUSBOARD_FERNBED_TESTFEHLER: "1",
    ...(process.env.HAUSBOARD_TEST_WURF ? { HAUSBOARD_TEST_WURF: process.env.HAUSBOARD_TEST_WURF } : {}),
    TV_CHECK_SERVER_TESTFEHLER: "1",
    TV_CHECK_PARENT: "1",
    // Datenbank hat der Lauf schon vorbereitet; die Skripte nutzen sie nur.
    TV_CHECK_DB_READY: "1",
    ...kit.states,
  };

  console.log(`\nTV-Prüfungen (${selected.length}) gegen ${kit.base}\n`);
  const startedAll = Date.now();
  const results = [];
  const start = ressourcen();
  console.log(`[tv-check] Start: RAM frei ${start.mb} MB, Chromium ${start.chromium}, node ${start.node}`);
  for (let i = 0; i < selected.length; i++) {
    const check = selected[i];
    console.log(`\n===== [${i + 1}/${selected.length}] ${check.name} – ${check.note} =====`);
    // Zustands-Isolation: Jede Prüfung beginnt mit leerer Lobby und leerer
    // Gast-Liste, auch wenn die vorige mitten in einer Runde abgebrochen ist.
    const vor = await resetTvState(kit.base, kit.states.TV_STATE);
    if (!vor.ok || vor.lobby) {
      console.log(`[tv-check] WARNUNG vor ${check.name}: Lobby-Reset ${vor.ok ? "ok" : "fehlgeschlagen"}, Lobby ${vor.lobby ? "noch offen" : "leer"}`);
    } else if (vor.closed) {
      console.log(`[tv-check] vor ${check.name}: offene Lobby/Runde aus der vorigen Prüfung geschlossen`);
    }
    const result = await runCheck(check, childEnv);
    results.push({ ...check, ...result });
    const nach = await resetTvState(kit.base, kit.states.TV_STATE);
    const r = ressourcen();
    console.log(
      `===== ${result.ok ? "OK" : "ROT"}: ${check.name} (${clock(result.seconds)}) =====` +
        `  [Zustand: ${nach.closed ? "geschlossen" : "nichts offen"}${nach.lobby ? ", Lobby NOCH OFFEN" : ""} · RAM frei ${r.mb} MB · Chromium ${r.chromium} · node ${r.node}]`,
    );
  }

  const totalSeconds = (Date.now() - startedAll) / 1000;
  const green = results.filter((r) => r.ok).length;
  const red = results.length - green;

  console.log("\n\nTV-Prüfungen – Ergebnis");
  for (const r of results) {
    console.log(`${r.ok ? "OK " : "ROT"}  ${r.name.padEnd(22)} ${clock(r.seconds).padStart(8)}  ${r.note}`);
  }
  console.log(`\n${green} grün, ${red} rot, Dauer ${clock(totalSeconds)}`);
  console.log("Hinweis: Screenshots und Berichte liegen unter screenshots/; sie werden nicht automatisch entfernt.");

  await kit.cleanup();
  return red === 0 ? 0 : 1;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    console.error(`FEHLER: ${error?.message ?? error}`);
    process.exit(1);
  });
