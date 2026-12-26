# Runde: Alle TV-Seiten auf der gemeinsamen Hülle TvKeyart (2026-12-25/26)

Die 16 älteren Keyart-Seiten (Start, Essen, Haus, Übersicht, Spiele, Chronik, Müll, Budget,
Kistenstaffel, FamilieParty, Bühne, Zug, Sonntag, Erinnerung, Pack, Rückblick) nutzen jetzt dieselbe
Hülle `components/tv/TvKeyart.tsx` wie die sechs Funktionsseiten. Marke, Uhr, Datum, Serifentitel,
Messingstrich, Status, Feld, Bühne und der Rückweg über `TvBackMemory` kommen aus der Hülle; die Seiten
liefern nur noch Keyart, Titel, Status, Feld und ihre Karten/Bühneninhalte.

## Dateien

- Hülle: `components/tv/TvKeyart.tsx`, `components/tv/tv-keyart.css`.
  - `klassisch`: große Maße der älteren Seiten (weiter Rand `clamp(40px,4.4vw,88px)`, Kopf
    `clamp(76px,9vh,108px)`, Titel `clamp(72px,7.4vw,140px)`, klassischer Verlauf, Bühne unten);
    die sechs Funktionsseiten bleiben unverändert im kompakten Standardmaß.
  - Datum in klassischen Seiten in Langform (wie bisher auf Start: „Samstag, 26. Dezember“).
  - `bgs` für gestapelte Keyart-Ebenen mit weichem Wechsel (Start), `homeHref`/`homeLabel`
    (Start-Marke zeigt auf `/tv/koppeln`), `extra` für die Haus-Gesamtzahl zwischen Status und Feld.
  - Esc/Backspace zusätzlich als Fenster-Fallback, wenn kein Inhalt den Fokus hält (z. B. Leerzustand).
- Umgestellt: `components/buehne/TvStart.tsx` + `tv-start.css`, `TvEssenStart`, `TvHausStart`,
  `TvUebersichtStart`, `TvSpieleStart`, `TvChronikStart`, `TvMuellStart`, `TvBudgetStart`,
  `TvKistenStart`, `TvFamiliePartyStart`, `TvBuehneStart`, `TvZugStart`, `TvSonntagStart`,
  `TvErinnerungStart`, `TvPackStart`, `TvRueckblickStart` mit den zugehörigen
  `components/tv/tv-*-start.css`. Die CSS-Dateien enthalten nur noch Seiteneigenheiten (Scrim,
  Hero-Breite, Titelgröße, Bühnenlayout) und Karten; alte Hüllenregeln und `--tv*-`-Variablen sind
  entfernt bzw. auf `--ka-*` umgestellt.
- Seiten-IDs neu: `start`, `essen`, `haus`, `uebersicht`, `spiele`, `chronik`, `muell`, `budget`,
  `kisten`, `familieparty`, `buehne`, `zug-start`, `sonntag-start`, `erinnerung-start`, `pack`,
  `rueckblick` (die Funktionsseiten behalten `box`, `sammlung`, `duell`, `zug`, `sonntag`, `abend`).
- Haus: `app/tv/haus/page.tsx` nutzt jetzt `HAUS_RAEUME` aus `lib/haushalt/hausRaeume.ts`; die eigene
  Raumkopie ist entfernt.
- Prüfung: bestehende `scripts/tv-*-start-check.mjs` (Hüllen-Selektoren auf `data-tvka-*`/`.tvka__*`
  umgestellt, Assertions unverändert), `scripts/tv-start-keyart-check.mjs`,
  `scripts/tv-erreichbarkeit-check.mjs`, `scripts/tv-funktionen-check.mjs`, neu
  `scripts/tv-keyart-umbau-check.mjs` (klickt alle 16 Seiten bei 1280×720 und 1920×1080 durch alle
  Karten, prüft Hülle/freie Karten/kein Scrollen/Enter; Bilder + `bericht.json` unter
  `screenshots/tv-keyart-umbau/`).
- `scripts/tv-erinnerung-start-check.mjs`: Datumswerte richten sich nach dem heutigen Berliner Tag
  (Papier heute, Bio/Rest morgen, Schadstoffe in einer Woche) statt fester 2026er Daten; zusätzlich
  wurden veraltete Ziel-Selektoren (`.ktv`, `.tvw`, `[data-tvbh-root]`) auf die echten Seiten der
  Funktionsseiten umgestellt. `tv-uebersicht-start-check.mjs`: Tippfehler `karten: m.cards` behoben,
  Warten auf die aktive Karte je Pfeilschritt ergänzt.
- Entfernt: `components/tv/ReviewTv.tsx`, `components/tv/TvUebersicht.tsx`,
  `components/tv/TvScreen.tsx`, `components/tv/TvWeekStart.tsx`, `components/tv/TvBuehne.tsx`,
  `components/tv/TvHausStage.tsx`, `components/tv/TvHouseStage.tsx`, `components/tv/TvMirror.tsx`,
  `components/tv/TvPairPage.tsx`, `components/tv/TvPauseClock.tsx`,
  `components/tv/TvAnnouncement.tsx`, `components/tv/TvDayGreeting.tsx`, `components/tv/TvHouse.tsx`,
  `components/buehne/BuehneTv.tsx`, `components/buehne/buehne-tv.css`, `components/tv/tvstart.css`.
  Vorher per Suche geprüft: keine Importe in `app`, `components`, `lib` oder den TV-Prüfskripten.

## Messwerte und Vergleich

- Alle 16 `scripts/tv-*-start-check.mjs` plus `tv-start-keyart-check.mjs` sind bei 1280×720 und
  1920×1080 grün; `tv-erreichbarkeit-check.mjs`, `tv-funktionen-check.mjs` und
  `tv-keyart-umbau-check.mjs` ebenfalls.
- Vorher/Nachher aus den Messungen: Kartenbreiten, Kartenhöhen, Skala 1,08, Rahmen, Schrift (28 px),
  Ziele (≥ 56 px), Kontrast (≥ 4,5:1) und Scrollen sind auf allen Seiten gleich geblieben.
  Einzige Layoutverschiebung: Pack rutscht um 11 px (1280×720) bzw. 15 px (1920×1080) nach unten,
  weil das neue Datum Platz braucht und die Karte sonst um 20 px mit dem Feld überlappt hätte
  (Hero-Abstände und unterer Rand dafür leicht gestrafft).
- Pixelvergleich der Prüfscreenshots (Schwelle 12/255): Die Kartenzone (untere 45 %) ist bei allen
  Seiten bis auf Datenänderungen identisch (0,0 % bei Budget, Bühne, Chronik, FamilieParty, Haus,
  Kisten, Rückblick, Sonntag, Spiele, Start, Zug; 0,1–0,9 % Essen/Müll/Übersicht; Erinnerung durch
  verschobenen Prüfstand, Pack durch den 11-px-Versatz). Die Unterschiede oben links sind das neue
  Messing-Datum und die dadurch etwas tiefer beginnende Titelgruppe.
- `npx tsc --noEmit` und `npm run build` sind grün.

## Hinweis zur Prüfstands-Datenbank

Wie in der Vorrunde lag der lokale Müll-Prüfstand noch auf dem 25.12./26.12. Für den Durchlauf wurden
die vier Müllpläne und zwei Bestätigungen vorübergehend um einen Tag verschoben (Papier 26.12.,
Bio/Rest 27.12., Schadstoffe 02.01.2027) und danach wieder auf die Originaldaten zurückgesetzt.
Dadurch zeigen die Erinnerungs-/Abend-Screenshots dieser Runde den 26./27.12.; die App-Logik ist
unverändert. Die Prüfskripte sind nicht mehr an feste 2026er Daten gebunden.

## Schwachpunkte

- Die klassischen Seiten haben jetzt links oben das Messing-Datum; dadurch beginnt der Titel ca. eine
  Zeilenbreite tiefer als vorher. Das ist gewollt (Datum kommt aus der Hülle), kostet aber auf Pack
  den beschriebenen Versatz.
- Übersicht behält ihren separaten Ruhebildschirm (`?ruhe=1`) mit eigener Uhr; er ist kein Keyart und
  liegt weiter außerhalb der Hülle.
- Einige alte `runde-*.mjs`-Prüfskripte aus früheren Runden verweisen noch auf entfernte Altkomponenten
  und wurden nicht mitgezogen; die aktuellen TV-Prüfungen und die Erreichbarkeitskette sind grün.
