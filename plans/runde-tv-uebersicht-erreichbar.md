# Runde: `/tv/uebersicht` vom Sofa aus erreichbar machen

Ziel: Mit der Fernbedienung allein – ohne URL – kommt man vom TV auf
`/tv/uebersicht` und wieder zurück. Dazu ein sichtbarer Einstieg auf `/tv` und
die Haus-Aktion „Übersicht“ in der Handy-Fernbedienung. Farben, Maße und
Regeln wie bisher (28 px Text, 56 px Ziele, Kontrast ≥ 4,5:1, kein Scrollen,
1280×720 und 1920×1080, `prefers-reduced-motion`, kein `:has()`, kein
`color-mix()`, kein Subgrid).

## 1. Sichtbarer Einstieg auf `/tv`

- `components/tv/TvHaushalt.tsx`: In der Titelzeile (`.tvh__hero`) steht jetzt
  rechts neben dem Ansichtstitel auf jeder der sechs Ansichten der Link
  **„Übersicht öffnen“** (`[data-tvh-uebersicht]`, Ziel `/tv/uebersicht`,
  Serifen-Pfeil „→“ als Zierde). Keine siebte Ansicht, kein Versteck in der
  Kartenansicht.
- `components/tv/tv-haushalt.css`: `.tvh__hero` ist eine Reihe (Titel + Strich
  links, Link rechts), `.tvh__uebersicht` ist eine ruhige Pille mit
  2-px-Messingkante, dunklem Grund, warmem Licht, min. 56 px hoch, Schrift
  ab 28 px, Messing-Fokus wie alle Links. Auf schmalen Geräten (≤ 900 px)
  bricht die Titelzeile um.
- Tastatur (TV-Fernbedienung): In den Ansichten 0–4 holt Pfeil hoch/runter
  die Aktionen in den Fokus. Liegt der Fokus auf dem Hinweis „N überfällig“
  (Kopfzeile) oder auf „Übersicht öffnen“, wechselt Pfeil hoch/runter mit
  Umlauf zwischen beiden; ohne Überfällige ist „Übersicht öffnen“ die erste
  Aktion. Enter öffnet nativ den Link. Pfeil links/rechts wechselt weiter die
  Ansicht; auf „Karten“ bleibt hoch/runter für die fünf Bereichskarten.
  (Der bisherige Hinweis auf überfällige Aufgaben ist die erste Aktion in
  DOM-Reihenfolge, damit bleibt `tv-ueberfaellig-check` unverändert gültig.)

## 2. Rückweg mit Esc/Backspace und Fokus

- `components/tv/TvKeyart.tsx`: neue optionale Eigenschaft `backFocus`. Ist sie
  gesetzt, merkt sich der Rückweg (Esc/Backspace, auch im Fenster-Listener)
  das Ziel als `sessionStorage["tv:fokus"]`, bevor `useTvKeyartBack()` wie
  bisher zurückgeht (`router.back()` zu `/tv`).
- `components/tv/TvUebersichtStart.tsx`: setzt `backFocus="uebersicht"`.
- `components/tv/TvHaushalt.tsx`: beim Öffnen von `/tv` liest ein Effekt
  `tv:fokus` einmalig; bei „uebersicht“ setzt er den Fokus auf den Einstieg
  „Übersicht öffnen“ (und löscht den Merker). Kommt man nicht von der
  Übersicht, bleibt der Fokus wie bisher (kein Fokus).

## 3. Handy-Fernbedienung: Haus-Aktion „Übersicht“

- `lib/tv/startCards.ts`: `aktionen` einer Karte enthält jetzt **alle**
  `tvSubs` statt `slice(0, 3)`. Damit zeigt die Haus-Karte in der
  Fernbedienung vier Aktionen: Haus, Chronik, Rückblick, **Übersicht**
  (`/tv/uebersicht`, in `TV_MIRROR_PATHS` schon erlaubt). Die Aktionsreihe
  bricht auf 390 px um (bestehendes `flex-wrap`).
- `lib/shell/areas.test.ts`: neuer Test – jede Karte gibt alle ihre
  TV-Unterseiten als Aktionen mit; Haus enthält „Übersicht“ (zuerst rot mit
  `slice(0, 3)`, dann grün).

## 4. Prüfskripte

- `scripts/tv-erreichbarkeit-check.mjs`:
  - Start `/tv` (1280×720 und 1920×1080): „Übersicht öffnen“ ist sichtbar,
    Ziel `/tv/uebersicht`, ≥ 56 px, ganz im Bild; Pfeil runter holt ihn in den
    Fokus, Enter öffnet `/tv/uebersicht`; Esc führt zurück zu `/tv`, der Fokus
    liegt wieder auf dem Einstieg. Screenshots `start-einstieg-*`,
    `start-einstieg-fokus-*`, `start-uebersicht-*`.
  - Abdeckung: `/tv/uebersicht` steht jetzt auf dem Start (Einstieg:
    `aufStart: true`; `aufUebersicht: true` bleibt über die
    Ruhebildschirm-Karte `?ruhe=1`), alle 15 TV-Seiten bleiben abgedeckt.
  - Handy-Fernbedienung (390×844): Haus-Karte antippen → am TV öffnet
    `/tv/haus`, die Fernbedienung zeigt „Haus | Chronik | Rückblick |
    Übersicht“ (alle sichtbar, ≥ 44 px); Tippen auf „Übersicht“ öffnet am TV
    `/tv/uebersicht`. Screenshot `handy-fernbedienung-haus-aktionen-390x844.png`.
- `scripts/check-tv.mjs`: `tv-erreichbarkeit-check` bekommt zusätzlich
  `states: { AUTH_STATE: "admin" }` für die Handy-Kopplung.
- `tv-uebersicht-start-check` bleibt unverändert gültig (Übersicht-Ansicht
  selbst unverändert; Rückweg Esc/Backspace führt weiter zu `/tv`).

## 5. Prüfung und Messwerte

- `npx tsc --noEmit` 0, `npx vitest run lib/shell/areas.test.ts` 17 grün
  (neuer Test zuerst rot mit `slice(0, 3)`, dann grün), `npm run build` 0.
- `npm run check:tv`: 19 grün, 0 rot, 11:36 min (siehe Abschlussbericht).
- Messwerte `tv-erreichbarkeit-check` (1:47 min, ok, keine Fehler):
  - Start 1280×720: Einstieg `a[data-tvh-uebersicht]` „Übersicht öffnen →“,
    `294×56 px`, Ziel `/tv/uebersicht`, ganz im Bild; Pfeil runter → Fokus
    auf dem Einstieg; Enter → `/tv/uebersicht`; Esc → `/tv`,
    `fokusAufEinstieg: true`; sechs Ansichten, fünf Karten, Alltag →
    `/tv/muell`, TV-Leiste → `/tv/haus` wie zuvor.
  - Start 1920×1080: Einstieg `312×56 px`, sonst gleich.
  - Handy-Fernbedienung 390×844: Haus-Karte → am TV `/tv/haus`; Aktionen
    „Haus“ 95×48, „Chronik“ 116×48, „Rückblick“ 130×48 (eine Reihe),
    „Übersicht“ 358×48 (eigene Reihe); Tippen auf „Übersicht“ öffnet am TV
    `/tv/uebersicht`.
  - Abdeckung: `fehlend: []`; `uebersicht: { aufStart: true, aufUebersicht:
    true }`.
- `tv-alle-seiten-check` (1:36 min) grün: `/tv` bei 1280×720, 1920×1080
  und 390×844 mit dem neuen Einstieg (keine Palettenverletzung, kein Blau,
  keine Emojis, Ziele ab 56 px, kein Scrollen, reduzierte Bewegung ruhig).
- `tv-ueberfaellig-check` (16 s) und `tv-uebersicht-start-check` (33 s) grün:
  Pfeil runter holt ohne Überfällige zuerst „Übersicht öffnen“ in den Fokus,
  mit Hinweis zuerst den Hinweis; die Übersicht selbst bleibt unverändert.
- Screenshots in `screenshots/tv-erreichbarkeit/` (neu: `start-einstieg-*`,
  `start-einstieg-fokus-*`, `start-uebersicht-*`,
  `handy-fernbedienung-haus-aktionen-390x844.png`) und
  `screenshots/tv-alle-seiten/tv-start-1280x720.png` /
  `tv-start-1920x1080.png`; angesehen bei 1280×720, 1920×1080 und
  390×844. Fremde regenerierte Screenshots wurden zurückgesetzt.
