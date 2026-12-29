# Durchlauf – 29.12.2026

Ein echter Playwright-Durchlauf durch HausBoard als Familie, am TV (1280×720
und 1920×1080) und am Handy (390×844). Erster Teil ohne Codeänderung, danach
die schwersten Befunde behoben – je Punkt ein Commit mit eigener Prüfung.

- Werkzeug: `tmp/durchlauf-2026-12-29.mjs` (Seiten-Audit, 39 Messungen),
  `tmp/flow-walkthrough.mjs` und `tmp/flow-walkthrough2.mjs` (Weg: TV koppeln
  → Handy → Activity-Lobby → Runde starten → zurück), `scripts/durchlauf-check.mjs`
  (neue Prüfung, fest in `npm run check:tv`).
- Umgebung: eigenes `startTvCheck` (DB, Build, Server, Chromium headless,
  `TV_STATE=tv`, `AUTH_STATE=admin`), Screenshots 1280×720, 1920×1080, 390×844.
- Seiten: `/`, `/tv`, `/tv/{uebersicht,offen,muell,essen,spiele,haus,buehne,activity,nullstunde,schwarzmarkt,kopfgeld,familieparty,koppeln}`
  sowie am Handy `/fernbedienung`, `/fernbedienung/steuern`, `/verbinden`,
  `/bereich/spiele`, `/muell`, `/woche`, `/einstellungen`, `/mehr`.
- Allgemeinprüfung je Seite: keine Konsolen- oder Seitenfehler, keine hängenden
  Ladezustände, Text ≥ 28 px (TV) / ≥ 16 px (Handy), Ziele ≥ 56 px / ≥ 44 px,
  Kontrast ≥ 4,5:1, kein horizontales Scrollen am Handy: **alle ohne Befund**.
  (Die Überlappungs-Heuristik meldete auf `/tv` und `/tv/koppeln` unsichtbare
  Ebenen `tvbar`/`tvkeys`; im Screenshot sauber – Fehlalarm.)

Screenshots: `screenshots/durchlauf-2026-12-29/` (die tragenden Vorher-/Nachher-
und Ablaufbilder; die übrigen Seitenbilder des Audits waren Zwischenstand und
sind nicht mit eingecheckt).

## Befunde

| Seite/Gerät | Befund | Schwere | behoben | Commit | Prüfung |
|---|---|---|---|---|---|
| TV `/tv/spiele`, 1280×720 und 1920×1080 | Karten malten über den Titelblock: „Spiele“ unten angeschnitten (1280), Statuszeile nur in Fragmenten zwischen den Karten („…ns“, „…eld“), Feld „7 Spiele“ verdeckt bzw. ganz weg; die aktive Karte ragte in die Statuszeile (bei 1080 1 px, bei 720 deutlich). Vorher: `tv-spiele-1280x720.png`, `tv-spiele-1920x1080.png` | hoch | ja | `5a33f819` | `durchlauf-check`: „Wenn ich die 15 TV-Keyart-Seiten bei 1280×720/1920×1080 öffne, und eine Seite zwei Kartenreihen zeigt (Spiele, Übersicht), dann steht der Titelblock vollständig über den Karten …“ (vorher rot, jetzt grün); Nachher: `check-keyart-spiele-*.png` |
| TV `/tv/uebersicht`, 1280×720 | Karten überdeckten „Gerade läuft nichts.“ und das Feld „28 Aufgaben offen“ (nur „…e“ sichtbar). Vorher: `tv-uebersicht-1280x720.png` | hoch | ja | `5a33f819` | wie oben (Keyart-Prüfung, Übersicht 1280/1920); Nachher: `check-keyart-uebersicht-1280x720.png` |
| TV klassische Seiten, 1280×720 (`/tv/budget`, `/tv/zug`, `/tv/sonntag` u. a.) | Karten bzw. Inhalte ragten in den Titelblock, z. B. Budget: Statuszeile und Feld von der Karte überdeckt; die Keyart-Hülle gab dem Titelblock `minmax(0,1fr)` und drückte ihn zusammen. Vorher rot in der Keyart-Messung, jetzt grün | hoch | ja | `5a33f819` | Keyart-Prüfung (15 Seiten × 2 Größen, `imBild`, `keinScrollen`, 0 Texttreffer) |
| TV, Verbinden-Kasten auf 14 Keyart-Seiten (Übersicht, Bühne, Müll, Essen, Essen/Sammlung, Haus, Erinnerung/Abend, Zug, Zug/ziehen, Budget, Kisten, Rückblick, Sonntag, Sonntag/Ritual), 1280×720 und teils 1920×1080 | Kasten `.tvconn--inmain` lag fest unten rechts und verdeckte Text und Karten: Übersicht „Budget“ und „Chronik“ (auch 1920: `tv-uebersicht-1920x1080.png`), Bühne „Haus“, Müll „Bio“, Essen „Koch-Duell“ und „Sammlung“, Haus „Flur“/„Terrasse“ (`tv-haus-1280x720.png`), u. a. Messung vorher: 25 von 38 Messungen mit Treffern | hoch | ja | `37228851` | `durchlauf-check`: „Wenn ich die TV-Seiten bei 1280×720/1920×1080 öffne, und der Verbinden-Kasten mit QR und Code erscheint, dann überdeckt er auf keiner Seite Text, Karten oder Knöpfe und steht vollständig unter der Leiste …“ (38 Messungen, 0 Treffer); Nachher: `check-verbinden-tv-uebersicht-1280x720.png`, `check-verbinden-tv-haus-1280x720.png` |
| Handy `/` (Start), 390×844 | „TV steuern“ im Kopf lag 13 px über dem rechten Rand (rechts 403 statt 390), Text angeschnitten. Vorher: `handy-root-390x844.png` | mittel | ja | `b9e0cd44` | `durchlauf-check`: „Wenn ich den Handy-Start bei 390×844 öffne, und der Kopf Marke, Uhr und „TV steuern“ zeigt, dann steht „TV steuern“ vollständig im Bild (ab 44 px Ziel), der Kopf läuft nicht über den rechten Rand und die Seite scrollt nicht waagerecht.“ (vorher rot, jetzt grün); Nachher: `check-handy-start-390x844.png` |
| Handy `/einstellungen`, 390×844 | Schwebender Knopf „TV steuern“ überdeckte das rechte Ende des Hauptknopfs „Einrichten“ (Überdeckung 85×48 px). Vorher: `einstellungen-390x844.png` | mittel | ja | `1fa75beb` | `durchlauf-check`: „Wenn ich die Einstellungen am Handy bei 390×844 öffne, und unten der Knopf „Einrichten“ steht, dann überdeckt „TV steuern“ den Knopf nicht, beide stehen vollständig im Bild und die Seite scrollt nicht waagerecht.“ (vorher rot, jetzt grün); Nachher: `check-handy-einstellungen-390x844.png` |

## Nachtrag: Folgen der ersten Fassung (gefunden von `npm run check:tv`)

Der volle `npm run check:tv`-Lauf machte zwei Folgen meiner ersten Fix-Fassung
sichtbar; beides ist im letzten Fix-Commit behoben und nachgeprüft:

| Seite/Gerät | Befund | Schwere | behoben | Commit | Prüfung |
|---|---|---|---|---|---|
| TV `/tv/uebersicht`, 1280×720 | Meine erste 720er-Regel drückte die Bildrahmen auf 2,25:1 statt 16:9 (`karten16zu9` rot) und ließ die aktive Karte der zweiten Reihe in die erste wachsen (`tastatur` rot: `frei:false`). Jetzt 16:9-Rahmen, 50-px-Titel, 21 px Reihenabstand, Zeichenrahmen 46 px; aktive Karte oben 347, Feld unten 331, Reihe 1 372..563, Reihe 2 584..698. Nachher: `check-keyart-uebersicht-1280x720.png` | mittel (von mir eingeführt) | ja | `fe1287bf` | `tv-uebersicht-start-check` (1280/1920 grün) + `durchlauf-check` Keyart |
| TV `/tv/pack`, 1280×720 | Sobald ein Wochenpack läuft (7 Tageskarten), ragten die Karten 9 px in den Titelblock (`kartenOben 360 < heroUnten 369`); nur im Prüfstand mit Pack-Zustand sichtbar. Jetzt kompakter Titelblock und engere Karten | mittel (von mir eingeführt) | ja | `fe1287bf` | `durchlauf-check` Keyart (15 Seiten × 2 Größen, 0 Treffer) |

Hinweis zur Reihenfolge: Der Rebase auf den inzwischen weitergelaufenen
Branch-Stand (`5efd4a13`, drei Commits von anderer Hand: Fotos verkleinert,
Bündel geteilt, TV-Abfragen gebündelt) verlief ohne Konflikt; alle Prüfungen
unten laufen auf diesem Stand.

## Bekannt aus früheren Läufen – nachgeprüft

| Seite/Gerät | Befund | Schwere | behoben | Commit | Prüfung |
|---|---|---|---|---|---|
| TV Activity-Lobby, 1280×720 | Beitritts-URL „Am Handy: …“: bricht **nicht mehr mitten im Wort** um. Bei 1280×720 steht „127.0.0.1:PORT/“ in Zeile 1 und „verbinden“ in Zeile 2 (sauberer Umbruch nach dem Schrägstrich, nichts abgeschnitten, kein Überlauf: `overflowX 0`, Host und Pfad je einzeilig, gemessen bei 1280×720 und 1920×1080); bei 1920×1080 einzeilig. Einzeilig bei 1280 geht in dem 342-px-Feld mit 28-px-Schrift nicht. Bild: `flow-03-activity-lobby-1280x720.png`, `flow-11-tv-lobby-fertig-1280x720.png` | – (kein Fehler mehr) | nein, nicht nötig | – | `tmp/flow-walkthrough.mjs` (Lobby-Hinweis 1280/1920) + `runde-ruhe2-check` in `check:tv` |
| Handy Spiele-Hub `/bereich/spiele`, 390×844 | Angeschnittene Nachbarkarte ist der gewollte Anschnitt (seit `runde-ruhe2`): aktive Karte 31..329 (298 px) vollständig, Nachbar beginnt bei 338, sichtbar 52 px (28 px Verlauf + 24 px Karte), Dokument 390×844 ohne Querscrollen. Die Beschriftung des Nachbarn ist am Rand angeschnitten – Teil des Motivs. Bild: `bereich-spiele-390x844.png`, `flow-08-spiele-hub-390x844.png` | – (gewollt) | nein | – | `tmp/flow-walkthrough.mjs` (Karten-Messung), `runde-ruhe2-check` in `check:tv` |

## Der Weg als Familie (Flow)

| Schritt | Ergebnis | Bild |
|---|---|---|
| TV `/tv/koppeln` → Code, Handy `/verbinden?code=…` | Code 8396 angezeigt, Handy landet auf `/fernbedienung/steuern`, TV geht zurück auf `/tv` | `flow-01-tv-koppeln-1280x720.png`, `flow-02-handy-nach-koppeln-390x844.png` |
| TV `/tv/activity` → „Neu“ → Lobby, Code 8512; Handy A (Nico, angemeldet) tritt bei | `/activity/8512`, Figur wählen, „Fertig“ → „Bereit · warte auf die anderen“ | `flow-03-activity-lobby-1280x720.png`, `flow-04-activity-handy-390x844.png` |
| Handy B (Gast „Oma“, ohne Anmeldung) tritt über `/verbinden?code=…` bei, wählt Figur, „Fertig“ | TV-Lobby: „Alles bereit“, 2 Spieler („Nico Messing Bereit“, „Oma Licht Bereit“), Start frei | `flow-11-tv-lobby-fertig-1280x720.png` |
| TV startet die Runde (Enter) | Phase `spiel`, Modus „Würfel-Solo“: TV zeigt „Zug 1 / Wurf / Nico ist dran – Nico würfelt am Handy“, Handy A „Du bist dran – Würfle jetzt“; 0 Konsolen-/Seitenfehler | `flow-12-tv-activity-spiel-1280x720.png`, `flow-13-activity-handyA-spiel-390x844.png` |
| Zurück: TV Escape → `/tv/buehne` → `/tv/uebersicht` | Übersicht lädt vollständig, Keyart intakt; Handys bleiben in der Activity | – |

Hinweis: Activity verlangt zwei fertige Personen; der erste Flow-Lauf mit nur
einem Handy blieb deshalb in der Lobby stehen („Warte auf zwei fertige
Personen“, Start gesperrt) – kein Fehler, sondern die Regel. Mit zwei Handys
startete die Runde sofort.

## Offen / Beobachtungen (ehrlich)

| Seite/Gerät | Beobachtung | Schwere | behoben | Prüfung |
|---|---|---|---|---|
| TV Activity-Würfelbrett, 1280×720 (`Würfel-Solo`) | Das 3D-Brett füllt den Bildschirm; die obere und untere Reihe der Feldnamen ist am Bildrand angeschnitten (z. B. „Pantomime“ oben halb unter der Leiste, untere Reihe unten angeschnitten). Die zentralen Anzeigen (Zug, Würfel, Figuren) sind vollständig lesbar. Nicht in dieser Runde bewertet oder nachgemessen (3D-Brett, kein Urteil ob gewollter Beschnitt) | niedrig (unbewertet) | nein | `flow-12-tv-activity-spiel-1280x720.png` |
| TV `/` mit `TV_STATE` | Zeigt den Willkommensschirm „Wähle dein Gesicht“ (Text 16 px) statt einer TV-Seite; am TV wird `/tv` genutzt. Kein Fehler, nur Hinweis für den Durchlauf | – | nein | `tmp/durchlauf-2026-12-29.mjs` |
| WebGL im Headless | Das Activity-Brett und die FamilieParty-Bühne rendern im Headless nur eingeschränkt (Software-Renderer); Aussagen zur 3D-Darstellung sind damit begrenzt | – | nein | – |

## Prüfungen

- `scripts/durchlauf-check.mjs` (in `npm run check:tv` als `durchlauf-check`,
  Zustände `TV_STATE=tv`, `AUTH_STATE=admin`): 6 Prüfungen – Keyart 15 Seiten
  × 2 Größen (Titelblock frei, 0 Texttreffer, Karten im Bild, kein Scrollen),
  Verbinden-Kasten 19 Routen × 2 Größen (0 Text-/Zieltreffer, QR und Code da,
  im Bild, unter der Leiste), Handy-Start, Handy-Einstellungen.
- Nach jedem Fix-Commit: `npx tsc --noEmit` grün, `npm run build` grün (Commit
  `5a33f819`; die App-Dateien der übrigen Commits waren im selben Build
  enthalten), `node scripts/durchlauf-check.mjs` grün (2/2, 4/4, 5/5, 6/6).
- Vorher rot belegt: Handy-Start und Einstellungen im Lauf vor den Fixes
  (`FAIL`, 4/6), Keyart und Verbinden-Kasten über die Keyart-Messung
  (`kartenOben` < `heroUnten`, 5 Seiten bei 720; `spiele` 1080 1 px) und
  `tmp/strip-overlap-vorher.json` (25 von 38 Messungen mit Treffern).
- Abschluss: `npx tsc --noEmit`, `npm run build`, `npm run check:tv` (alle
  Skripte inklusive `durchlauf-check`) – Ergebnis siehe Schlussbericht.
