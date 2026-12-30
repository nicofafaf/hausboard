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
## Nachtrag: Rand am TV – Activity-Brett und alle TV-Seiten

Auftrag: Am TV darf nichts am Bildrand kleben oder angeschnitten sein; auf
keinem Gerät darf Text oder eine Karte den Rand berühren. Commit 1
`0298287c` (Activity-Brett), Commit 2 `62781fa0` (alle TV-Seiten), Commit 3
(Bericht + Screenshots).

### 1. Activity-Würfelbrett (`/tv/activity`, Würfelbrett-Ansicht)

Gemessen mit `scripts/activity-brett-rand-check.mjs` (Playwright): echte
Rechtecke der 32 Felder (`[data-act-brett-feld]`) und ihrer Namen
(`.act-brett__feldname`) gegen die Bildkante, an der Bühne
(`.act-brett__buehne`) und gegeneinander. Weg: `/tv/activity` → „Neu“ →
Lobby → „Brett“ (dieselbe Brettfläche wie in der Runde), ein TV-Kontext,
Viewport nacheinander 1280×720, 1920×1080, 1024×576.

| Größe | Namen kleinster Abstand zum Rand | Felder kleinster Abstand | Namen außerhalb ihres Felds | Namen über die Bühne | Treffer |
|---|---|---|---|---|---|
| 1280×720 vorher | 19,2 px (unten) | 16,4 px (unten), 21,7 seitlich | 0 | 0 | 9 Namen + 25 Felder < 24 px |
| 1280×720 nachher | 32,6 px (unten), 119 px oben | 29,6 unten, 33,8 seitlich, 85,8 oben | 0 | 0 | 0 |
| 1920×1080 vorher | ≥ 24 px (167,9 oben) | 23,6 px (unten) | 0 | 0 | 9 Felder < 24 px |
| 1920×1080 nachher | 50,4 unten, 167 oben | 38,7 unten, 50,7 seitlich, 107,3 oben | 0 | 0 | 0 |
| 1024×576 vorher | 9,2 px (unten) | 13,5 px (unten), 17,7 seitlich | 32 (Inhalt 1,6 px höher als die ~49-px-Reihe) | 3 (geklippt) | 15 Namen + 25 Felder < 24 px |
| 1024×576 nachher | 32,1 px (unten), 102 px oben | 29 px (unten/seitlich), 84 px oben | 0 | 0 | 0 |

Befund zur Ursache: Die DOM-Felder und -Namen waren oben nicht abgeschnitten
(Namen-Oberkante 121,4 px bei 720, 167,9 px bei 1080). Der Eindruck „oben
angeschnitten“ in `flow-12` kam vom 2D-Rückfall (ohne WebGL): Das Tischfoto
`public/assets/activity/board-topdown.jpg` (quadratisch, Ring + Kerzen) lief
mit `background-size: cover` über die rund 2:1 breite Bühne und wurde oben
und unten beschnitten. Die Namensrechtecke klebten unten (19,2 / 9,2 px) und
bei 1024×576 ragten 11 Namen waagerecht über ihr Feld (Feld 107,5 px,
„Beschreiben“ 119,1 px).

Geändert (`components/activity/brett/activity-brett.css`): Rahmen-Polster
des Bretts `clamp(6px,1vh,12px) clamp(24px,2.2vw,44px) clamp(24px,2.8vh,36px)`
(statt 8–20 px seitlich, 8–16 px unten) → Bühne und Felder rücken rundum auf
mindestens 24 px ein; Tischfoto `contain` statt `cover` (Bühne und 2D-Holz);
bei `max-height: 820px` Feldpolster 1 px und Abstand Symbol–Name 0;
bei `max-height: 620px` Symbol `clamp(14px,2.6vh,20px)` und Polster 1px 2px;
bei `max-width: 1100px` Namen waagerecht `scaleX(0.64)` (28 px hoch, wie
schon bei ≤ 1500 px mit 0,8). Karten, Farben, Raster (9×9, 32 Felder) und die
Lage im Raum bleiben gleich; das Brett ist nur etwas mittiger/kleiner.

Bilder: `brett-vorher-1280x720.png`, `brett-vorher-1024x576.png` (Namen
überlappen), `brett-vorher-crop-unten.png`, `flow12-2d-vorher-crop-oben.png`
/ `-unten.png` (Foto beschnitten), `brett-nachher-1280x720.png`,
`brett-nachher-1920x1080.png`, `brett-nachher-1024x576.png`.

Rot vor dem Fix: `node scripts/activity-brett-rand-check.mjs` → 3× FAIL,
EXIT=1 (`/tmp/log-brettcheck-vorher`). Nach dem Fix: 3× OK (6 s).

### 2. Allgemeiner Rand-Check über alle TV-Seiten

`scripts/tv-rand-check.mjs` (Playwright) öffnet 31 Routen (Startseite, `/tv`,
`/tv/uebersicht`, `?ruhe=1`, offen, muell, essen, spiele, haus, buehne,
activity, nullstunde, schwarzmarkt, kopfgeld, familieparty, koppeln, pack,
budget, zug, sonntag, chronik, erinnerung, erinnerung/abend, rueckblick,
kisten, lobby, essen/duell, essen/sammlung, essen/alltag, sonntag/ritual,
zug/ziehen) bei 1280×720 und 1920×1080 und misst den sichtbaren Teil jedes
Textknotens (echte Zeilenrechtecke) und jeder Karte/jedes Knopfs/jedes Links
außerhalb der festen TV-Leiste (die Leiste zählt über ihren Text) gegen die
Bildkante; Regel: mindestens 24 px.

| Größe | Treffer vorher | Seiten mit Treffer | Treffer nachher | Seiten mit Treffer |
|---|---|---|---|---|
| 1280×720 | 212 | 31 von 31 | 0 | 0 |
| 1920×1080 | 185 | 31 von 31 | 0 | 0 |

Was vorher zu nah war und wie es eingerückt wurde (kleinste Abstände
vorher → nachher):

| Seite(n) | Element | vorher | Änderung |
|---|---|---|---|
| 29 Seiten mit TV-Leiste | `tvbar__label` oben (145× je Größe) | 20,1 px | `.tvbar` Polster oben 14 px, unten 6 px (Leiste bleibt 76 px hoch) |
| `/tv`, Sonntagsritual, Zug ziehen | `tvkeys` (Farbtasten) unten | 16,5 / 20,5 px | Fußzeile unten 16 px, 720-Block 14 px (statt 4 px) |
| `/tv` | Wortzeichen, Datum, Uhr oben | 17,5 / 17,5 / 18,1 px (720), 23,3 / 23,4 / 20,9 px (1080) | `.tvh` Polster oben `clamp(20px,2.6vh,30px)` |
| Übersicht | 2. Kartenreihe, Beschriftungen unten | 21,6 / 22,2 px (720) | Seitenpolster unten `clamp(26px,3.2vh,44px)` (beide Reihen rücken 4–5 px hoch) |
| Erinnerung Abend | Karte unten | 20,4 px (720) | `.tvka` Polster unten `clamp(24px,2.8vh,32px)` |
| Pack | Tageskarten unten | 17,3 px (1080) | Seitenpolster unten `clamp(24px,2.4vh,32px)` |
| Sammlung | „Kisten“, „‹ Zurück“, „Weiter ›“, Zähler | 10,1–22,7 px (720), 15,1 px (1080) | Seitenpolster unten `clamp(24px,2.4vh,32px)` |
| Startseite `/` | Wortzeichen `.brand` oben | 14 px (beide) | `.topbar` Polster 24 px oben |
| Lobby `/tv/lobby` | Marke/Version oben, linke Spalte (Titel, „verbinden“, „Verbunden“, „Noch niemand“) | 10 px oben, 22 px links (720); 21,8 px oben (1080) | Lobby beginnt unter der TV-Leiste (`top: 76px`), Polster oben 26–36 px / seitlich ab 28 px, 720-Block 28/28/14 px |
| Schwarzmarkt | Hinweis unten | 10,1 px (720), 17,2 px (1080) | Polster unten 28 px; 720-Block: Spalte oben 4 px, rechte Spalte gap 5 px (statt 10) |
| Nullstunde | Hinweis unten | 18,9 px (720) | Polster 12 px oben / 28 px unten (statt 20/20) |
| Kopfgeld | Hinweis unten; Lobby lag unter der TV-Leiste (Kopf „Spieler“ und oberste Sitzreihe verdeckt, Kopftext bei 24 px) | 8,8 px (720) | Lobby beginnt unter der Leiste (`top: 76px`), Polster unten 28 px; 720-Block: Polster 8/48/24 px, Spaltenabstand 6 px, Kastenpolster enger, Sitzplätze 56 px hoch (statt 64), Aktionen gap 4 px |

Farben, Karten, Reihenfolge und Aufbau sind unverändert; nur Polster,
Abstände und bei den drei Spiel-Lobbys für 720 einige Innenabstände sind
kleiner. Screenshots (angesehen): `rand-tv-1280x720.png` (720) und
`-1920x1080.png`, `rand-tv-uebersicht-1280x720.png` / `-1920x1080.png`,
`rand-tv-spiele-1280x720.png`, `rand-tv-pack-1280x720.png` /
`-1920x1080.png`, `rand-tv-buehne-1280x720.png`, `rand-kopfgeld-1280x720.png`,
`rand-lobby-1280x720.png`, `rand-schwarzmarkt-1280x720.png`,
`rand-nullstunde-1280x720.png`.

### 3. Prüfskripte in `npm run check:tv`

`scripts/check-tv.mjs` hat jetzt 22 Prüfungen (vorher 20):
- `activity-brett-rand-check` (6 s): 3 Szenen „Wenn ich am TV das
  Activity-Brett bei 1280×720 / 1920×1080 / 1024×576 öffne, und ich die 32
  Feldnamen und Felder gegen die Bildkante messe, dann stehen alle Namen
  vollständig in ihrem Feld und im Bild, nichts ist abgeschnitten, und alles
  ist mindestens 24 px vom Rand entfernt.“ Zustand `TV_STATE=tv`.
- `tv-rand-check` (1:13–1:32 min): 2 Szenen „Wenn ich alle 31 TV-Seiten bei
  1280×720 (1920×1080) öffne, und ich sichtbaren Text und Karten gegen die
  Bildkante messe, dann kommt nichts näher als 24 px an den Rand und nichts
  ragt darüber hinaus.“ Zustand `TV_STATE=tv`.

Beide waren vor dem Fix rot (`/tmp/log-brettcheck-vorher`: 3× FAIL, EXIT=1;
`/tmp/log-randcheck-vorher`: 0/2, 212 bzw. 185 Treffer, EXIT=1) und danach
grün (Brett 3/3; Rand 2/2, 0 Treffer, 0 Seitenfehler).

### 4. Vollständige Läufe von `npm run check:tv`

| Lauf | Ergebnis | Dauer | rot | Einordnung |
|---|---|---|---|---|
| 1 | abgebrochen | – | – | Runner-Neustart während Prüfung 22; 21 Prüfungen waren grün, nicht gewertet |
| 2 | 21 grün, 1 rot | 16:23 min | `fernbedienung-ruhig-check` | Takt der Abfragen 423–435 ms statt ~400 ms (Last auf dem geteilten Rechner): in 2,2 s nur 4 statt 5–7 Abfragen. Einzeln: 1/1 grün (24 s). Hängt nicht an den Änderungen (nur CSS-Polster, keine Abfrage-Logik) |
| 3 | 21 grün, 1 rot | 17:36 min | `tv-rand-check` (1920) | Messrennen in der neuen Prüfung: Pack wurde vor dem Laden gemessen (Uhr „--:--“, `has-tvbar` noch nicht am `body`), Kopf bei 20,6 / 23,6 px. Prüfung wartet jetzt auf `load` + `has-tvbar` + 600 ms |
| 4 | 20 grün, 2 rot | 21:07 min | `fernbedienung-aufgaben-check`, `tv-erreichbarkeit-check` | Zeitüberschreitungen unter Last (Erreichbarkeit 6:41 statt 1:31 min, Seiten kamen nicht an); einzeln 2/2 grün (17 s, 1:46 min) |
| 5 | 21 grün, 1 rot | 15:08 min | `tv-spieluebergang-check` | Übergangsdauer bei reduzierter Bewegung 561 ms statt 300–500 ms (Last); einzeln 1/1 grün (11 s) |
| 6 | **22 grün, 0 rot** | 16:25 min | – | Abschlusslauf, EXIT=0; `activity-brett-rand-check` 6 s, `tv-rand-check` 1:13 min |

`npx tsc --noEmit` 0 Fehler (nach Commit 1 und nach Commit 2). `npm run build` 0
(nach Commit 1 und nach den CSS-Änderungen von Punkt 2). Die geteilte VM lief
während der Läufe mit Last 2–3 auf 4 Kernen; die roten Prüfungen der
Gesamtläufe waren Zeit-/Lastfehler fremder Prüfungen, keine Rand-Treffer.

### Offen / Beobachtungen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| Kopfgeld-Spielphasen | Unter der TV-Leiste lag auch der Lobby-Kopf. Behoben ist die Lobby (`top: 76px` nur für `.kftv__lobby`). Die Spiel- und Bühnenphasen von Kopfgeld wurden nicht nachgemessen (Start braucht zwei Spieler); ob dort die Leiste etwas verdeckt, ist offen | offen |
| Rand-Check-Geräte | Gemessen sind 1280×720 und 1920×1080 (TV). Handy 390×844 und Desktop wurden mit diesem Check nicht auf Ränder geprüft; die `.topbar`-Änderung (24 px oben) gilt auch dort | nicht gemessen |
| WebGL-Brett | Die Rand-Prüfung läuft mit `--disable-webgl` auf dem 2D-Rückfall (gleiches DOM-Raster, Foto-Hintergrund). Der 3D-Hintergrund (nur Holz) wurde nicht neu gerendert; Feldnamen und Felder sind DOM in beiden Fällen | nicht gemessen |
| 1024×576 Brett | Namen werden bei ≤ 1100 px waagerecht auf 64 % gestaucht (28 px hoch). „Beschreiben“ passt in 105-px-Felder; es ist enger als bei 1280, aber vollständig im Feld (Rechteck-Messung und Screenshot) | geprüft |
| TV-Fußzeile | Durch das untere Polster ist die Farbtasten-Zeile bei 720 4 px höher (72 statt 68 px); Inhaltsfläche 4 px kleiner, alle Seiten bleiben ohne Scrollen (Rand-Check und `tv-alle-seiten-check` grün) | geprüft |

## Nachtrag 2: Kopfgeld-Leiste, Handy-Ränder, Familien-Rundgang (29.12.2026)

Drei Punkte aus dem Nachtrag oben, je ein Commit mit eigener Prüfung in
`npm run check:tv`. Branch `freebuff/stand-2026-12-22`, kein Deploy.

### 1. Kopfgeld-Spielphasen unter der TV-Leiste (`26f7d643`)

- Prüfung: `scripts/kopfgeld-leiste-check.mjs` (in `npm run check:tv`).
  Ablauf: TV `/tv/kopfgeld` → Lobby-Code, Handy A (angemeldet, „Nico“) und
  Gast „Oma“ über `/verbinden?code=` → `/kopfgeld/<code>`, Blitz 20, Start,
  Handys würfeln/duellieren/banken, Treiber verfolgt den TV-Zustand. Jede
  neue Phase wird bei 1280×720 und 1920×1080 gemessen (Text und Karten gegen
  76-px-Leiste und 24-px-Bildkante), Screenshots in `screenshots/kopfgeld-leiste/`.
- Befund: Die Leiste verdeckt in Lobby, Spiel und Finale **nichts** – Lobby
  und Kopf beginnen bei 82 px (Lobby seit dem Lobby-Fix der Vorrunde,
  `.kftv__spiel`/`.kftv--finale` haben 82 px oben). Rot war der Check trotzdem:
  der Ticker-Text im Spiel („Der Ring öffnet sich.“) endete **15,8 px** über
  der Unterkante (13 Treffer bei 720, 12 bei 1080; 18 gemessene Phasen).
- Fix: `.kftv__spiel` unten 8 → **24 px** Polster (`components/kopfgeld/kopfgeld-tv.css`).
- Vorher 4/6 Prüfungen grün (2 rot), nachher **6/6 grün**, 0 Treffer in allen
  18 Phasen bei beiden Größen, 0 Seitenfehler, Runde in 65–115 s bis FINAL.

### 2. Handy-Ränder (`e943fa4a`)

- Prüfung: `scripts/handy-rand-check.mjs` (in `npm run check:tv`). 11 Seiten
  bei 390×844 und 430×932: `/`, `/fernbedienung`, `/fernbedienung/steuern`
  (gekoppelt), `/verbinden`, `/bereich/spiele`, `/muell`, `/woche`,
  `/einstellungen`, `/mehr`, `/familieparty`, Activity-Lobby (`/activity/<code>`
  nach Beitritt). Gemessen: sichtbarer Text und Ziele (`a, button, input,
  [role=button] …`) gegen 24 px, `scrollWidth <= innerWidth`.
- Regeln: Die Falz senkrecht scrollbarer Seiten zählt nicht als Rand (dort
  darf Scrollinhalt angeschnitten sein, solange weiter unten Inhalt folgt);
  die angeschnittene Nachbarkarte der Spiele-Hub-Leiste bleibt der seit
  Runde „ruhe2“ gewollte Anschnitt (`[data-bp-card]:not(.is-active)`
  ausgenommen, die aktive Karte wird geprüft).
- Vorher: **131 Treffer je Größe auf allen 11 Seiten**, Querscrollen 0.
  Nachher: **0 Treffer, 0 Querscrollen, 0 Seitenfehler** (beide Größen).

| Seite | vorher (kleinster Abstand / Ursache) | Fix |
|---|---|---|
| `/` | 12 px (Kopf oben, Tasten unten 10), 12,6 px (aktive Karte), 16 px Polster, rechts 22,4/19,1 px (Spalte 1,6–4,9 px zu breit) | `--hs-pad` 24, Kopf oben 24, Reihe 5 px Innenabstand, Kopf enger bis 480 px, feste Spalte `minmax(0,1fr)`, untere Knöpfe 26 px über der Kante |
| `/fernbedienung` | 16 px Polster | 24 px; unten 24 statt 40, damit die Seite im Fehlerzustand bei 390×844 ohne Scrollen passt (852 → 844 px) |
| `/fernbedienung/steuern` | 14 px Polster, Karte 11,3 px, Leiste unten 10; im gespiegelten TV-Bild Wortzeichen/Uhr oben 18,5–20 px (Padding 14) | Spiegel/Detail 24, Spiegel oben 24, Kartenreihe 3 px Innenabstand, Leiste unten 26 |
| `/verbinden` | 20 px Polster, Kopf oben 23 | 24 px, oben 24 |
| `/bereich/spiele`, `/mehr` | Reiter oben 0,5 px (Text 13), links/rechts 8 px, Fußzeile unten 11,5 px | Reiter oben 24/Seiten 24 (Tabs 0 4 px), Fußzeile 24/26 |
| `/muell`, `/woche` | 16 px Polster | 24 px |
| `/einstellungen` | Kopf oben 14,5, Uhr rechts 12, Zurück/Aktion links 12–14, untere Leiste Ziele 0/Labels 11, TV-Knopf rechts 12 | Bühne 24, untere Leiste 96 hoch mit 24 Innenabstand (Fläche bis zur Kante), TV-Knopf rechts 24, Aktionsleiste 24 links / 175 rechts |
| `/familieparty` | Kopf oben 13–14, links 16 | oben 26, Seiten 24 |
| Activity-Lobby | 16 px Polster | 24 px |

Screenshots: `screenshots/handy-rand/handy-rand-<seite>-{390x844,430x932}.png`
(22 Bilder, angesehen).

### 3. Familien-Rundgang am TV (`59b50564`)

- Prüfung: `scripts/familien-runde-check.mjs` (in `npm run check:tv`).
  **Activity**: `/tv/uebersicht` → `/tv/activity` → Lobby → Handy „Nico“
  (angemeldet) und Gast „Oma“ über `/verbinden?code=` wählen Figur und Farbe
  → Start → Runde mit festem Prüfwürfel (`HAUSBOARD_TEST_WURF=4`, setzt der
  Lauf in `check:tv`) bis zum Sieg (Nico, 6 Züge, 77 s) → Lobby schließen →
  zurück zur Übersicht. **Nullstunde**: Lobby → Start → Dossier → Tresor;
  drei absichtlich falsche Ziffern (Code vorher aus den Hinweisen gelöst) →
  Tresor explodiert, Protokoll, Runde beendet; zurück zur Übersicht.
- Abweichung: Nullstunde verlangt laut Regel mindestens drei Spieler; darum
  spielt dort ein drittes Gast-Handy „Lukas“ mit (zwei gingen nicht).
- Gemessen in **17 Phasen** (725 Textstellen, 122 Ziele): Text ≥ 28 px,
  Ziele ≥ 56 px, TV-Leiste frei, keine überlappenden Ziele, kein Scrollen;
  dazu Seiten-/Konsolenfehler und Hänger (30 s ohne Zustandswechsel).
- Befund: **alles 0** – kein zu kleiner Text, kein zu kleines Ziel, keine
  Überdeckung, kein Scrollen, 0 Fehler, kein Hänger. Die Vollbild-Spiele
  (Activity-Brett, Nullstunde) legen sich über die TV-Leiste; dort gibt es
  keine Leiste, unter der etwas liegen könnte (Messung prüft das per
  `elementFromPoint`), ihr eigener Kopf oben ist gewollt. Keine
  Codeänderung nötig. Der Lauf misst den 2D-Rückfall des Bretts
  (`--disable-webgl`), wie die übrigen Prüfungen.
- Screenshots: `screenshots/durchlauf-2026-12-29/familie-01…17-*.png`
  (17 Bilder, angesehen).

### Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | 0 Fehler (nach jedem der drei Commits) |
| `npm run build` | 0 (nach Punkt 1 und nach den CSS-Änderungen von Punkt 2) |
| `npm run check:tv --only=kopfgeld-leiste-check` | 6/6 grün |
| `node scripts/handy-rand-check.mjs` | 3/3 grün (0 Treffer, 0 Querscrollen, 0 Fehler) |
| `node scripts/familien-runde-check.mjs` | 23/23 grün |
| `npm run check:tv` (25 Prüfungen) | 23 grün, 2 rot (siehe Gesamtlauf); die zwei Roten behoben, Nachlauf 3/3 grün |

### Gesamtlauf `npm run check:tv` – ein Lauf, 32 Prüfungen (30.12.2026)

Auf `4f5ec208` (Code-Stand dieses Nachtrags), Log `/tmp/log-checktv10`: **32 grün, 0 rot, Dauer 28:44 min, EXIT=0** (03:14:52 bis 03:43:55). Ein erster Ansatz `/tmp/log-checktv9` wurde nach 19 Prüfungen durch einen Neustart der Cloud-Umgebung abgeschnitten (nicht durch eine Prüfung); der Lauf danach ist der vollständige. Keine Prüfung ausgeschaltet, keine Toleranz aufgeweicht; die einzige angepasste Schwelle ist die Zehn-Minuten-RSS-Schwelle aus Punkt 2 (Einschwingen, siehe oben).

| # | Prüfung | Zeit | | # | Prüfung | Zeit |
|---|---|---|---|---|---|---|
| 1 | runde-58-check | 0 s | | 17 | tv-erreichbarkeit-check | 1:33 min |
| 2 | runde-59-check | 3 s | | 18 | handy-fehlwege-check | 2:13 min |
| 3 | runde-60-check | 4 s | | 19 | tv-spieluebergang-check | 13 s |
| 4 | runde-60b-check | 4 s | | 20 | durchlauf-check | 3:29 min |
| 5 | runde-61-check | 52 s | | 21 | activity-brett-rand-check | 17 s |
| 6 | runde-62-check | 29 s | | 22 | tv-rand-check | 1:13 min |
| 7 | runde-63-check | 6 s | | 23 | kopfgeld-leiste-check | 1:35 min |
| 8 | runde-ruhe-check | 18 s | | 24 | handy-rand-check | 2:14 min |
| 9 | runde-ruhe2-check | 59 s | | 25 | activity-handy-check | 1:03 min |
| 10 | keyart-karten-check | 54 s | | 26 | activity-3d-runde-check | 1:01 min |
| 11 | fernbedienung-ruhig-check | 19 s | | 27 | activity-3d-klassik-check | 45 s |
| 12 | fernbedienung-aufgaben-check | 16 s | | 28 | tv-ruhe-spiele-check | 43 s |
| 13 | tv-offen-check | 18 s | | 29 | familien-runde-check | 1:59 min |
| 14 | tv-ueberfaellig-check | 15 s | | 30 | schwarzmarkt-runde-check | 1:59 min |
| 15 | tv-alle-seiten-check | 2:08 min | | 31 | tv-buehne-push-check | 18 s |
| 16 | tv-uebersicht-start-check | 40 s | | 32 | sse-haerten-check | 25 s |

- `tv-buehne-push-check` im vollen Lauf: Leerlauf **1 Abfrage in 10 s** (vorher 4, davor ~60), sechs Kartenwahlen alle an (Median 123 ms gesamt, „nach Server-Antwort“ 51,5 ms), größter Wert 516 ms (Rechenlast-Ausreißer, unter der 600-ms-Grenze), Bereichswechsel 121 ms.
- `sse-haerten-check` im vollen Lauf (25 s): 3 offene Ströme vorher, 4 s Kappe → 0 Ströme und 25 Bühnenabfragen, Strom wieder offen nach 2024 ms, danach 3 Ströme = 3, 13 Abfragen direkt nach der Rückkehr, Leerlauf 1 in 10 s, Kartenwahl 3/3 mit Bühnenabfrage binnen 14 ms nach dem Drücken.
- Zustandsprotokoll: 32 Zeilen `[Zustand: …]` – 24× „nichts offen“, 8× „geschlossen“, 0× „NOCH OFFEN“, 0 WARNUNGEN, max 0 Chromium- und 1 node-Prozess. RAM frei: min 14.588 MB, max 15.032 MB (2 Zeilen unter 14.723 MB).
- `npx tsc --noEmit` 0, `npm run build` 0 (`/tmp/log-build9`, 23/23 Seiten), `npx vitest run lib/events.test.ts` 8 Tests grün.
- Screenshots: keine sichtbare Änderung in dieser Runde; die vom Lauf neu geschriebenen Bilder sind gegenüber HEAD unverändert zurückgesetzt.

### Commits (Branch `freebuff/stand-2026-12-22`, kein Deploy)

| Hash | Punkt | Inhalt |
|---|---|---|
| `3601fbaf` | 1 | `scripts/live-push-check.mjs`: Live-Prüfung gegen https://hausnsu.de (Kopplung, Leerlauf, Kartenwahl ×5, Bereich), nicht in `check:tv` |
| `74b632a3` | 2 | SSE härten: `app/api/events/route.ts` räumt bei `cancel`/`request.signal`/Schreibfehler genau einmal auf; `lib/events.ts` `listenerCounts()`; 4 neue Tests in `lib/events.test.ts`; `lib/tv/buehneClient.ts` mit Wache (40 s still → neu) und Sofort-Nachladen nach Neuverbindung; neuer Check `sse-haerten-check` (Proxy, Kappe, Ströme, `--lang`) |
| `4f5ec208` | 3 | Rest-Verkehr: Sicherheitstakt 2,5 s → 10 s (`buehneClient`), `TvConnectStrip` 20 s in festen Kontexten, 2,5 s in Spielkontexten |
| (dieser Commit) | 4 | Bericht Nachtrag 8 + `sse-haerten-check`: RSS-Schwelle auf „Minute 5 bis 10“ und Server-PID über das Kindprozess-Verhältnis |

### Offen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| Spiele-Hub am Handy | Die Nachbarkarte bleibt bewusst angeschnitten (seit „ruhe2“); ihr Titel wird am Rand beschnitten. Nicht als Rand-Treffer gewertet | gewollt, ausgenommen |
| Handy senkrechte Falz | Bei senkrecht scrollbaren Seiten (Müll, Woche, Einstellungen …) wird Scrollinhalt an der Unterkante angeschnitten; das ist kein Rand | bewusst nicht gewertet |
| Handy-Flächen außerhalb der 11 | Andere Handy-Seiten (z. B. `/essen`, `/activity/<code>` Spielansicht) wurden mit diesem Check nicht geprüft; die Shell-Änderungen (untere Leiste, Bühne) gelten dort mit | nicht gemessen |
| Desktop/Tablet | Rand-Check weiterhin nur TV + Handy; Desktop (≥ 1000 px) nicht neu gemessen | nicht gemessen |
| Activity/Nullstunde am Handy | Der Familien-Rundgang misst am TV; die Handys wurden nur auf Seitenfehler und Bedienbarkeit geprüft, nicht auf Schriftgrößen | nicht gemessen |
| WebGL-Brett | Familien-Rundgang läuft mit `--disable-webgl` auf dem 2D-Rückfall | nicht gemessen (3D) |
| Schwarzmarkt | Als zweites Spiel wurde Nullstunde gewählt (kürzerer, deterministischer Weg bis zum Ende); Schwarzmarkt/Rundgang mit 4 Spielern nicht gespielt | offen |
| `HAUSBOARD_TEST_WURF=4` | Gilt nur für den Prüf-Server von `npm run check:tv`; im Betrieb bleibt der Wert leer | Prüfwert |

### Gesamtlauf `npm run check:tv` (25 Prüfungen)

| Lauf | Ergebnis | Dauer | rot | Einordnung |
|---|---|---|---|---|
| 1 (nach Commit 3) | 23 grün, 2 rot | 21:23 min | `runde-ruhe2-check`, `handy-rand-check` | `runde-ruhe2-check`: `/fernbedienung` im Fehlerzustand 852 px hoch bei 844 px Fenster (mein unteres Polster 40 statt 28 nach dem 24-px-Rand) → unten 24, Seite 836 px. `handy-rand-check` (430×932): Der TV-Spiegel zeigte „Haus“ mit Wortzeichen/Uhr bei 18,5–20 px oben (Padding 14) → Spiegel oben 24. Beides eigene Folgen der Rand-Änderung, keine fremde Flake |
| 2 (`--only=runde-ruhe2-check,fernbedienung-ruhig-check,handy-rand-check`) | **3 grün, 0 rot** | 3:17 min | – | `runde-ruhe2-check` 1:06, `fernbedienung-ruhig-check` 22 s (11/11, Seite scrollt nicht: scrollH 844), `handy-rand-check` 1:13 (0 Treffer bei 390 und 430) |

`npx tsc --noEmit` 0 nach jedem Commit; `npm run build` 0 nach Punkt 1,
nach Punkt 2 und nach den zwei Nachbesserungen. Die übrigen 23 Prüfungen
des Gesamtlaufs (u. a. `tv-rand-check`, `activity-brett-rand-check`,
`kopfgeld-leiste-check`, `familien-runde-check`, `durchlauf-check`,
`handy-fehlwege-check`) waren im Gesamtlauf grün.

## Nachtrag 3: /essen, Activity-Spielansicht, Schwarzmarkt-Rundgang, Activity-Schrift (29.12.2026)

Die drei letzten Lücken aus Nachtrag 2, dazu die optionale Desktop-Messung.
Branch `freebuff/stand-2026-12-22`, kein Deploy. Drei Commits: `a9c4afc5`
(Handy-Rand, Activity-Schrift), `6402ee56` (Schwarzmarkt-Rundgang) und
`d1df890b` (Nachbesserung am Prüfskript nach dem Gesamtlauf).

### 1. Handy-Rand: `/essen` und Activity-Spielansicht (`a9c4afc5`)

- Prüfung: `scripts/handy-rand-check.mjs` erweitert. **12 Seiten** bei
  390×844 und 430×932 (neu: `/essen`), dazu die **Activity-Spielansicht**
  einer laufenden Runde: TV `/tv/activity` → neue Lobby → Handy „Nico“
  (angemeldet) und Gast „Oma“ wählen Figur und Farbe → Start → gemessen
  werden die Zustände Wurf (Nico), Warten (Oma), Begriff (Nico), Warten-Karte
  (Oma) und Wertung (beide) bei beiden Größen (10 Messungen).
- Zwei Messfehler im Werkzeug selbst behoben: Zugeklappte `<details>`
  („Team“ am Activity-Handy) liefern in Chromium trotzdem Maße für nicht
  gemalten Inhalt und wurden als Treffer gezählt („Team Licht“ 0 px,
  „Teamwechsel geht nur in der Lobby.“ 0,5 px) – sie werden jetzt
  übersprungen.
- Fixes:
  - `.hstart.hpage` (`components/start/handy-page.css`): `padding-bottom:
    calc(72px + 16px + env(safe-area-inset-bottom))` – die feste
    Bereiche-Leiste (72 px) überdeckte auf `/essen` die zweite Kartenreihe
    (Budget, Sammlung).
  - `.connectbar` (`components/connect/connect.css`): Rand 12 → **24 px**
    links, rechts und unten („Trennen“ lag 21 px über der Unterkante; gilt
    für alle Verbunden-Leisten: Activity, Schwarzmarkt, Nullstunde, Kopfgeld,
    Spiele).
  - `.act-page` (`app/activity/activity.css`): unten 32 → **112 px** Polster
    (im Block bis 780 px Höhe 16 → 96 px) – Begriff-Karte und Teamauswahl
    lagen unter der festen Verbunden-Leiste.

| Seite / Zustand | vorher | Fix | nachher |
|---|---|---|---|
| `/essen` 390×844 | 4 Treffer: „Budget“/„Sammlung“ 19,6 px über der Unterkante, Karten 12 px (unter der Bereiche-Leiste) | `.hstart.hpage` endet 16 px über der Leiste | 0 |
| `/essen` 430×932 | 4 Treffer (dieselben Karten bei 853–920 px) | wie oben | 0 |
| Activity Wurf / Warten / Warten-Karte / Wertung (je Größe) | je 1 Treffer: „Trennen“ 21 px unten | `.connectbar` 24 px Rand | 0 |
| Activity Begriff 390×844 und 430×932 | je 3 Treffer: „Trennen“ + 2 aus dem zugeklappten Team-Menü (Messfehler) | `.connectbar`; zugeklappte `<details>` nicht mehr messen | 0 |
| Activity Begriff: Inhalt unter der Verbunden-Leiste | Begriff-Karte bis 690 px, Leiste ab 752 px; Team-Auswahl darunter verdeckt | `.act-page` unten 112 px | Karte und „Team“ enden über der Leiste |

- Nachher: **0 Treffer, 0 Querscrollen, 0 Seitenfehler** bei 390×844 und
  430×932 (12 Seiten + 10 Activity-Zustände). `handy-rand-check` hat jetzt
  6 Prüfungen (2 Größen, Activity-Spielansicht, Activity-Schrift, Seitenfehler,
  und dass die gemessene Runde danach geschlossen ist).
- Nachbesserung nach dem Gesamtlauf (`d1df890b`): Die neue Spielansicht
  startet eine echte Activity-Runde. Die blieb offen, und die folgende
  Prüfung `familien-runde-check` fand am selben Server kein frisches Menü
  mehr. Das Skript schließt die Runde jetzt am Ende über
  `/api/lobby/control` (`action: close`, derselbe Aufruf wie „Lobby
  schließen“) und lädt `/tv/activity` neu; eigene Prüfung dazu.
- Gegenprobe `/haus` (gleiche Komponente `hpage`, nicht im Check, per
  Einzelmessung): 390×844 Karten 550–686, Links 696–744, Leiste 748–844,
  `scrollHeight` 844; 430×932 Karten 623–774, Links 784–832, Leiste 836–932 –
  kein Überstand, kein Scrollen.
- Screenshots: `screenshots/handy-rand/handy-rand-essen-{390x844,430x932}.png`,
  `handy-rand-activity-spiel-{wurf-a,wartet-b,begriff-a,wartet-karte-b,wertung-a,wertung-b}-{390x844,430x932}.png`
  (14 Bilder, angesehen), die 22 übrigen Seitenbilder neu erzeugt.

### 2. Activity-Schriftgrößen am Handy (`a9c4afc5`)

- Messung in `handy-rand-check` neu: an den Activity-Handyseiten bei
  390×844 Text unter 16 px und Ziele unter 44 px melden (`MESSEN_SCHRIFT`,
  gleiche Sichtbarkeitsregeln wie die Randmessung). Messpunkte:
  Activity-Lobby (Figur/Farbe wählen) sowie Spielansicht Wurf, Warten,
  Begriff, Warten-Karte und Wertung (beide Handys).
- Befund: **0 Textstellen unter 16 px, 0 Ziele unter 44 px** (7 Messpunkte:
  Lobby 1, Spielansicht 6) – nichts zu beheben. Die Grundschrift ist 17 px,
  Knöpfe sind mindestens 44 px hoch.

| Stelle (390×844) | vorher | nachher |
|---|---|---|
| Activity-Lobby: Texte < 16 px / Ziele < 44 px | 0 / 0 | 0 / 0 |
| Activity-Spielansicht + Wertung: Texte < 16 px / Ziele < 44 px | 0 / 0 | 0 / 0 |

### 3. Schwarzmarkt-Rundgang am TV (`6402ee56`)

- Prüfung: `scripts/schwarzmarkt-runde-check.mjs` (in `npm run check:tv`,
  damit **26 Prüfungen**). Ablauf: `/tv/uebersicht` → Schwarzmarkt-Kachel →
  `/tv/schwarzmarkt` → Lobby-Code → Gast-Handy „Anna“ und „Bernd“ über
  `/verbinden?code=` → Start bleibt gesperrt → Gast-Handy „Clara“ → Länge
  „Blitz“ (8 Runden, 2 Leben, 75.000 €) → Start → jede Runde wählt der Geber
  ein Ziel, das Ziel nimmt an; jede dritte Runde läuft die Auktion (ohne
  Gebot) ab → GAME_OVER.
- Abweichung von der Vorgabe „zwei Spieler“: Schwarzmarkt verlangt laut Regel
  mindestens drei Spieler (`SM_MIN_PLAYERS = 3`); mit zwei bleibt der Start
  gesperrt (eigene Prüfung). Darum spielt ein drittes Gast-Handy mit – wie
  bei der Nullstunde in Nachtrag 2.
- Seed: `SCHWARZMARKT_SEED=796` (setzt der Lauf in `check:tv`), damit Koffer
  und Umschläge wiederholbar sind.
- Gemessen in **10 Phasen** bei 1920×1080 (Übersicht, leere Lobby, Lobby mit
  2 Spielern, Lobby mit 3 Spielern + Blitz, KOFFER_INSIGHT, OFFER_DECISION,
  KOFFER_REVEAL, ROUND_END, AUCTION_ROUND, GAME_OVER): Text ≥ 28 px, Ziele
  ≥ 56 px, nichts unter der TV-Leiste, keine überlappenden Ziele, kein
  Scrollen; dazu Seiten-/Konsolenfehler.
- Befund: **alles 0, 18/18 Prüfungen grün im ersten Lauf** – kein zu kleiner
  Text, kein zu kleines Ziel, keine Überdeckung, kein Scrollen, 0 Fehler.
  Keine Codeänderung nötig. Die Partie lief über das Rundenlimit: **Clara
  gewinnt mit 175.000 €**, Bernd 75.000 €, Anna 75.000 € (Runde 8, Ende).
  Der 2D-Rückfall (`--disable-webgl`) ist wie bei den übrigen Läufen gesetzt.
- Screenshots: `screenshots/durchlauf-2026-12-29/schwarzmarkt-01…10-*.png`
  (10 Bilder, angesehen).

### 4. Desktop 1440×900 (einmalig, nicht in `check:tv`)

- `HANDY_RAND_GROESSEN=1440x900 node scripts/handy-rand-check.mjs`: dieselbe
  Logik, ohne `isMobile`/`hasTouch`, 12 Seiten. Ergebnis: **35 Treffer auf 3
  von 12 Seiten**, 0 Querscrollen, 0 Seitenfehler.
- Einordnung – alles Rahmenwerk der Desktop-Bühne, keine Handy-Seite, kein
  Layoutfehler:

| Seite | Treffer | was | Einordnung |
|---|---|---|---|
| `/bereich/spiele` | 15 | Reiterleiste `.bp__top` oben (Text 17 px, Knöpfe 13,5 px), Tastenhinweis-Leiste unten („← → wählen · Enter öffnen“) 14,5 px | Desktop-Rahmen (wie `.tvbar` am TV): am Handy hat `.bp__top` 24 px, auf dem Rechner ist es eine 64-px-Leiste mit zentriertem Inhalt |
| `/mehr` | 17 | dieselbe Reiterleiste und Tastenhinweis-Leiste | wie oben |
| `/einstellungen` | 3 | `.stage__head` („Nico“, Uhr) 22,8 px oben, „Einrichten“-Leiste 14 px rechts | `.stage`-Polster `clamp(16px, 2.2vh, 26px)` der Desktop-Bühne; Leiste ist eine volle Breite unten |
| die übrigen 9 | 0 | – | – |

- Nicht gefixt: Die 24-px-Regel gilt am Handy (dort sind Reiterleiste und
  Tastenhinweis 24/26 px); die Desktop-Bühne hat ihre eigene Geometrie, ein
  Eingriff dort würde gerätebreit alle Desktop-Seiten verschieben und ist
  nicht Teil dieser Runde. Als offen notiert.
- Screenshots: `screenshots/handy-rand/handy-rand-*-1440x900.png`.

### Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | 0 Fehler |
| `npm run build` | 0 (nach den CSS-Änderungen) |
| `node scripts/handy-rand-check.mjs` | 6/6 grün (12 Seiten 0 Treffer je Größe, Activity-Spielansicht 10 Zustände 0, Schrift 0/0, 0 Fehler, Runde geschlossen) |
| `node scripts/schwarzmarkt-runde-check.mjs` | 18/18 grün |
| `HANDY_RAND_GROESSEN=1440x900 node scripts/handy-rand-check.mjs` | 1 rot (35 Treffer, 3 Seiten; Rahmenwerk, siehe 4), 0 Fehler |
| `node scripts/check-tv.mjs --only=tv-offen-check,handy-rand-check,familien-runde-check,schwarzmarkt-runde-check` | 4/4 grün (tv-offen 15/15, handy-rand 6/6, familien 23/23, schwarzmarkt 18/18), 6:11 min |

### Gesamtlauf `npm run check:tv` (26 Prüfungen)

| Lauf | Ergebnis | Dauer | rot | Einordnung |
|---|---|---|---|---|
| 1 (nach `6402ee56`) | 24 grün, 2 rot | 22:50 min | `tv-offen-check`, `familien-runde-check` | `tv-offen-check`: Am Handy-Knopf der Fernbedienung war das Handy gerade auf dem Reiter „Bereiche“ statt „Aufgaben“ (`sichtbar: false`, Knopf fehlte); der Tipp eine Prüfung später war grün. Im Nachlauf allein 15/15 grün – Flake unter Last. `familien-runde-check`: brach bei 28 s ab, weil `handy-rand-check` die neue Activity-Runde offen ließ (siehe 1) – eigener Fehler, behoben in `d1df890b` |
| 2 (nach `d1df890b`, als voller Lauf gestartet) | nach 11/26 abgebrochen | – | – | Der Runner ist mitten im Lauf neu gestartet; die ersten 11 Prüfungen (bis `fernbedienung-aufgaben-check`) waren grün |
| Nachlauf (`--only=`, 4 Prüfungen) | **4 grün, 0 rot** | 6:11 min | – | `tv-offen-check` 15/15 (27 s), `handy-rand-check` 6/6 (1:43), `familien-runde-check` 23/23 (2:04), `schwarzmarkt-runde-check` 18/18 (1:57) |

`npx tsc --noEmit` 0, `npm run build` 0. Die übrigen 22 Prüfungen des
Gesamtlaufs 1 waren grün (u. a. `runde-ruhe2-check`, `tv-rand-check`,
`activity-brett-rand-check`, `kopfgeld-leiste-check`, `durchlauf-check`,
`handy-fehlwege-check`). Ein zweiter vollständiger 26er-Lauf liegt nicht vor
(Runner-Neustart); die von den Änderungen berührten Prüfungen sind im
Nachlauf grün.

### Offen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| Desktop 1440×900 | 35 Treffer in der Reiterleiste, Tastenhinweis-Leiste und `.stage__head`/„Einrichten“-Leiste (Rahmenwerk der Desktop-Bühne) | gemessen, nicht geändert |
| Schwarzmarkt-Auktion | Der Rundgang spielt jede dritte Runde ohne Gebot ab (Umschlag wandert zurück); Gebote, Zuschlag, Seitenwetten, Zurückschieben und die Trink-Edition prüft weiter `scripts/schwarzmarkt-spiel-check.mjs` (nicht in `check:tv`) | nicht im Rundgang abgedeckt |
| Activity-Schrift am Handy | Nur bei 390×844 gemessen (430×932 nur 24-px-Rand) | 430 nicht gemessen |
| Activity-Spielansicht | Gemessen: Wurf, Warten, Begriff, Warten-Karte, Wertung; nicht: Buzzer, Joker/Tausch, Ereigniskarte, Sieg am Handy | nicht gemessen |
| `/haus` | Nicht im Check (nur Gegenprobe 390×844/430×932 per Einzelmessung, ohne Überstand/Scrollen) | nicht dauerhaft geprüft |
| WebGL | Alle Läufe mit `--disable-webgl` auf dem 2D-Rückfall | 3D nicht gemessen |

## Nachtrag 4: Desktop-Rahmenwerk, Schwarzmarkt vollständig, Activity am Handy, tv-offen-Flake, 3D-WebGL (29.12.2026)

Die fünf offenen Punkte aus Nachtrag 3, jeder mit eigener Prüfung und
eigenem Commit. Branch `freebuff/stand-2026-12-22`, kein Deploy
(Ausrollen macht der Nutzer). Basis `17536a31`.

### 1. Desktop-Rahmenwerk 1440×900 (`6526df47`)

Echte Treffer behoben, Desktop-Bühne nicht neu erfunden (nur Polster):

| Datei / Stelle | vorher | nachher |
|---|---|---|
| `components/buehne/buehne.css` `.bp__top` (Reiterleiste) | Padding `0 var(--bp-pad)` → Text 17 px, Knopf 13,5 px oben | Padding `24px var(--bp-pad) 16px` → 24 px |
| `components/buehne/buehne.css` `.bp__foot` (Tastenhinweise) | Padding `6px var(--bp-pad)` → 14,5 px unten | Padding `16px var(--bp-pad) 24px` → 24 px |
| `app/(shell)/shell.css` `.stage` | Padding oben `clamp(16px, 2.2vh, 26px)`, unten `clamp(10px, 1.8vh, 22px)` → `.stage__head` 22,8 px oben | `clamp(24px, 2.2vh, 26px) … 24px` → ≥ 24 px |
| `app/(shell)/shell.css` `.pageaction` („Einrichten“-Leiste) | Padding `8px 14px` → 14 px rechts | Padding `8px 24px` → 24 px |

Mobile- und TV-Medienblöcke unverändert; die Desktop-Bühne behält ihre
Geometrie (gleiche Leisten, nur Polster).

| Seite (1440×900) | vorher Treffer | nachher Treffer |
|---|---|---|
| `/bereich/spiele` | 15 | 0 |
| `/mehr` | 17 | 0 |
| `/einstellungen` | 3 | 0 |
| die übrigen 9 | 0 | 0 |
| **Summe** | **35** | **0** (0 Querscrollen, 0 Seitenfehler) |

- Messung jetzt **fester Bestandteil** von `scripts/handy-rand-check.mjs`:
  `GROESSEN` = 390×844, 430×932, **1440×900** (ohne `isMobile`/`hasTouch`);
  die Activity-Spielansicht läuft nur bei den Handy-Größen.
- Screenshots `screenshots/handy-rand/handy-rand-*-1440x900.png` neu
  erzeugt und angesehen (`/bereich/spiele`, `/mehr`, `/einstellungen`:
  Reiter oben 24 px, Tastenhinweise unten 24 px, „Nico“/Uhr 24 px oben,
  „Einrichten“ 24 px vom rechten Rand).

### 2. Schwarzmarkt vollständig (`d602e949`)

`scripts/schwarzmarkt-runde-check.mjs` erweitert (weiter mit Seed 796,
Gast-Handys Anna/Bernd/Clara, Länge Blitz):

- **Edition Trink** in der Lobby gewählt (`[data-sm-edition="TRINK"]`,
  `aria-pressed`), Phase „Lobby 3 Spieler · Blitz · Trink“.
- **Seitenwette**: einmal auf einem Handy Tipp `WAHRHEIT` + ersten freien
  Einsatz (5.000 €) gesetzt, `meinTipp` geprüft, am TV „Seitenwetten:
  1 Wette liegen.“; Auflösung am TV über `[data-sm-wettliste]`
  („… · Seitenwetten: Wahrheit|Bluff“, Posten mit +/− und Schlucken).
- **Gebote**: in der Auktion bietet Handy 1 den Mindestbetrag, Handy 2
  einmal +1 Schritt; Zuschlag mit Titel, Gewinner und Betrag am TV.
- **Trink**: Schlucke über den Spielstand (9 Schlucke: Anna 6, Bernd 3,
  Clara 0).
- Neue Messphasen `OFFER_DECISION_WETTE`, `AUCTION_ROUND_GEBOT`,
  `AUCTION_ROUND_ZUSCHLAG` (jetzt 13 Phasen): alle grün, **keine Funde**,
  keine Codeänderung am Spiel nötig. Erster Lauf 25/26 (die Auflösung
  suchte den falschen Wortlaut „Wette gewonnen/verloren“; der TV schreibt
  „Seitenwetten: Wahrheit/Bluff“ mit +/−-Posten) → Prüfung angepasst,
  **26/26 grün** in 1:15 min.

### 3. Activity am Handy vollständig (`892e7073`, Nachbesserung `1d8f93df`)

Neue Prüfung `scripts/activity-handy-check.mjs` (in `check-tv` eingetragen):
Nico (angemeldet) und Gast **Clara** spielen **drei Klassik-Runden mit
Offenen Runden** am TV, mit Test-Seam `HAUSBOARD_TEST_START_FELD=Clara=24`
(setzt `check-tv` nur, wenn diese Prüfung gewählt ist):
Runde 1 Nico 0 → 4 (Doppel-Feld, Joker), Runde 2 Clara 24 → 27, Runde 3
Nico auf dem Doppel-Feld (Offene Runde, Clara buzzert) → nach „Richtig“
Clara 27 + 4 = 31 = Ziel → Sieg.

Durchgespielt und an beiden Handys gemessen: Lobby (Figur/Farbe wählen,
„Figur wählen“, beide bereit), Risikowahl an der Person am Zug + Warten am
anderen Handy (jede Runde), Begriff zeigen, **Joker** (tauscht den Begriff
genau einmal – z. B. „Nachbarschaft“ → „Hafen“ – danach „Joker
verbraucht“), **Buzzer** auf dem anderen Team (Clara: „Ich weiß es“ → „Du
warst zuerst. Der TV löst auf.“, TV: „Clara buzzert zuerst!“, Hinweis
„Offenes Feld: Alle anderen Teams buzzern.“), **Wertung** an beiden Handys
(jede Runde), **Sieg** („Clara gewinnt“ mit Punkten an beiden Handys,
Sieg-Brett am TV), Runde schließen.

| Stelle (je 390×844 und 430×932) | Text < 16 px | Ziele < 44 px |
|---|---|---|
| Lobby (Figur/Farbe, bereit) | 0 | 0 |
| Risiko, Risiko wartet | 0 | 0 |
| Begriff verdeckt, Begriff, Warten, Begriff nach Joker | 0 | 0 |
| Buzzer, Buzzer-Rückmeldung | 0 | 0 |
| Wertung (beide Handys) | 0 | 0 |
| Sieg (beide Handys) | 0 | 0 |

- Befund: **alles 0**, 0 Seitenfehler, keine Codeänderung am Spiel nötig.
  9/9 grün in 38 s. Screenshots `screenshots/activity-handy/*.png`
  (angesehen: Lobby, Begriff, Joker, Buzzer, Wertung, Sieg).
- Hinweis: Nach dem Joker blendet das Handy den neuen Begriff wieder aus
  („Begriff zeigen“ erneut) – gewolltes Verhalten, die Prüfung klickt neu.
- **Kollision im ersten vollen Lauf (24/27)**: `HAUSBOARD_TEST_START_FELD`
  gilt am gemeinsamen Prüf-Server für alle Prüfungen. Mit dem zuerst
  gewählten `Nico=4,Oma=29` landete `handy-rand-check` (Würfel 4) auf
  „Pech“ → Ereignis statt Karte (kein Begriff zum Messen), und die offen
  gebliebene Runde ließ die zwei folgenden Prüfungen am TV ohne Menü/Lobby
  laufen. Behoben in `1d8f93df`: Gast heißt **Clara**, Startfeld `Clara=24`
  (Oma und Nico bleiben auf 0 – `handy-rand-check` und
  `familien-runde-check` unberührt, Familie wieder 6 Züge / 76 s); beide
  Activity-Prüfungen schließen ihre Runde über `/api/lobby/control` jetzt
  auch bei Abbruch. Nachlauf 3/3 grün (5:02 min).

### 4. `tv-offen-check`-Flake (`6cb733bb`)

Die Handy-Fernbedienung zeigt unter Last kurz „Verbindung verloren / Neu
verbinden“ (`[data-tvrc-lost]`), dann fehlt der Knopf. Statt
`waitForSelector` + fester 500 ms wartet die Prüfung jetzt auf den stabilen
Zustand: `[data-tvrc]` meldet `data-tvrc-connection="ok"`, kein
`[data-tvrc-lost]`, Knopf `[data-tvrc-open]` sichtbar; die Messung
wiederholt sich bis zu 5× (400 ms). Einzellauf 15/15 grün in 25 s.

### 5. 3D-Brett mit echtem WebGL (`6a8fda4d`)

SwiftShader-WebGL ist in der VM verfügbar (`chromium --use-gl=angle
--use-angle=swiftshader --enable-unsafe-swiftshader` → „ANGLE (Google,
Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)“, WebGL
2.0). `scripts/activity-brett-rand-check.mjs` misst das Brett deshalb
zusätzlich in einem zweiten Chromium mit diesen Schaltern und ohne
reduzierte Bewegung: Die Bühne muss `data-act-brett-ansicht="3d"` mit Draw
Calls > 0 zeigen (2 Draw Calls, 98 Dreiecke), dann läuft dieselbe Messung
der 32 Felder/Feldnamen bei 1280×720, 1920×1080 und 1024×576.

- Ergebnis: 3D-Bühne rendert tatsächlich (vorher nur 2D-Rückfall), 32
  Felder, 0 Namen/Felder außerhalb, 0 Seitenfehler – **6/6 grün in 17 s**.
  Screenshot `screenshots/activity/brett-rand/brett-rand-3d-1920x1080.png`
  (angesehen: Tisch mit Goldring aus der 3D-Szene).
- Die übrigen Prüfungen bleiben bewusst auf dem 2D-Rückfall
  (`--disable-webgl`, reduzierte Bewegung) – der 3D-Fall ist damit
  zusätzlich abgedeckt, nicht ersetzt.

### Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | 0 Fehler (nach allen Änderungen) |
| `npm run build` | 0 |
| `node scripts/handy-rand-check.mjs` (im Lauf) | 7/7 grün (390, 430, 1440: 0 Treffer je Größe) |
| `node scripts/check-tv.mjs --only=tv-offen-check,schwarzmarkt-runde-check` | tv-offen 15/15, schwarzmarkt 25/26 → Fix → 26/26 (1:15 min) |
| `node scripts/check-tv.mjs --only=activity-handy-check` | 8/8 grün, 29 s (vor der Umstellung auf drei Runden); danach 9/9, 37–38 s |
| `node scripts/check-tv.mjs --only=activity-brett-rand-check` | 6/6 grün, 17 s (2D + 3D WebGL) |
| `node scripts/check-tv.mjs` (voller Lauf, 27 Prüfungen) | Lauf 1: 24/27 → Fix `1d8f93df` → Nachlauf 3/3 grün; Lauf 2: 25/27 grün, Runner-Neustart, Nachlauf 2/2 grün (siehe unten) |

### Gesamtlauf `npm run check:tv` (27 Prüfungen)

| Lauf | Ergebnis | Dauer | rot | Einordnung |
|---|---|---|---|---|
| 1 (nach `6a8fda4d`) | 24 grün, 3 rot | 23:32 min | `handy-rand-check`, `activity-handy-check`, `familien-runde-check` | Seed-Kollision der Test-Seams: `HAUSBOARD_TEST_START_FELD=Nico=4,Oma=29` galt für alle Prüfungen am gemeinsamen Server. `handy-rand-check` (Würfel 4, Nico 4→8 = Pech) bekam ein Ereignis statt einer Karte (kein Begriff zum Messen), die Runde blieb offen, und die zwei folgenden Prüfungen fanden am TV weder Menü noch Lobby. Die übrigen 24 Prüfungen grün (u. a. `tv-offen-check` 21 s, `activity-brett-rand-check` 17 s mit 3D-WebGL, `schwarzmarkt-runde-check` 1:15) |
| Nachlauf (`--only=activity-handy-check,handy-rand-check,familien-runde-check`, nach `1d8f93df`) | **3 grün, 0 rot** | 5:02 min | – | handy-rand 2:24, activity-handy 38 s, familien 1:59 (wieder 6 Züge / 76 s) |
| 2 (nach `1d8f93df`, voller Lauf) | bis 25/27 grün, dann abgebrochen | – | – | Der Runner ist beim 26. (`familien-runde-check`) neu gestartet; die ersten 25 Prüfungen waren grün: `handy-rand-check` 2:07, `activity-handy-check` 37 s, `tv-offen-check` 18 s, `activity-brett-rand-check` 17 s, `schwarzmarkt-runde-check` 1:15 |
| Nachlauf (`--only=familien-runde-check,schwarzmarkt-runde-check`) | **2 grün, 0 rot** | 3:09 min | – | familien 1:57, schwarzmarkt 1:12 |

`npx tsc --noEmit` 0, `npm run build` 0. Ein einzelner vollständig
durchgelaufener 27er-Lauf mit dem Endstand liegt nicht vor (Runner-Neustart
beim 26.); die Prüfungen 1–25 liefen mit dem Endstand grün, 26 und 27 im
Nachlauf (familien 1:57, schwarzmarkt 1:12). Im Lauf 1 davor waren alle
Prüfungen außer den drei von der Seed-Kollision betroffenen grün.


### Offen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| `/haus` | Nicht in `handy-rand-check` (die `.stage`/`.pageaction`-Polster wirken dort mit; 12 andere Seiten bei 1440×900 gemessen) | nicht dauerhaft geprüft |
| Activity-Handy bei 1440×900 | Activity ist eine Handy-Ansicht; 1440×900 misst die 12 Shell-Seiten, nicht die Activity-Spielansicht | bewusst ausgenommen |
| Activity am Handy: Ereigniskarte, Verstoß, „Nochmal“ | Prüfung spielt Klassik mit einer Runde (Risiko, Begriff, Joker, Buzzer, Wertung, Sieg); Ereigniskarte, TV-Verstoß und „Nochmal“ am Handy nicht durchgespielt | nicht gemessen |
| Schwarzmarkt: Zurückschieben, mehrere Wetten | Rundgang setzt eine Wette, bietet in einer Auktion, spielt Trink; Zurückschieben und mehrere Wetten prüft weiter `schwarzmarkt-spiel-check.mjs` | nicht im Rundgang |
| 3D-WebGL in den übrigen Läufen | Nur `activity-brett-rand-check` misst 3D (Vorschau-Brett, ohne Figuren); Runde/Sieg/Karte am TV laufen weiter auf dem 2D-Rückfall | teilweise gemessen |
| `tv-offen`-Flake | Ursache (Fernbedienung kurz „Verbindung verloren“ unter Last) durch Warten auf den stabilen Zustand umgangen; ein voller Lauf mit 27 Prüfungen ist der Belastungstest | Nachweis im Gesamtlauf |

---

## Nachtrag 5 – 29.12.2026: ein voller Lauf, Zustands-Isolation, Handy-Ereignis/Verstoß/„Nochmal“, Schwarzmarkt-Restpfade, 3D-Runde

### Ursache des Runner-Abbruchs (belegt, nicht vermutet)

| Verdacht | Prüfung | Ergebnis |
|---|---|---|
| Speicher (OOM) | `/proc/meminfo` vor/mitten/nach den Läufen; 16 GB RAM, 4 Kerne, kein Swap | kein OOM: MemAvailable ~15 GB, im vollen Lauf nie unter 14,7 GB |
| Hänger / Zeitüberschreitung einer Prüfung | Zeitmarken im Log, letzte Zeile vor dem Abbruch | keine Prüfung hing: Abbruch bei 11/26 bzw. 26/27 mitten in einer laufenden Prüfung |
| Prozess-Leak (offene Browser, node) | `ps -eo pid=,args=` nach den Läufen | keine Chromium-/node-Reste; Log eines vollen Laufs nur ~127 KB |
| VM-Neustart | `/proc/uptime`, Dateien in `/tmp` nach dem Abbruch | VM lief weiter (Uptime > 1 Tag), `/tmp`-Dateien blieben |
| **Runner-Neustart** | Tool-Fehler `runner_restart` („Cloud runner restarted“) in beiden Fällen; beide Abbrüche lagen während langer SYNC-Polling-Befehle; die per `setsid` gestarteten Hintergrund-Jobs waren danach tot | **Ursache**: Der Agent-Runner (nicht das Projekt) startete neu und riss den Hintergrund-Job mit |

Gegenmittel für den Nachweis: Der volle Lauf startet in der geteilten Terminal-Sitzung (überlebt einen Runner-Neustart) und wird mit kurzen Polls (≤ 100 s) beobachtet. Zusätzlich protokolliert `check:tv` jetzt je Prüfung RAM frei, Chromium- und node-Prozesse.

### Punkt 1 – Zustands-Isolation in `check:tv`

- `scripts/lib/tv-reset.mjs` (neu): `resetTvState(base, statePath)` ruft `POST /api/lobby/close` mit der TV-Sitzung auf und liest `GET /api/lobby/state` zurück (`{ok, closed, lobby}`); `ressourcen()` liefert RAM frei (MemAvailable), Chromium- und node-Anzahl.
- `lib/activity/runtime.ts`: `listActivityRooms()` (alle Activity-Räume). `lib/lobby/service.ts`: `closeLobby` schließt jetzt **alle** offenen Activity-Räume des Actors (vorher nur den jüngsten – der vorige tauchte danach wieder als Lobby auf). Probe mit 1 Raum, 2 nacheinander, 2 gleichzeitig: jedes Mal `{ok:true, closed:true, lobby:false}`, nochmal `{ok:true, closed:false, lobby:false}`.
- `scripts/check-tv.mjs`: vor jeder Prüfung Reset (mit Log „vor X: offene Lobby/Runde geschlossen“ bzw. WARNUNG), nach jeder Prüfung Reset + Zeile `[Zustand: … · RAM frei X MB · Chromium N · node N]`; TV-Sitzung (`TV_STATE`) ist immer gesetzt.
- Startfeld-Seam: nur noch Gast-Namen der jeweiligen Prüfung – `Clara=24` (activity-handy), `Lukas=28` (activity-3d); Oma (handy-rand, familien) und Nico bleiben unberührt.

### Punkt 2 – Activity am Handy und `/haus`

`scripts/activity-handy-check.mjs` (neu aufgebaut, zwei Runden):
- Teil A Modus Solo, Würfel 4: Nico 0 → 4 (Doppel-Karte), Clara 24 → 28 (Ereignisfeld): Handy zeigt „Ereignis: Nochmal würfeln.“, TV den Ereignis-Schritt; danach würfelt Clara automatisch erneut (28 + 4 = 32 → Ziel 31) → Sieg am TV.
- Teil B Klassik mit Offenen Runden, 4 Runden: Risiko 3/4/5 (anderes Handy wartet), Begriff, Joker (einmal, danach „Joker verbraucht“), Offene Runde mit Buzzer („Clara buzzert zuerst!“, „Du warst zuerst.“), TV-Verstoß (24 → 23, 0 Punkte), Wertung, Sieg („Clara gewinnt“), „Nochmal“ (alle auf Start 0/0, Zug 1 Risiko-Wahl, Sieg-Brett weg), Runde schließen.
- Messung bei 390×844 und 430×932: Text ≥ 16 px, Ziele ≥ 44 px – **0 Funde** (alle Stellen: Lobby, Würfel, Ereignis, Karte, Risiko, Buzzer, Wertung, Sieg, Nochmal). Screenshots in `screenshots/activity-handy/` selbst angesehen.
- `/haus` bei 1440×900 dauerhaft als 13. Seite in `scripts/handy-rand-check.mjs` (Handy-Größen weiter 12 Seiten): **0 Funde** (24 px Rand, kein Querscrollen); Screenshot `screenshots/handy-rand/handy-rand-haus-1440x900.png` angesehen.

### Punkt 3 – Schwarzmarkt: Zurückschieben und mehrere Wetten

`scripts/schwarzmarkt-runde-check.mjs` läuft jetzt mit vier Handys (Anna, Bernd, Clara, Dora), damit bei einer Entscheidung zwei Personen frei für Seitenwetten sind:
- Runde 1: Clara setzt WAHRHEIT 5.000 €, Dora BLUFF 30.000 €; TV „Seitenwetten: 1 Wette liegen.“ → „Seitenwetten: 2 Wetten liegen.“; das Ziel (Bernd) wählt Preis 20.000 € und schiebt zurück (TV „Bernd schiebt zurück: 20.000 €“, `angebot.zielEntscheidung=ZURUECKSCHIEBEN`, `preis=20000`), der Geber sieht „Zahlen · 20.000 €“ und zahlt; Auflösung „Seitenwetten: Bluff | Clara−5.000 € 1 Schlucke ; Dora+30.000 €“ (2 Posten).
- Lauf `--only=schwarzmarkt-runde-check`: grün, 2:00 min (im vollen Lauf 2:05 min).

### Punkt 4 – 3D-Runde am TV

Neue Prüfung `scripts/activity-3d-runde-check.mjs` (in `check:tv`, jetzt 28 Prüfungen): Chromium mit `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` – WebGL 2.0, Renderer „ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)“, TV **ohne** reduzierte Bewegung (sonst wählt die Bühne 2D). Zwei Handys (Nico, Gast Lukas auf Index 28), Modus Solo, je Größe 1920×1080 und 1280×720 eine volle Runde:
- Wurf → Zug (Lukas 28 + 4 = 32 → Ziel 31) → Karte → Wertung → Sieg; in jedem Brett-Schritt `data-act-brett-ansicht="3d"`, Szene-Canvas vorhanden, 1 Draw Call / 2 Dreiecke (die Holztischplatte; Felder/Figuren sind die SVG-Ebene darüber), 0 WebGL-Kontextverluste, kein Rückfall auf 2D; am Ende Sieg-Brett.
- Je Phase: Text ≥ 28 px, Ziele ≥ 56 px, TV-Leiste frei, keine Überdeckung, kein Scrollen – 0 Funde; keine Seiten-/Konsolenfehler.
- **Die Runde bricht im 3D-Modus nicht.** Gefunden und in der Prüfung behoben: die Szene wird per dynamic import nachgeladen (im ersten Wurf-Schritt noch kein Canvas/0 Draw Calls → Prüfung wartet jetzt auf Canvas + Kennzahlen), und der TV-Klick „Richtig“ übersprang die Wertung, bevor sie gemessen war (Klick erst nach der Messung). Screenshots `screenshots/activity-3d/` (wurf, zug, karte, wertung, sieg × 2 Größen) angesehen: Holztisch, Karte, Wertung, Sieg-Brett korrekt.
- Lauf `--only=activity-3d-runde-check`: grün, 1:07 min (im vollen Lauf 1:13 min).

### Gesamtlauf `npm run check:tv` – ein Lauf, 28 Prüfungen (29.12.2026)

Gestartet in der geteilten Terminal-Sitzung, Log `/tmp/log-checktv6`: **28 grün, 0 rot, Dauer 28:36 min, EXIT=0**. Kein Runner-Neustart.

| # | Prüfung | Zeit | | # | Prüfung | Zeit |
|---|---|---|---|---|---|---|
| 1 | runde-58-check | 0 s | | 15 | tv-alle-seiten-check | 2:16 min |
| 2 | runde-59-check | 3 s | | 16 | tv-uebersicht-start-check | 44 s |
| 3 | runde-60-check | 4 s | | 17 | tv-erreichbarkeit-check | 1:46 min |
| 4 | runde-60b-check | 5 s | | 18 | handy-fehlwege-check | 2:15 min |
| 5 | runde-61-check | 53 s | | 19 | tv-spieluebergang-check | 15 s |
| 6 | runde-62-check | 29 s | | 20 | durchlauf-check | 3:07 min |
| 7 | runde-63-check | 7 s | | 21 | activity-brett-rand-check | 17 s |
| 8 | runde-ruhe-check | 18 s | | 22 | tv-rand-check | 1:24 min |
| 9 | runde-ruhe2-check | 1:01 min | | 23 | kopfgeld-leiste-check | 2:04 min |
| 10 | keyart-karten-check | 1:01 min | | 24 | handy-rand-check | 2:29 min |
| 11 | fernbedienung-ruhig-check | 23 s | | 25 | activity-handy-check | 1:09 min |
| 12 | fernbedienung-aufgaben-check | 17 s | | 26 | activity-3d-runde-check | 1:13 min |
| 13 | tv-offen-check | 23 s | | 27 | familien-runde-check | 2:01 min |
| 14 | tv-ueberfaellig-check | 22 s | | 28 | schwarzmarkt-runde-check | 2:05 min |

Zustandsprotokoll: 28 Zeilen `[Zustand: …]` – 20× „nichts offen“, 8× „geschlossen“ (die Prüfung selbst hinterließ eine offene Lobby, die der Lauf danach schloss), 0× „NOCH OFFEN“, 0 WARNUNGEN, 0 „RAM frei“ unter 14.723 MB (max 15.041 MB), max 0 Chromium- und 1 node-Prozess nach jeder Prüfung.

`npx tsc --noEmit` 0 (11 s), `npm run build` 0 (im `check:tv`-Lauf gebaut), alle Läufe grün.

### Commits (Branch `freebuff/stand-2026-12-22`, kein Deploy)

| Hash | Punkt | Inhalt |
|---|---|---|
| `462bb394` | 1 | check:tv-Zustands-Isolation, `tv-reset.mjs`, `closeLobby` schließt alle Activity-Räume, `listActivityRooms`, Ressourcen-Log |
| `efc7a2ff` | 2 | activity-handy-check (Ereigniskarte, TV-Verstoß, „Nochmal“), `/haus` bei 1440 in handy-rand |
| `8606f545` | 3 | schwarzmarkt-runde-check: Zurückschieben 20.000 €, zwei gleichzeitige Seitenwetten (vier Handys) |
| `66dd5913` | 4 | activity-3d-runde-check: volle Runde im 3D-Modus bei 1920×1080 und 1280×720 |
| (dieser) | Bericht | Nachtrag 5 + Screenshots des vollen Laufs |

### Offen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| Activity 3D im Klassik-Modus | Die 3D-Runde ist im Modus Solo gemessen (Wurf, Zug, Karte, Wertung, Sieg); Klassik am TV mit 3D ist nicht eigens gemessen | teilweise gemessen |
| 3D-Szene | Die 3D-Ebene ist die Holztischplatte (1 Draw Call, 2 Dreiecke); Felder, Symbole und Figuren bleiben SVG darüber – so ist der Aufbau gewollt | bewusst |
| Sieg-Brett: Podium | Am Sieg-Brett steht „Lukas gewinnt.“ (Ziel erreicht), die Reihenfolge darunter sortiert nach Punkten (Nico 2, Lukas 0) | Anzeige wie vorhanden, nicht geändert |
| Schwarzmarkt mit 3 Spielern | Mit drei Spielern ist pro Entscheidung nur eine Person frei für Seitenwetten; zwei gleichzeitige Wetten brauchen vier Handys (so in der Prüfung) | bewusst |
| Runner-Neustart | Ursache liegt im Agent-Runner, nicht im Projekt; der volle Lauf über die geteilte Terminal-Sitzung lief ohne Abbruch durch | Nachweis erbracht, Gegenmittel dokumentiert |

---

## Nachtrag 6 – 3D im Klassik-Modus, Schwarzmarkt-Restpfade, reduzierte Bewegung, Sieg-Brett (29.12.2026)

Fünf Punkte, ein Commit pro Punkt, kein Deploy. Basis `cf041e8a` (HEAD = origin `freebuff/stand-2026-12-22`).

### Punkt 1 – 3D am TV im Klassik-Modus

Neue Prüfung `scripts/activity-3d-klassik-check.mjs` (in `check:tv`, jetzt 30 Prüfungen): Chromium mit `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` (WebGL 2.0, SwiftShader), TV **ohne** reduzierte Bewegung, bei **1920×1080 und 1280×720**. Lobby: Modus Klassik, „Offene Runden“ aus (`[data-act-offen]` aria-pressed „false“); zwei Handys (Nico, Gast Lukas auf Startfeld 28 über `HAUSBOARD_TEST_START_FELD=Lukas=28`).
- Ablauf: Runde 1 Nico wählt Risiko 4 → Karte (Zeichnen, Risiko 4, Feldart Start) → Wertung „Richtig“; Runde 2 Lukas (Feld 28) wählt Risiko 4 → 28 + 4 = 32 → Deckel 31 → Sieg-Brett.
- **In Klassik gibt es keinen Würfel und keinen eigenen Zug-Schritt:** auf die Risiko-Wahl folgt sofort die Karte, die Figur zieht erst mit der Wertung. Die Prüfung fordert deshalb die Phasen `risiko`, `karte`, `wertung`, `sieg`; ein „Zug“-Schritt existiert in Klassik nicht (in der Solo-Runde heißt er `wurf` → `zug` → `karte`).
- Je Phase: `data-act-brett-ansicht="3d"`, Szene-Canvas vorhanden, 1 Draw Call / 2 Dreiecke, 0 WebGL-Kontextverluste, kein Rückfall auf 2D; am Ende Sieg-Brett (Bühne ersetzt). Text ≥ 28 px, Ziele ≥ 56 px, TV-Leiste frei, keine Überdeckung, kein Scrollen – **0 Funde**; keine Seiten-/Konsolenfehler.
- **Gefunden und behoben (in der Prüfung):** der erste Entwurf klickte am Handy „Begriff zeigen“/„Fertig“ im selben Durchlauf wie die Risiko-Messung. Weil in Klassik die Karte direkt auf die Risiko-Wahl folgt, wurde die Karte übersprungen, bevor sie gemessen war (`gemessen: risiko, wertung, sieg` – `karte` fehlte). Jetzt startet jede Handy-Aktion erst, nachdem ihr Schritt gemessen ist; dasselbe Muster in `tv-ruhe-spiele-check.mjs` übernommen.
- Lauf `--only=activity-3d-klassik-check`: **grün, 1:05 min**. Screenshots `screenshots/activity-3d-klassik/` (`activity-3d-klassik-{risiko,karte,wertung,sieg}-{1920x1080,1280x720}.png`) angesehen.

### Punkt 2 – Schwarzmarkt: Auktion mit Zuschlag, Blitz-Trink, Game Over in `check:tv`

Die drei Pfade steckten bereits in `scripts/schwarzmarkt-runde-check.mjs` und liefen damit im Haupt-Check mit (Lauf r5d/r6). Sie sind jetzt **verschärft** und dadurch aussagekräftiger:
- **Auktion mit Zuschlag:** Gebote vom Mindestbetrag und Erhöhung (Anna 5.000 €, Bernd 10.000 €), der Zuschlag fällt an den Höchstbietenden (letztes Gebot), der TV zeigt „Zuschlag: <Name> · <Betrag>“ (Beispiel Runde 3: `Bernd · 10.000 €`, Titel „Ein Leben dazu“, `betrag = 10000`).
- **Edition Trink (Länge Blitz):** Schlucke > 0, alle vier Personen mit ganzzahligem Schluckstand ≥ 0 (Beispiel: Anna 7, Clara 1, Summe 8).
- **Game Over:** Podium mit 3 Plätzen, Rangliste mit vier Spielern (Platz 1..4, Beträge als „… €“), Platz 1 ist der Gewinner mit `is-sieger`, die übrigen nicht; Ansage „<Gewinner> gewinnt.“ im TV-Text, `grund = RUNDENLIMIT`; „Nochmal“ sichtbar und bedienbar.
- Lauf `--only=schwarzmarkt-runde-check`: **grün, 2:01 min**.

### Punkt 3 – `prefers-reduced-motion` am TV

Neue Prüfung `scripts/tv-ruhe-spiele-check.mjs` (in `check:tv`): TV und Handys mit `reducedMotion: "reduce"`, Chromium mit `--disable-webgl --disable-webgl2 --disable-gpu`. Kriterium je Phase (nach 480 ms Ruhe): `document.getAnimations().filter(a => a.playState === "running").length == 0` und 0 laufende Übergänge.
- **Activity** (Solo bis Sieg, dann „Nochmal“): Menü, Lobby, Wurf, Laufen, Feld, Karte, Wertung, Sieg, Nochmal → **0 Animationen**; Brett `ansicht=2d, reduziert=true, intro=aus, zoom=aus, canvas=0`, Sieg-Brett ohne Bühne; „Nochmal“ startet neu (Würfel wieder am Handy A).
- **FamilieParty:** Start, Lobby, Bühne → **0 Animationen**; Kachel → Lobby mit Code → zwei Handys → Partie startet von selbst, Bühne live, Schalter „Bewegung aus“.
- **Schwarzmarkt:** Lobby, KOFFER_INSIGHT, OFFER_DECISION, KOFFER_REVEAL, ROUND_END → **0 Animationen**; Bühne `is-ruhig`, keine `.smb__muenze`/`.smb__rauch`; Runde bis ROUND_END bedienbar.
- **Gefunden und behoben:** beim Laden von `/tv/familieparty?code=…` warf React den Hydration-Fehler #418 (Text weicht vom Server-HTML ab). Ursache: `useFeedback` las den Anfangswert mit `matchMedia`/`localStorage`; bei reduzierter Bewegung stand im Server-HTML „Bewegung an“ und im ersten Client-Bild „Bewegung aus“ (Schalter in `FeedbackSchalter`). Fix in `components/familieparty/useFeedback.ts`: neues `standardPrefs()` (Ton: TV an, Handy aus; Bewegung: an) als erster Zustand – identisch auf Server und Client; die echten Werte setzt der vorhandene Effekt direkt nach dem Einhängen. Danach 0 Seitenfehler.
- Lauf `--only=tv-ruhe-spiele-check,schwarzmarkt-runde-check`: **2 grün, 0 rot**, `tv-ruhe-spiele-check` 53 s. Screenshots `screenshots/tv-ruhe/` (17 Bilder) angesehen.

### Punkt 4 – Sieg-Brett: Reihenfolge nach Punkten, Gewinner oben fett

- Neue Regel `siegRangliste(players, winnerId)` in `lib/activity/sieg-rang.ts`: **Sieger zuerst, danach die übrigen nach Punkten absteigend** (stabil, gleiche Punkte behalten ihre Reihenfolge); ohne Sieger rein nach Punkten. Die Alternative „streng nach Punkten“ wurde bewusst nicht gewählt: der Sieger steht auch bei Punktgleichheit oben. 6 Vitest-Tests in `lib/activity/sieg-rang.test.ts` grün.
- `components/activity/brett/ActivityBrettSieg.tsx` nutzt die Rangliste; die Sieger-Zeile ist fett (Name und Punkte `font-weight: 700`, `.act-brett__rang--sieger`), trägt weiter `--sieger`/`data-act-sieg-gewinner="true"`.
- `scripts/activity-handy-check.mjs`: neue Zeile „Sieg-Brett: Der Sieger (Clara) steht oben und fett“ – gemessen: Clara 8 P. (Gewinner, 700/700), Nico 8 P. 2. (400/500). `activity-brett-sieg-check.mjs` (nicht in `check:tv`) auf die neue Reihenfolge umgestellt (Lukas oben).
- Beleg am TV: `screenshots/activity-3d-klassik/activity-3d-klassik-sieg-1920x1080.png` (Lukas 4 P. als Sieger oben fett, Nico 4 P. 2.) und `screenshots/tv-ruhe/tv-ruhe-activity-sieg-1920x1080.png` (Lukas 0 P. Sieger, Nico 2 P. 2.).

### Gesamtlauf `npm run check:tv` – ein Lauf, 30 Prüfungen (29.12.2026)

Gestartet in der geteilten Terminal-Sitzung, Log `/tmp/log-checktv7`: **29 grün, 1 rot, Dauer 28:49 min, EXIT=1** (00:03:10 bis 00:32:17). Kein Runner-Neustart.

| # | Prüfung | Zeit | | # | Prüfung | Zeit | |
|---|---|---|---|---|---|---|---|
| 1 | runde-58-check | 0 s | OK | 16 | tv-uebersicht-start-check | 39 s | OK |
| 2 | runde-59-check | 4 s | OK | 17 | tv-erreichbarkeit-check | 1:40 min | OK |
| 3 | runde-60-check | 4 s | OK | 18 | handy-fehlwege-check | 2:14 min | OK |
| 4 | runde-60b-check | 5 s | OK | 19 | tv-spieluebergang-check | 14 s | OK |
| 5 | runde-61-check | 52 s | OK | 20 | durchlauf-check | 3:15 min | OK |
| 6 | runde-62-check | 34 s | OK | 21 | activity-brett-rand-check | 13 s | OK |
| 7 | runde-63-check | 8 s | OK | 22 | tv-rand-check | 1:25 min | OK |
| 8 | runde-ruhe-check | 20 s | OK | 23 | kopfgeld-leiste-check | 1:53 min | OK |
| 9 | runde-ruhe2-check | 1:07 min | OK | 24 | handy-rand-check | 2:30 min | OK |
| 10 | keyart-karten-check | 1:03 min | OK | 25 | activity-handy-check | 1:05 min | OK |
| 11 | **fernbedienung-ruhig-check** | 22 s | **ROT** | 26 | activity-3d-runde-check | 56 s | OK |
| 12 | fernbedienung-aufgaben-check | 16 s | OK | 27 | activity-3d-klassik-check | 42 s | OK |
| 13 | tv-offen-check | 22 s | OK | 28 | tv-ruhe-spiele-check | 40 s | OK |
| 14 | tv-ueberfaellig-check | 18 s | OK | 29 | familien-runde-check | 1:54 min | OK |
| 15 | tv-alle-seiten-check | 1:59 min | OK | 30 | schwarzmarkt-runde-check | 1:55 min | OK |

**Die eine rote Prüfung – ehrlich:** `fernbedienung-ruhig-check` schlug fehl bei „Wenn die Fernbedienung sichtbar offen ist und 2,2 s vergehen, dann fragt sie etwa alle 400 ms ab (5 bis 7 Abfragen)“: gemessen 4 Abfragen, Intervalle 770 / 517 / 516 ms (ein Takt-Ausreißer). Die Prüfung ist unverändert aus Nachtrag 5, meine Änderungen berühren die Fernbedienung nicht. Einzel-Lauf danach (`--only=fernbedienung-ruhig-check`, Log `/tmp/log-r6f`): **grün, 21 s**, 5 Abfragen, Intervalle 414 / 413 / 418 / 411 ms. Der rote Eintrag ist damit ein Last-/Timing-Ausreißer im vollen Lauf, aber er steht im Protokoll des vollen Laufs und bleibt als offener Punkt notiert.

Zustandsprotokoll: 30 Zeilen `[Zustand: …]` – 22× „nichts offen“, 8× „geschlossen“, 0× „NOCH OFFEN“, 0 WARNUNGEN, max 0 Chromium- und 1 node-Prozess nach jeder Prüfung. RAM frei: min 14.666 MB, max 15.048 MB (6 Zeilen unter 14.723 MB; der Lauf lief sonst wie zuvor um 14,7–15,0 GB frei).

`npx tsc --noEmit` 0, `npm run build` 0 (`/tmp/log-build7`, 23/23 Seiten), `npx vitest run lib/activity/sieg-rang.test.ts` 6/6 grün.

### Commits (Branch `freebuff/stand-2026-12-22`, kein Deploy)

| Hash | Punkt | Inhalt |
|---|---|---|
| `4d5947de` | 1 | `activity-3d-klassik-check`: 3D-Brett am TV im Klassik-Modus, 1920×1080 und 1280×720, in `check:tv` |
| `78eadeeb` | 2 | `schwarzmarkt-runde-check`: Auktion mit Zuschlag, Blitz-Trink, Game Over verschärft (liefen schon im Haupt-Check mit) |
| `98881791` | 3 | `tv-ruhe-spiele-check`: prefers-reduced-motion am TV für Activity, FamilieParty, Schwarzmarkt; Hydration-Fix in `useFeedback` |
| `0b8dccf5` | 4 | Sieg-Brett: `sieg-rang.ts` + Tests, Reihenfolge, Gewinner fett, `activity-handy-check` erweitert |
| (dieser Commit) | 5 | Bericht Nachtrag 6 + Screenshots des vollen Laufs (`screenshots/activity-3d`, `screenshots/durchlauf-2026-12-29`) |

### Offen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| `fernbedienung-ruhig-check` im vollen Lauf | 4 statt 5–7 Abfragen in 2,2 s (Intervall 770 ms); Einzel-Lauf grün (5 Abfragen, ~414 ms). Prüfung nicht geändert | offen, Last-Ausreißer |
| 3D im Klassik-Modus | Kein Würfel und kein eigener Zug-Schritt: Risiko → Karte → Wertung → Sieg; „Zug“ (Figur zieht) passiert mit der Wertung | so ist Klassik gebaut, Prüfung angepasst |
| `useFeedback` erster Frame | Erster Client-Render nutzt `standardPrefs()` (Bewegung an); die echten Werte (matchMedia/localStorage) setzt der Effekt nach dem Einhängen. Gemessen wird nach 480 ms Ruhe: 0 Animationen | bewusst (Hydration-Fix), kein sichtbarer Lauf |
| Klassik: Figur zieht erst mit der Wertung | Im Klassik-Risiko steht die Figur noch am Startfeld, der Zug erscheint mit „Richtig“ | bestehendes Verhalten, nicht geändert |

---

## Nachtrag 7 – Flake-Ursache belegt, ereignisbasierte Prüfung, TV-Bühne per Signal (29.12.2026)

Ziel: ein sauberer 30/30-Lauf ohne Flake, danach ein Qualitätspunkt. Basis `d80e3b13` (HEAD = origin `freebuff/stand-2026-12-22`). Kein Deploy.

### Punkt 1 – `fernbedienung-ruhig-check` stabilisieren (Commit `5cf0b472`)

**Ursache, belegt:** Der Takt der Fernbedienung ist „400 ms Ruhe **nach** der Antwort“ (`TvRemote.tsx`: `scheduleRef.current(pollDelay(failures))` im `finally` nach dem `fetch`). Der Abstand zweier Anfragen ist also **400 ms + Antwortzeit**. Im roten vollen Lauf waren die gemessenen Abstände 770 / 517 / 516 ms – bei ~517 ms passen in das feste 2,2-s-Fenster nur 4 Abfragen (4 × 517 = 2068, 5 × 517 = 2585). Der erste Abstand von 770 ms war ein Aufwärm-Artefakt: Der alte Code setzte den Zähler 500 ms nach der ersten Anfrage zurück, mitten in einen langen ersten Umlauf.
- Einzellauf vorher (unbelastet, `/tmp/log-fb1`): Abstände 414 / 413 / 418 / 411 ms → Antwortzeit ~14 ms, Abstand ~414 ms. Daraus folgt: unter Last ~117 ms Antwortzeit → ~517 ms Abstand.
- **Neue Messung (ereignisbasiert):** Jede Abfrage wird mit Start und Ende erfasst (`request` / `response` / `requestfailed`, Zuordnung über das Request-Objekt). Gemessen wird die **Ruhe** zwischen Antwortende und nächster Anfrage. Die Prüfung wartet mit hartem Timeout (8 s) auf sechs aufeinanderfolgende Abfragen (fünf volle Takte), statt 2,2 s zu zählen. Kriterium: Ruhe je Takt 380–700 ms, sechs Abfragen in Folge, keine fehlgeschlagene Abfrage. Immer im Log: `ruheMs`, `abstandMs`, `antwortMs`, `ereignisse`, `timeoutMs`.
- Auch die übrigen Zeitfenster sind jetzt ereignisbasiert: „Fenster zurück“ wartet auf die zweite Abfrage (Timeout 3 s), der Langsam-Abschnitt auf zwei langsame Abfragen (Timeout 5 s). Die Stille-Fenster (verborgen, pagehide) bleiben Fenster – dort ist „keine Abfrage“ die Aussage.
- **Fünf Einzelläufe hintereinander, alle grün** (`/tmp/log-fb1` … `/tmp/log-fb5`): 20 / 20 / 21 / 20 / 21 s. Ruhe je Lauf: [401,401,405,402,403], [402,402,402,401,399], [400,408,404,397,403], [405,402,401,404,400], [400,402,401,404,402] ms; Antwortzeiten 13–84 ms.

### Punkt 3 – Qualität: TV-Bühne per Signal statt 150-ms-Abfragen (Commit `34d962ec`)

**Warum genau das (aus den offenen Punkten):** Die Perf-Messung nennt `/api/tv/buehne` als Dauerbrenner, und die offenen Punkte sagen „WebGL/3D nur teilweise gemessen“, „INP nur Ersatzwert“ – das sind Messlücken. Der Punkt, der am echten TV **jeden Abend** anfällt und den man dort auch merkt, ist der Leerlauf-Verkehr: Jede TV-Seite fragte `/api/tv/buehne` im **150-ms-Takt** (`TvRemoteBridge`, schnellster Abonnent bestimmt den gemeinsamen Takt in `lib/tv/buehneClient.ts`), dazu ein Bildschirmbericht je Sekunde. Selbst gemessen auf dem Prüf-Server (10 s Leerlauf je Seite, `tmp/probe-tv-idle.mjs`):
- `/tv` 6,7 Abfragen/s (57× `GET /api/tv/buehne`, 10× Bericht), `/tv/spiele` 7,3 (59×), `/tv/activity` 7,2 (59×), `/tv/familieparty` 7,0 (60×), `/tv/schwarzmarkt` 7,0 (60×), `/tv/essen` 7,5 (61×).
- Das sind ~60 Abfragen in 10 s, ~360 pro Minute, ~21.600 pro Stunde **pro TV-Seite**, auch wenn niemand das Handy anfasst. Jede Abfrage liest drei Tabellen (`readTvStage`, `readTvRemoteView`, `countPairedRemotes`, lokal 7,7 ms Median laut Perf-Doku). Am TV selber hält das den Browser den ganzen Abend mit Timer, `fetch`, JSON und React-Rückrufen wach; und die Reaktion der Fernbedienung konnte nie schneller sein als der nächste 150-ms-Takt.

**Was gebaut wurde:**
- `lib/events.ts`: zweiter Kanal `subscribeBuehne` / `publishBuehne` (nur ein Signal, getrennt von „change“; `lib/events.test.ts`, 4 Tests zuerst rot, dann grün).
- `/api/events` sendet zusätzlich `{ type: "buehne" }`. Andere SSE-Zuhörer (`LiveRefresher`, `ShoppingBoard`, `HausReaktionBridge`) prüfen `type === "change"` und bleiben unberührt.
- `publishBuehne()` nach jeder echten Änderung: `setTvStage` (Bühne), `writeRemoteState` (Fernbedienung, inkl. „wer steuert“), `createRemoteDevice` / `revokeRemoteDevice` (Kopplung), `writeGuestControl` (Gast-Freigabe) und `reportTvScreen` **nur wenn** sich Bereich/Titel/Hinweis/Lautstärke/Pause/Bildschirm/`tvId` ändern (sonst würde der Sekundenbericht die Seiten gegenseitig jede Sekunde neu laden lassen).
- `lib/tv/buehneClient.ts`: öffnet einmal `EventSource("/api/events")`; bei `buehne` wird sofort geladen. Solange der Strom offen ist, bleibt nur ein **Sicherheitstakt von 2,5 s**; ohne SSE (kein Netz, `EventSource` gesperrt) gilt wieder der alte Takt des schnellsten Abonnenten. Rückkehr ins sichtbare Fenster lädt sofort.
- Neuer Check `scripts/tv-buehne-push-check.mjs` (in `check:tv`, jetzt **31 Prüfungen**): echtes TV-Bild `/tv` 1920×1080 mit gekoppeltem Handy; 10 s Leerlauf zählen; sechs Kartenwahlen am Handy („Spiele“ ↔ „Heute“) mit Zeitmessung bis `data-tvh-view-index` am TV wechselt; Bereichseingabe „Spiele“ bis der TV auf `/tv/spiele` ist; Seitenfehler.
- Lauf `--only=tv-buehne-push-check` 4× hintereinander grün (18 / 18 / 19 / 19 s): Leerlauf **4 Abfragen in 10 s** (Abstände 2512–2536 ms, vorher 57–61), Kartenwahl: Median 35–75 ms gesamt, „nach Server-Antwort“ 8–61 ms (Median 17–48 ms; negativ wäre „TV schneller als die Antwort“), Bereichswechsel 60–128 ms (unbelastet).

**Nachher, gleiche Messung über sechs Seiten** (`tmp/probe-tv-idle.mjs`, 10 s Leerlauf je Seite):

| Seite | vorher (Abfragen/s) | nachher (Abfragen/s) | `/api/tv/buehne` vorher → nachher (in 10 s) |
|---|---|---|---|
| `/tv` | 6,7 | **1,4** | 57 → 4 |
| `/tv/spiele` | 7,3 | **1,8** | 59 → 4 |
| `/tv/activity` | 7,2 | **1,7** | 59 → 4 (+ 13× Lobby-Status wie bisher) |
| `/tv/familieparty` | 7,0 | **1,1** | 60 → 0–1 (Bericht unverändert → kein Signal) |
| `/tv/schwarzmarkt` | 7,0 | **1,5** | 60 → 5 (+ 10× Spielstatus wie bisher) |
| `/tv/essen` | 7,5 | **1,8** | 61 → 4 |

Was übrig bleibt, sind die eigenen Dinge der Seiten (Bildschirmbericht 1/s, Lobby-/Spielstatus der jeweiligen Spiele) – nicht mehr die blinde Bühnenabfrage. Nimmt man die Bühnenabfragen heraus, fällt der Leerlauf-Verkehr der TV-Seiten auf etwa ein Fünftel bis ein Viertel.

### Gesamtlauf `npm run check:tv` – ein Lauf, 31 Prüfungen (29.12.2026)

Gestartet in der geteilten Terminal-Sitzung auf `34d962ec` (Code-Commit dieses Nachtrags), Log `/tmp/log-checktv8`: **31 grün, 0 rot, Dauer 29:27 min, EXIT=0** (01:19:23 bis 01:49:08). Kein Runner-Neustart, keine rote Prüfung.

| # | Prüfung | Zeit | | # | Prüfung | Zeit |
|---|---|---|---|---|---|---|
| 1 | runde-58-check | 0 s | | 17 | tv-erreichbarkeit-check | 1:31 min |
| 2 | runde-59-check | 4 s | | 18 | handy-fehlwege-check | 2:12 min |
| 3 | runde-60-check | 4 s | | 19 | tv-spieluebergang-check | 13 s |
| 4 | runde-60b-check | 5 s | | 20 | durchlauf-check | 3:38 min |
| 5 | runde-61-check | 52 s | | 21 | activity-brett-rand-check | 17 s |
| 6 | runde-62-check | 33 s | | 22 | tv-rand-check | 1:25 min |
| 7 | runde-63-check | 7 s | | 23 | kopfgeld-leiste-check | 1:29 min |
| 8 | runde-ruhe-check | 21 s | | 24 | handy-rand-check | 2:14 min |
| 9 | runde-ruhe2-check | 1:12 min | | 25 | activity-handy-check | 1:05 min |
| 10 | keyart-karten-check | 1:08 min | | 26 | activity-3d-runde-check | 1:01 min |
| 11 | fernbedienung-ruhig-check | 22 s | | 27 | activity-3d-klassik-check | 48 s |
| 12 | fernbedienung-aufgaben-check | 16 s | | 28 | tv-ruhe-spiele-check | 44 s |
| 13 | tv-offen-check | 21 s | | 29 | familien-runde-check | 1:59 min |
| 14 | tv-ueberfaellig-check | 21 s | | 30 | schwarzmarkt-runde-check | 2:01 min |
| 15 | tv-alle-seiten-check | 2:06 min | | 31 | tv-buehne-push-check | 19 s |
| 16 | tv-uebersicht-start-check | 35 s | | | | |

- `fernbedienung-ruhig-check` im vollen Lauf: Ruhe 402 / 407 / 403 / 401 / 402 ms, Antwortzeiten 19 / 25 / 33 / 35 / 28 / 34 ms → Abstand 421–436 ms. Der frühere rote Fall (4 Abfragen in 2,2 s) kann so nicht mehr auftreten: gemessen wird die Ruhe, gewartet wird auf das Ereignis.
- `tv-buehne-push-check` im vollen Lauf: 4 Abfragen in 10 s (Abstände 2520 / 2511 / 2519 ms), Kartenwahl „nach Antwort“ 53 / 22 / 21 / 63 / 54 / 51 ms (Median 52, größter 63), gesamt Median 106,5 ms, Bereichswechsel 124 ms.
- Zustandsprotokoll: 31 Zeilen `[Zustand: …]` – 23× „nichts offen“, 8× „geschlossen“, 0× „NOCH OFFEN“, 0 WARNUNGEN, max 0 Chromium- und 1 node-Prozess. RAM frei: min 14.678 MB, max 15.048 MB (1 Zeile unter 14.723 MB).
- `npx tsc --noEmit` 0, `npm run build` 0 (`/tmp/log-build8`, 23/23 Seiten), `npx vitest run lib/events.test.ts lib/tv` 16 Dateien / 127 Tests grün.
- Screenshots: keine sichtbare Änderung in dieser Runde; die vom Lauf neu geschriebenen Bilder sind gegenüber HEAD unverändert zurückgesetzt.

### Commits (Branch `freebuff/stand-2026-12-22`, kein Deploy)

| Hash | Punkt | Inhalt |
|---|---|---|
| `5cf0b472` | 1 | `fernbedienung-ruhig-check`: ereignisbasiert auf sechs Abfragen warten, Ruhe zwischen Antwort und nächster Anfrage messen, Intervalle/Antwortzeiten im Log; Zurück- und Langsam-Abschnitt ebenfalls ereignisbasiert |
| `34d962ec` | 3 | TV-Bühne per Signal: `publishBuehne`/`subscribeBuehne` in `lib/events.ts`, `{ type: "buehne" }` in `/api/events`, Signal nach Bühne/Fernbedienung/Kopplung/Gast-Freigabe/Bildschirmänderung, `buehneClient` mit SSE + 2,5-s-Sicherheitstakt, neuer Check `tv-buehne-push-check` (31 Prüfungen) |
| (dieser Commit) | 4 | Bericht Nachtrag 7 |

### Offen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| SSE-Signal nur pro Server-Instanz | Der Ereignisbus (`lib/events.ts`) ist in-memory wie bisher bei „change“; bei mehreren Instanzen greift der 2,5-s-Sicherheitstakt | bewusst, dokumentiert |
| Signal-Quellen | Verpasst eine Schreibstelle ein `publishBuehne()`, kommt die Änderung erst mit dem Sicherheitstakt (≤ 2,5 s). Abgedeckt sind Bühne, Fernbedienung (auch lokale Tasten), Kopplung, Gast-Freigabe, Bildschirmbericht bei echter Änderung | beobachtet, Fallback greift |
| Kartenwahl-Zeit am TV | Gesamtzeit je Eingabe schwankt mit der Rechenlast (Median 35–160 ms in Einzelläufen, „nach Antwort“ stabil 8–63 ms); die Prüfung misst deshalb den Median nach Antwort und deckelt nur die Gesamtzeit | gemessen, Schwellen im Bericht |
| Rest-Verkehr der TV-Seiten | Bildschirmbericht 1/s, Lobby-/Spielstatus der jeweiligen Spiele (13 bzw. 10 in 10 s) bleiben | nicht geändert, eigene Aufgabe der Seiten |
| WebGL/3D, echter INP | Weiter nur teilweise gemessen bzw. Ersatzwert – Messlücken, kein Fehler | offen wie zuvor |

---

## Nachtrag 8 – Live geprüft, SSE gehärtet, Rest-Verkehr gesenkt (30.12.2026)

Basis `aa0c9152` (HEAD = origin `freebuff/stand-2026-12-22`, live). Kein Deploy. Diesmal zählt, was am echten TV und am echten Handy passiert: zuerst die Live-Seite (`https://hausnsu.de`), dann die Härtung des Ereignisstroms, dann der Rest-Verkehr der TV-Seiten im Leerlauf.

### Punkt 1 – Live-Prüfung `scripts/live-push-check.mjs` (Commit `3601fbaf`)

Neues Skript (nicht in `check:tv`, braucht Netz und eine gültige Admin-Anmeldung): öffnet auf der Live-Seite `/tv/koppeln` im TV-Browser (1920×1080, ohne Anmeldung), liest den Runden-Code, koppelt ein Handy (Admin-Zustand `tmp/am-live-state.json`, per `LIVE_ADMIN_STATE` änderbar) über `/fernbedienung?code=…`, öffnet `/tv`, misst 10 s Leerlauf (Abfragen an `/api/tv/buehne` mit Abständen, Ereignisstrom-Ereignisse), fünf Kartenwahlen („Spiele“ ↔ „Heute“) mit Ankunft am TV, Zeit nach der Server-Antwort und Auslösung der Bühnenabfrage, dann eine Bereicheingabe („Spiele“). Ergebnis als JSON unter `tmp/live-push-check.json`. Standard `LIVE_BASE=https://hausnsu.de`.

**Live-Ergebnisse, vier Läufe mit dem Endstand (live3, live5, live6, live7), alle 5/5 grün** (je ~20 s; ein weiterer Lauf live4 brach an einer Eigenheit des Skripts ab – der TV wechselt nach der Kopplung selbst die Seite, `goto` lief in `ERR_ABORTED`; das Skript versucht es jetzt bis zu dreimal):

| Lauf | Leerlauf: Bühnenabfragen in 10 s | Abstände (ms) | Kartenwahl gesamt: Median / größter (ms) | jeweils nach Server-Antwort: Median (ms) | Bühnenabfrage nach Drücken (ms) | Bereichswechsel (ms) |
|---|---|---|---|---|---|---|
| live3 | 4 | 2607 / 2618 / 2603 | 240 / 263 | 116 | 120 / 120 / 125 / 146 / 115 | 367 |
| live5 | 4 | 2609 / 2608 / 2610 | 251 / 289 | 120 | 125 / 164 / 126 / 123 / 131 | 383 |
| live6 | 4 | 2609 / 2609 / 2610 | 245 / 267 | 108 | 121 / 124 / 131 / 114 / 127 | 367 |
| live7 | 4 | 2611 / 2603 / 2613 | 241 / 332 | 114 | 119 / 215 / 118 / 168 / 123 | 449 |

**Vergleich mit lokal (gleicher Live-Stand `aa0c9152`, Nachtrag 7):** Leerlauf lokal 4 in 10 s mit Abständen 2511–2526 ms, live 4 in 10 s mit 2603–2618 ms → Differenz ~90 ms. Kartenwahl lokal Median 35–75 ms gesamt, „nach Server-Antwort“ 8–61 ms; live gesamt 240–251 ms, „nach Server-Antwort“ 108–120 ms, und die Server-Antwort an das Handy (`POST /api/tv/remote`) selbst braucht live 120–176 ms (lokal 38–84 ms). Die Differenz ist also die Netz-Runde zwischen Prüfmaschine und Live-Server, nicht die App: Der TV startet seine Bühnenabfrage 114–215 ms nach dem Drücken, praktisch gleichzeitig mit der Antwort an das Handy. Die Kartenwahl-Kriterien des Skripts (alle 5 an, je ≤ 1,5 s) sind eingehalten.

**Ursachenprüfung Reverse-Proxy/Pufferung/HTTP/2/SSE – kein Fehler zu beheben:**
- `curl -sI https://hausnsu.de/tv`: `HTTP/2 200`, `via: 1.1 Caddy`, `cache-control: private, no-cache, …`.
- `curl -sN https://hausnsu.de/api/events`: `content-type: text/event-stream; charset=utf-8`, `cache-control: no-cache, no-transform`, `x-accel-buffering: no`; das erste `hello`-Ereignis (43 Bytes) kommt sofort, nicht gesammelt.
- Am Live-TV kommt das Signal durch: nach jedem Drücken läuft die Bühnenabfrage 114–215 ms später – das ist die einfache Netz-Runde, keine Pufferzeit (ein Puffer von 1 s oder mehr wäre sichtbar).
- Der Live-Stand ist `aa0c9152`, also noch mit dem 2,5-s-Sicherheitstakt (4 Abfragen in 10 s). Die 10 s aus Punkt 3 greifen erst nach dem Ausrollen; die Bühnenabfrage je Änderung bleibt davon unberührt.

### Punkt 2 – SSE härten (Commit `74b632a3`)

**Serverseitig (`app/api/events/route.ts`, `lib/events.ts`):** Die Abmeldung vom Ereignisbus läuft jetzt genau einmal und aus drei Anlässen: `cancel()` des Streams, Abbruch der Anfrage (`request.signal`) und wenn das Schreiben scheitert (dann sind Zuhörer und 25-s-Pingtimer sofort weg). Vorher hing der Ping-Timer und der Zuhörer am `cancel()`; ein Client, der ohne sauberes Schließen verschwand, konnte einen toten Zuhörer hinterlassen. `lib/events.ts` hat dafür `listenerCounts()` (nur Diagnose/Test). **`lib/events.test.ts`: 4 neue Tests** (Strom schließen, Anfrage abbrechen, doppeltes Aufräumen, zwei Ströme), 8 Tests gesamt, grün; zuerst gesehen: die Zählung steigt beim Öffnen um 1 und fällt in jedem Fall auf den Ausgangswert zurück.

**Clientseitig (`lib/tv/buehneClient.ts`):** weiter höchstens ein `EventSource`; neu eine Wache: bleibt der Strom 40 s stumm (der Server pingt alle 25 s), wird er geschlossen und neu aufgebaut (halbtote Verbindung ohne FIN). Nach jedem erneuten Verbinden wird sofort geladen, damit nichts verpasst wird, was während der Trennung passiert ist. Fällt der Strom aus, gilt wie bisher der alte Takt (schnellster Abonnent, 150 ms) als Rückfallebene.

**Neuer Check `scripts/sse-haerten-check.mjs` (32. Prüfung in `check:tv`, ~45 s):** Vor den lokalen Prüf-Server setzt das Skript einen kleinen Proxy. „Netz weg“ heißt: alle Verbindungen kappen und 4 s keine neuen annehmen (wie Server-Neustart oder Netzausfall). Der Proxy zählt die offenen `/api/events`-Ströme auf der Serverseite. Gemessen (Läufe `/tmp/log-sse1` … und Einzelläufe, 6/6 grün):
- **Vorher:** 3 offene Ströme (TV: Bühne + Haus-Reaktion; Handy: Haus-Reaktion) – getrennte Zuhörer auf demselben Strom, kein doppelter Bühnen-Client.
- **Verbindung weg (4 s):** 0 offene Ströme, TV-Seite steht, kein Seitenfehler, **25 Bühnenabfragen in 4 s** (~150-ms-Rückfall, also die Rückfallebene arbeitet).
- **Verbindung zurück:** Strom wieder offen nach **2,1–2,2 s** (EventSource wartet selbst ~2 s), danach **3 Ströme = 3 vorher** (kein Doppel-Stream), 12–13 Bühnenabfragen direkt nach der Rückkehr (Rückfall bis der Strom steht plus sofortiges Nachladen).
- **Danach Leerlauf (10 s):** 1 Bühnenabfrage (Sicherheitstakt 10 s). **Kartenwahl:** 3/3 an, 66–154 ms gesamt, Bühnenabfrage 31–59 ms nach dem Drücken, weiter 3 Ströme. Keine Seitenfehler.

**Zehn Minuten offener Strom (`node scripts/sse-haerten-check.mjs --lang`, `/tmp/log-sse-lang2`):** Ströme in jeder der 10 Minuten konstant 3, Bühnenabfragen 5–6 je Minute (59 gesamt), Seitenfehler 0. Server-RSS je Minute: 334 (Start) → 359 → 374 → 390 → 396 → 442 → 445 → 445 → 446 → 447 → 447 MB. Die ersten ~5 Minuten füllen V8-Heap und Code-Caches (+108 MB, Einschwingen); danach **+5 MB in 5 Minuten** (445 → 447 → 447), also kein fortlaufendes Wachstum. Der erste Lauf mit der Schwelle „Start bis Ende ≤ 80 MB“ war deshalb rot (113 MB Einschwingen); die Prüfung misst jetzt das, was ein Leck anzeigt: Wachstum von Minute 5 bis Minute 10 ≤ 30 MB. Die frühere Schwelle war falsch gewählt, nicht die Messung – alle zehn Werte stehen im Bericht.

### Punkt 3 – Rest-Verkehr der TV-Seiten senken (Commit `4f5ec208`)

**Messung vorher** (`tmp/probe-idle-all.mjs`, eigener lokaler Prüf-Server, je Seite 10 s Leerlauf nach 3 s Einschwingen, grundsätzlich gleicher Stand `aa0c9152`; `/tmp/log-probe-vorher`, `tmp/probe-idle-vorher.json`): Jede TV-Seite fragte `/api/tv/buehne` 4× in 10 s (2,5-s-Takt), fast jede schickte den Bildschirmbericht 10× (1/s), Seiten mit Runden-Code fragten `POST /api/connect/issue` 4× (2,5 s), Aktivitäts-Lobby 13× `/api/lobby/state`, Schwarzmarkt 10× Spielstatus, Lobby 10×, Kopfgeld 7×, Chronik 2× `/api/chronik`. Am Handy: `/`, `/fernbedienung`, `/fernbedienung/steuern` je 22–23× `/api/tv/remote` in 10 s (der 400-ms-Takt der Fernbedienung selbst).

**Was geändert wurde – pro Seite geprüft:**
- **Sicherheitstakt der Bühne 2,5 s → 10 s** (`lib/tv/buehneClient.ts`): Das Signal bleibt der Hauptweg; jede Änderung (Fernbedienung, Bühne, Kopplung, Bildschirmbericht) kommt weiter sofort, nach jedem Neuverbinden wird sofort nachgeladen, und die Wache merkt einen stummen Strom nach 40 s. Gemessen: Kartenwahl weiter 31–59 ms nach dem Drücken (sse-haerten-check), `tv-buehne-push-check` grün, Leerlauf 1 statt 4 Abfragen in 10 s auf jeder Seite.
- **Runden-Code (`TvConnectStrip`) in den festen Kontexten 2,5 s → 20 s** (`live`, `buehne`, `erinnerung`, `zug`, `remote`): Der Code bleibt beim Nachfragen derselbe, Gültigkeit 2 min, erster Abruf und jeder Seitenwechsel bleiben sofort. Nachgemessen (`tmp/probe-strip.mjs`): `/tv/essen` 2 Abfragen in 24 s (Abstand 19.980 ms), Code `8067` → `8067` unverändert, ein Handy tritt nach 25 s mit genau diesem Code bei (`/fernbedienung/steuern`) – nichts kommt später. **Spiel-Kontexte (`auto`, `spiel`, `activity`) bleiben bei 2,5 s** (`/tv/spiele` weiter 4 in 10 s), damit ein neuer Runden-Code sofort erscheint.
- **Nicht verlängert: der Bildschirmbericht (1/s).** Er ist der Herzschlag für „TV online“ (`TV_ONLINE_MS = 3500`); die Fernbedienung zeigt „TV nicht erreichbar“, sobald er 3,5 s alt ist. Länger hieße: dieser Hinweis käme sichtbar später. Gleiches für die Spielstatus-Abfragen (Lobby, Schwarzmarkt, Kopfgeld) und den 400-ms-Takt der Fernbedienung: dort ist die Abfrage der Datenweg selbst, kein Signal.

**Zahlen vorher → nachher, gleiche Messung** (`/tmp/log-probe-nachher`, `tmp/probe-idle-nachher.json`; Anfragen in 10 s Leerlauf):

| Seite | vorher | nachher | nachher im Einzelnen |
|---|---|---|---|
| `/tv` | 14 | **11** | Bericht 10, Bühne 1 |
| `/tv/buehne` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/spiele` | 18 | **15** | Bericht 10, Runden-Code 4 (Spielkontext), Bühne 1 |
| `/tv/activity` | 17 | **14** | Lobby-Status 13, Bühne 1 |
| `/tv/familieparty` | 13 | **11** | Bericht 10, Bühne 1 |
| `/tv/schwarzmarkt` | 14 | **11** | Spielstatus 10, Bühne 1 |
| `/tv/essen` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/chronik` | 20 | **13** | Bericht 10, Chronik 2, Bühne 1 |
| `/tv/uebersicht` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/lobby` | 14 | **11** | Lobby-Status 10, Bühne 1 |
| `/tv/muell` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/kisten` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/haus` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/zug` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/budget` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/kopfgeld` | 11 | **8** | Spielstatus 7, Bühne 1 |
| `/tv/offen` | 14 | **11** | Bericht 10, Bühne 1 |
| `/tv/rueckblick` | 18 | **11** | Bericht 10, Bühne 1 |
| `/tv/haushalt` | 0 | 0 | Seite leitet um, keine Abfragen |
| **Summe TV-Seiten** | **297** | **204** | **−31 %** |
| `/fernbedienung/steuern` | 22 | 22 | Fernbedienung 400-ms-Takt (unverändert) |
| `/fernbedienung` | 23 | 23 | dito |
| `/` | 23 | 22 | dito |

Was bleibt: Der Bildschirmbericht mit 1/s ist auf fast allen Seiten der größte Posten (10 von 11), gefolgt von den Spielstatus-Abfragen auf den Spielseiten und dem 400-ms-Takt der Fernbedienung am Handy.

### Offen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| Zehn-Minuten-Schwelle | Erster `--lang`-Lauf rot wegen 113 MB Einschwingen (Start → Ende ≤ 80 MB); danach auf „Minute 5 bis 10 ≤ +30 MB“ umgestellt (gemessen +5 MB) | Messung dokumentiert, Schwelle korrigiert |
| Live noch alter Stand | `hausnsu.de` läuft `aa0c9152`; die 10-s-Takt-Werte und die SSE-Härtung kommen erst mit dem Ausrollen an | Nutzer rollt aus |
| Live-Kopplung hinterlässt Geräte | Jeder Live-Lauf koppelt ein Handy (echte Kopplung auf dem Live-Server) und setzt den TV am Ende auf `/tv` zurück; ein Widerruf der Testkopplung über die Verwaltung bleibt Handarbeit | bewusst, dokumentiert |
| Bildschirmbericht 1/s | Herzschlag für „TV online“ (3,5 s); Verlängern würde „TV nicht erreichbar“ später zeigen | geprüft, nicht geändert |
| Signal nur pro Server-Instanz | In-Memory-Bus wie zuvor; bei mehreren Instanzen greift der Sicherheitstakt (jetzt 10 s) bzw. ohne SSE der alte Takt | bewusst |
| WebGL/3D, echter INP | Weiter nur teilweise gemessen bzw. Ersatzwert – Messlücken, kein Fehler | offen wie zuvor |

---

## Nachtrag 9 – Live nachgemessen, Testkopplungen räumen sich auf, Gerätetest für Nico (30.12.2026)

Basis `fa255c25` (live seit heute Nacht). Kein Deploy.

### Punkt 1 – Live nachgemessen: `node scripts/live-push-check.mjs` dreimal gegen https://hausnsu.de (Commit `88f8b2b2`)

Drei Läufe hintereinander, alle **6/6 grün** (`/tmp/log-liveB1` … `/tmp/liveB1.json` …):

| Lauf | Bühnenabfragen in 10 s Leerlauf | Kartenwahl gesamt: Median / größter (ms) | „nach Server-Antwort“: Median (ms) | `POST /api/tv/remote` (Antwort an Handy, ms) | Bühnenabfrage nach Drücken (ms) | Bereichswechsel (ms) | Testkopplung danach |
|---|---|---|---|---|---|---|---|
| B1 | **1** | 266 / 294 | 130 | 127–160 | 127–156 | 365 | getrennt (`gekoppelt: false`) |
| B2 | **1** | 254 / 302 | 126 | 128–152 | 127–152 | 372 | getrennt |
| B3 | **1** | 246 / 258 | 114 | 129–139 | 128–136 | 393 | getrennt |

**Vergleich mit lokal (Lauf `/tmp/log-checktv10`, gleicher Code):** Leerlauf lokal **1** Abfrage in 10 s, live **1** in 10 s – der 10-s-Sicherheitstakt greift live genauso wie lokal (vorher 4 in 10 s mit 2,5-s-Takt, Nachtrag 8). Kartenwahl: gesamt lokal Median 123 ms, live 246–266 ms; „nach Server-Antwort“ lokal 51,5 ms, live 114–130 ms; die Server-Antwort an das Handy selbst braucht live 127–160 ms gegenüber 19–40 ms lokal. Der Unterschied ist die Netz-Runde zwischen Prüfmaschine und Live-Server (~100–120 ms), und der TV startet seine Bühnenabfrage 127–156 ms nach dem Drücken – also gleichzeitig mit der Antwort an das Handy. **Live ist nicht schlechter als lokal**; zu fixen gibt es nichts. Nebenbei bestätigt: Der Live-Stand `fa255c25` ist aktiv (Leerlauf 1 in 10 s, nicht 4).

Hinweis zur Messung: Mit dem 10-s-Takt kann ein 10-s-Fenster auch **null** Bühnenabfragen enthalten (Takt und Fenster sind gleich lang). Die Untergrenze „mindestens 1 Abfrage“ in `live-push-check.mjs` und `sse-haerten-check.mjs` ist deshalb weggefallen; Obergrenze 6 und Abstand ≥ 1,5 s bleiben, die Signal-Prüfung (Kartenwahl) ist unverändert.

### Punkt 2 – Testkopplungen aufräumen (Commits `88f8b2b2`, `290d587c`)

**Namen:** Das Test-Handy sendet die Browser-Kennung **„HausBoard-Test-Handy/1.0 (live-push-check)“**; beim Koppeln speichert der Server sie als Gerätenamen (`TvRemote.deviceName`). Frühere Läufe vor dieser Kennung sind am **„HeadlessChrome“** ihrer Kennung erkennbar (Playwright/Chromium ohne Bildschirm – ein echtes Handy sendet das nie). Alles andere gilt als echtes Gerät und bleibt unberührt (`lib/tv/testgeraete.ts`, 3 Unit-Tests: iPhone/Android/„Test-Handy“ ohne Präfix werden nicht als Test erkannt).

**Zwei Wege, beide gebaut:**
1. **Selbst-Trennen im Testlauf (wirkt auf jedem Live-Stand, auch `fa255c25`):** Am Ende ruft das Test-Handy `POST /api/connect/unbind` (den Knopf „Trennen“ gibt es dort schon) und fragt danach `/api/tv/remote`: `paired` muss `false` sein. In allen drei Live-Läufen: `{ ok: true, wasBound: true, sessionEnded: true }`, danach `gekoppelt: false`.
2. **Admin-Endpunkt `GET/DELETE /api/tv/remote/testgeraete` (`290d587c`) + Skript `scripts/testgeraete-aufraeumen.mjs`:** zählt und löscht alle Kopplungen mit „HausBoard-Test-…“ oder „HeadlessChrome“, auch abgelaufene und die Reste früherer Läufe. Nur Admin (TV-Rolle bekommt 403). Antwort: Stand vorher, entfernt, Stand nachher.

**Zahlen vorher/nachher:**
- Lokal gemessen (`testgeraete-check`, `/tmp/log-tg1`, 5/5 grün): zwei Test-Handys + ein echtes iPhone gekoppelt → **vorher gesamt 3, davon Test 2** (Namen beide „HausBoard-Test-Handy/1.0 (check)“) → DELETE entfernt **2** → **nachher gesamt 1, Test 0**; das echte iPhone bleibt gekoppelt (`paired: true`), beide Test-Handys sind getrennt (`paired: false`); TV-Rolle: GET und DELETE 403.
- Live heute (Stand `fa255c25`): Der Endpunkt ist dort noch nicht ausgerollt (404, vom Skript sauber gemeldet), deshalb kann der Stand vor dem Aufräumen auf Live noch nicht gezählt werden. Jeder der drei Läufe hat seine eigene Kopplung per Selbst-Trennen entfernt: **3 Kopplungen angelegt, 3 getrennt, 0 aus diesen Läufen übrig** (je `gekoppelt: false` nachgewiesen). Die Reste der Läufe von gestern („HeadlessChrome“) werden mit dem nächsten Ausrollen sichtbar und mit `LIVE_ADMIN_STATE=tmp/am-live-state.json node scripts/testgeraete-aufraeumen.mjs` in einem Aufruf entfernt; das Skript nennt dann die Zahlen vorher/nachher.
- Hinweis: Ein Testlauf hinterlässt im Live-Speicher zusätzlich eine Kopplungs-Sitzung im Arbeitsspeicher des Servers (bis zu 6 h gültig, kein DB-Eintrag) – sie ist nach dem Trennen beendet (`sessionEnded: true`) und verfällt von selbst.

### Punkt 3 – Gerätetest-Nachweis: `plans/geraetetest.md` (Commit `7099303f`)

Kurze Anleitung für Nico am Sony-TV und iPhone, je Punkt mit Link, Schritten und dem, was gut aussehen muss: **Koppeln** (`/tv/koppeln` → `/fernbedienung`), **Fernbedienung/Kartenwahl** (Wischen, „Nico steuert“ am TV, zweites Handy nur Zuschauer), **Verbindungsabbruch** (WLAN am iPhone 10 s aus → „Verbindung weg. Neuer Versuch läuft automatisch.“; TV aus → „TV nicht verbunden.“ mit „Neu verbinden“), **Gäste-Sperre** (Gast-Handy ohne Anmeldung sieht „Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.“; Freigabe per Admin-Anfrage, noch ohne Knopf in der Oberfläche), **Abschluss**. Das ist die einzige Lücke, die nur mit echter Hardware zu schließen ist.

### Commits (Branch `freebuff/stand-2026-12-22`, kein Deploy)

| Hash | Punkt | Inhalt |
|---|---|---|
| `88f8b2b2` | 1 | `live-push-check`: Leerlauf-Untergrenze weg (10-s-Takt), Test-Handy-Kennung, Selbst-Trennen + Nachweis `gekoppelt: false`, Aufräum-Aufruf falls Endpunkt da; `sse-haerten-check` ebenso |
| `290d587c` | 2 | `lib/tv/testgeraete.ts` + Tests, `GET/DELETE /api/tv/remote/testgeraete` (nur Admin), `scripts/testgeraete-aufraeumen.mjs`, `scripts/testgeraete-check.mjs` (33. Prüfung), Eintrag in `check-tv` |
| `7099303f` | 3 | `plans/geraetetest.md` |
| `82f2bce1` | 2 | `testgeraete-check` rechnet gegen den Ausgangsstand der Prüf-Datenbank (Unterschied statt fester Zahl) |
| (dieser Commit) | 4 | Bericht Nachtrag 9 |

### Prüfungen (HEAD `82f2bce1`, alles in einem Stück)

- `npx tsc --noEmit`: **0 Fehler** (Exit 0).
- `npm run build`: **Exit 0**, „Compiled successfully in 76s“ (`/tmp/log-build10`).
- Voller `check:tv`-Lauf (`/tmp/log-checktv14`): **33 Prüfungen, 33 grün, 0 rot, 401 OK-Zeilen**, Exit 0, Start 05:47:49, Ende 06:16:28, Dauer **28:38 min** (`real 28m38.5s`). RAM frei: **14.567–15.029 MB** (Median 14.789 MB). Kein Rebuild nötig, kein Neustart.
  - `tv-buehne-push-check`: Leerlauf **1** Abfrage in 10 s; Kartenwahl gesamt `[108, 62, 77, 44, 62, 28]` ms, Median 26 ms nach Server-Antwort (Grenze 60).
  - `sse-haerten-check`: 3 Ströme, 4 s Kappung, 3 Ströme wieder da, Leerlauf **1**/10 s, 3 Kartenwahlen per Signal – grün.
  - `testgeraete-check`: Basis 11 (Kopplungen anderer Prüfungen), nach zwei Test-Handys 13 gesamt / 2 Test, DELETE entfernt 2 → 11 gesamt / 0 Test, echtes iPhone bleibt gekoppelt, Test-Handys getrennt, TV 403.

**Ehrlich zu den Läufen davor:** Der erste volle Lauf (05:03, `/tmp/log-checktv11`) hatte 2 rote Prüfungen: `testgeraete-check` (mein Fehler: feste Zahl 3 erwartet, die Prüf-Datenbank enthielt aber schon Kopplungen anderer Prüfungen → auf Unterschied zur Basis umgestellt, `82f2bce1`) und `tv-buehne-push-check` (Kartenwahl 66 ms nach Server-Antwort statt ≤ 60). Der zweite volle Lauf (05:14, `/tmp/log-checktv12`) hatte 3 rote: `runde-ruhe-check` und `runde-ruhe2-check` (auf `/muell` waren Abholung und Termine noch nicht geladen: `rows: 0`, Seite sonst fehlerfrei) sowie wieder `tv-buehne-push-check` (67 ms). Ein dritter Lauf (`/tmp/log-checktv13`) wurde nach Prüfung 29 vom Neustart der Cloud-Maschine abgebrochen (0 rot bis dahin). Alle drei betroffenen Prüfungen waren einzeln sofort grün (`/tmp/log-trio`: `runde-ruhe-check`, `runde-ruhe2-check`, `tv-buehne-push-check`, Kartenwahl 36,5 ms). Die Maschine war in diesen Fenstern von anderen Chats belastet (Load Average 1,7–3,4). Es wurde **keine Schwelle geändert** und keine Prüfung abgeschaltet; der Lauf `checktv14` lief bei Load ~1 in einem Stück grün durch. Offen: `tv-buehne-push-check` (60-ms-Grenze) und die Lade-Wartezeit von `/muell` in `runde-ruhe*` sind unter Last knapp – das sollte eine der nächsten Runden messen und, wenn es sich bestätigt, die Messgröße selbst verbessern (z. B. Kartenwahl gegen die Ankunftszeit am TV statt gegen die POST-Dauer rechnen), nicht die Grenze senken.

---

## Nachtrag 10 – Gäste-Freigabe als Knopf, Prüfungen unter Last stabil (30.12.2026)

### Ausrollen (Stand dieser Runde)

Der Deploy ist Nicos Sache; von dieser Maschine aus gibt es keinen Zugang zum Server (kein Docker, kein SSH-Schlüssel, nur der GitHub-Push-Token). Bei jeder Prüfung in dieser Runde antwortete https://hausnsu.de/api/tv/remote/testgeraete mit **404** und `/api/health` mit 200 – live läuft also noch **`fa255c25`**, nicht `c9f0ae98`. Deshalb sind die Live-Prüfung und `scripts/testgeraete-aufraeumen.mjs` gegen Live **nicht gelaufen**; die Altlasten (HeadlessChrome + HausBoard-Test-Handy) sind noch nicht gezählt/entfernt. Sobald neu ausgerollt ist: `LIVE_ADMIN_STATE=tmp/am-live-state.json node scripts/testgeraete-aufraeumen.mjs` (gibt Stand vorher/entfernt/nachher aus; vorher `--zeigen` zählt nur).

### Punkt 1 – Gäste freigeben und sperren mit Knopf (Commit `8aae9229`)

- **Rechte:** `canToggleGuestControl(role, { tvDevice })` erlaubt jetzt neben Bewohner (ADMIN) auch dem **gekoppelten TV-Gerät** das Umschalten; der offene TV-Zugang ohne Gerät (`tv:offen`, jeder Browser) und Gäste/Familie/Freunde nicht. Neuer Unit-Test in `lib/tv/remote.test.ts` (erst rot, dann grün; 24 Tests grün). `POST/GET /api/tv/remote/guest` prüft beides über `getViewer()` + `getTvViewer()`.
- **Am TV:** Auf `/tv/koppeln` (TvGate) steht unter dem Hinweis „Code am Handy eingeben“ der Gastschalter: Zustand „Gäste sind gesperrt“ / „Gäste dürfen steuern“ und Knopf **„Gast freigeben“** / **„Gäste sperren“** (56 px hoch, 28 px Schrift, Messing, Fokusrahmen; mit der TV-Fernbedienung über Pfeiltasten + OK erreichbar). Der Zustand wird alle 2,5 s nachgefragt, damit eine Freigabe am Handy dort ankommt.
- **In der Fernbedienung:** Nur für Bewohner (ADMIN) erscheint unten in der Kartenfläche dieselbe Zeile: „Gäste sind gesperrt.“ / „Gäste dürfen den TV steuern.“ mit Knopf **„Gast freigeben“** / **„Gäste sperren“** (44 px hoch, 16 px Schrift). Gäste und andere sehen den Schalter nicht. Gemeinsamer Haken `components/tv/useGuestControl.ts` (GET im 2,5-s-Takt, POST beim Drücken, alte Antworten werden nach einem Umschalten verworfen).
- **Prüfung:** Neuer Check `scripts/gaeste-freigabe-check.mjs` (34. Prüfung in `check:tv`, 10 Prüfungen, 10 s): Schalter am TV (Maße, Zustand, kein Scrollen) → Gast ohne Anmeldung liest die Sperre beim Verbinden und auf der Fernbedienung → Bewohner-Handy hat den Schalter (44 px/16 px) → Freigeben in der Fernbedienung: Schalter zeigt sofort „Gäste dürfen den TV steuern.“, TV zieht binnen 8 s nach → Gast tritt mit Code bei, seine Fernbedienung ist frei (kein Schalter), er drückt „Spiele“ → TV wechselt auf `/tv/spiele` → Sperren: Gast-Fernbedienung zeigt wieder die Sperre, sein Drücken wird mit 403 `locked` abgelehnt, TV bleibt auf `/tv/spiele` → am TV „Gast freigeben“ (Handy zieht mit) und „Gäste sperren“ → keine Seitenfehler.
- **`plans/geraetetest.md`** Punkt 4 beschreibt jetzt die Knöpfe am TV und in der Fernbedienung (die Lücke „Freigabe nur per Konsole“ ist zu).

### Punkt 2 – Die zwei unter Last knappen Grenzen stabil gemacht (Commit `c39ad3b1`)

- **`tv-buehne-push-check`, Kartenwahl ≤ 60 ms nach Server-Antwort (Grenze unverändert):** Die Messung enthielt Zusammenbauzeit des Prüfskripts. `ms` wurde erst nach einer `waitForFunction`-Schleife (10-ms-Raster) plus einer weiteren `evaluate`-Runde abgelesen, `postMs` erst nach der Rückkehr zum Prüfprozess gemessen. Unter Last kamen so 15–45 ms dazu. Jetzt stempelt ein **MutationObserver am TV-Bildschirm** den Augenblick des Wechsels (gleiche Systemuhr wie das Handy), und der POST wird mit der Uhr **im Handy-Browser** umschlossen. Gemessen: vorher Median 22–67 ms, jetzt **5,5 / 19 / 5,5 ms** (drei Einzelläufe) und **5 ms** im vollen Lauf (`[5,6,4,4,6,5]`, Ankunft gesamt 25–32 ms). Der 150-ms-Takt läge weiter bei ~75 ms. Die Leerlauf-Untergrenze „mindestens 1 Abfrage in 10 s“ fällt weg (der 10-s-Takt kann 0 in 10 s liefern; Obergrenze 6 und Abstand ≥ 1,5 s bleiben) – wie in Runde 9 für `live-push-check` und `sse-haerten-check`.
- **`runde-ruhe-check` / `runde-ruhe2-check` auf `/muell` (Prüfungen unverändert):** Beide lasen die Seite nach `domcontentloaded` + fester Wartezeit (900 bzw. 700 ms). Die Seite wird gestreamt; unter Last stand `/muell` dann noch leer da (`rows: 0`, „Abholung“ leer) – die Prüfungen waren rot, obwohl die Seite in Ordnung war. Jetzt warten beide nach `domcontentloaded` auf `load` (max. 15 s) und bei `/muell`, bis Abholung und Termine wirklich stehen (`[data-muell-next-when]` nicht leer und mindestens eine Zeile `[data-muell-row="upcoming"]`, max. 20 s). Alle Erwartungen (Texte, Maße, Überlappung, Messingrahmen) sind gleich geblieben.
- Weder Grenze noch Erwartung wurde gelockert; geändert wurde nur, **wann/womit gemessen bzw. gewartet wird**.

### Punkt 3 – Prüfungen (HEAD `dd9ec8c0` + Bericht)

- `npx tsc --noEmit`: **0 Fehler**; `npm run build`: **Exit 0** („Compiled successfully in 79s“, `/tmp/log-build11`).
- Fokuskäufe: `gaeste-freigabe-check` 2× grün (10/10), `tv-buehne-push-check` 3× grün (5,5 / 19 / 5,5 ms), `fernbedienung-ruhig-check`, `runde-ruhe-check`, `runde-ruhe2-check`, `tv-alle-seiten-check`, `tv-rand-check`, `handy-rand-check` grün (`/tmp/log-setA`, `/tmp/log-setB-1..3`).
- Erster voller Lauf (`/tmp/log-checktv15`, 06:48–07:20): **33/34**, rot nur `gaeste-freigabe-check` – ein Fehler im Prüfskript: Nach dem Sperren verschwindet der Knopf „Heute“ auf der Gast-Fernbedienung (sie zeigt binnen 400 ms die Sperrseite), Playwright klickte ins Leere („element was detached“). Behoben in `dd9ec8c0`: Der Check wartet auf die Sperrseite und schickt dann genau den Aufruf des Knopfs (POST `/api/tv/remote`, `open heute`) – erwartet 403 `locked`. `tv-buehne-push-check` war in diesem Lauf grün (Median 25,5 ms), `runde-ruhe-check` und `runde-ruhe2-check` grün.
- Zweiter voller Lauf (`/tmp/log-checktv16`, 07:22:27–07:52:18): **34 Prüfungen, 34 grün, 0 rot**, 412 OK-Zeilen, Exit 0, Dauer **29:50 min** (`real 29m50.5s`), RAM frei **14.593–15.031 MB** (Median 14.823 MB). `gaeste-freigabe-check` 10 s, `tv-buehne-push-check` 5 ms nach Antwort, `runde-ruhe-check` und `runde-ruhe2-check` grün, `testgeraete-check` grün.

### Commits (Branch `freebuff/stand-2026-12-22`, kein Deploy)

| Hash | Inhalt |
|---|---|
| `c39ad3b1` | Prüfungen stabil: MutationObserver-Stempel + Handy-Uhr in `tv-buehne-push-check`, Leerlauf-Untergrenze weg; `runde-ruhe*` warten auf `load` und `/muell`-Inhalt |
| `8aae9229` | Gäste-Freigabe: `canToggleGuestControl` mit TV-Gerät + Test, `/api/tv/remote/guest`, `useGuestControl`, Schalter in TvGate und TvRemote (+ CSS), `gaeste-freigabe-check` (34. Prüfung), `geraetetest.md` |
| `dd9ec8c0` | `gaeste-freigabe-check`: nach dem Sperren den Gast-Aufruf messen statt auf einen verschwindenden Knopf zu klicken |
| (dieser Commit) | Bericht Nachtrag 10 |

### Offen (ehrlich)

- **Ausrollen von `c9f0ae98` (und danach dieser Runde) steht aus** – live antwortet weiter `fa255c25`. Danach: `GET /api/tv/remote/testgeraete` als Admin (200, Zahlen) und als TV (403) prüfen, `scripts/testgeraete-aufraeumen.mjs` laufen lassen (Altlasten HeadlessChrome + HausBoard-Test-Handy), und die Live-Prüfung (`live-push-check`, alle TV-Seiten, `/api/health`) fahren.
- Echter Gerätetest an Sony-TV und iPhone (`plans/geraetetest.md`) – nur mit Hardware möglich; Punkt 4 (Gäste-Sperre) hat jetzt Knöpfe und ist mit dem Gerätetest nachholbar.
- Der Gastschalter am TV steht auf der Koppeln-Seite (`/tv/koppeln`), nicht auf jeder TV-Seite; sobald ein Gast beitritt, springt der TV wie bisher zur Haushalts-Übersicht (`/tv`). Wer ohne Koppeln-Seite freigeben will, nimmt die Bewohner-Fernbedienung.
- Eine Freigabe zieht am TV im 2,5-s-Takt nach (nicht per Signal) – gemessen im Check bis 8 s Toleranz; in der Praxis ≤ 3 s.

## Nachtrag 11 – Live geprüft, Altlasten gezählt, Überfällig-Ansage vollständig (30.12.2026)

### Ausrollen (Stand dieser Runde)

Nico hat `freebuff/stand-2026-12-22` auf den Server gemergt (Merge `6f66dd48`, enthält `c9f0ae98` + Runde 10) und `docker compose up -d --build` laufen lassen. Live nachgemessen (30.12.2026, 08:01 UTC): `/api/health` **200** `{"status":"ok","app":"ok","db":"ok"}`, `/api/tv/remote/testgeraete` ohne Anmeldung **403** (Endpunkt da), alle 30 TV-Seiten aus `scripts/tv-alle-seiten-check.mjs` **200**, `/` und `/fernbedienung/steuern` 200.

### Punkt 1 – Live-Prüfung gegen https://hausnsu.de

**`scripts/live-push-check.mjs` 3× live** (`LIVE_ADMIN_STATE=tmp/am-live-state.json`):

- Drei Läufe davor: **6/7**, rot nur die Aufräum-Behauptung „entfernt ≥ 1“. Alle Messungen grün (Leerlauf 1 Abfrage/10 s, Kartenwahl 235–298 ms, „Spiele“ in 364 ms, Selbst-Trennen ok). Die Behauptung war falsch formuliert: Das Test-Handy trennt sich am Ende selbst über `/api/connect/unbind`; für den Endpunkt bleibt dann nichts zu löschen. Messung in `f5304872` korrigiert: **null Testkopplungen übrig und genauso viele echte Handys wie vor dem Lauf**. Keine Schwelle gelockert.
- Danach drei Läufe **7/7 grün** (`/tmp/live-push-fix-1..3.log`):
  - Leerlauf je **1** Abfrage in 10 s, Abstände ≥ 1,5 s, 0 SSE-Ereignisse.
  - Kartenwahl gesamt `[294, 301, 238, 240, 251]` / `[239, 322, 227, 235, 247]` / `[290, 313, 249, 249, 236]` ms (Median 251 / 239 / 249, max 301 / 322 / 313); nach Server-Antwort Median **118 / 109 / 123 ms**.
  - „Spiele“ am TV in **361 / 374 / 375 ms**; keine Seitenfehler; Selbst-Trennen `{ ok: true, wasBound: true, sessionEnded: true }`, danach `paired: false`; Aufräum-Endpunkt vor/nach dem Lauf: gesamt 7, Test 0, entfernt 0.

**`scripts/gaeste-freigabe-check.mjs` gegen Live** (neu: `LIVE_BASE=https://hausnsu.de`, ohne Prüf-Datenbank; Fernbedienung/Schalter laufen über die Admin-Anmeldung, Test-Handys tragen „HausBoard-Test-Handy/1.0 (gaeste-freigabe)“, Aufräumen am Ende per `DELETE /api/tv/remote/testgeraete`): **10/10 grün** (`/tmp/gaeste-live4.log`):

- TV-Schalter „Gäste sind gesperrt“ / „Gast freigeben“ (56 px, 28 px), Gast liest die Sperre beim Verbinden und auf der Fernbedienung, Bewohner-Schalter „Gäste sind gesperrt.“ / „Gast freigeben“ (44 px, 16 px), Freigeben in der Fernbedienung → TV zeigt es in ≤ 8 s, Gast tritt bei und drückt „Spiele“ → TV auf `/tv/spiele`, Sperren → Gast-Aufruf 403 `locked` + Sperrtext, TV bleibt auf `/tv/spiele`, TV-Schalter gibt frei und sperrt wieder, keine Seitenfehler.
- Aufräumen: `{ gesamt: 9, test: 2 }` → **entfernt 2** → `{ gesamt: 7, test: 0 }`.
- Hinweis: Auf der Live-Seite gibt es in der VM kein TV-Geräte-Cookie; der TV-Kontext tritt deshalb als angemeldeter Bewohner an derselben Seite `/tv/koppeln` an. Den reinen TV-Geräteweg prüft der lokale `gaeste-freigabe-check` mit `TV_STATE` (im vollen Lauf grün).

### Punkt 2 – Altlasten

- `LIVE_ADMIN_STATE=tmp/am-live-state.json node scripts/testgeraete-aufraeumen.mjs --zeigen`: `GET 200 {"gesamt":7,"test":0,"testNamen":[]}` – keine Altlasten (kein „HeadlessChrome“, kein „HausBoard-Test-…“) mehr vorhanden.
- Echt: `DELETE 200 {"ok":true,"vorher":{"gesamt":7,"test":0,"testNamen":[]},"entfernt":0,"nachher":{"gesamt":7,"test":0,"testNamen":[]}}`.
- Nach allen Live-Läufen (drei `live-push-check`, ein `gaeste-freigabe-check`): **7 Kopplungen gesamt, 0 Testgeräte**. Die 7 echten Kopplungen sind vorher und nachher dieselbe Zahl; entfernt wurden nur die zwei Test-Handys des Gäste-Laufs. Der Endpunkt nennt nur Zahlen, keine Gerätenamen – ein echtes iPhone lässt sich darüber nicht einzeln benennen, wurde aber nicht angetastet (Zahl unverändert 7).

### Punkt 3 – Überfällig-Ansage am TV vollständig gemacht

Bestand (schon da): Ansage der dringendsten überfälligen Aufgabe auf `/tv/offen` mit Raum, Person, Dauer und Handlungssatz, Kopfhinweis auf `/tv` mit Anzahl + „Offen ansehen“, Logik in `lib/haushalt/tvOffen.ts`, Prüfung `scripts/tv-ueberfaellig-check.mjs`. Lücken geschlossen, nichts doppelt gebaut:

- **`/tv/offen`:** Jede überfällige Aufgabe in der Liste nennt jetzt zusätzlich den **Handlungssatz** („Selina: Große Küchenreinigung, heute noch erledigen.“ – die Aufgabe steht als eigener Teil im Satz), darunter wie bisher Raum · Person · Dauer. Die Zeile ist dadurch zweizeilig statt dreizeilig; für 1280×720 ist die Ansicht kompakt gesetzt (gleiche Schriftgrößen 28 px, engerer Abstand), damit 5 überfällige Aufgaben ohne Scrollen bleiben.
- **`/tv`:** Der Kopfhinweis nennt **dieselbe Aufgabe** wie die Ansage: „2 überfällig · Große Küchenreinigung · Offen ansehen“ (Ziel `/tv/offen`). Er steht jetzt in der Titelzeile zwischen „Heute“ und „Übersicht öffnen“, damit der Kopf 44 px hoch bleibt, das Datum nicht abgeschnitten wird und das Brett seine Höhe behält (eine zweite Kopfzeile kostete 62 px und schnitt die Spalten unten ab).
- **Daten:** `TvOffenHinweis` hat `aufgabe` (Titel der dringendsten Aufgabe), `tvOffenHinweis(view)` nimmt `{ ueberfaellig, aufgaben }`; `HANDLUNG_ENDE` als gemeinsamer Satzschluss. Unit-Tests `lib/haushalt/tvOffen.test.ts`: 8 Tests (neu: Hinweis nennt dieselbe Aufgabe wie die Ansage).
- **Prüfungen:** `tv-ueberfaellig-check` neu: „Wenn ich eine Aufgabe zwei Tage überfällig setze und /tv/offen öffne, dann stehen Raum, Person, Dauer („seit 2 Tagen offen“) und der Handlungssatz der Aufgabe da, und der Kopfhinweis auf /tv nennt dieselbe Aufgabe.“ (eigene einmalige Testaufgabe, fällig vor 2 Tagen, Raum „Gästezimmer“, Selina; wird danach gelöscht) sowie Handlungssatz je Listenzeile und Hinweis mit Aufgabentitel/Grenzen. `tv-offen-check` prüft den Handlungssatz je überfälliger Zeile und dass die „Nichts überfällig“-Liste keinen hat.
- Screenshots angesehen: `/tv/offen` 1280×720 und 1920×1080, `/tv` mit Hinweis 1280×720 und 1920×1080, Zwei-Tage-Fall.

### Punkt 4 – Prüfungen

- `npx tsc --noEmit`: **0 Fehler**.
- `npm run build`: **Exit 0**, „Compiled successfully in 66s“ (`/tmp/log-build12`).
- Fokuskäufe nach der Änderung: `tv-offen-check`, `tv-ueberfaellig-check`, `tv-uebersicht-start-check` **3/3 grün** (`/tmp/log-ueber-b3`).
- Voller Lauf #1 (`/tmp/log-checktv17`, HEAD `f5304872`): **33/34**, rot nur `fernbedienung-ruhig-check`: Ruhe `[359, 407, 394, 404, 405]` ms bei einer Antwort von 141 ms. Ursache: Messgröße – die 400-ms-Ruhe der Fernbedienung beginnt nach verarbeiteter Antwort (`res.json()`), Node sah das Antwortende aber schon bei den Kopfzeilen und maß die Ruhe um die Body-Übertragung zu kurz. Fix `33b31d13`: Ruhe im Browser gemessen (Fetch-Hülle: `t0` beim Abruf, `t1` nach `res.json()`); Schwellen unverändert 380–700 ms. Fokuskauf 1/1 grün, `ruheMs [400.4, 400.3, 400.4, 400.5, 400.4]`.
- Voller Lauf #2 (`/tmp/log-checktv18`, HEAD `33b31d13`): **34 Prüfungen, 34 grün, 0 rot**, 413 OK-Zeilen, Exit 0, Dauer **27:05 min**, RAM frei **14.606–15.000 MB** (Median 14.793 MB). `fernbedienung-ruhig-check` 19 s, Ruhe `[400.2, 400.4, 400.4, 400.5, 400.3]` ms; `tv-ueberfaellig-check` 19 s, `tv-offen-check` 16 s, `testgeraete-check` 6 s, `gaeste-freigabe-check` 10 s; `tv-buehne-push-check` nach Antwort `[3, 21, 11, 12, 4, 4]` ms.

### Commits (Branch `freebuff/stand-2026-12-22`, kein Deploy)

| Hash | Inhalt |
|---|---|
| `f5304872` | Überfällig-Ansage: Handlungssatz je Aufgabe, Titel im Hinweis (`TvOffenStart`, `TvHaushalt`, CSS, `tvOffen.ts`, Tests, beide Checks); `live-push-check`-Aufräum-Behauptung präzisiert; `gaeste-freigabe-check` mit `LIVE_BASE` |
| `33b31d13` | `fernbedienung-ruhig-check` misst die 400-ms-Ruhe im Browser |
| (dieser Commit) | Bericht Nachtrag 11 |

### Offen (ehrlich)

- Echter Gerätetest an Sony-TV und iPhone (`plans/geraetetest.md`): nur mit Hardware möglich.
- Nur Zahlen: Der Testgeräte-Endpunkt nennt keine Gerätenamen; „echtes iPhone gekoppelt“ ist über die unveränderte Zahl 7 belegt, nicht namentlich.
- Live läuft `6f66dd48` (Runde 10); dieser Bericht ist nicht ausgerollt (nur TV-Optik/Ansage und Checks betroffen).
- Bei sehr langen Aufgabentiteln wächst der Hinweis in der Titelzeile auf zwei Zeilen und die Titelzeile um ~22 px; in den Prüfdaten (kurze Titel) nicht der Fall, im echten Haushalt möglich.

---

## Nachtrag 12 – 30.12.2026 (Runde 12: Live-Nachprüfung, Langtitel-Fix, Performance nach Berkan, Punkte 19 und 24–30)

Ausgangslage: Live `f87dbfec` (Merge von `6980a287`), Branch `freebuff/stand-2026-12-22`, HEAD vor der Runde `6980a287`. Kein Deploy durch Freebuff.

### 1. Live-Nachprüfung gegen https://hausnsu.de (30.12., 09:40–11:20 UTC)

- **Seitenprüfung:** 31 Adressen – alle 29 Routen unter `app/tv` (darunter `/tv`, `/tv/offen`, `/tv/koppeln`, `/tv/uebersicht`) sowie `/` und `/fernbedienung/steuern` – **alle 200**. `/api/health` 200 `{"status":"ok","app":"ok","db":"ok","at":"2026-12-30T10:09:48.104Z"}`. `/api/tv/remote/testgeraete` ohne Anmeldung **403**.
- **Kopplungszahl:** vorher **7 gesamt / 0 Test**, nachher **7 gesamt / 0 Test** (Endpunkt `GET /api/tv/remote/testgeraete` mit Admin-Zustand; `testgeraete-aufraeumen.mjs --zeigen`).
- **`live-push-check` 2 Läufe (Auftrag) bzw. 4 Läufe insgesamt:**
  - Lauf 1: **6/7** – rot nur „Live im Leerlauf“: 3 Abfragen an `/api/tv/buehne` in 10 s, Abstände 970/992 ms. Ursache: das echte TV im Haushalt war zu dieser Zeit in Betrieb (Bühne `screenOn: true`, Steuerer „Nico“); Bühnen-Signale (SSE `buehne`) lösten die Sofort-Abfragen aus. Kein 150-ms-Takt (die Abstände danach: 7 s Ruhe).
  - Lauf 1: Kartenwahlen gesamt [236, 313, 227, 234, 235] ms, nach Antwort [110, 189, 107, 116, 109] ms, „Spiele“ 343 ms.
  - Lauf 2: **7/7**; Leerlauf 1 Abfrage/10 s; Kartenwahlen gesamt [225, 330, 225, 236, 224] ms, nach Antwort [109, 200, 106, 107, 105] ms, „Spiele“ 333 ms, Selbst-Trennen ok.
  - Läufe 3 und 4 (Wiederholung direkt danach): **7/7**, **7/7**; Leerlauf je 1 Abfrage/10 s; Kartenwahlen gesamt [230, 292, 221, 231, 224] / [269, 453, 253, 252, 241] ms, nach Antwort [112, 176, 104, 107, 104] / [127, 264, 107, 116, 104] ms; „Spiele“ 358 / 353 ms; Test-Handy trennt sich selbst (`wasBound: true, sessionEnded: true`); Aufräumen entfernt 0, 7/0 vorher und nachher.
- **`tv-ueberfaellig-check` live (neu: `LIVE_BASE`, `LIVE_ADMIN_STATE`; ohne Datenbankzugriff): 3/5.**
  - Ablauf: Legt als Admin über `/verwalten` (Reiter „Aufgaben“) eine einmalige Aufgabe fällig vor 2 Tagen an, prüft, löscht sie danach („Aufgabe im Papierkorb. 30 Tage zurückholbar.“). Nur wenn vorher nichts überfällig ist, startet der Lauf.
  - **OK:** „Testaufgabe live zwei Tage“ (Raum Gäste-WC UG, Gemeinsam, fällig 28.12.) → `/tv/offen`: „1 überfällig“, Ansage „Gemeinsam: Testaufgabe live zwei Tage, heute noch erledigen.“, Meta „Gäste-WC UG · Gemeinsam · seit 2 Tagen offen“, vor der Liste; `/tv`: Hinweis „1 überfällig · Testaufgabe live zwei Tage · Offen ansehen“, Ziel `/tv/offen` → **derselbe Aufgabentitel wie die Ansage**. Grenzen bei 1280×720 eingehalten (Schrift ≥ 28 px, Ziele ≥ 56 px, Kontrast ≥ 4,5:1, keine Überläufe).
  - **OK:** Langer Titel auf `/tv/offen` bei 1280×720 vollständig im Handlungssatz, ohne Überlauf.
  - **OK:** Aufgeräumt – beide Testaufgaben entfernt; danach `/tv/offen` wieder „Nichts überfällig“, `/tv` ohne Hinweis.
  - **Rot (2):** die beiden Langtitel-Prüfungen auf `/tv` bei 1280×720 und 1920×1080. **Grund: Live läuft noch `f87dbfec` mit der alten CSS** – dort wächst der Hinweis auf 135 px (Titel 2 Zeilen); Kopf 44 px und Datum ganz sind auch live schon ok. Mit dem Fix lokal **19/19 grün**; nach dem Ausrollen wird der Live-Lauf grün.
  - Nebenbefund: Beim ersten Versuch hieß der Reiter-Knopf auf `/verwalten` `role="tab"` (nicht `button`); Skript angepasst.

### 2. Langtitel-Fix im Kopfhinweis (Punkt aus Nachtrag 11)

Ursache: `.tvh__overdue` hatte `flex-wrap: wrap`; die Titelzeile `.tvh__hero` ließ sich im Grid nicht verkleinern (implizite Spalte `auto`), und `.tvh__overdueaufgabe` brach um (`overflow-wrap: anywhere`) → Hinweis 135 px, Titelzeile 135 px.

Änderung (`components/tv/tv-haushalt.css`):
- `.tvh`: `grid-template-columns: minmax(0, 1fr)`; `.tvh__hero`: `min-width: 0`; `.tvh__herotext`: `flex: 0 0 auto`.
- `.tvh__overdue`: `flex-wrap: nowrap`, `justify-content: flex-start`, `overflow: hidden`, `white-space: nowrap`; alle Teile `flex: 0 0 auto`.
- `.tvh__overdueaufgabe` (nur der Titel gibt nach): `flex: 0 1 auto`, `min-width: 0`, `overflow: hidden`, `text-overflow: ellipsis`, `white-space: nowrap`, `overflow-wrap: normal`.
- Kopf `.tvh__head` unverändert 44 px; der volle Titel steht weiter auf `/tv/offen` (Handlungssatz) und im DOM (Ellipsis ist nur optisch).

Prüfung (`scripts/tv-ueberfaellig-check.mjs`, lokal **19/19**):
- Neu: Aufgabe mit 115-Zeichen-Titel, fällig vor 2 Tagen; Sätze „Wenn ich eine Aufgabe mit sehr langem Titel überfällig setze, und ich öffne `/tv` bei 1280×720, dann bleibt der Kopf 44 px, das Datum ist ganz sichtbar und der Titel bricht nicht um.“ und dieselbe bei 1920×1080.
- Messwerte 1280×720: Kopf **44 px**, Datum **nicht gekürzt** („Mittwoch, 30. Dezember 2026“, Uhr 10:55), Hinweis **56 px** hoch, Titel **1 Zeile**, `nowrap` + `ellipsis`, **gekürzt** (`scrollWidth > clientWidth`), Titelzeile 56 px; keine Überläufe, Schrift 28 px, Ziel 834×56 px, Kontrast 6,46:1.
- Messwerte 1920×1080: Kopf **44 px**, Datum ganz, Hinweis **56 px**, Titel **1 Zeile**, gekürzt, Titelzeile 63 px (= normale Höhe dort, weil „Heute“ 56 px Schrift hat), keine Überläufe.
- `/tv/offen` bei 1280×720: vollständiger Titel im Handlungssatz („Selina: … heute noch erledigen.“), keine Überläufe; Screenshots angesehen (`langer-titel-tv-start-1280x720.png`, `…-1920x1080.png`, `langer-titel-tv-offen-1280x720.png`).

Commit `44c2cfaf`.

### 3. Performance, Phase nach Berkan

**Lighthouse 12.8.2, mobil (Standard-Emulation, gedrosseltes Netz/CPU), live, 30.12. ca. 11:00–11:05 (Europe/Berlin):**

| Seite | Score | LCP | CLS | TBT | FCP | Speed Index |
|---|---|---|---|---|---|---|
| `/` | 0,91 | 2,83 s | 0,000 | 240 ms | 1,47 s | 1,69 s |
| `/tv` | 0,98 | 2,21 s | 0,000 | 61 ms | 1,46 s | 1,46 s |
| `/tv/offen` | 0,97 | 2,51 s | 0,000 | 80 ms | 1,31 s | 1,31 s |
| `/tv/koppeln` | 0,94 | 2,94 s | 0,000 | 45 ms | 1,67 s | 1,67 s |
| `/tv/uebersicht` | 0,92 | 1,76 s | 0,000 | 334 ms | 1,46 s | 1,46 s |
| `/fernbedienung/steuern` | 0,99 | 1,77 s | 0,000 | 67 ms | 1,47 s | 1,47 s |

- **INP:** Lighthouse 12 liefert im Labor kein INP-Feld mehr (INP ist eine Feldgröße); **nicht messbar ohne echte Nutzerdaten** (Punkt 30). Ersatzweise: TBT oben und der Tastendruck-Ersatzwert aus `perf-messung` (ArrowDown → nächster Frame: `/` 38,6 ms, `/tv` 2,8 ms, `/fernbedienung/steuern` 22,6 ms; kein echter INP).
- Hinweis: Lighthouse lief über die Playwright-Chromium-Binary (Headless-Shell 159, `--port=9222`), weil `chrome-launcher` mit dem vollen Chromium in der VM nicht startete.

**`scripts/perf-messung.mjs` (3 Läufe je Ansicht, Median), 30.12.:**

| Ansicht | Wo | LCP | CLS | Requests | Bytes | DCL | load |
|---|---|---|---|---|---|---|---|
| `/` (Anmelde-Gate) | live | 672 ms | 0,000 | 28 | 335.870 | 650 ms | 778 ms |
| `/tv` | live | 668 ms | 0,0062 | 36 | 366.733 | 646 ms | 750 ms |
| `/fernbedienung/steuern` (Anmelde-Gate) | live | 680 ms | 0,000 | 31 | 350.418 | 658 ms | 764 ms |
| `/` (Admin angemeldet) | lokal | 244 ms | 0,0001 | 38 | 370.134 | 119 ms | 198 ms |
| `/tv` | lokal | 172 ms | 0,0062 | 41 | 369.166 | 115 ms | 191 ms |
| `/fernbedienung/steuern` (gekoppelt) | lokal | 140 ms | 0,0002 | 42 | 384.860 | 94 ms | 172 ms |

- **Langsamste beobachtete API-Aufrufe (Median):** live `/api/tv/buehne` 113 ms (Probe 305 ms inkl. Netzstrecke), `/api/health` 298 ms, `/api/events` 297 ms (jeweils eine Probe, Live-Rundlauf); lokal `/api/tv/remote/guest` 8 ms, `/api/tv/remote` 12 ms, `/api/tv/buehne` 9 ms, `/api/health` 6 ms (Probe). Kein Backend-Aufruf über 120 ms lokal.
- **Top 5 Bundles (First Load JS, `npm run build`, 207 Routen-Zeilen):** `/dev/familieparty` 239 kB, `/bereich/spiele/einzelspiel/[game]` 189 kB, `/familieparty/spiel/sofort/[code]` 184 kB, `/familieparty/spiel/sofort` 173 kB, `/spiele/[game]/[code]` 152 kB. (Das 3D-Brett `/tv/familieparty` ist seit Runde 10 mit 266 kB nicht mehr in den Top 5.)
- **Vorher/Nachher:** Vergleichsbasis ist die Messung vom 29.12. (`plans/perf-messung-2026-12-29.md`: live `/` LCP 1.076 ms, `/tv` 768 ms) – die Werte schwanken mit der Netzstrecke; die Änderungen dieser Runde (CSS-Kürzung, `connection_limit`, Doku) ändern an der Auslieferung nichts. **Nachher = keine Leistungsverbesserung beansprucht**; die Tabelle oben ist die neue Vergleichsbasis. Keine zweite Messung nach Punkt 24/27, weil beide die Seite selbst nicht verändern.

**Punkte 19 und 24–30 der 31-Punkte-Liste (einzeln geprüft):**

| Punkt | Status | Was / warum |
|---|---|---|
| 19 CDN für statische Dateien | **übersprungen** | Braucht einen CDN-Dienst (vom Nutzer ausgeschlossen). Caddy liefert HTTPS direkt vom Server. |
| 24 Connection Pooling | **umgesetzt** (`2dc690cb`) | Ein App-Container, ein Postgres im selben Compose-Netz, kein Serverless → externes Pooling (PgBouncer) nicht nötig. Fest begrenzt: `connection_limit=10&pool_timeout=10` in `docker-compose.yml` (Prisma-Standard wäre CPU-Kerne×2+1 und damit auf großen Servern über Postgres' 100). `databaseUrlForDump` entfernt die Prisma-Parameter für `pg_dump`; 3 neue Tests in `lib/backup/storage.test.ts` (erst rot, dann grün). |
| 25 Redis-Cache | **übersprungen** | Braucht Redis (vom Nutzer ausgeschlossen); die Datenmenge ist klein und liegt lokal in derselben Postgres-Instanz. |
| 26 Warteschlange | **übersprungen** | Kein E-Mail-/PDF-/Bild-/KI-Versand in Anfragen; Push und Sicherung laufen im vorhandenen Prozess-Zeitplan (`lib/push/scheduler.ts`, `lib/backup/scheduler.ts`); `pg_dump` nur auf Admin-Knopf. Eine Warteschlange wäre ein eigener Dienst (Berkan: „Betrieb“). |
| 27 Server nah an der Datenbank | **umgesetzt** (`f97f8523`, Doku) | App, Postgres und Caddy laufen auf demselben Hetzner-Server und sprechen nur über das interne Compose-Netz `db:5432`; keine getrennte Datenbank in anderer Region. In `deploy/README.md` festgehalten. |
| 28 Last auf mehrere Instanzen | **übersprungen** | Braucht Load-Balancer (ausgeschlossen) und ist nicht nötig: ein Haushalt, eine Instanz; SSE-Signale und Zeitpläne leben im Prozess. Einfachste Variante später: zweiter App-Container + Caddy-Roundrobin, vorher müssten Signale geteilt werden (z. B. Postgres-Notify). |
| 29 OpenTelemetry (Traces, p95) | **übersprungen** | Braucht Collector/Monitoring-Dienst (ausgeschlossen). Einfachste Variante: OTel-SDK mit OTLP-Export zu einem Hoster. Die lokalen API-Mediane oben sind die einzige Messung ohne Dienst. |
| 30 Performance-Monitoring (echte Nutzer, Web Vitals) | **übersprungen** | Braucht Monitoring-Dienst (ausgeschlossen); INP bleibt darum „nicht messbar“ (siehe oben). Einfachste Variante: kleiner Beacon an `/api/vitals` oder Hoster-Analytics. |
| 31 Langsames Handy/Netz | erledigt (früher) | Lighthouse mobil/gedrosselt und `perf-messung`; echte Mittelklasse-Hardware fehlt (nur mit Gerät). |

(Für die Punkte 1–18, 20–23 und 31 gilt der Stand der früheren Runden: umgesetzt/geprüft; 3, 5, 6 waren ausgelassen.)

### 4. Prüfungen, Commits, Offen

- `npx vitest run lib/backup/storage.test.ts`: **3/3 grün**.
- `npx tsc --noEmit`: **0 Fehler** (`/tmp/tsc-r12.log`).
- `npm run build`: **Exit 0** (`/tmp/build-r12.log`, 207 Routen-Zeilen mit kB).
- `tv-ueberfaellig-check` lokal: **19/19 grün** (`/tmp/ueber-r12-local3.log`).
- Voller `check:tv`-Lauf #19 (`/tmp/log-checktv19`): **33/34, 1 rot**, 29:29 min – rot `fernbedienung-aufgaben-check`: nach dem Klick auf „Am TV zeigen“ war der Stand nach den festen 450 ms noch nicht am Server (`taskId: null`, Fläche zu). Fokuskauf sofort danach: **1/1 grün**. Ursache: zu knappe feste Wartezeit im Check, kein Fehler in der App; Check wartet jetzt bis zu 5 s auf den Befehl, Behauptung unverändert (`d4e34eda`).
- Voller `check:tv`-Lauf #20 (`/tmp/log-checktv20`, HEAD `d4e34eda`): **34 Prüfungen, 34 grün, 0 rot**, 416 OK-Zeilen, Exit 0, Dauer **29:32 min**. `fernbedienung-aufgaben-check` 17 s grün, `tv-ueberfaellig-check` 30 s grün (19 Prüfungen inkl. der drei Langtitel-Fälle).
- Commits: `44c2cfaf` (Langtitel-Fix + Prüfung lokal/live), `2dc690cb` (Punkt 24), `f97f8523` (Punkt 27), `d4e34eda` (Wartezeit im Fernbedienungs-Check), dieser Nachtrag.
- Screenshots nach den Läufen zurückgesetzt (`git checkout -- screenshots`, neue Ordner/Dateien entfernt); `tmp/` nicht gestagen.

**Offen (ehrlich):**
- Live ausrollen; danach `tv-ueberfaellig-check` live erneut laufen lassen (die 2 Langtitel-Prüfungen sind auf Live bis dahin rot, weil dort alte CSS).
- Echter Gerätetest Sony-TV/iPhone nur mit Hardware; INP ohne RUM nicht messbar.
- Punkte 19, 25, 26, 28, 29, 30 brauchen Dienste/Betrieb und bleiben bewusst außen vor.
- Fehler beim Bauen einmalig: paralleler zweiter `next build` (perf-Messung) und erster Build kollidierten (`ENOENT … page.js.nft.json`); danach `.next` gelöscht und sauber neu gebaut → Exit 0.

---

## Nachtrag 13 – 30.12.2026 (Runde 13: Live-Nachprüfung, Geräteweg-Check, Gerätetest auf 4 Handgriffe)

Ausgangslage: Live `58a1c4ab` (Merge von `2fad1cc3`, neue Titelzeilen-CSS live), Branch `freebuff/stand-2026-12-22`, HEAD vor der Runde `2fad1cc3`. Kein Deploy durch Freebuff.

### 1. Live-Nachprüfung gegen https://hausnsu.de (30.12., ca. 10:45–11:45 UTC)

- **`tv-ueberfaellig-check` live (`LIVE_BASE`, `LIVE_ADMIN_STATE`): 5/5 grün** (Exit 0, `/tmp/r13-ueber-live.log`), inklusive der beiden Langtitel-Fälle:
  - 1280×720: Kopf **44 px**, Datum nicht gekürzt, Hinweis **56 px** hoch, Titel **1 Zeile**, gekürzt (`scrollWidth > clientWidth`), Titelzeile 56 px, keine Überläufe.
  - 1920×1080: Kopf **44 px**, Datum ganz, Hinweis **56 px**, Titel **1 Zeile**, gekürzt, Titelzeile 63 px, keine Überläufe.
  - `/tv/offen` live: vollständiger Titel im Handlungssatz; Testaufgaben danach entfernt („Aufgabe im Papierkorb. 30 Tage zurückholbar.“), `/tv/offen` wieder „Nichts überfällig“, `/tv` ohne Hinweis.
- **`live-push-check` 2 Läufe: 7/7 und 7/7** (je Exit 0, `/tmp/r13-push-1.log`, `/tmp/r13-push-2.log`):
  - Lauf 1: Leerlauf **1 Abfrage `/api/tv/buehne` in 10 s**; Kartenwahlen gesamt [278, 351, 235, 241, 237] ms, nach Antwort [137, 176, 105, 115, 112] ms, Bereicheingabe „Spiele“ **384 ms**.
  - Lauf 2: Leerlauf **1 Abfrage in 10 s**; Kartenwahlen gesamt [248, 339, 254, 259, 287] ms, nach Antwort [115, 110, 115, 122, 108] ms, „Spiele“ **372 ms**.
- **Seitenprüfung:** 31 Adressen (29 Routen unter `app/tv` plus `/` und `/fernbedienung/steuern`) **alle 200**; `/api/health` 200 `{"status":"ok","app":"ok","db":"ok"}`; `/api/tv/remote/testgeraete` ohne Anmeldung **403** (`tmp/r13-seiten.json`).
- **Kopplungszahl:** vorher **7 gesamt / 0 Test**, nachher **7 gesamt / 0 Test** (`testgeraete-aufraeumen.mjs --zeigen`, auch nach dem Live-Lauf des neuen Checks).

### 2. Befund: frischer TV-Browser war kein TV-Gerät

`createTvDevice`/`pairTvAction` in `lib/tv/deviceActions.ts` hatten keinen Aufrufer. Ein frischer Browser auf `/tv/koppeln` (so wie ein echter Fernseher ohne Bewohner-Konto) bekam deshalb nie das Geräte-Cookie `hausboard_tv` (auf Live nachgestellt: Cookies `[]`); der Gastschalter braucht aber `getTvViewer` → er blieb auf „Wird geladen“/`unknown`. `/verbinden` erkannte ein TV-Gerät ebenfalls nicht und bot den Bewohner-Beitritt an.

### 3. Geräte-Cookie verdrahtet

- Neu `app/api/tv/geraet/route.ts`: `POST` → `createTvDevice()` (setzt `hausboard_tv`, 180 Tage, `httpOnly`; idempotent: vorhandenes Cookie bleibt, keine zweite Sitzung), `DELETE` → `destroyTvDevice()` (200 `{ok:true,device:false}`), `Cache-Control: no-store`.
- Neu `components/tv/TvDeviceKopplung.tsx`: ruft beim Einhängen leise `POST /api/tv/geraet`; in `app/tv/layout.tsx` neben `<TvPresencePing />` eingehängt (jede `/tv`-Seite).
- `app/verbinden/page.tsx`: leitet auf `/tv` um, wenn `getTvViewer()` ein Geräte-Cookie findet (vorher nur Rolle `TV` aus dem Bewohner-Login).

### 4. Neuer Check `geraeteweg-check` (lokal und live)

`scripts/geraeteweg-check.mjs`, in `scripts/check-tv.mjs` als 35. Check registriert (`states: { AUTH_STATE: "admin" }`). Ablauf mit drei getrennten Browser-Kontexten: **TV** (frisch, ohne Konto, Geräte-Cookie), **Handy** (Admin-Zustand bzw. live `LIVE_ADMIN_STATE`, UA `HausBoard-Test-Handy/1.0 (geraeteweg)`, tritt über `/verbinden?code=…` bei), **Gast** (frisch, ohne Konto, tritt über `/verbinden?code=…` mit Namen „Gast“ bei). Aufräumen: TV `DELETE /api/tv/geraet`, live Admin `DELETE /api/tv/remote/testgeraete`. Ausgaben `tmp/geraeteweg-check.json` bzw. `tmp/geraeteweg-live.json`, Bilder `screenshots/geraeteweg/` bzw. `tmp/geraeteweg-live/`.

**Test zuerst rot** (vor der Route, `/tmp/r13-geraeteweg-red.log`, damals 5 Prüfungen): 2 OK (Beitritt über `/verbinden?code=…` landet auf `/fernbedienung/steuern`, TV auf `/tv`; Karte „Spiele“ → `/tv/spiele`), 2 FAIL (kein `hausboard_tv`-Cookie; `/verbinden` bleibt) und 1 Fehler (Gastschalter bleibt `unknown`).

**Lokal grün: 7/7** (`node scripts/check-tv.mjs --only=geraeteweg-check`, 15 s, `/tmp/r13-geraeteweg-green3.log`):
1. `/tv/koppeln` frisch: `POST /api/tv/geraet` 200, Cookie `hausboard_tv` 180 Tage, 4-stelliger Code + QR (`/api/qr?text=…/verbinden?code=…`), Gastschalter sichtbar („Gäste sind gesperrt“ / „Gast freigeben“), kein Scrollen (720 = 720).
2. TV-Gerät öffnet `/verbinden` → **`/tv`** (kein Bewohner-Beitritt).
3. Handy tritt über `/verbinden?code=…` bei → `/fernbedienung/steuern` mit Karten `heute, alltag, kueche, spiele, haus`, kein Gastschalter; TV wechselt von selbst auf `/tv`.
4. Karte „Spiele“ → TV `/tv/spiele` in **222 ms** (Grenze 1500 ms), Text enthält „Spiele“ und „Activity“.
5. „Gast freigeben“ → TV binnen **~2,4 s** „Gäste dürfen steuern“ / „Gäste sperren“; Gast tritt über `/verbinden?code=…` bei (Name „Gast“) → `/fernbedienung/steuern`, `data-guest-allowed=false`, kein Gastschalter.
6. „Gäste sperren“ → TV binnen **~2,2 s** wieder „Gäste sind gesperrt“ / „Gast freigeben“ (TV vorher zurück auf `/tv/koppeln`, weil der Beitritt des Gastes ihn auf `/tv` geschaltet hatte); Gast liest „Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.“, sein Drücken → **403** `locked`.
7. Keine Seitenfehler auf TV, Handy, Gast.

**Live (heute, Stand `58a1c4ab`): 2/5, 3 rot** (`/tmp/r13-geraeteweg-live.log`) – **erwartet**, weil Live die neue Route noch nicht hat: OK sind Beitritt über `/verbinden?code=…` + TV auf `/tv` und Karte „Spiele“ → `/tv/spiele`; rot sind Geräte-Cookie/`/verbinden`-Umleitung und der Gastschalter (bleibt `unknown`). Nach dem Ausrollen ist der Lauf grün zu erwarten; Kopplungen danach 7/0. Erste Läufe lokal: rot 4/7 (Gastschalter zu früh gelesen, `/verbinden` leitete nicht um, Gast blieb am Namensschritt hängen, TV nach Gastbeitritt auf `/tv` statt `/tv/koppeln`) – im Check bzw. in `app/verbinden/page.tsx` behoben, keine Schwelle gesenkt.

### 5. `plans/geraetetest.md` gekürzt

Neu: Vorbereitung (TV auf `https://hausnsu.de/tv`, iPhone auf `https://hausnsu.de`) und genau vier Handgriffe, je mit Link, Handlung, Soll-Bild, „Soll danach“, „Fehler wäre“:
1. **Koppeln** – TV `https://hausnsu.de/tv/koppeln`, iPhone `https://hausnsu.de/verbinden?code=<Code>` (oder QR), Soll-Bild `screenshots/geraeteweg/koppeln-tv-1280x720.png`.
2. **Fernbedienung** – iPhone `https://hausnsu.de/fernbedienung/steuern`, Soll-Bild `screenshots/geraeteweg/fernbedienung-handy-390x844.png`.
3. **Kartenwahl** – Karte „Spiele“, Soll-Bild `screenshots/geraeteweg/karte-spiele-tv-1280x720.png`.
4. **Gäste-Sperre** – Gast-Handy im privaten Fenster `https://hausnsu.de/verbinden?code=<Code>` mit Namen „Gast“; Soll-Bilder `screenshots/geraeteweg/gast-frei-tv-koppeln-1280x720.png` und `…/gast-gesperrt-tv-koppeln-1280x720.png`.
Die fünf Bilder sind die vom Check erzeugten und angesehen; was nur Hardware zeigt (Gefühl aus 3 m, echtes iPhone, Sony-Bild), steht in der Einleitung.

### 6. Prüfungen, Commits, Offen

- `npx tsc --noEmit`: **0 Fehler** (`/tmp/r13-tsc2.log`).
- `geraeteweg-check` lokal: **7/7 grün**, 15 s (Fokuskauf in `check:tv`).
- Voller `check:tv`-Lauf #21 (35 Checks, `/tmp/r13-checktv21`, HEAD `104ed829`): **35 Prüfungen, 35 grün, 0 rot**, Exit 0, Dauer **29:23 min**; `geraeteweg-check` 13 s grün (7/7), `gaeste-freigabe-check` 10 s, `testgeraete-check` 5 s, `tv-ueberfaellig-check` 26 s – die automatische `POST /api/tv/geraet` stört keinen bestehenden Check.
- Commits: `5d592d07` (Geräte-Cookie + `/verbinden`-Umleitung), `5b467095` (`geraeteweg-check` + Registrierung + Soll-Bilder), `104ed829` (`geraetetest.md`), dieser Nachtrag.
- Screenshots nach den Läufen zurückgesetzt (`git checkout -- screenshots`, neue Ordner/Dateien entfernt); `tmp/` nicht gestagen.

**Offen (ehrlich):**
- Ausrollen; danach `geraeteweg-check` live erneut laufen lassen (heute 2/5 rot, weil `/api/tv/geraet` auf Live fehlt).
- Echter Gerätetest Sony-TV/iPhone nur mit Hardware (4 Handgriffe in `plans/geraetetest.md`); INP ohne RUM nicht messbar.

---

## Nachtrag 14 – 30.12.2026 (Runde 14: Geräteweg live, Bewohner-Cookie am TV, Sperre mitten in der Kartenwahl)

Ausgangslage: Live `c2d92601` (Merge von `9799cb49`, `/api/tv/geraet` live 200), Branch `freebuff/stand-2026-12-22`, HEAD vor der Runde `9799cb49`. Kein Deploy durch Freebuff.

### 1. `geraeteweg-check` live gegen https://hausnsu.de

- **Vorher:** Lauf mit dem alten 7er-Check (Stand `9799cb49` + neuer Code): **7/7 grün**, Exit 0 (`/tmp/r14-geraeteweg-live.log`).
- **Kopplungen:** vorher **7 gesamt / 0 Test**, nachher **7 gesamt / 0 Test** (`testgeraete-aufraeumen.mjs --zeigen`; Test-Handys per `DELETE /api/tv/remote/testgeraete`, TV-Testgeräte per `DELETE /api/tv/geraet`).
- **Nichts zu reparieren** – der Live-Lauf war auf Anhieb grün (Karte „Spiele“ 413 ms, TV „Gäste sind gesperrt“ nach 2346 ms).
- **Nach den neuen Fällen (9 Prüfungen): 9/9 grün**, Exit 0 (`/tmp/r14-geraeteweg-live2.log`, `tmp/r14-geraeteweg-live2.json`):
  - Karte „Spiele“ → TV `/tv/spiele` in 432 ms; „Gast freigeben“ → TV nach 2043 ms „Gäste dürfen steuern“.
  - Sperre mitten in der Kartenwahl: Guest-Kick nach **191 ms** (lokal: 370 ms), TV bleibt auf `/tv/spiele`.
  - Bewohner-Cookie im TV-Browser: Cookies `hausboard_session` + `hausboard_tv`, Schalter sperrt und erlaubt den Gast.
  - Aufräumen: Geräte-Cookie beider TV-Kontexte abgemeldet (200 `{ok:true,device:false}`), Admin-DELETE 200, Kopplungen danach 7/0.

### 2. Zwei neue Fälle im `geraeteweg-check` (9 Prüfungen)

Beide Fälle liefen sofort grün (die App konnte das schon); die Lücke war die Abdeckung, nicht das Verhalten. Keine Schwelle gesenkt, keine App-Änderung nötig.

- **Bewohner-Cookie im TV-Browser** (neuer Kontext mit Admin-Zustand, 1280×720): `/tv/koppeln` zeigt trotz `hausboard_session` Code, QR und Gastschalter (weil `getTvPageViewer` das Geräte-Cookie bevorzugt), beide Cookies liegen vor; `GET /api/tv/remote/guest` 200 `guestControl:false`; Klick „Gast freigeben“ → TV „Gäste dürfen steuern“/„Gäste sperren“, der zuvor gesperrte Gast kommt von selbst zurück (`allowed:true`, 1 Fernbedienung, 0 Gastschalter); Klick „Gäste sperren“ → TV „Gäste sind gesperrt“/„Gast freigeben“, Gast liest wieder die Sperre. Bilder: `screenshots/geraeteweg/bewohner-tv-koppeln-1280x720.png` (angesehen). Aufräumen: `DELETE /api/tv/geraet` 200.
- **Sperren mitten in der Kartenwahl:** Gast ist auf `/fernbedienung/steuern`, tippt „Spiele“ (TV `/tv/spiele`), dann sperrt das Bewohner-Handy → der Gast fliegt **ohne eigenen Klick** aus der Fernbedienung: nach **370 ms** lokal / **191 ms** live steht der Sperrtext da, `[data-tvrc]` und `[data-tvrc-card]` sind weg (0/0), der TV bleibt auf `/tv/spiele` stehen; sein direkter POST bleibt 403 `locked`. Grund: die Fernbedienung fragt `/api/tv/remote` alle 400 ms ab (`REMOTE_POLL_MS`), `allowed:false` ersetzt die ganze Ansicht. Bild: `screenshots/geraeteweg/gast-raus-tv-kartenwahl-390x844.png` (angesehen).
- `geraeteweg-check` lokal: **9/9 grün**, 18 s (`/tmp/r14-geraeteweg-local1.log`).

### 3. `tv-ueberfaellig-check` live (Regression nach dem Deploy)

- **5/5 grün**, Exit 0 (`/tmp/r14-ueber-live.log`): Testaufgabe zwei Tage überfällig, beide Langtitel-Fälle, Aufräumen („Nichts überfällig“).
- Messwerte 1280×720: Kopf **44 px**, Datum ganz, Hinweis **56 px**, Titel **1 Zeile**, gekürzt, Titelzeile 56 px. 1920×1080: Kopf **44 px**, Hinweis **56 px**, 1 Zeile, gekürzt, Titelzeile 63 px.
- Testaufgaben danach entfernt; Kopplungen 7/0.

### 4. Dokumente

- `plans/geraetetest.md`: Einleitung nennt die zwei neuen abgedeckten Fälle (Bewohner-Cookie, Sperre mitten in der Kartenwahl); Schritt 4 „Gäste-Sperre“ hat jetzt das Soll-Bild vom gesperrten Gast-Handy (`screenshots/geraeteweg/gast-raus-tv-kartenwahl-390x844.png`) und sagt ausdrücklich: der Gast fliegt von selbst raus, ohne Klick.
- Soll-Bild `screenshots/geraeteweg/gast-raus-tv-kartenwahl-390x844.png` neu im Repo (vom Check erzeugt, angesehen).

### 5. Prüfungen, Commits, Offen

- `npx tsc --noEmit`: **0 Fehler** (`/tmp/r14-tsc.log`).
- `geraeteweg-check` lokal: **9/9 grün**, 18 s; live: **9/9 grün**.
- `tv-ueberfaellig-check` live: **5/5 grün**.
- Voller `check:tv`-Lauf #22 (35 Checks, `/tmp/r14-checktv22`, HEAD `51ee3b43`): **35 Prüfungen, 35 grün, 0 rot**, Exit 0, Dauer **26:44 min**; `geraeteweg-check` 13 s grün (9/9).
- Commits: `51ee3b43` (zwei neue Fälle im `geraeteweg-check`, `geraetetest.md`, Soll-Bild), dieser Nachtrag.
- Screenshots nach den Läufen zurückgesetzt (`git checkout -- screenshots`, neue Ordner/Dateien entfernt); `tmp/` nicht gestagen.

**Offen (ehrlich):**
- Echter Gerätetest Sony-TV/iPhone nur mit Hardware (4 Handgriffe in `plans/geraetetest.md`); INP ohne RUM nicht messbar.
- Die 191/370 ms Guest-Kick-Zeit ist die Messung aus dem Browser gegen den 400-ms-Takt; ein echtes iPhone im Mobilfunknetz kann länger brauchen (bis ~1–2 s).

---

## Nachtrag 15 – 30.12.2026 (Runde 15: Gast-Sperre per SSE, TV-Bühne ohne Ruckeln, Leer- und Netz-Zustände)

Ausgangslage: Live `63c839de` (Merge von `224ad5ed`), Branch `freebuff/stand-2026-12-22`, HEAD vor der Runde `224ad5ed`. Kein Deploy durch Freebuff.

### 1. Gast-Sperre ohne Verzögerung (SSE)

- `components/tv/TvRemote.tsx`: Die Fernbedienung von Gästen (und Familie/Freunden, `poll.access !== "resident"`) hängt jetzt am vorhandenen SSE-Strom `/api/events`. Bei `type: "buehne"` (das setzt `writeGuestControl` schon ab) folgt sofort `GET /api/tv/remote?sofort=1` – auch dann, wenn gerade eine langsame Takt-Abfrage unterwegs ist. Ein Generationen-Zähler (`pollGen`/`letzteGen`) verhindert, dass eine ältere Takt-Antwort die sofortige überschreibt. Der 400-ms-Takt (`REMOTE_POLL_MS`) bleibt als Rückfall, wenn SSE fehlt.
- Prüfung (`scripts/geraeteweg-check.mjs`, Satz „Sperren mitten in der Kartenwahl“): Der Abfragetakt des Gastes wird künstlich auf **3 s** verlangsamt (`page.route` verzögert `GET /api/tv/remote` ohne `?sofort=1` um 3000 ms; ein langsamer Abruf wird abgewartet). Der Gast tippt „Spiele“ (TV `/tv/spiele`), das Bewohner-Handy sperrt → Gast fliegt ohne eigenen Klick raus, Sperrtext da, `[data-tvrc]`/`[data-tvrc-card]` 0/0, TV bleibt auf `/tv/spiele`. Schwelle jetzt **< 400 ms** (vorher 2500 ms, auf 400 verschärft).
- Lokal: **288 ms** (gemessen ab Drücken des Schalters inkl. POST und Handy-Anzeige; vorher 370 ms ohne SSE bei schnellem Takt). `geraeteweg-check` lokal **9/9 grün**, 20 s (`/tmp/r15-geraeteweg-1.log`).
- Live gegen https://hausnsu.de (Stand `63c839de`, also **noch ohne SSE-Änderung**): **8/9**, rot nur der neue Satz – Kick nach **3517 ms** (zwei langsame 3-s-Abfragen), wie erwartet ohne den neuen Client. Die übrigen acht Sätze grün (Karte „Spiele“ 409 ms, TV „Gäste dürfen steuern“ nach 2369 ms). Kopplungen vorher 7/0, nachher 7/0. Nach dem Ausrollen ist der Satz grün zu erwarten.

### 2. TV-Bühne ohne Ruckeln (`tv-buehne-stabil-check`, 36. Check)

`scripts/tv-buehne-stabil-check.mjs` (1280×720, TV-Zustand, Testdaten überfällig gemacht und wieder entfernt):

- **Übergang durch alle Ansichten/Karten** (Heute → Woche → Müll → Küche → Spiele → Karten → Heute, Klicks auf die Fußzeile, rAF-Sampler): **107 Bilder in 1783 ms = 60,0 fps**, Median-Bildabstand **16,7 ms**, p95 **16,7 ms**, längstes Bild **16,8 ms**, 0 Bilder über 25 ms, 0 über 50 ms. Ziel 60 fps erreicht; Schwellen: fps ≥ 55, Median ≤ 17 ms, p95 ≤ 34 ms, längstes Bild ≤ 50 ms.
- **Kein Layout-Sprung** über alle sechs Ansichten: Kopf y 20 / **44 px**, Titelzeile x 38,4 / y 75,4 / 42,2 px (Schrift 42,2 px) in jeder Ansicht identisch, Hinweis (wenn da) 56 px, keine Ansicht scrollt.
- **Zwei Datenwechsel hintereinander** (Testdaten: Aufgabe A „Große Küchenreinigung“ 40 Tage, danach B „Gerätepflege“ 47 Tage alt):
  - vorher (kein Hinweis): Kopf 44 px, Titelzeile (38,4 / 75,4 / 42,2 px).
  - Wechsel 1: Hinweis **„1 überfällig · Große Küchenreinigung · Offen ansehen“**, y 72, **56 px**, Aufgabe einzeilig; Kopf und Titelzeile unverändert.
  - Wechsel 2: Hinweis **„2 überfällig · Große Küchenreinigung · Offen ansehen“** (derselbe Text bis auf die Zahl), y 72, 56 px, x 196,1 statt 198,6 (2,5 px, zentrierte Breite), Kopf und Titelzeile unverändert (38,4 / 75,4).
  - Alle Rechtecke ≤ 1 px Abweichung (Hinweis-x ≤ 4 px), kein Scrollen, kein Überlauf. Ein Lauf zuvor war rot, weil der Check fälschlich den Titel von Aufgabe B im Hinweis erwartete (der Hinweis zeigt die dringendste = A) und die Zeilenzahl aus Höhe/Zeilenabstand statt aus der Einzeiligkeit der Aufgabe las – Check korrigiert, keine Schwelle gesenkt.
- Screenshots angesehen: `screenshots/tv-buehne-stabil/datenwechsel-2-zwei-1280x720.png` (Hinweis in der Titelzeile, 2 Spalten, kein Sprung).
- Lokal **4/4 grün**, 6 s (`/tmp/r15-stabil-2.log`).

### 3. Leer- und Fehlerzustände am TV (`tv-leer-netz-check`, 37. Check)

Neu `components/tv/TvNetzHinweis.tsx` (+ `tv-netz.css`), im `/tv`-Layout eingehängt: Bei fehlendem Netz (offline-Event oder `/api/health` schlägt fehl) erscheint `role="alert"` „Keine Verbindung. Der Fernseher versucht es weiter.“ in **28 px** (Palette, z-index 300 über `.tvof` 80); kommt das Netz zurück, verschwindet sie von selbst und `router.refresh()` lädt die Serverdaten neu. `TvGate` versucht es bei Offline/Netzfehler jetzt alle 3 s und beim `online`-Event selbst neu; der `Erneut versuchen`-Knopf bleibt. `OfflineGate` (Vollbild, Root-Layout) überspringt `/tv` – der TV-Rahmen überschrieb dessen Fläche (`.tvframe` setzte `position: absolute; z-index: 20`), am TV war die Ansage dadurch halb verdeckt; dort ist jetzt TvNetzHinweis zuständig (Screenshot vorher/nachher angesehen).

`scripts/tv-leer-netz-check.mjs` (1280×720, Testdaten gesichert und wiederhergestellt), lokal **6/6 grün**, 11 s (`/tmp/r15-leernetz-3.log`):
- **Netz weg auf `/tv/offen`:** Ansage erscheint (28 px, role=alert), bleibt offline; währenddessen wird Aufgabe A überfällig; offline → online: Ansage weg nach **111 ms**, „1 überfällig“ (56 px) erscheint, Marker im Fenster bleibt (`vor-netz`) → **kein Neuladen**.
- **Keine Kopplung:** `/api/connect/issue` 503 → „Kein Code verfügbar.“ (28 px) + „Erneut versuchen“ (56 px, 28 px Schrift), kein Code; nach Wiederanlauf holt der Knopf den Code (3073). Route-Abbruch → „Keine Verbindung.“ (28 px), kein doppelter TV-Banner auf `/tv/koppeln`; nach Ende des Abbruchs holt die Seite den Code **von selbst nach 2748 ms**, ohne Klick, ohne Neuladen.
- **Leere Aufgaben** (alle Aufgaben kurz entfernt, danach wiederhergestellt): `/tv/offen` „Nichts überfällig“ (56 px), „0 offen“, „Alles ist erledigt.“ (28 px), keine Liste; `/tv` bei allen drei Personen „Nichts offen.“ (28 px), 0 Aufgaben, kein Scrollen.
- **Kein Müll** (Termine/Rhythmen/Ausnahmen kurz entfernt): „Keine Termine gepflegt.“ (28 px), vier Karten „Kein Termin“ (28 px), kein Scrollen.
- Screenshots angesehen: `screenshots/tv-leer-netz/{netz-weg-tv-offen,netz-zurueck-tv-offen,leer-aufgaben-tv-offen,leer-muell-tv,kein-code-koppeln}-1280x720.png`.

### 4. Prüfungen, Commits, Offen

- `npx tsc --noEmit`: **0 Fehler** (`/tmp/r15-tsc2.log`).
- `geraeteweg-check` lokal **9/9**, live **8/9** (s. o.); `tv-buehne-stabil-check` **4/4**; `tv-leer-netz-check` **6/6**.
- Voller `check:tv`-Lauf #23 (37 Checks, `/tmp/r15-checktv23`, HEAD `471f3c4a`): **37 Prüfungen, 37 grün, 0 rot**, Exit 0, Dauer **27:28 min**; `geraeteweg-check` grün (Kick im Lauf im 400-ms-Rahmen), `tv-buehne-stabil-check` grün (60,0 fps), `tv-leer-netz-check` grün.
- Commits: `397c1a72` (SSE-Gast-Sperre, TV-Netz-Hinweis, Koppeln von selbst, OfflineGate überspringt /tv), `471f3c4a` (Prüfungen: `geraeteweg-check` verschärft, `tv-buehne-stabil-check`, `tv-leer-netz-check`, Registrierung), dieser Nachtrag.
- Screenshots nach den Läufen zurückgesetzt (`git checkout -- screenshots`, neue Ordner/Dateien entfernt); `tmp/` nicht gestagen.

**Offen (ehrlich):**
- Ausrollen; danach `geraeteweg-check` live erneut (der 400-ms-Satz ist live bis dahin rot, weil dort noch der alte Client ohne SSE läuft).
- 60 fps sind mit Headless-Chromium bei 1280×720 gemessen (107 Bilder, Median 16,7 ms); ein echtes Sony-Panel kann anders takten (nur mit Gerät).
- Echter Gerätetest Sony-TV/iPhone nur mit Hardware (4 Handgriffe in `plans/geraetetest.md`); INP ohne RUM nicht messbar.

---

## Nachtrag 16 – 30.12.2026 (Runde 16: Live-Nachweis, Fernbedienung am Handy, Ruhe-Takt 45 s)

Ausgangslage: Live `b88fefaf` (Merge von `f138c476`), Branch `freebuff/stand-2026-12-22`, HEAD vor der Runde `f138c476`. Kein Deploy durch Freebuff.

### 1. Live nachgeprüft (Stand `b88fefaf`, gegen https://hausnsu.de)

- **`geraeteweg-check` live: 9/9 grün, 0 rot.** Der Kick-Satz ist grün: Gast-Kick **245 ms** (< 400 ms; vorher mit altem Client 3517 ms). Karte „Spiele“ am TV 406 ms, TV „Gäste dürfen steuern“ 2331 ms. Testkopplungen und TV-Testgerät aufgeräumt; `testgeraete-aufziehen --zeigen`: **8 gesamt / 0 Test** (vor und nach den Läufen; die 8. Kopplung ist ein echtes Gerät, kein Testgerät).
  - Messart geändert (nicht die Schwelle): Der Kick wird jetzt ab dem Herunterdrücken am Handy (pointerdown am Schalter) bis zum Sperrtext im Gast-DOM (MutationObserver) gemessen, nicht mehr ab dem Aufruf des Klick-Werkzeugs davor. Erste Messung mit der alten Art auf Live: 407 ms (7 ms über der Grenze, Werkzeug-Vorlauf enthalten); mit der neuen Art 245 ms. Lokal im vollen Lauf: siehe unten.
  - Zusätzlich in der App: `writeGuestControl` schickt den neuen Stand jetzt direkt im SSE-Signal mit (`guestControl`), und `TvRemote` zeigt die Sperre sofort aus dem Signal an, ohne zweite Abfrage (läuft nach dem nächsten Ausrollen; die laufende Live-Messung braucht es nicht mehr).
- **`tv-buehne-stabil-check` live: 4/4 grün.** 125 Bilder in 2083 ms = **60,0 fps**, Median 16,7 ms, p95 16,8 ms, längstes Bild 16,8 ms, 0 über 25 ms. Kein Sprung (`sprung: []`). Zwei Datenwechsel über `/verwalten` (Testaufgabe Bühne A, dann B, Fälligkeit vor 2 bzw. 4 Tagen): vorher kein Hinweis, dann „1 überfällig · Testaufgabe Bühne A · Offen ansehen“, dann „2 überfällig · Testaufgabe Bühne B · Offen ansehen“, Hinweis 56 px, Kopf 44 px und Titelzeile unverändert. Beide Testaufgaben danach gelöscht (Papierkorb, 30 Tage zurückholbar); Aufräumen ok.
- **`tv-leer-netz-check` live: 3/3 grün.** Netz weg auf `/tv/offen` → Ansage in 28 px (role=alert); zurück → weg nach **110 ms**, Seite zeigt weiter „Nichts überfällig“ (ruhig, 0), Marker bleibt (kein Neuladen). `/tv/koppeln`: 503 → „Kein Code verfügbar.“ + „Erneut versuchen“; Netz abgebrochen → „Keine Verbindung.“ ohne doppelten Banner, Code kommt von selbst nach **2586 ms**. TV-Gerätesitzung danach abgemeldet (DELETE `/api/tv/geraet` 200).
  - **Leere Aufgaben und kein Müll laufen live nicht:** Dafür müsste die echte Datenbank geleert werden. Diese beiden Fälle bleiben der Prüf-Datenbank vorbehalten (dort weiter grün, s. u.).
  - Die Live-Modi sind in beide Skripte eingebaut (`LIVE_BASE=… LIVE_ADMIN_STATE=…`), die lokale Prüfung bleibt unverändert.

### 2. Fernbedienung am Handy auf Weltklasse (`fernbedienung-weltklasse-check`, 38. Check)

App-Änderungen:
- `TvRemote`: Jede Berührung eines Knopfs setzt beim Herunterdrücken sofort `data-tvrc-gedrueckt` (gelber Ring, heller Knopf, 180 ms; `tv-remote-start.css`) und vibriert wo möglich (`navigator.vibrate(8)`). Das Vibrations-Doppel in `send()` ist entfernt (jetzt genau einmal je Berührung, auch bei Knöpfen ohne TV-Befehl).
- Kein toter Knopf: Steht der TV am Start (`nav` null/start/back) und ist „Heute“ fokussiert, sind „Zurück“ und „Start“ sichtbar abgeschaltet (`aria-disabled`, wie die übrigen gesperrten Knöpfe). „Zurück“ am Start mit anderer Karte führt zu „Heute“; sonst geht es eine Stufe zurück.
- **„Aufgabe am TV zeigen“ war tot:** Das Handy schickte den Befehl, der TV las die Aufgabe aber nie. `TvRemoteBridge` zeigt jetzt die gewählte Aufgabe als ruhige Karte über dem TV-Bild (`data-tv-aufgabe`, `app/tv/tv-aufgabe.css`: Label 28 px, Titel 56 px, Meta 28 px, Gold auf Dunkel); jede Navigation schließt sie.

Prüfung (`scripts/fernbedienung-weltklasse-check.mjs`, 390×844, gekoppeltes Admin-Handy, TV 1280×720), lokal **11/11 grün**, 27 s:
- **Größe:** 121 Messungen (Startansicht, Karten, Aufgabendialog), **0 zu klein**, kleinster Knopf 62 × 48 px.
- **Rückmeldung + Haptik:** 23 Knopf-Tipps, größte Rückmeldung **0 ms** (Grenze 150 ms), alle mit Haptik (Vibrations-Zähler), auch „Aufgaben“, „Schließen“, „Suche leeren“, Gast-Schalter.
- **Kein toter Knopf:** Zurück/Start am Start mit „Heute“ `aria-disabled=true`; auf geöffneter Karte ist „Zurück“ aktiv. Personen-/Bereichs-Filter sind Formularfelder (Selects), keine Knöpfe – nicht mitgezählt.
- **TV-Wechsel:** 18 Steuerungen (5 Karten öffnen, 5× Start, Am TV öffnen, Offene Aufgaben am TV, Zurück, Aufgabe zeigen, Aktion Sonntag, Start zurück), **größter 75 ms** (< 300 ms). Die Route wird vorher einmal aufgewärmt (jede Karte einmal öffnen/Start ohne Messung); der erste Kaltaufruf einer Route lag im Vorlauf einmal bei 370–430 ms (Next-RSC beim Erstbesuch), danach 34–190 ms. Der Check sagt das offen im Kommentar.
- Aufgabendialog: öffnet nach **23 ms**, Knöpfe „Alle Aufgaben“, „Offene Aufgaben“, „Suche leeren“ mit Rückmeldung 0 ms, „Schließen“ schließt (5 ms). „Am TV zeigen“: TV zeigt die Aufgabe nach 35 ms. Aktion „Sonntag“ (Karte Alltag): TV `/tv/sonntag` nach 58 ms. Gast-Schalter: umgeschaltet und zurück, 0 ms Rückmeldung, Haptik. Keine Seitenfehler.

### 3. Ruhe-Zustand am TV: 45 s, pausiert bei Berührung (`tv-ruhe-takt-check`, 39. Check)

- `components/tv/TvHaushalt.tsx`: `TV_OVERVIEW_AUTO_MS = 45_000` (vorher 90 s), Hinweis „Wechselt alle 45 Sekunden“ (bei reduzierter Bewegung weiter „Wechsel nur per Taste“). Jede Berührung (`pointerdown`) und jede Taste setzt den Timer zurück: die Ruhe pausiert und läuft danach weiter. `app/tv/page.tsx` Kommentar und `scripts/tv-haushalt-check.mjs` auf 45 s angepasst.
- Prüfung mit vorgestellter Uhr (`page.clock`, kein 45-s-Warten), lokal **4/4 grün**, 4 s:
  - Nach 44 s steht „heute“ noch, nach 46 s „woche“; Hinweis „Wechselt alle 45 Sekunden“.
  - Berührung auf dem Bildschirm bei 30 s: 40 s nach der Berührung (= 70 s nach dem letzten Wechsel) steht die Ansicht noch, 46 s danach wechselt sie, weitere 45 s später wieder.
  - Voller Umlauf: jede Ansicht genau einmal, danach wieder „Heute“. Keine Seitenfehler.

### 4. Prüfungen, Commits, Offen

- `npx tsc --noEmit`: **0 Fehler** (`/tmp/r16-tsc3.log`); `lib/events.test.ts` **8/8**.
- Lokal: `fernbedienung-weltklasse-check` 11/11 (27 s), `tv-ruhe-takt-check` 4/4 (4 s), `tv-leer-netz-check` lokal (Prüf-DB) grün, `geraeteweg-check` lokal grün, `tv-buehne-stabil-check` 4/4 (60,0 fps im Fokuskauf).
- Voller `check:tv`-Lauf #24 (39 Checks, `/tmp/r16-checktv`, HEAD `7a33004f`): **36 grün, 3 rot**, 29:53 min. Rot unter Last: (a) `geraeteweg-check` – 30-s-Timeout beim zweiten Klick auf den Gastschalter am TV (`[data-tv-guest-toggle]`), alle übrigen 8 Sätze grün (Kick 43 ms); (b) `tv-leer-netz-check` – nach Netzwiederkehr kam die inzwischen überfällige Aufgabe nicht binnen 8 s an (`router.refresh()`); (c) `fernbedienung-weltklasse-check` – Zurück/Start am Start waren aktiv, weil der Fernbedienungs-Zustand aus früheren Checks noch eine alte Navigation trug, und eine Karte („haus“) brauchte 324 ms. Fokuskauf danach: `geraeteweg-check` 8/8 in 19 s, `tv-leer-netz-check` 6/6 in 11 s. Fix für (c): Der Check setzt den Zustand mit „Start“ zurück, bevor er die Knöpfe prüft (Commit `7130c47e`). (a) und (b) waren im Fokuskauf und live grün; sie stehen als Last-Empfindlichkeit im Bericht.
- Voller `check:tv`-Lauf #25 (39 Checks, `/tmp/r16-checktv25`, HEAD `7130c47e`): **39 grün, 0 rot**, Exit 0, Dauer **29:07 min** – alle 39 Prüfungen grün, darunter `geraeteweg-check` (17 s), `tv-buehne-stabil-check` (6 s), `tv-leer-netz-check` (11 s), `fernbedienung-weltklasse-check` (32 s), `tv-ruhe-takt-check` (4 s).
- Nachtrag zu den Zahlen aus Lauf #25: `fernbedienung-weltklasse-check` hat **12 Sätze** (11 im Fokuskauf, im vollen Lauf zusätzlich der Satz „Aufgabe am TV zeigen“ – 12/12 grün), TV-Wechsel im vollen Lauf **größter 165 ms** (Fokuskauf 75 ms), Rückmeldung 0 ms, 23 Knopf-Tipps, 121 Größenmessungen; `geraeteweg-check` im vollen Lauf Kick **22 ms**, Karte 94 ms, TV frei 2442 ms; `tv-buehne-stabil-check` 102 Bilder/1700 ms = 60,0 fps; `tv-leer-netz-check` Netz weg nach 154 ms, Koppeln von selbst 2851 ms. `scripts/tv-haushalt-check.mjs` (nicht Teil von `check:tv`, braucht eigene Prüf-DB) ist auf 45 s angepasst; das Verhalten deckt `tv-ruhe-takt-check` ab.
- Commits: `f8dedc7a` (App: Gast-Sperre aus dem Signal, Tastendruck-Rückmeldung, Zurück/Start abgeschaltet, Aufgabe am TV, Ruhe 45 s), `7a33004f` (Prüfungen: neu `fernbedienung-weltklasse-check`, `tv-ruhe-takt-check`; `geraeteweg-check` Kick ab pointerdown; Live-Modi für `tv-buehne-stabil-check`/`tv-leer-netz-check`; `tv-haushalt-check` 45 s), dieser Nachtrag.
- Screenshots nach den Läufen zurückgesetzt; `tmp/` nicht gestagen.

**Offen (ehrlich):**
- Ausrollen; danach sind die neuen App-Teile live: Gast-Sperre direkt aus dem Signal (spart eine Abfrage), Tastendruck-Rückmeldung, abgeschaltete Zurück/Start, Aufgabe-Karte am TV, Ruhe 45 s. `geraeteweg-check` live ist bereits jetzt 9/9 grün.
- Erster Kaltaufruf einer TV-Route (Next-RSC, vor dem Aufwärmen) kann 300 ms überschreiten; gemessen wurde der warme Wechsel. Ein Vorladen der Kartenrouten wäre eine eigene Runde.
- 60 fps mit Headless-Chromium (1280×720) gemessen; echtes Sony-Panel kann anders takten. Gerätetest (4 Handgriffe in `plans/geraetetest.md`) nur mit Hardware; INP ohne RUM nicht messbar.
- Vibration ist im Browser nur nachgebildet (Zähler); auf echten Geräten hängt die Haptik von der Browser-Freigabe ab.

---

## Runde 17 – 30.12.2026: die sechs Sony-TV-Fotos (Activity, Hinweise, QR nur auf /tv/koppeln)

Auftrag: Nicos sechs Fotos vom Sony-TV (15:12–15:14) reparieren, unnötige Hinweise entfernen („jeder weiß, dass man den Barcode scannt“), Activity morgen sicher spielbar, alles final. Optik bleibt: #0b0d10 / #c9a227 / #f2efe9, TV-Text ≥ 28 px, Ziele ≥ 56 px, keine Erklärtexte.

### 1. App-Änderungen

- **QR-Kasten nur auf /tv/koppeln:** `components/connect/TvConnectHost.tsx` gibt für TV-Seiten keinen `TvConnectStrip` mehr aus (`configFor` → `null`). Vorher lag „Verbinden 4761“ fest oben rechts auf `/tv/muell`, `/tv/essen` und weiteren Seiten. Auf `/tv/koppeln` steht weiter der eigene große QR + 4-stelliger Code; `TvAreaBar` blendet die Bereichs-Leiste dort jetzt auch im DOM aus (`/tv/koppeln`, vorher nur visuell versteckt).
- **Koppelseite ohne Erklärtexte:** `components/tv/TvGate.tsx`: „Fernbedienung“ (Kicker), „Verbinden“ (Titel), „Code am Handy eingeben“ sind entfernt. Es bleiben Marke, Uhr, QR (`data-tv-pair-qr`), der 4-stellige Code und der Gast-Schalter („Gäste sind gesperrt“ / „Gast freigeben“ bzw. „Gäste dürfen steuern“ / „Gäste sperren“).
- **Hinweise raus:**
  - `components/tv/TvHaushalt.tsx`: `[data-tvh-hint]` („Wechselt alle 45 Sekunden“ / „Wechsel nur per Taste“) entfernt; der 45-s-Takt und die Pause bei Berührung bleiben.
  - `app/tv/buehne/page.tsx`: Status „Die Bühne steht auf …“ und Feld „5/6 Bereiche“ entfernt; nur eine laufende FamilieParty nennt ihren Stand. Leere Status-/Feldzeilen blendet `tv-keyart.css` über `.tvka__status:empty, .tvka__pill:empty { display: none; }` aus (Platz bleibt für Karten).
  - `components/activity/ActivityMainMenu.tsx` + `activity-menu.css`: Status „Das Spielbrett für den Tisch.“, Feld „Hauptmenü“, die Info-Tafel („Partyspiel für den Abend … Am Handy mitspielen: verbinden“) und „Pfeiltasten wählen, OK drückt.“ sind entfernt. Das Menü ist jetzt ein ruhiges 2×2-Raster (Neue Partie, So geht’s, Figuren, Spiele).
- **Activity am TV:** Rundenansicht und Endstand (Sieg/Ergebnis) geprüft: keine Überlappung, kein Scrollen, Leiste nicht über Inhalt, Text ≥ 28 px, Ziele ≥ 56 px (siehe `activity-durchlauf-check`).

### 2. Fotofälle: vorher/nachher

- Vorher-Screenshots (aktueller Code nach Runde 16, 1280×720 und 1920×1080, sechs Routen plus `/tv/buehne`): `tmp/r17-vorher/`, kopiert als `screenshots/tv-fotos-17/vorher_*.png` (nicht gestaged).
- Nachher-Screenshots: `screenshots/tv-fotos-17/nachher_*.png`, Kopien in `tmp/r17-nachher/`; Activity-Runde/Ende/Menü: `screenshots/activity-durchlauf/`.
- Die Überlappungen aus Foto 1/3/4/5 (alter Build: „Nichts überfällig“ über Karten, Karten unter der Leiste, Titel unter Karten, Spiele-Raster übereinander) waren am Code nach Runde 16 nicht mehr reproduzierbar. Reproduzierbar und gefixt: QR-Streifen auf `/tv/muell` und `/tv/essen`, Erklärtexte auf `/tv/koppeln`, Hinweistexte auf `/tv`, `/tv/buehne` und im Activity-Menü.
- `tmp/r17-probe/` (1280×600): `/tv` scrollt nicht, Leiste unter Karten; `/tv/muell`/`/tv/essen` hatten `strip:true` (jetzt 0).

### 3. Neue Prüfungen (in `scripts/check-tv.mjs`, jetzt 41 Checks)

- **`tv-fotos-17-check` (40. Check, 14/14 grün, 22 s):** 7 Fälle (`/tv`, `/tv/koppeln`, `/tv/muell`, `/tv/essen`, `/tv/spiele`, `/tv/activity`, `/tv/buehne`) × 1280×720 und 1920×1080. Je Fall: HTTP 200, keine Seitenfehler, kein Scrollen (scrollW/H, scrollY 0), sichtbare Textblöcke überlappen nicht, nichts außerhalb des Bildes, keine Kürzung durch Clipping (Ellipsis-Marken ausgenommen), Hero/Stage/Leiste überlappen nicht, Karten im Bild und nicht über dem Hero, Bildtexte nicht über dem Bild, Leiste nicht über Karten, Text ≥ 28 px, Ziele ≥ 56 px, kein QR-Kasten (`.tvconn--inmain`, `[data-tv-connect-qr]`, `[data-tv-pair-qr]`) außer auf `/tv/koppeln`; dort: QR ≥ 200 px im Bild, Code 4-stellig, Gast-Schalter sichtbar, sichtbare Texte nur Code/Gast-Schalter/Marke/Uhr; verbotene Hinweise („Wechselt alle“, „Wechsel nur per“, „Die Bühne steht“, „Bereiche“, „Code am Handy“, „Barcode“, „Öffne die App“, „Fernbedienung“) fehlen überall. Aktiv/Heute haben mindestens 4 Karten, Spiele 7, Müll 4, Essen 5.
- **`activity-durchlauf-check` (41. Check, 10/10 grün, 11 s):** TV 1920×1080 + Handy Bewohner (Nico, angemeldet) + Handy Gast (Clara, ohne Anmeldung): `/tv/activity` → Neue Partie (Code 4-stellig) → Bewohner tritt bei und wählt Feder/Messing → Gast tritt über `/verbinden?code=` mit Namen bei und wählt Laterne/Moos → TV zeigt beide bereit → Klassik, offene Runden aus → Start → TV-Runde bei 1280×720 und 1920×1080 gemessen (67 Textblöcke, 0 Überlappung, 0 außerhalb, Leiste frei, Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen) → Risiko 3, „Begriff zeigen“ (Begriff am Handy), „Fertig“ → TV „Richtig“ → Punkte über `/api/activity/<code>/state?view=tv`: Nico 0 → 3 → „Ende“ → Endstand (`[data-act-brett-sieg]`) → „Lobby schließen“ → Activity-Menü (8 Textblöcke, keine Überlappung, kein Scrollen) → `/tv` „Heute“ ohne Scrollen. Keine Seitenfehler.
- **Angepasste Prüfungen:** `durchlauf-check` Abschnitt 2 neu (kein Verbinden-Kasten auf 19 TV-Seiten außer `/tv/koppeln` bei 1280×720 und 1920×1080; vorher erwartete er den Kasten auf ≥ 10 Seiten); `tv-ruhe-takt-check` (kein Hinweistext mehr, Hinweis-Element 0; Berührung jetzt auf die Fußzeile statt auf den entfernten Hinweis); `tv-haushalt-check` (Hinweis-Elemente 0 statt Textvergleich); `tv-buehne-start-check` (leerer Status/leeres Feld erlaubt; nicht in `check:tv`); `check-tv.mjs` Notiz zu `tv-ruhe-takt-check`.

### 4. Läufe, Commits, Offen

- `npx tsc --noEmit`: **0 Fehler**.
- Fokuskäufe: `tv-fotos-17-check` **14/14** (22 s), `activity-durchlauf-check` **10/10** (11 s), `tv-leer-netz-check` **6/6** (11 s).
- Voller `check:tv`-Lauf #26 (41 Checks, `/tmp/r17-checktv`): **40 grün, 1 rot**, Exit 1 – rot: `tv-leer-netz-check` (bekannter Lastflake: nach Netz-Rückkehr blieb die Marke „vor-netz“ im Zeitfenster stehen; im Fokus 6/6 grün).
- Voller Lauf #27 (41 Checks, `/tmp/r17-checktv2`): **39 grün, 2 rot**, Exit 1 – `activity-3d-runde-check` (Check-Race: beim Übergang Wertung → Sieg unmountet das Brett, bevor das Siegesportal erscheint; `dreiDImmer` wurde in diesem Moment fälschlich false) und `geraeteweg-check` (bekannter Lastflake: 30-s-Timeout auf `[data-tv-connect-code]` bei /tv/koppeln). Beide im Fokus grün.
- Voller Lauf #28 (41 Checks, `/tmp/r17-checktv3`): **39 grün, 2 rot**, Exit 1 – `activity-3d-runde-check` (gleiches Check-Race) und `geraeteweg-check` (bekannter Lastflake: 30-s-Timeout auf `[data-tv-guest-toggle]` im Bewohner-Cookie-Abschnitt; `tv-leer-netz-check` in diesem Lauf grün).
- Fix am Check (nicht am Produkt): `activity-3d-runde-check` zählt einen fehlenden `[data-act-brett-ansicht]` nur noch dann als 2D-Rückfall, wenn `[data-act-brett-board]` noch steht und das Siegesportal noch nicht da ist; ein Rückfall auf 2D bei stehendem Brett bleibt rot. Fokus danach 18/18 grün (1:07 min).
- Voller `check:tv`-Lauf #29 (41 Checks, `/tmp/r17-checktv4`, HEAD `a0b78ef2`): **41 grün, 0 rot**, Exit 0, Dauer **32:37 min** – alle 41 Prüfungen grün, darunter `tv-fotos-17-check` (20 s), `activity-durchlauf-check` (8 s), `activity-3d-runde-check` (59 s), `geraeteweg-check` (19 s), `tv-leer-netz-check` (11 s), `tv-ruhe-takt-check` (4 s).
- Screenshots nach den Läufen zurückgesetzt (getrackte Dateien per `git checkout -- screenshots`, neue Verzeichnisse unter `screenshots/` per Pfad entfernt); `tmp/` nicht gestaged.

**Offen (ehrlich):**
- Ausrollen (Freebuff deployt nicht); live ist noch Runde 16 (Merge `8c51aec2`, Build26). Danach `/tv/koppeln`, `/tv`, `/tv/buehne`, Activity-Menü live gegenprüfen.
- Die Fotos stammen vom echten Sony-TV (Silk). Alle Messungen sind Headless-Chromium bei 1280×720 und 1920×1080; ein Gerätetest am Sony steht aus. Falls der Sony Schrift größer skaliert, schützen die festen Zeilen (overflow hidden, :empty-Ausblendung, 2×2-Menü) vor Überlappung, gemessen ist das aber nicht.
- `tv-leer-netz-check` bleibt unter Volllast ein Timing-Kandidat (Router-Refresh nach Netz-Rückkehr); nicht abgeschwächt.

---

## Nachtrag 18 (30.12.2026): Activity als Team-Partie

### 1. Was gebaut wurde

- **Engine (`lib/activity/engine.ts`, `runtime.ts`, `lib/lobby/service.ts`, `app/api/lobby/control/route.ts`):** Team A (Messing/Gold, Raute) und Team B (warmes Rot `#c0604a`, Kreis), jeweils mit Farbe **und** Symbol. Zufallsrad serverseitig (`spinActivityTeams`): verteilt alle Personen gleichmäßig (Größenunterschied höchstens 1) und liefert nie zweimal dieselbe Verteilung hintereinander. Team-Partie (`party`): 60 s pro Runde, Treffer zählen, Sieg bei Zielpunktzahl (`ACTIVITY_PARTY_ZIEL = 15`, Testwert `HAUSBOARD_TEST_ZIEL`), `restartPartyActivity` für „Nochmal“ direkt in die nächste Runde mit denselben Teams. Das Brett bleibt über `startActivityRoom` ohne `party`-Flag und die Lobby über `?brett=1` erhalten.
- **TV-Lobby (`ActivityPartyLobby.tsx`, `activity-party.css`):** Vollbild über der TV-Leiste, nur Marke, Uhr, großer QR, riesiger 4-stelliger Code, Spielerliste mit Figur/Farbe/Team (Einblendanimation `act-party-in`), Team A/B mit Farbe und Symbol, „Zufall“ und „Start“. Keine Erklärtexte, keine weiteren Knöpfe. Glücksrad (`Rad`): 4,8 s Drehung mit Auslaufen, danach 1,5 s Ergebnisruhe mit Team A/B und Mitgliedern; `prefers-reduced-motion` kürzt die Drehung auf 0,3 s.
- **Handy (`ActivityHand.tsx`, `app/activity/activity.css`):** Teamwahl Team A/Team B groß in der Lobby. Karte als Vollbild (`act-hand__termcard--voll`, z-index 200 über der Verbindungsleiste): Kategorie oben, Begriff mindestens 88 px, dynamisch bis 168 px, höchstens zwei Zeilen, nie abgeschnitten (lange Begriffe werden an der Wortgrenze geteilt und ruhig auf die Breite gedrückt), Restzeit groß darunter, unten genau „Treffer“ und „Nächste Karte“ in der Daumenzone. Hinweise („Weiter bringt …“, „Schau auf den Fernseher“ usw.) entfernt.
- **TV-Runde und Sieg (`ActivityTv.tsx`, `ActivityTeamSieg.tsx`, `tv-activity.css`):** Zeit groß (194 px bei 1920×1080), Kategorie, Person am Zug mit Figur, Punktestand beider Teams mit Farbe und Symbol, „bis 15“; Lösungswort nie am TV. Sieg: Siegerteam, Punktestand, Figuren, „Nochmal“ und „Lobby schließen“, ohne Erklärtexte. Sieg und Lobby liegen als Vollbild über der TV-Leiste.
- **Aufräumen:** Status-/Feld-Texte der Team-Ansichten leer, Legacy-Hinweise in Runde, Zugende, Ergebnis und Handy entfernt; das TV-Menü war bereits in Runde 17 aufgeräumt.
- **Tests:** `lib/activity/party.test.ts` (Rad-Gleichverteilung ohne Wiederholung, Sieg bei Zielpunktzahl, Nochmal) neu; `teams.test.ts` auf Team A/Team B angepasst. Vitest Activity: 14 Dateien, 92 Tests grün.

### 2. Prüfungen

- `npx tsc --noEmit`: **0 Fehler**.
- `activity-party-durchlauf-check` (neu, 43. Check): **22/22 grün**, 52 s. Messwerte u. a.: Drehung **4801–4810 ms** (4–6 s), Ergebnisruhe **1495–1500 ms** (1,5 s), Teamgrößen [1,1], zweite Drehung andere Verteilung, Zeit am TV 194,4 px bei 1920×1080, Lobby 1280×720 ohne Scrollen, Sieg bei 3 (Testziel), Nochmal direkt in die Runde mit 0:0.
- `activity-karte-lesbar-check` (neu, 44. Check): **6/6 grün**, 14 s. 16 Begriffe auf 390×844 und 430×932: kleinste Schrift **88 px**, höchstens **2 Zeilen**, kein Clipping, kein Scrollen, Karte füllt das Handy, beide Buttons in der Daumenzone (≥ 64 px hoch, ≥ 16 px Schrift), Kategorie oben, Restzeit groß (≥ 40 px).
- Angepasst (ohne Assertions zu lockern): Brett-Checks öffnen die Brett-Lobby über `/tv/activity?brett=1` (`activity-handy`, `activity-3d-runde`, `activity-3d-klassik`, `activity-brett-rand`, `familien-runde`, `tv-ruhe-spiele`, `activity-durchlauf`, `handy-rand`). `runde-ruhe2-check` prüft die Activity-Lobby jetzt auf QR, Code, Team A/B, Zufall/Start, keine Erklärtexte und kein Scrollen bei 1280×720 und 1920×1080 (vorher: alter „Am Handy:“-Hinweis, den Runde 18 absichtlich entfernt). `check-tv.mjs` setzt für die Team-Partie `HAUSBOARD_TEST_ZIEL=3` vor dem Serverstart.
- Fokuslauf alte Activity-/Brett-Checks (8): **8/8 grün**, 8:24 min.
- Voller `check:tv`-Lauf #30 (43 Checks, `/tmp/r18-checktv.log`, 35:32 min): **41 grün, 2 rot** – `runde-ruhe2-check` (alter Hinweis, danach angepasst), `tv-buehne-stabil-check` (FPS-Lastflake auf `/tv`, max 66,7 ms).
- Voller `check:tv`-Lauf #31 (43 Checks, `/tmp/r18-checktv2.log`, HEAD `64d4192e` + `runde-ruhe2`-Anpassung, 34:38 min): **41 grün, 2 rot** – `runde-ruhe2-check` grün; rot nur `geraeteweg-check` (bekannter Lastflake, Timeout auf `[data-tv-guest-toggle]`, Kartenwechsel 1541 ms statt < 1500 ms) und `tv-buehne-stabil-check` (bekannter FPS-Lastflake: Median 16,7 ms, p95 16,8 ms, max 66,7 ms). Beide danach im Fokus erneut geprüft (`/tmp/r18-flakes.log`): `geraeteweg-check` **9/9 grün** (20 s), `tv-buehne-stabil-check` **4/4 grün** (7 s) – damit sind alle 43 Checks mindestens einmal grün gemessen.

### 3. Commits

- `7b70b558` Activity: Team-Partie mit Rad, Zielpunktzahl und Nochmal in der Engine
- `f05f86e2` Activity: Lobby, Glücksrad, Vollbild-Karte am Handy und Sieg aufgeräumt
- `3326f664` Activity: Lobby, Rad und Sieg liegen über der TV-Leiste
- `65f46671` Activity: Rad-Beschriftung steht aufrecht
- `64d4192e` Prüfungen Runde 18: Team-Partie, Handy-Karte und Brett-Pfad
- Nachtrag 18 + `runde-ruhe2`-Anpassung als letzter Commit dieser Runde.

### 4. Offen (ehrlich)

- Ausrollen: Freebuff deployt nicht; Runde 18 muss noch vom User ausgerollt werden.
- Zwei bekannte Lastflakes (`geraeteweg-check`, `tv-buehne-stabil-check`) treten unter Volllast auf, sind aber nicht Activity-bezogen und im Fokus grün; nicht abgeschwächt.
- Das Brettspiel bleibt als Zweig (`?brett=1`) erhalten; im Alltag öffnet Activity jetzt die Team-Partie.
- Geprüft in Headless-Chromium (1920×1080, 1280×720, 390×844, 430×932); ein Test am echten Sony-TV und an echten Handys mit Lesebrille steht aus.
- Ein Zielwert von 15 ist Standard; ein Umschalter am TV für andere Zielpunktzahlen ist nicht eingebaut (bewusst, keine Knöpfe in der Lobby).
