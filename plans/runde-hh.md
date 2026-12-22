# Runde HH: Haushalt am TV und am Handy klar und schnell bedienbar

Ziel: Haushalt am TV (`/tv`, TV-Bühne Etappe `haushalt`) und am Handy
(`/`, `/haus`, `/haus/[area]`, `/woche`, `/verwalten`, `/verlauf`) ohne Suchen
und Nachdenken bedienbar. Farben unverändert (#0b0d10, #c9a227, #f2efe9,
#9aa3ad), TV-Text ab 28 px, Tap-Ziele ab 44 px.

## Messung vorher (Playwright, lokal, 1920x1080 / 1280x720 / 390x844)

- `/tv` 1280x720: Personenleiste `.tvx-rail` per CSS versteckt; Personen nicht
  sichtbar. 1920: nur ein Raum je Etage sichtbar, private Räume fehlten.
  401-Fehler bei gekoppeltem TV-Gerät (`/api/tv/haushalt`, `/api/tv/buehne`).
- `/tv/buehne` (Haushalt): Brand 24,32 px (1280) bzw. 25,6 px (1920) unter 28 px;
  Überlappung Brand <> Datum 145x5 px; 6 abgeschnittene Titel; Scrollmaß 50/47;
  „Rückblick“ lag über der Aufgabenliste (179x19 px Überlappung).
- `/` 390: 15 Elemente außerhalb des Schirms, abgeschnittene Karten in
  Seitenstreifen, Datum abgeschnitten; Startseite überfüllt.
- `/haus` 390: kein Zugang zu Räumen von `/haus`; 29 Aufgaben ohne direkte
  Aktion; Biggi/Gregor (Familie ohne Aufgaben) erschienen in der Punktezeile.
- `/woche` 390: Wochenplan in `<details>` versteckt, „Letzte Woche“ oben,
  klebender „Rückblick“-Knopf verdeckte Inhalt; 1920 4 abgeschnittene Texte.
- `/verwalten` 390/1920: 523–526 Elemente außerhalb des Schirms (horizontaler
  Karussell-Track), 177 Ziele, nur per Wischen erreichbar.
- `/verlauf` 390: Filter-Chips 490 px breit, 9 Elemente außerhalb.

## Änderungen

- **TV `/tv`**: flaches Raumraster (`components/tv/TvHouse.tsx`), alle 16 Räume
  auf 4 Etagen, private Räume als neutrale Kachel „privat“ ohne Zahlen;
  Fernbedienung: ◀ ▶ Etage, OK Pause, Esc/Backspace weiter, Etagenknöpfe,
  Statuszeile „Pausiert · OK oder Weiter setzt fort“; Personenleiste zeigt nur
  die drei Haushalts-Personen (Rotation), auch bei 720p sichtbar.
  `lib/tv.ts` filtert Personen ohne Rotation (Biggi/Gregor) aus Spalten/Punkten.
- **TV-Bühne Haushalt** (`components/tv/TvHouseStage.tsx`, `app/tv/buehne/buehne.css`):
  Shell-Kopf/Leiste auf der Bühne ausgeblendet, „Rückblick“ als klarer Knopf im
  Kopf (keine Überlappung), Titel ohne Line-Clamp, kein Scrollen.
- **API**: `app/api/tv/haushalt`, `app/api/tv/buehne`, `app/api/tv/uebersicht`
  nutzen `getTvPageViewer()` (keine 401er für gekoppelte TV-Geräte).
- **Startseite `/`** (`app/page.tsx`): Held „Heute“, 4 große Kacheln
  (Haushalt, Woche, Räume, Punkte), Liste „Heute dran“, TV-Steuerung nur im
  Dialog hinter „TV steuern“; kein Karussell.
- **Haushalt `/haus`** (`app/haus/page.tsx`, `components/haushalt/HouseBoard.tsx`,
  `TaskSheet.tsx`, `app/haus/haus.css`): Punkte je Haushalts-Person, Grundriss
  mit allen 4 Etagen und 16 Räumen (`FloorPlan`, `?stock=`), offene Aufgaben
  als Zeilen mit 1-Tipp-„Erledigt“ (angemeldete Person vorausgewählt) und
  Sheet für „wer hat es gemacht“; Seite rollt als Ganzes.
- **Raumseite** `/haus/[area]`: Rückweg-Label „Räume“ (`DetailPage` nutzt
  `back.label`).
- **Woche** `/woche`: Reihenfolge Rang + „Diese Woche dran“ → Wochenplan je
  Person direkt sichtbar (Zeilen verlinken in den Raum) → Essen → Müll →
  Last → Rückblick unten; kein klebender Aktionsknopf; nur Haushaltspersonen.
- **Verwalten** `/verwalten`: 4 große Tabs (Personen, Räume, Aufgaben, Zugang)
  statt Karussell, aktiver Tab hervorgehoben, nur ein Bereich sichtbar;
  Aufgabenliste passt auf 390 px.
- **Punkte** `/verlauf`: Filter umbrechen am Handy statt abzuschneiden.
- **TV-Woche** (`components/week/woche-tv.css`): Titel/Namen/Meta ohne
  Abschneiden am TV.

## Messung nachher (Playwright, lokal)

- `/tv` 1920 + 1280: ovX=0 ovY=0, minFont=28, under28=0, clipped=0, small=0,
  Überlappungen=0, Scrollmaß=0, Fehler=0. Tastatur geprüft: ArrowRight →
  Etage 2, ArrowLeft → Etage 3, Enter → Pausiert-Status, Escape → weiter.
- `/tv/buehne` 1920 + 1280: ovX=0 ovY=0, minFont=28, under28=0, clipped=0,
  small=0, Überlappungen=0, scrollables=0, Fehler=0.
- Handy/Desktop `/`, `/haus`, `/haus/kueche`, `/woche`, `/verwalten`,
  `/verlauf` bei 1920/1280/390: overflowX=0, clipped=0, smallTargets=0,
  off-screen=0, keine Konsolenfehler außer Dev-HMR-WebSocket.
- `/haus` 390: Raum-Tipp öffnet `/haus/kueche` (Rückweg „Räume“), 1-Tipp-
  „Erledigt“: Zeilen 28 → 27, Meldung „Erledigt. Nico bekommt 1 Punkt.“,
  Punkte 5 → 6. Verwalten-Tabs: Räume/Aufgaben/Zugang sichtbar, 0 Überlauf.
- Checks: `npx tsc --noEmit` 0 Fehler, `npm test` 214 Dateien / 1493 Tests grün,
  `npm run build` 0.

## Offen

- `/tv/uebersicht` (separate Übersicht, nicht Haushalt) hat bei 1920 weiterhin
  18 abgeschnittene Aufgabentexte aus altem CSS (Line-Clamp); nicht im Umbau.
- Deploy-Ziel: Push auf `main`; ob der Server automatisch zieht, muss live
  geprüft werden.
