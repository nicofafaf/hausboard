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
| TV `/tv/spiele`, 1280×720 und 1920×1080 | Karten malten über den Titelblock: „Spiele“ unten angeschnitten (1280), Statuszeile nur in Fragmenten zwischen den Karten („…ns“, „…eld“), Feld „7 Spiele“ verdeckt bzw. ganz weg; die aktive Karte ragte in die Statuszeile (bei 1080 1 px, bei 720 deutlich). Vorher: `tv-spiele-1280x720.png`, `tv-spiele-1920x1080.png` | hoch | ja | `a4c67b48` | `durchlauf-check`: „Wenn ich die 15 TV-Keyart-Seiten bei 1280×720/1920×1080 öffne, und eine Seite zwei Kartenreihen zeigt (Spiele, Übersicht), dann steht der Titelblock vollständig über den Karten …“ (vorher rot, jetzt grün); Nachher: `check-keyart-spiele-*.png` |
| TV `/tv/uebersicht`, 1280×720 | Karten überdeckten „Gerade läuft nichts.“ und das Feld „28 Aufgaben offen“ (nur „…e“ sichtbar). Vorher: `tv-uebersicht-1280x720.png` | hoch | ja | `a4c67b48` | wie oben (Keyart-Prüfung, Übersicht 1280/1920); Nachher: `check-keyart-uebersicht-1280x720.png` |
| TV klassische Seiten, 1280×720 (`/tv/budget`, `/tv/zug`, `/tv/sonntag` u. a.) | Karten bzw. Inhalte ragten in den Titelblock, z. B. Budget: Statuszeile und Feld von der Karte überdeckt; die Keyart-Hülle gab dem Titelblock `minmax(0,1fr)` und drückte ihn zusammen. Vorher rot in der Keyart-Messung, jetzt grün | hoch | ja | `a4c67b48` | Keyart-Prüfung (15 Seiten × 2 Größen, `imBild`, `keinScrollen`, 0 Texttreffer) |
| TV, Verbinden-Kasten auf 14 Keyart-Seiten (Übersicht, Bühne, Müll, Essen, Essen/Sammlung, Haus, Erinnerung/Abend, Zug, Zug/ziehen, Budget, Kisten, Rückblick, Sonntag, Sonntag/Ritual), 1280×720 und teils 1920×1080 | Kasten `.tvconn--inmain` lag fest unten rechts und verdeckte Text und Karten: Übersicht „Budget“ und „Chronik“ (auch 1920: `tv-uebersicht-1920x1080.png`), Bühne „Haus“, Müll „Bio“, Essen „Koch-Duell“ und „Sammlung“, Haus „Flur“/„Terrasse“ (`tv-haus-1280x720.png`), u. a. Messung vorher: 25 von 38 Messungen mit Treffern | hoch | ja | `cae3c244` | `durchlauf-check`: „Wenn ich die TV-Seiten bei 1280×720/1920×1080 öffne, und der Verbinden-Kasten mit QR und Code erscheint, dann überdeckt er auf keiner Seite Text, Karten oder Knöpfe und steht vollständig unter der Leiste …“ (38 Messungen, 0 Treffer); Nachher: `check-verbinden-tv-uebersicht-1280x720.png`, `check-verbinden-tv-haus-1280x720.png` |
| Handy `/` (Start), 390×844 | „TV steuern“ im Kopf lag 13 px über dem rechten Rand (rechts 403 statt 390), Text angeschnitten. Vorher: `handy-root-390x844.png` | mittel | ja | `ae78aef0` | `durchlauf-check`: „Wenn ich den Handy-Start bei 390×844 öffne, und der Kopf Marke, Uhr und „TV steuern“ zeigt, dann steht „TV steuern“ vollständig im Bild (ab 44 px Ziel), der Kopf läuft nicht über den rechten Rand und die Seite scrollt nicht waagerecht.“ (vorher rot, jetzt grün); Nachher: `check-handy-start-390x844.png` |
| Handy `/einstellungen`, 390×844 | Schwebender Knopf „TV steuern“ überdeckte das rechte Ende des Hauptknopfs „Einrichten“ (Überdeckung 85×48 px). Vorher: `einstellungen-390x844.png` | mittel | ja | `c1264732` | `durchlauf-check`: „Wenn ich die Einstellungen am Handy bei 390×844 öffne, und unten der Knopf „Einrichten“ steht, dann überdeckt „TV steuern“ den Knopf nicht, beide stehen vollständig im Bild und die Seite scrollt nicht waagerecht.“ (vorher rot, jetzt grün); Nachher: `check-handy-einstellungen-390x844.png` |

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
  `a4c67b48`; die App-Dateien der übrigen Commits waren im selben Build
  enthalten), `node scripts/durchlauf-check.mjs` grün (2/2, 4/4, 5/5, 6/6).
- Vorher rot belegt: Handy-Start und Einstellungen im Lauf vor den Fixes
  (`FAIL`, 4/6), Keyart und Verbinden-Kasten über die Keyart-Messung
  (`kartenOben` < `heroUnten`, 5 Seiten bei 720; `spiele` 1080 1 px) und
  `tmp/strip-overlap-vorher.json` (25 von 38 Messungen mit Treffern).
- Abschluss: `npx tsc --noEmit`, `npm run build`, `npm run check:tv` (alle
  Skripte inklusive `durchlauf-check`) – Ergebnis siehe Schlussbericht.

## Nachtrag 19 – W2: TV-Dia-Show, Vorlagen und Leiste (2026-12-30)

Gebaut:
- `/tv` ist jetzt eine Dia-Show mit sechs Folientypen in fester Reihenfolge („Wer hat was“, „Was kommt“, „Heute im Haus“, „Gemeinsam offen“, „Ruhiges Bild“, „Uhr“), je 12 s sichtbar, 600 ms Überblendung, `prefers-reduced-motion` blendet hart. Überfälliges in Gelb `#e8c34a`, Farben `#0b0d10` / `#c9a227` / `#f2efe9` / `#9aa3ad`.
- Berührung (OK/Enter an der Fernbedienung oder Tipp/Handy-Eingabe) pausiert 10 Minuten; danach läuft die Show an derselben Folie weiter. Am Sonntag kommt die Folie „Sonntagsrückblick“ dazu (gespeicherte Wochenstatistik).
- Untere Leiste: 88 px, drei Ziele Haus / Heute / Spiele, Symbole 40 px, Label 20 px, Fokus startet auf Heute, Messing-Fokusrahmen 3 px + 2 px Abstand. Pfeiltasten wandern über die Ziele, OK öffnet das Ziel, Zurück führt ein Ziel zurück nach Heute (auf Heute bleibt sie). Keine weiteren Knöpfe, keine Hinweistexte.
- Zustände: ruhiges Skelett beim Laden (`Suspense`), leere Sätze je Folie, Fehlergrenze mit Wiederholen, Offline-Hinweis „Offline – letzter Stand.“; Gast sieht nur eigenes und gemeinsames (`?tag=` für Prüfungen).
- Vorlagen: `lib/vorlagen/catalog.ts` mit 30 Aufgabenpaketen (Küche 5, Bad 4, Wohnen 4, Müll 3, Wäsche 4, Garten/Terrasse 3, Gemeinsam 4, Woche 3; Punkte 5–25, Minuten, Beweisfoto, Wochentag) und 10 Belohnungen (Filmabend 60 … Talerbonus 90). Einspielen über `/vorlagen` + `/api/vorlagen` idempotent über Paketkennung + Aufgabenschlüssel (Stand in `Setting` `vorlagen:stand`, Aufgaben-IDs `vorlage:<schlüssel>`).
- Sonntagsrückblick: `lib/haushalt/wochenStatistik.ts` speichert die Woche einmalig unter `wochenstatistik:<weekKey>` (geschafft, Serie je Person, Taler gesamt, wer am meisten geschafft hat, nächste Woche). Seite `/wochenrueckblick` am Handy und TV-Folie am Sonntag lesen ausschließlich gespeicherte Werte; nach dem Wochenwechsel zeigt der Rückblick die gespeicherte Vorwoche.
- Entscheidungen: (1) Sonntagsrückblick erscheint als eigene Folie nur am Sonntag, damit die sechs Folientypen fest bleiben. (2) Wochenstatistik, Vorlagenstand und Belohnungen liegen in `Setting` (kein Schemawechsel). (3) Wochentag bei wöchentlichem Rhythmus wird gespeichert (`cadence` + Beschreibung), die Fälligkeit bleibt die bestehende Wochenrotation. (4) Punkte am TV bleiben erlaubt; Gäste sehen nur eigenes und gemeinsames.

Prüfungen: `npx tsc --noEmit` 0 Fehler. Neue Checks: `tv-diashow-check` 28/28, `vorlagen-check` (Szenarien 8–10) grün. Registry jetzt 45 Checks.

Nachtrag W2-Nachschieben (30.12.2026, nach Rebase auf `9ada8a59`):
- W2-Commits neu auf `9ada8a59`: `d3f96477` (Dia-Show, Leiste, Vorlagen, Sonntagsrückblick), `f1d6c08a` (Fokus/Leiste/Prüfungen), `482cf719` (Ruhe-Takt), `d7da85c1` (Überfällig-/Bühne-/Erreichbarkeitsprüfung an die Dia-Show), `94ea2c6f` (Dia-Show meldet sich als Startfläche bei der Fernbedienung), danach `lib/tv/diashow.ts` (Snapshot parallel zur Übersicht) und `activity-3d-runde-check` (Karte sofort nach „zeigen“ messen).
- Angepasste Prüfungen: `tv-ueberfaellig-check` **19/19**, `tv-buehne-stabil-check` **4/4** (31 s), `tv-erreichbarkeit-check` grün (1280/1920 + Handy), `tv-ruhe-takt-check` **4/4** (Helfername korrigiert).
- Ursache der roten Fernbedienungs-Prüfungen gefunden: Die neue Dia-Show meldete `/api/tv/remote/report` nicht mehr (das tat `TvHaushalt`). Ohne Lebenszeichen blendete die Fernbedienung die Aktionen aus. Mit der Meldung in `TvDiashow` danach grün im Fokus: `fernbedienung-ruhig-check` **11/11**, `tv-offen-check` **15/15**, `tv-erreichbarkeit-check` grün.
- Voller `npm run check:tv`-Lauf #32 (46 Checks, `/tmp/w2-full2.log`): **43 grün, 3 rot** – `activity-3d-runde-check` (fehlende Phase „karte“), `geraeteweg-check` (bekannter Lastflake, Timeout `[data-tv-connect-code]`), `fernbedienung-weltklasse-check` (TV-Wechsel 325–599 ms unter Last). Danach im Fokus alle drei grün: `activity-3d-runde-check` **17/17** (1:11), `geraeteweg-check` **9/9** (23 s), `fernbedienung-weltklasse-check` **12/12** (30 s) – die Dia-Show lädt Snapshot und Übersicht jetzt parallel.
- `npx tsc --noEmit`: **0 Fehler**. `npx vitest run`: **2068/2070** in 171 s; die zwei roten sind bestehende 5-s-Timeouts unter Volllast (`lib/wochenpack/stages.test.ts`, `lib/familieparty/minigames/deck.test.ts`), einzeln **5/5** bzw. **15/15** grün.
- Kein Deploy.
