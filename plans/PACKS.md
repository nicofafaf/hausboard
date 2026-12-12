# Rezept-Kisten (Packs) – Stand

## Wo der Stand liegt

- Riss und Karten für die TV-Spiegelung liegen in der Tabelle `PackSession`
  (ein Datensatz je Code, 30 Minuten Ruhe, danach raus). Das Handy schreibt,
  der TV liest. Der TV liest alle 250 ms; die SSE-Antwort schließt sich, wenn
  die Sitzung abläuft.
- `updatedAt` trägt `@updatedAt`. Ohne das Feld erkennt der TV keinen neuen
  Stand: der Vergleich läuft über `updatedAt` und `phase`.
- Aufgeräumt wird beim Anlegen einer neuen Sitzung (`prunePackSessions`).

## Zahlen

- Bibliothek: „X von 7 geöffnet“ zählt nur die Serie **dieser Woche**.
- Sammlung: zählt alle je gezogenen Gerichte, Filter nach Tier.
- Beide Zahlen können auseinanderliegen; das ist gewollt.

## Breite am Handy

- 390 px: Pack 190 px breit, 253 px hoch.
- 360 px: Pack 180 px breit, 240 px hoch. Mehr geht nicht: die Höhe ist der
  Engpass, nicht der Rand. Die Lasche (30 % der Höhe) bestimmt die Breite nicht.
  Gewonnen wurde die Breite durch Ausblenden der Seriennummer in der Reihe und
  kleinere Abstände.

## Klang und Taktung

- Rissgeräusch: Rauschen durch einen Bandpass, Lautstärke und Tonhöhe steigen
  mit dem Finger. Loslassen blendet in 40 ms ab. Schnapp ab 55 %: eigener Ton
  und 10 ms Vibration.
- Ton ist an, außer `fp:feedback:pad` steht auf `ton: false`.
- Aufdeck-Sequenz: 1200 ms je Karte (420 ms Drehung, 780 ms Pause), Karte 7
  bleibt 1800 ms mit Licht und eigenem Ton.
- TV liest den Riss alle 120 ms aus der Datenbank; das Handy schreibt höchstens
  alle 45 ms. Gemessen lokal: Median 88 ms zwischen Finger und TV.

## Geprüft

- Zweiter Aufruf von `/packs` nach einem fertigen Pack startet wieder bei
  `phase=zu`, Fortschritt 0, Knopf aktiv.

## Folie (Runde T)

- `components/packs/PackFoil.tsx` ist die einzige Folie für Handy und TV.
  Alles SVG: Crimp mit Zacken und Kerbe, Emblem je Tier im Guilloche-Ring,
  Doppelrand mit Zierwinkeln, Guilloche und Mikropunkte, Seriennummer, Datum,
  sieben Marken, Metallkanten, Perforation.
- Schrift steht in Nutzeinheiten des viewBox 300 × 400. Am TV (380 px breit)
  sind 23 Einheiten 29,1 px, 34 Einheiten 43,1 px.
- Glanz: 1400 ms beim Laden, danach bei Berührung (900 ms) und am Finger
  über `--p`. Beim Ziehen wächst die Folie auf 1,02.
- Der Riss läuft von y 40 bis 372; darunter liegt eine dunkle Innenfläche
  mit Messingkante und feinem Raster.

## Streifen und Karten (Runde W)

- Eine Karte im Wischstreifen braucht `min-width: 0`; sonst wächst sie an
  einem langen `nowrap`-Titel über den Streifen hinaus. Der Streifen selbst
  braucht `grid-template-columns: minmax(0, 1fr)`, sonst ist die Spur breiter
  als ihre Spalte.
- Zutaten: `cardIngredients()` in `lib/packs/cards.ts` nimmt die eigenen
  Zutaten, sonst die drei Kategorie-Zutaten aus `CATEGORY_INGREDIENTS`. Die
  Liste ist nie leer.
- TV-Namen: weiche Trennstellen ab zehn Zeichen am Kategorie-Wort. Zwei Zeilen
  reichen für alle Testnamen; `is-long` erlaubt drei Zeilen statt „…“.
