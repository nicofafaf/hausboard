# Runde: Überfällige Aufgaben auf dem TV ansagen

Ziel: Wenn eine Aufgabe überfällig ist, sagt der TV das klar und ruhig und in
einem Satz, was zu tun ist – mit Raum, zuständiger Person und Dauer. Nichts
blinkt, keine Emojis, kein Neon; Farben nur `#0b0d10`, `#c9a227`, `#f2efe9`,
`#9aa3ad`.

## 1. Logik in `lib/haushalt/tvOffen.ts` (Vitest)

- `TvOffenTask.zustand` nennt bei überfälligen Aufgaben jetzt die Dauer in
  Worten: `seit N Tag(en) offen` (aus `daysSince − Intervall` bzw. `lateDays`
  bei einmaligen Aufgaben, wie bisher; `dauerText(tage)`).
- Neu `TvOffenTask.handlung`: kurzer Handlungssatz je überfälliger Aufgabe,
  `handlungText(wer, titel)` → „Selina: Müll rausbringen, heute noch erledigen.“
  (bzw. „Gemeinsam: …“ ohne Zuständigkeit). Nicht überfällige Aufgaben:
  `handlung: null`.
- `satz` ist bei überfälligen Aufgaben der Handlungssatz der dringendsten
  Aufgabe; ohne Überfällige bleibt „Nichts überfällig. …“.
- Sortierung unverändert: meiste Tage überfällig zuerst, dann Titel/Id;
  höchstens fünf (`TV_OFFEN_MAX`), Ansage + weitere Reihen.
- Neu `tvOffenHinweis(view)`: `{ anzahl, text: „N überfällig“, aktion: „Offen
  ansehen“, href: „/tv/offen“ }` – oder `null`, wenn nichts überfällig ist
  (auch bei 0 oder negativem Wert).
- `lib/tv/overview.ts` / `overviewServer.ts`: `TvOverviewData.offenHinweis` aus
  `tvOffenHinweis(buildTvOffen(snapshot))`, gekapselt wie die übrigen Quellen
  (Fehler → `null`). Dieselbe Sicht wie `/tv/offen` (ohne Wochenzug-Zuteilung).
- Tests in `lib/haushalt/tvOffen.test.ts`: überfällige Aufgaben mit Raum,
  Person, Dauer und eigenem Handlungssatz; dringendste zuerst; „seit 1 Tag
  offen“; Hinweis nur bei ≥ 1 überfälligen Aufgabe, `null` bei 0; nichts
  Überfälliges ohne Gäste/private Bereiche.

## 2. `/tv/offen`: Ansage als oberster Block vor der Liste

- `components/tv/TvOffenStart.tsx`: Sind Aufgaben überfällig, steht direkt
  unter den Zahlen („6 überfällig“, „28 offen“) der Block
  `[data-tvof-ansage]` der dringendsten Aufgabe:
  - Zeile `[data-tvof-ansage-meta]`: Raum (`…-raum`, Messing) · Person
    (`…-wer`, warmes Licht) · Dauer (`…-dauer`, Messing, „seit 21 Tagen offen“).
  - Handlungssatz `[data-tvof-satz]` (Serif): „Selina: Große
    Wohnzimmerreinigung, heute noch erledigen.“
  - Darunter die normale Liste `[data-tvof-liste]` mit den weiteren
    überfälligen Aufgaben (dringendste zuerst, `data-tvof-rang` 2–5, zusammen
    höchstens fünf), jede mit Name, Raum, Person und „seit N Tagen offen“.
  - Bei genau einer überfälligen Aufgabe entfällt die Liste (keine leere
    „Alles ist erledigt.“-Meldung); der alte Hero-Satz entfällt bei Überfälligen,
    weil der Handlungssatz im Block steht.
- `components/tv/tv-offen-start.css`: `.tvof__ansage` als ruhige Karte
  (Haarlinie in Messing-Ton, 6-px-Messingkante links, dunkler Grund), kein
  Scrollen bei 1280×720 und 1920×1080, Text ab 28 px, nur Palettenfarben,
  `prefers-reduced-motion` wie bisher.

## 3. `/tv` (Start): dezenter Hinweis in der Kopfzeile

- `components/tv/TvHaushalt.tsx`: Zwischen Wortzeichen und Datum/Uhr steht –
  nur wenn `data.offenHinweis` gesetzt ist – ein Link `[data-tvh-overdue]` mit
  Anzahl und Aktion: „2 überfällig · Offen ansehen“ → `/tv/offen`. Kein
  Hinweis bei 0 überfälligen Aufgaben; die Kopfzeile bleibt dann wie zuvor.
- Tastatur (Fernbedienung): In den Ansichten 0–4 holt Pfeil hoch/runter den
  Hinweis in den Fokus (auf „Karten“ bleibt hoch/runter für die Karten), Enter
  öffnet nativ `/tv/offen`; liegt der Fokus auf dem Hinweis, gibt ein Pfeil
  hoch/runter ihn wieder frei, Pfeil links/rechts wechselt weiter die Ansicht.
  Auf `/tv/offen` führt Esc/Backspace über `TvBackMemory`/`useTvKeyartBack`
  zurück zu `/tv`.
- `components/tv/tv-haushalt.css`: `.tvh__overdue` als ruhige Pille (Messing-
  kante 2 px, Messing-Ton 12 %, min. 56 px hoch, 28 px Schrift, Messing-Fokus);
  schmale Geräte: Kopfzeile darf umbrechen.

## 4. Prüfskripte

- `scripts/tv-offen-check.mjs` an die neue Ansicht angepasst: Ansage (ID, Raum,
  Person, Dauer, Handlungssatz, steht vor der Liste), vier weitere Aufgaben
  mit Rang 2–5 und „seit N Tagen offen“, bei „Nichts überfällig“ keine Ansage;
  Handy-Knopf-Szenario prüft Ansage + vier Reihen.
- Neu `scripts/tv-ueberfaellig-check.mjs` (in `npm run check:tv` als
  `tv-ueberfaellig-check`):
  - Testdaten (nur für den Lauf, danach wiederhergestellt): Wochenrotation vor
    40 Tagen erledigt und fest Selina zugeteilt (33 Tage überfällig), 4-Wochen-
    Aufgabe vor 47 Tagen erledigt ohne Zuständigkeit (19 Tage überfällig,
    Gemeinsam).
  - „Wenn eine Aufgabe überfällig ist und ich am TV auf /tv/offen bin, dann
    sehe ich Raum, Person, Dauer und Handlungssatz“ – als oberster Block vor
    der Liste, darunter die weitere überfällige Aufgabe; 1280×720 und
    1920×1080, Maße (kein Scrollen, 28/56 px, Kontrast, Palettenfarben, kein
    Blau/Emoji, reduzierte Bewegung).
  - „… auf /tv …“: Hinweis „2 überfällig · Offen ansehen“ in der Kopfzeile,
    Ziel `/tv/offen`, 56 px hoch, Kopf ohne Überlauf und ohne gekürztes Datum.
  - Fernbedienung: Pfeil runter → Fokus auf dem Hinweis, Enter → `/tv/offen`
    mit Ansage, Esc → zurück zu `/tv` mit Hinweis.
  - Nach Entfernen der Testdaten: kein Hinweis auf `/tv` (1280×720 und
    1920×1080, Wortzeichen/Datum/Uhr ruhig), keine Ansage auf `/tv/offen`.
  - Screenshots in `screenshots/tv-ueberfaellig/`.

## 5. Prüfung und Messwerte

- `npx tsc --noEmit` 0, `npx vitest run lib/haushalt/tvOffen.test.ts` 7 grün,
  `npm run build` 0.
- `npm run check:tv`: **19 grün, 0 rot**, 10:41 min (neu darin
  `tv-ueberfaellig-check` mit 15 Prüfungen, 15 s; `tv-offen-check` 17 s).
- Messwerte `tv-ueberfaellig-check`:
  - `/tv/offen` 1280×720: Ansage `x 44, y 406, w 1193, h 88` („Küche · Selina ·
    seit 33 Tagen offen“ / „Selina: Große Küchenreinigung, heute noch
    erledigen.“), darunter die weitere Aufgabe („Waschküche · Gemeinsam · seit
    19 Tagen offen“); 1920×1080: Ansage `x 65, y 588, w 1789, h 106`; kein
    Scrollen (Wurzel = 1280×644 bzw. 1920×1004 = Viewport minus 76-px-Leiste),
    Schrift ab 28 px, Kontrast ab 7,61:1, Ziele ab 56 px, keine Paletten-
    verletzung, kein Blau, keine Emojis; reduzierte Bewegung: 0 laufende
    Animationen.
  - `/tv` mit Hinweis 1280×720: Pille „2 überfällig · Offen ansehen“ `x 351,
    y 12, w 382, h 56`, Kopfzeile 56 px hoch, kein Überlauf, Datum nicht
    gekürzt; 1920×1080: `x 652, y 17, w 390, h 56`; Kontrast ab 7,16:1.
  - Fernbedienung: Pfeil runter → Fokus auf dem Hinweis, Enter → `/tv/offen`
    mit Ansage, Escape → zurück zu `/tv` mit Hinweis.
  - Ohne Überfällige: kein Hinweis auf `/tv` (1280×720, 1920×1080), Kopfzeile
    „HAUSBOARD Dienstag, 29. Dezember 2026 05:03“, keine Ansage auf `/tv/offen`.
- Messwerte `tv-offen-check` (6 überfällige Testaufgaben): Ansage „Wohnzimmer ·
  Selina · seit 21 Tagen offen“ (y 288–376) vor der Liste mit vier weiteren
  Aufgaben (Rang 2–5), kein Scrollen bei 1280×720 und 1920×1080.
- Screenshots in `screenshots/tv-ueberfaellig/` und `screenshots/tv-offen/`;
  fremde regenerierte Screenshots wurden zurückgesetzt, nicht committet.
