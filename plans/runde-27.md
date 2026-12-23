# Runde 27 – Welle V (Marke und Auftritt) und Welle Y (Große Momente)

## Ziel

HausBoard bekommt ein eigenes, von Hand gezeichnetes Zeichen (Haus + Messing)
und einen ruhigen Auftritt auf Handy, TV und im Browser. Die großen Momente
(Erledigen, Taler-Auszahlung, Sonntag, Wochenpokal) laufen über einen
gemeinsamen `MomentOverlay` mit Zählwert, Aufleuchten und ruhigem Abschluss.

## Welle V – Marke und Auftritt

- `lib/brand/marke.ts`: handgezeichnetes SVG (Ring = Messing/Taler, Dach und
  Haus mit H = HausBoard). Varianten: Vollmarke mit Wortmarke, nur Zeichen,
  einfarbig hell/dunkel, App-Icon und maskierbares Icon.
- `public/brand/`: `hausboard-full.svg`, `hausboard-mark.svg`,
  `hausboard-mark-light.svg`, `hausboard-mark-dark.svg`,
  `hausboard-app-icon.svg`, `hausboard-app-icon-maskable.svg`.
- `components/brand/`: `BrandMark`, `BrandLockup`, `BrandLoader`,
  `FirstVisitWelcome` + `brand.css`.
- App-Symbole über `scripts/brand-assets.ts` aus dem SVG: 192, 512, maskable
  512, Apple-Touch 180, Favicon 16/32/ICO, Splash-Bilder, Open-Graph-Bild
  `public/og/hausboard-og.png` (1200×630).
- `app/layout.tsx`: Titel, Favicon-Set, Adressleistenfarbe, Apple-Touch,
  Open Graph/Twitter, Splash-Bilder; `app/manifest.ts` prüfen.
- `app/loading.tsx` und `app/tv/loading.tsx`: Marken-Ladebild ohne Spinner,
  Messing auf `#0b0d10`, eigene Größen für Handy und TV, Bewegung aus Tokens.
- `hb/Laden`: Zeichen statt Spinner; Zustand bleibt `hb-state--loading`.
- Begrüßung beim ersten Öffnen von `/`: ein Satz, ein Weg weiter, danach
  nie wieder von allein (localStorage), ruhig und ohne Emojis.

## Welle Y – Große Momente

- `lib/moments/moments.ts`: reine Bausteine für die vier Momente.
- `components/moments/MomentOverlay.tsx` + `moment.css`: gemeinsamer Overlay
  für Handy und TV, Zählwert aus der Tokendauer, Aufleuchten, `prefers-reduced-motion`
  ruhig, ein klarer Weg weiter, Fokus und Escape.
- Erledigen: `/tag` (TagTasks) und TaskSheet im Haushalt zeigen den Moment
  mit Punkten und Talern, kleiner Web-Audio-Ton, danach wird gebucht.
- Taler-Auszahlung/Wochenabschluss: `/sonntag` nach `finishWeekAction` mit
  hochzählender Zahl und ruhigem Abschluss.
- Sonntag: Ritual-Moment für Taler und Budget, klares Ende „Fertig“ → `/tag`;
  am TV Abschluss über denselben Overlay (`variant="tv"`).
- Wochenpokal: eigener Moment, ohne Datenquelle sauber leer
  (`WEEK_TROPHY_STATUS`), erreichbar im Konto der Kistenstaffel und am TV
  über `/tv/kisten?moment=pokal`.
- Töne: nur eigener Web-Audio-Klang aus `lib/sound/tones.ts`, Herkunft in
  `AUDIO_CREDITS.md`.

## Abnahme

- `npm test`, `npx tsc --noEmit`, `npm run build`
- `npm run assets:check`, `design-t-check`, `design-rs-check`, `design-pq-check`,
  `tv-welle-i-check`
- Playwright `scripts/welle-vy-check.mjs`:
  - Icons/Manifest/OG/Favicon liefern 200; Ladebild ohne Spinner; Begrüßung
    genau einmal.
  - Erledigen: Wenn ich eine Aufgabe erledige, dann sieht der andere den
    Fortschritt und ich sehe den Moment mit Punkten.
  - Auszahlung: Wenn ich die Woche abschließe, dann zählt der Moment die
    Taler hoch und der andere sieht die Gutschrift.
  - Sonntag: Wenn ich das Budget setze, dann sieht der andere Taler und
    Budget und ich sehe das klare Ende.
  - Wochenpokal: Wenn ich den Pokal öffne, dann bleibt er ohne Datenquelle
    sauber leer – auf Handy und TV.
- Screenshots unter `screenshots/welle-v/` und `screenshots/welle-y/`.
- Kurzer Eintrag in `docs/abnahme-teil-1.md`.

## Grenzen

Kein Deploy, kein SSH, keine KI-Bilder, keine lizenzierten Pakete, keine
Emojis, kein Neon, kein Glas. Farben unverändert. TV: Text ≥ 28 px, Ziele
≥ 56 px, kein Scrollen. Handy: Ziele ≥ 44 px.
# Runde 27 – Ergebnis (23.12.2026)

Welle V und Welle Y sind gebaut, geprüft und belegt. Kein Deploy, kein SSH.

## Neu

- **Marke:** handgezeichnetes SVG `lib/brand/marke.ts` (Ring = Messing/Taler,
  Dach + Haus + H = HausBoard). Varianten in `public/brand/`: Vollmarke,
  Zeichen, einfarbig hell/dunkel, App-Icon und maskierbares Icon; React unter
  `components/brand/` (`BrandMark`, `BrandLockup`, `BrandLoader`,
  `FirstVisitWelcome`).
- **Auftritt:** `scripts/brand-assets.ts` erzeugt App-Symbole 192/512/maskable
  512, Apple-Touch 180, Favicon 16/32/48/ICO, Splash-Bilder und
  `public/og/hausboard-og.png` (1200×630) aus denselben Linien. `app/layout.tsx`
  setzt Titel, Favicon-Set, Adressleiste `#0b0d10`, Open Graph/Twitter und
  Splash-Bilder. 192/512 erscheinen nicht mehr als 404.
- **Laden:** `app/loading.tsx` und `app/tv/loading.tsx` zeigen das Messingzeichen
  auf `#0b0d10` ohne Spinner, mit eigenen Größen (Handy 104 px, TV 184 px) und
  Bewegung aus `--ds-dur-number`; `hb/Laden` nutzt ebenfalls das Zeichen.
- **Begrüßung:** `FirstVisitWelcome` erscheint nur beim ersten Öffnen von `/`
  (nicht bei `?zustand=`), mit einem Satz, einem Button „Los geht’s“ (48 px)
  und localStorage-Schlüssel `hausboard.welcome.seen.v1`.
- **Momente:** `lib/moments/moments.ts` + gemeinsamer
  `components/moments/MomentOverlay.tsx` (Portal, Fokus, Escape,
  `prefers-reduced-motion`, Zählwert aus `Zahlenanzeige` mit 500-ms-Token).
  Erledigen in `/tag` und im `TaskSheet`; Taler-Auszahlung und Sonntag in
  `/sonntag` (inkl. `SonntagAbschlussForm` und `SonntagBudgetForm`: Server-Action
  gibt Ergebnis zurück, danach `window.location.assign` zu Schritt 2 bzw. 4);
  Wochenpokal im Kistenkonto und am TV unter `/tv/kisten?moment=pokal`;
  Sonntag am TV über „Abschluss“ mit `variant="tv"`.
- **Ton:** nur eigene Web-Audio-Signale, dokumentiert in `AUDIO_CREDITS.md`.
- **Nebenbefund behoben:** ungültige `<p>`-Verschachtelung um `Zahlenanzeige`
  in `/sonntag` verursachte eine Hydration-Abweichung und blockierte
  Server-Action-Weiterleitungen; auf `<div>` umgestellt. `/tv/budget` bei
  1280×720 so verdichtet, dass auch höhere Punktzahlen ohne Beschnitt und ohne
  Überlappung passen.

## Messwerte (23.12.2026, QA-Build, Port 3012)

| Prüfung | Ergebnis |
| --- | --- |
| `scripts/welle-vy-check.mjs` | **50 Prüfungen OK, 0 Fehler:** 17 Assets 200, Manifest, Titel, Theme-Farbe, Favicon, OG, Begrüßung genau einmal, Ladebild ohne Spinner; Erledigen: Zahl 1 → 1, TV +1 Punkt (34 → 35); Auszahlung: Moment + „Zum Rückblick“; Sonntag: Budget 160,00 €, „Fertig“ → `/tag`, TV sieht Budget; TV-Overlay minText 28 px, Button 834×56 px, Panel 900×681 px; Wochenpokal leer auf Handy und TV; `prefers-reduced-motion`: Overlay ohne Animation/Übergang |
| `scripts/design-t-check.mjs` | Handy 61/61 Seiten OK · 244/244 Zustände · TV 19/19 Bühnen OK · 76/76 Zustände · Fehler 0 |
| `scripts/design-rs-check.mjs` | Handy 61/61 OK · TV 19/19 OK · Fehler 0 |
| `scripts/design-pq-check.mjs` | Konsolenseiten 56/56 OK · TV-Flächen 19/19 OK · alle Prüfungen bestanden |
| `scripts/tv-welle-i-check.mjs` | 42 Fälle, 0 Fehler, 0 Fehlschläge; `/tv/budget` 1280×720: minText 28 px, minTarget 142×56 px, overlaps 0, clipped 0 |
| `npm run assets:check` | bestanden (3D-Assets unverändert) |
| `npx tsc --noEmit` | 0 Fehler |
| `npm run build` | Exit 0 |
| `npm test` | 253 Testdateien, 1742 Tests grün (neu: `lib/brand/marke.test.ts`, `lib/moments/moments.test.ts`) |

Screenshots: `screenshots/welle-v/` (Begrüßung, Ladebilder Handy/TV, Vollmarke,
OG, App-Symbole, echtes TV-Ladebild) und `screenshots/welle-y/` (Erledigen,
Auszahlung, Sonntag Handy/TV, TV-Budget, Wochenpokal Handy/TV, 1920×1080).

## Offen

- Kein Deploy und kein SSH in dieser Runde; Merge auf den Server macht der
  Nutzer.
- Prüfung auf echtem Handy und echtem TV bleibt wie in Runde 26 offen.
- Der Wochenpokal bleibt ohne Datenquelle bewusst leer; die Auszahlung zeigt
  im QA-Bestand ehrlich 0 Taler (Vorwoche ohne erledigte Aufgaben), die
  Zählmechanik mit Werten > 0 ist in `lib/moments/moments.test.ts` belegt.
