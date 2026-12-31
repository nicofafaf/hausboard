# Spiele-Bereich: Der Salon (Etappe 1 – Analyse und Plan)

Stand: 31. Dezember 2026. Branch `freebuff/stand-2026-12-22`.
Grundlage: `docs/hausboard-spielerisches-design.md`, `docs/spiele-analyse.md`,
`docs/hausboard-technik-design.md`, `plans/hausboard-welt.md` (§7 Der Salon),
`docs/asset-herkunft.md`, `docs/design-bibel.md`.

## 1. Analyse in fünf Sätzen

1. `/tv/spiele` ist heute eine Kartenliste: `TvKeyart` (klassisch) plus sieben
   Karten mit Keyart-Ausschnitten (`.tvs__row`, `.tvs__card`). Es gibt keinen
   Ort, keine Figur, keinen Moment.
2. `/bereich/spiele` ist die `Buehne` mit fünf Karten, Keyart und Fußzeile.
   Die Figuren des Salons (Wettmeister, Kleine Flamme, Talerhüter,
   Mondwächter, Schlüsselwart, Chronistin) kommen dort nicht vor, obwohl
   `lib/spiele/ruhm.ts` sie schon mit den Spielen verbindet.
3. Die festen Spiel-Verträge dürfen nicht brechen: 7 Karten in fester
   Reihenfolge und mit festen `data-tvs-card`-Werten, `tvs__img` der Activity
   zeigt `/art/keyart/start/spiele/activity.jpg`, `TvKeyart`-Hülle mit
   `data-tvka-status` („Letzte Partie: …“), `Buehne`-Klassen (`data-bp-card`,
   `.bp__card.is-active`, `.bp__frame`, `.bp__tabs`, `data-bp-foot`).
4. Der Übergang zwischen TV-Seiten existiert (`TvSpielUebergang`, dunkler
   Zwischenschritt mit Messingstrich und Spielnamen, 300–500 ms,
   `prefers-reduced-motion` nur Ausblenden). Er kennt aber keine Figur und
   keinen Sieg-Moment.
5. Also bauen wir eine Welt über den bestehenden Vertrag: ein eigener Ort
   („Der Salon“), sechs eigene Figuren mit Siegel, Klang und Sage, ein ruhiger
   Moment je Platz, kurze Übergänge (Betreten, Öffnen, Sieg), ohne Neon, Blau,
   Emojis oder Platzhalter.

## 2. Was genau gebaut wird

### Etappe 2 – Bühne und Welt

- **`lib/spiele/salon.ts`** (neu, eine Quelle): sechs Figuren mit Name, Rolle,
  Spiel, Sage (zwei ruhige Sätze), Siegel, Klang, Bild; sieben Plätze im Salon
  (`familieparty`, `activity`, `kopfgeld`, `nullstunde`, `schwarzmarkt`,
  `kistenstaffel`, `rueckblick`). Zuordnung wie `lib/spiele/ruhm.ts`:
  Wettmeister → FamilieParty, Kleine Flamme → Activity, Schlüsselwart →
  Kopfgeld, Mondwächter → Nullstunde, Talerhüter → Schwarzmarkt und
  Kistenstaffel (Taler), Chronistin → Rückblick.
- **Assets** in `public/art/salon/`: eine Salon-Bühne (16:9) und sechs
  Figurenporträts (3:4), eigene Bilder (Freebuff-Bildgenerator, am
  31.12.2026 erzeugt, danach auf Sollmaß gebracht). Herkunft mit SHA-256 in
  `docs/asset-herkunft.md`. Kein Mixamo, kein Ready Player Me, keine fremden
  Lizenzen.
- **TV `/tv/spiele`** (`components/tv/TvSpieleStart.tsx`,
  `components/tv/tv-spiele-start.css`): `TvKeyart` bleibt Hülle und Vertrag.
  Die Bühne wird zum Salon: Salon-Hintergrund, Messingbogen, sieben Plätze in
  der festen Reihenfolge, je Platz Figurenmedaillon, Name, kurze Zeile und
  Lichtmoment beim Fokus (nur `transform`/`opacity`). Fokusstart auf dem
  ersten Platz, Pfeile mit Umlauf, OK/Enter öffnet, kein Scrollen.
- **Handy `/bereich/spiele`** (`components/buehne/Buehne.tsx` optionaler
  Salon-Schmuck, `app/(shell)/bereich/spiele/page.tsx`): gleiche `Buehne`-
  Verträge, plus Salon-Hintergrund, Figurenmedaillon je Karte, Figur im
  Hinweis („Wettmeister · Runde starten“), ruhiger Eingang.

### Etappe 3 – Figuren und ihre Momente

- Sechs Figurenporträts fest eingebaut am TV (Medaillon am Platz) und am
  Handy (Medaillon auf der Karte); Activity-Platz und -Karte nutzen weiter das
  Activity-Motiv als `.tvs__img` / Kartenmotiv.
- Jede Figur hat ein eigenes Siegel (Inline-SVG, `components/spiele/SalonSiegel.tsx`),
  einen eigenen kurzen Klang (`lib/spiele/salonKlang.ts`, Web-Audio, leise,
  nur nach Geste, am Handy; Eintrag in `AUDIO_CREDITS.md`) und ihre Sage.
- Moment je Platz: aktiver Platz wächst 2 %, Messingrand, warmes Licht hinter
  dem Medaillon, Medaillon hebt 4 px; am Handy zusätzlich kurzer Klang beim
  Anwählen per Zeiger/Taste, nie beim Laden.
- `lib/spiele/salon.test.ts`: sechs Figuren, sieben Plätze, eindeutige Siegel
  und Klänge, Sagen nicht leer, Assets vorhanden, Zuordnung deckungsgleich mit
  `lib/spiele/ruhm.ts`.

### Etappe 4 – Übergänge und Feinschliff

- **Betreten:** `SalonVorhang` auf `/tv/spiele` (Vorhang öffnet sich in
  500 ms, nur `transform`/`opacity`; bei `prefers-reduced-motion` kein Bild,
  Fokus sofort).
- **Öffnen:** `TvSpielUebergang` zeigt zusätzlich Figur und Siegel des Ziels
  (gleiche Dauer, gleicher Name, gleiche Messpunkte; reduziert ohne Bewegung).
- **Sieg:** `components/spiele/SalonSieg.tsx` als ruhiger Sieg-Moment
  (Figur, „Sieg“, höchstens 12 Messingstriche, 900 ms, mit OK/Zurück
  abbrechbar, bei reduzierter Bewegung 200 ms Einblendung). Ausgelöst über das
  Ereignis `hausboard:salon-sieg` (Detail: `figur`, `sieger`) und zusätzlich
  über `data-salon-sieg="<figur>"` an Links; im TV-Layout eingehängt, damit
  Spiele ihn ohne eigenen Feierstil auslösen können.
- Feinschliff: Kontraste, 28/56 px TV, 16/44 px Handy, kein `:has()`, kein
  `color-mix()`, kein Subgrid, nur `transform`/`opacity`, keine laufende
  Animation bei reduzierter Bewegung.

## 3. Dateien (neu / geändert)

- neu: `plans/spiele-welt-episch.md`, `lib/spiele/salon.ts`,
  `lib/spiele/salon.test.ts`, `lib/spiele/salonKlang.ts`,
  `components/spiele/SalonSiegel.tsx`, `components/spiele/SalonSieg.tsx`,
  `components/spiele/salon-sieg.css`, `scripts/spiele-welt-check.mjs`,
  `public/art/salon/*`, `public/art/salon/wettmeister.jpg` usw.
- geändert: `components/tv/TvSpieleStart.tsx`, `components/tv/tv-spiele-start.css`,
  `components/tv/TvSpielUebergang.tsx`, `components/tv/tv-spieluebergang.css`,
  `components/buehne/Buehne.tsx`, `app/(shell)/bereich/spiele/page.tsx`,
  `app/tv/spiele/page.tsx`, `app/tv/layout.tsx`, `docs/asset-herkunft.md`,
  `AUDIO_CREDITS.md`, `scripts/check-tv.mjs`.
- nicht angefasst: `lib/activity/engine.ts`, `components/activity/`,
  `app/activity/`, `lib/nullstunde/`, `lib/kopfgeld/`, `lib/schwarzmarkt/`
  und deren Seiten und CSS.

## 4. Reihenfolge

1. Analyse und Plan (diese Datei) → Push.
2. Bühne und Welt (TV + Handy, Salon-Assets, Salon-Daten) → `npx tsc --noEmit`,
   Vitest `lib/spiele/salon.test.ts`, Playwright `tv-alle-seiten-check`,
   `tv-erreichbarkeit-check`, `activity-check` (Spiele-Teil) → Push.
3. Figuren und Momente (Medaillons, Siegel, Klänge, Fokusmoment) → gleiche
   Prüfungen + `spiele-welt-check` → Push.
4. Übergänge und Feinschliff (Vorhang, Öffnen mit Figur, Sieg) → gleiche
   Prüfungen, `tv-spieluebergang-check`, `spiele-welt-check`,
   `tv-alle-seiten-check` → Push.

## 5. Prüfungen (Muster „Wenn ich …, und …, dann …“)

- `spiele-welt-check` (neu, in `scripts/check-tv.mjs`): Wenn ich den TV-Spiele-
  Bereich öffne, und ich mit den Pfeiltasten durch die sieben Plätze gehe, dann
  sehe ich sechs Figuren, je Platz Figur, Siegel und Lichtmoment, der Fokus
  startet auf FamilieParty, OK öffnet das Spiel, nichts scrollt (1280×720,
  1920×1080, Text ≥ 28 px, Ziele ≥ 56 px, Kontrast, keine Emojis, kein Blau).
  Wenn ich den Spiele-Bereich am Handy öffne, und ich eine Karte wähle, dann
  stehen dort Figur, Siegel und Sage, Klang nur nach Geste, Text ≥ 16 px, Ziele
  ≥ 44 px. Wenn ich ein Spiel öffne, und ich den Übergang sehe, dann zeigt er
  Figur und Siegel; bei reduzierter Bewegung keine Bewegung. Wenn ich einen
  Sieg auslöse, und ich den Moment sehe, dann erscheint Figur, „Sieg“ und
  höchstens 12 Messingstriche in ≤ 1,2 s; reduziert nur Einblenden.
- `tv-alle-seiten-check`, `tv-spieluebergang-check`, `tv-fotos-17-check`,
  `keyart-karten-check`, `activity-check` (Spiele-Karten), `runde-62-check`.

## 6. Quellen (Kurz, für Design und Recherche)

Partyspiele zeigen ihren Hub als gemeinsamen Bühnenraum mit eigenständigen
Spielcharakteren (Jackbox-Picker, „die Mutter, die die fünf Jungen füttert“,
https://www.jackboxgames.com/blog/behind-the-scenes-of-pp10-art). Sie halten
den Einstieg auf einen Knopfdruck kurz und ersetzen Erklärungstext durch
Figuren und kurze Clips (Fall-Guys-Hub-Redesign,
https://www.andrew-connell.com/cs-fall-guys; ND Cube zu Mario Party 10,
„viele Erklärungstexte entfernt“, https://www.nintendolife.com/news/2015/03/interview_nintendo_and_nd_cube_on_bowser_amiibo_and_the_pure_luck_of_the_dice_in_mario_party_10).
Wii Party zeigt zur Auswahl Dauer und Empfehlung statt langer Listen
(https://kentworld-blog.com/archives/21150802.html) und macht Figuren als
sofort lesbare Identität stark (Iwata Asks Wii Party,
https://www.nintendo.com/en-gb/Iwata-Asks/Iwata-Asks-Wii-Party/Iwata-Asks-Wii-Party/4-Making-It-Worthy-of-the-Wii-Series/4-Making-It-Worthy-of-the-Wii-Series-224505.html).
Mario Party Jamboree zeigt Charakterauswahl mit Bestätigung und framing-
sensitivem Wording („Empfohlen“ statt „Schwach“,
https://hyper-polaris.tistory.com/entry/닌텐도-슈퍼-마리오-파티에서-배운-기획). r/MARIOPARTY kritisiert
die Roster-Reihenfolge („terribly ordered“,
https://www.reddit.com/r/MARIOPARTY/comments/1h5sqgx/jamborees_character_select_screen_is_terribly/)
und vor allem das Tempo: „Animations could be faster“, Wunsch nach
überspringbaren Animationen (Umfrage
https://www.reddit.com/r/MARIOPARTY/comments/1hrf2ss/our_jamboree_survey_results_are_in/,
Meinungen
https://www.reddit.com/r/MARIOPARTY/comments/1g8d1tv/overall_opinions_of_jamboree_so_far/).
Fall Guys Mobile machte Belohnungen mit Tap-to-skip und „Play again“ schneller
(Lidia Chia, https://lidiachia.com/fall-guys-mobile). Für lokale Auswahl gilt:
zu viele Plätze erzeugen Chaos, aktive Plätze klar zeigen
(https://ux.stackexchange.com/questions/107977/local-multiplayer-game-menu-design-up-to-16-people/108028),
und Scrollen vermeiden, Fokus mehrfach markieren
(https://forums.ultra-combo.com/t/character-select-screen-idea/14408).

Daraus für den Salon: eine feste Reihenfolge ohne Scrollen, je Platz eine
Figur als Identität, keine Erklärungstexte, kurze (≤ 500 ms) und abbrechbare
Übergänge, Sieg-Moment kurz und selten, reduziert sofort still.
