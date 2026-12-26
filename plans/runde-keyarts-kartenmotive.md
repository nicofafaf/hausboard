# Runde: Fehlende Keyarts und Kartenmotive (2026-12-26)

Ziel: Jede Handy-Seite außerhalb von Tag/Essen/Haus und jede Seite außerhalb des TV-Starts bekommt
ein eigenes, hochwertiges Motiv in der abgenommenen Bildsprache (Nacht, warmes Licht, Messing, nur
`#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`, kein Text, kein Neon, kein Blau, keine Emojis). Alte
dunkle SVGs werden ersetzt und entfernt. Kein Deploy.

## Bestand vorher (gegen die echten Seiten unter `app/` geprüft)

Bühne-Seiten mit alten dunklen SVGs:

- `/mehr` (`app/(shell)/mehr/page.tsx`): Hintergrund war der Karten-Platzhalter `/art/karten/mehr-v1.svg`;
  alle sechs Karten zeigten alte SVGs (`woche`, `verlauf`, `einkauf`, `muell`, `personen` für
  Verwalten, `mehr` für Einstellungen). Nötig: 1 Keyart + 6 Kartenmotive.
- `/fernbedienung` (`app/fernbedienung/page.tsx`): Hintergrund `/art/keyart/tv-v1.svg`, drei Karten
  mit `/art/karten/tv-v1.svg` bzw. `mehr-v1.svg`. Nötig: 1 Keyart + 3 Kartenmotive.
- `/bereich/spiele` (`app/(shell)/bereich/spiele/page.tsx`): Hintergrund `/art/keyart/spiele-v1.svg`,
  Karten `familieparty-v1.svg`, dreimal `spiele-v1.svg`, `personen-v1.svg`. Nötig: 1 Keyart + 4 Kartenmotive.

TV-Funktionsseiten, die noch das Keyart ihrer Mutter-Seite kopierten:

- `/tv/essen/[box]` (`WeekPackTv.tsx`): `essen.jpg` → eigenes `essen-box-detail.jpg`.
- `/tv/essen/sammlung` (`TvCollection.tsx`): `essen.jpg` → `essen-sammlung-detail.jpg`.
- `/tv/essen/duell` (`TvDuell.tsx`, zwei Stellen): `essen.jpg` → `essen-duell-detail.jpg`.
- `/tv/zug/ziehen` (`TvZug.tsx`): `zug-detail.jpg` → `zug-ziehen-detail.jpg`.
- `/tv/sonntag/ritual` (`SonntagTv.tsx`): `sonntag-detail.jpg` → `sonntag-ritual-detail.jpg`.
- `/tv/erinnerung/abend` (`TvReminder.tsx`): `erinnerung-detail.jpg` → `erinnerung-abend-detail.jpg`.

Seiten ohne eigenes Bild:

- `/tv/koppeln` bzw. das TV-Gate (`TvGate.tsx`, `tvpair.css`): nur Radialverlauf → `koppeln-detail.jpg` als eigene Bildebene (22 % Deckkraft, dunkler Verlauf darüber).
- `/tag` (`app/tag/page.tsx`): nutzte `/art/keyart/start/heute.jpg` (Kopie) → eigenes `tag-detail.jpg`.
- `/woche`: hatte keinen Keyart-Platz (`DetailPage` am Handy, `WeekTv` am TV) → `woche-detail.jpg` an beiden Stellen.
- `/muell`: hatte keinen Keyart-Platz (`DetailPage`) → `muell-handy-detail.jpg`.

Ohne Handlungsbedarf:

- `/tv` und alle 16 TV-Seiten nutzen bereits eigene Keyarts (1392 × 752 px, 5 Startbilder); `/essen`
  und `/haus` sind Handy-Seiten mit den vorhandenen Start-Keyarts `essen.jpg` und `haus.jpg`.
- `public/art/keyart/heute-v1.png` und `-1280x720.png` bleiben als Altbestand liegen.

## Neue Bilder

13 Keyarts in `public/art/keyart/start/` (1920 × 1080) und 13 Kartenmotive in `public/art/karten/`
(768 × 1024), alle als progressives JPG. Rohbilder mit dem Freebuff-Bildgenerator (1392 × 752 bzw.
880 × 1184 PNG), danach per Skript auf Sollgröße gebracht. Jedes Bild hat ein eigenes Motiv, keine
Kopie, kein Ausschnitt, kein Platzhalter. Herkunft und SHA-256: `docs/asset-herkunft.md`, Abschnitt
„KI-Keyarts und Kartenmotive 2026-12-26“.

## Einbau

- `app/(shell)/mehr/page.tsx`, `app/fernbedienung/page.tsx`, `app/(shell)/bereich/spiele/page.tsx`:
  neue Keyart- und Kartenpfade.
- `app/tag/page.tsx`: `tag-detail.jpg`.
- `components/shell/DetailPage.tsx`: optionale Props `bg` und `bgPosition`; rendert `.stage__art`
  (Bild 22 %, dunkler Verlauf). Genutzt von `/woche` und `/muell`.
- `components/week/WeekTv.tsx` + `woche-tv.css`: optionale Props `bg`/`bgPosition`; rendert
  `.wtv__bg` hinter der TV-Ansicht. `app/(shell)/woche/page.tsx` reicht `woche-detail.jpg` an
  DetailPage und WeekTv weiter.
- `app/(shell)/muell/page.tsx`: `bg="muell-handy-detail.jpg"`.
- `components/tv/TvGate.tsx` + `tvpair.css`: `.tvpair__bg` mit `koppeln-detail.jpg`.
- `components/wochenpack/WeekPackTv.tsx`, `components/essen/TvCollection.tsx`,
  `components/tv/TvDuell.tsx`, `components/zug/TvZug.tsx`, `components/tv/SonntagTv.tsx`,
  `components/tv/TvReminder.tsx`: jeweils eigenes Keyart.
- `components/buehne/buehne.css`: `.areashell` als Spalte mit `min-height: 100dvh`, `.areashell > .bp`
  nimmt die Resthöhe. Läuft der TV, steht der Streifen „TV läuft“ über der Bühne; vorher schob er die
  100dvh-Bühne um seine Höhe nach unten (Fußzeile am 1920×1080-Screen abgeschnitten).
- `lib/tv/startCards.ts`: `art`/`bg` der fünf Karten zeigen auf die vorhandenen Start-JPGs statt auf
  die alten SVGs.
- `components/start/BigPicture.tsx` gelöscht (toter Code, letzte Referenz auf alte SVGs).
- `app/dev/kunst/route.ts`: Galerie zeigt die 26 neuen Bilder (13 Keyarts, 13 Karten) mit Titel,
  Beschreibung und SHA-Hinweis auf `docs/asset-herkunft.md`.

## Entfernte SVGs

- `public/art/keyart/`: `heute-v1.svg`, `essen-v1.svg`, `haus-v1.svg`, `start-v1.svg`, `tv-v1.svg`, `spiele-v1.svg`.
- `public/art/karten/`: `einkauf-v1.svg`, `essen-v1.svg`, `familieparty-v1.svg`, `haus-v1.svg`,
  `heute-v1.svg`, `kisten-v1.svg`, `mehr-v1.svg`, `muell-v1.svg`, `personen-v1.svg`, `spiele-v1.svg`,
  `start-v1.svg`, `tv-v1.svg`, `verlauf-v1.svg`, `woche-v1.svg`.

## Prüfung

- Neu: `scripts/keyart-karten-check.mjs`. Prüft je Seite und Größe (Keyarts 1920 × 1080, Karten
  768 × 1024) die eingebundenen Bilder, Dateigrößen, Schrift (TV ab 28 px, sonst ab 16 px), Kontrast
  (ab 4,5:1), Scrollen (am TV keins, sonst kein Dokument-Scrollen, kein seitliches Scrollen),
  angeschnittene Elemente und abgeschnittenen Text, alle Bilder geladen, dazu `/dev/kunst`.
  Screenshots und `messung.json` unter `screenshots/keyart-karten/` (33 Screenshots: Bühne, Tag,
  Woche, Müll je 390×844, 1280×720, 1920×1080; TV-Unterseiten und Koppeln je 1280×720 und 1920×1080;
  dazu `/mehr` bei 1920×1080 mit „TV läuft“-Streifen).
- Anmelde-Zustände: `tmp/keyart-family-state.json` (Nico, mit TV gekoppelt), `tmp/keyart-selina-state.json`
  (Selina, nicht gekoppelt, damit `/fernbedienung` die Bühne zeigt), `tmp/keyart-tv-state.json` (TV).
  Skripte dazu unter `artifacts/keyart-neu/`.
- `scripts/runde-62-check.mjs`: Seitenliste auf die drei noch vorhandenen Bühnen-Seiten
  (`/bereich/spiele`, `/fernbedienung`, `/mehr`) und die neuen Keyart-Pfade umgestellt; `/essen` und
  `/haus` sind seit Runde 63 Handy-Seiten.
- `npx tsc --noEmit` 0, `npm run build` 0, `node scripts/keyart-karten-check.mjs` grün.

## Offen

- `/woche` und `/muell` bleiben im alten `DetailPage`-Aufbau (kein Umbau auf `HandyPage`); das Keyart
  liegt dort nur als ruhige Ebene hinter der Seite.
- `/fernbedienung/steuern` nutzt weiter die Start-Keyarts; die TV-Startseite und die 16 TV-Seiten
  haben weiter 1392 × 752 px statt 1920 × 1080.
- Die alten Prüfskripte der SVG-Runde (`scripts/runde-58-check.mjs`, `runde-59`, `runde-60`,
  `runde-60b`, `runde-61`, `runde-63` mit `-v1`-Pfaden) sind historisch und laufen mit den entfernten
  SVGs nicht mehr; sie wurden nicht wiederbelebt.
- Die „TV läuft“-Korrektur gilt für die Bühne (`.bp`); andere Seiten mit `min-height: 100dvh` wurden
  nicht geprüft.
