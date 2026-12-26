# Runde Activity: eigener Modus für Spiele

Stand: 26. Dezember 2026

## Ziel

Nicos Wunsch: ein eigenes Activity für die Familie, mit Zeichnen, Pantomime
und Beschreiben. Das Digitale machen TV und Handy, gezeichnet und geraten wird
auf Papier. Der TV ist Bühne und Anzeigetafel, kein Eingabegerät.

## Entscheidungen

- Eigene Engine und Runtime unter `lib/activity/` getrennt von der Spielewelt.
  Sync über SSE plus JSON-Abruf, wie bei der Spielewelt.
- Der Begriff verlässt den Server nur zur darstellenden Person. Die Identität
  kommt aus der Sitzung, nicht aus einer Spieler-ID im Abruf.
- Ein Zug ist 60 Sekunden lang und nutzt ein Deck nacheinander; jeder Begriff
  kommt in einer Partie nur einmal vor.
- TV übernimmt den jüngsten Activity-Raum über `/api/activity/latest?view=tv`,
  auch wenn schon eine alte Lobby offen ist.
- Keyart und Kartenmotive sind KI-erzeugt und in `docs/asset-herkunft.md`
  belegt: das Keyart am TV (`activity-detail.jpg`), die Karte auf
  `/tv/spiele` (`spiele/activity.jpg`) und die Karte am Handy
  (`art/karten/activity-v2.jpg`, 768 × 1024).
- Nach dem Merge mit `freebuff/stand-2026-12-22` (Keyart-Runde `a8b5514`)
  steht Activity auf `/bereich/spiele` als zweite Karte zwischen FamilieParty
  und Solo, mit eigenem hochkantem Kartenmotiv in der Bildsprache der neuen
  Kartenmotive. Das frühere eigene SVG `activity-v1.svg` ist entfernt.
- Kein Deploy auf hausnsu.de, kein Push.

## Prüfung

`scripts/activity-check.mjs` spielt eine Partie mit zwei Teams durch: Lobby am
TV und am Handy, Begriff nur am Handy der darstellenden Person, Richtig und
Weiter, Zeitablauf mit Teamwechsel, Zwischenstand, letzter Zug, Sieg und
Siegerbild. Dazu misst es Schriftgrößen, Ziele, Kontrast, Farben, Scrollen und
angeschnittene Texte auf dem TV (1920×1080, 1280×720) und am Handy (390×844).
Die Screenshots liegen unter `screenshots/activity/`.

## Offen

- Begriffsverwaltung am Handy.
- Räume überleben keinen Serverneustart (wie Spielewelt).
