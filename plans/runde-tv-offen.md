# Runde: TV-Ansicht „Offen“ (offene und überfällige Aufgaben)

Ziel: Das TV sagt klar an, was offen bleibt, vor allem lange überfällige
Aufgaben, und was jetzt zu tun ist. Dazu ein Knopf in der Handy-Fernbedienung
und der sporadische Fehlschlag in `scripts/fernbedienung-aufgaben-check.mjs`.

## 1. Eigene TV-Ansicht `/tv/offen`

- `lib/haushalt/tvOffen.ts`: reine Funktion `buildTvOffen(snapshot)` auf
  derselben Sicht wie `buildTvHouse` (nur sichtbare, nicht-private Räume,
  gemeinsame Pflichtaufgaben, keine Gäste; `assigneeName` kommt nur aus den
  Bewohnern, sonst „Gemeinsam“).
  - `offen` = `house.openCount` (dieselbe Zahl wie „28 offen“ in der Übersicht).
  - `ueberfaellig` = offene Aufgaben mit `overdue`; „Tage überfällig“ =
    `daysSince − Intervall` (Woche 7, 2 Wochen 14, 4 Wochen 28, 3 Monate 90,
    halbjährlich 182, jährlich 365, 2–3 Wochen 21) bzw. `lateDays` bei
    einmaligen Aufgaben, mindestens 1.
  - `aufgaben`: höchstens 5, älteste zuerst (Tage absteigend, dann Titel/Id).
  - `naechste` (nur wenn nichts überfällig): offene, nicht überfällige Aufgaben,
    am ehesten überfällig zuerst („noch nie erledigt“ vorn, täglich zuletzt).
  - `satz`: „Zuerst die älteste erledigen: „…“.“ bzw. „Nichts überfällig. Als
    Nächstes dran: „…“.“ / „Nichts überfällig. Alles ist erledigt.“
  - `aussage`: „N überfällig“ oder „Nichts überfällig“.
- `app/tv/offen/page.tsx` (force-dynamic, `getTvPageViewer`, `canSeeTv`,
  `TvPagePresence stage="uebersicht" title="Offene Aufgaben"`).
- `components/tv/TvOffenStart.tsx` + `components/tv/tv-offen-start.css`:
  - Keyart `haus-detail.jpg` mit dunklem Verlauf, Kopf HAUSBOARD + Uhr.
  - Oben Datum, groß „6 überfällig“ (Messing) und „28 offen“ (warmes Licht);
    ohne Überfällige „Nichts überfällig“ und die offene Zahl.
  - Darunter der ruhige Satz, dann die Liste: Name (Serif), rechts
    „Raum · Person · seit N Tagen“ (bei den nächsten fälligen der Zustand, z. B.
    „diese Woche offen“); „seit N Tagen“ in Messing. Zeilen als ruhige Karten
    mit Haarlinie, keine Interaktion.
  - Kein Scrollen am TV, Block vertikal zentriert (auto-Ränder), `body.has-tvbar`
    setzt die Seite 76 px tiefer wie TvKeyart. Esc/Backspace über TvBackMemory.
  - Farben nur `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`; Text ≥ 28 px, Ziel
    (Marke) ≥ 56 px, Kontrast ≥ 7,6:1; keine Animation; unter 900 px ruhig
    scrollbar, ohne Querscrollen.

## 2. Verlinkt aus `/tv/uebersicht`

- Neue Karte „Offen“ als erste Karte der zweiten Reihe (Zeichen: drei Linien mit
  Haken), Text „6 überfällig“ bzw. „Nichts überfällig“, Ziel `/tv/offen`.
- Zweite Reihe ist jetzt eine Flex-Reihe mit natürlicher Breite je Karte
  (`justify-content: space-between`), damit sieben Karten samt „Nichts
  überfällig“ bei 1280 px lesbar bleiben.
- `/tv/offen` in `TV_MIRROR_PATHS` (`lib/tv/startCards.ts`) aufgenommen, damit
  der `goto`-Befehl der Fernbedienung erlaubt ist.
- Listen in den bestehenden Prüfskripten nachgezogen:
  `tv-uebersicht-start-check.mjs` (12 Karten, 7 Zeichen),
  `tv-erreichbarkeit-check.mjs` (7 Karten der zweiten Reihe, `/tv/offen` in
  `ALLE_TV_SEITEN`), `tv-alle-seiten-check.mjs` (`/tv/offen` in `ROUTES`).

## 3. Handy-Fernbedienung

- Neuer Knopf „Offene Aufgaben am TV“ (`data-tvrc-open-offen`) im
  Aktionsbereich der Fernbedienung, 48 px hoch, volle Breite, ruhige
  Messingkante; sendet `goto /tv/offen` mit Karte der aktuellen Seite.
- Am TV öffnet `TvRemoteBridge` die Seite; der Spiegel bleibt auf der Karte
  (Stage `uebersicht` → Haus-Karte), Titel „Offene Aufgaben“.

## 4. Fix `scripts/fernbedienung-aufgaben-check.mjs`

Ursache: Der 220-ms-Takt vor der Aufgabenabfrage zeigte beim ersten Öffnen kurz
den leeren Zustand („Keine offenen Aufgaben.“) mit 0 Karten und „0 Aufgaben“;
bei kaltem ersten Laden sah die Prüfung genau diesen Moment.

- `TvRemote.tsx`: `taskBusy` wird schon beim Öffnen und bei jedem Filterwechsel
  gesetzt (vor dem Takt); die Aufgabenfläche trägt `data-busy` und
  `aria-busy`.
- Prüfskript: `waitListSettled` wartet auf `data-busy="false"` der Fläche und
  Karten/Leer-/Fehlerzustand (20 s) und wirft bei Zeitüberschreitung mit
  Messwerten, statt still weiterzulaufen.

## 5. Prüfung

- `lib/haushalt/tvOffen.test.ts`: Zählung, Reihenfolge (älteste zuerst, max. 5),
  „seit 12 Tagen“, Gäste/private Aufgaben ausgeschlossen, „Nichts überfällig“
  mit nächsten fälligen, alles erledigt.
- `scripts/tv-offen-check.mjs` (in `check:tv`), Sätze „Wenn ich … und …,
  dann …“:
  - Übersicht → Karte „Offen“ per Pfeiltasten → Enter → `/tv/offen`,
    Esc zurück zur Übersicht.
  - Überfällig vorhanden (sechs Testaufgaben mit alten Erledigungen, nur für
    den Lauf in der Prüf-Datenbank, danach wiederhergestellt): 1280×720 und
    1920×1080, Zahlen, Satz, fünf Aufgaben älteste zuerst, keine Gäste/private
    Aufgaben, Maße (kein Scrollen, 28/56 px, Kontrast, Palettenfarben, kein
    Blau/Emoji, reduzierte Bewegung).
  - Handy 390×844: Knopf sichtbar, ≥ 44 px, kein Querscrollen, kein Blau/Emoji;
    Tippen öffnet am TV `/tv/offen` mit den überfälligen Aufgaben.
  - Nichts überfällig: 1280×720 und 1920×1080, „Nichts überfällig“, Zahl offen,
    nächste fällige Aufgaben, Maße; Karte in der Übersicht „Nichts überfällig“.
- Screenshots in `screenshots/tv-offen/`.
- `npx tsc --noEmit`, `npm run build`, `npx vitest run lib/haushalt lib/tv`,
  `node scripts/runde-ruhe2-check.mjs`, `npm run check:tv`.
