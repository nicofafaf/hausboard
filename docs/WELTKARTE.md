# Weltkarte: Ist-Zustand

Stand: 9. Dezember 2026 · Nur der Teil, der im Code steht.

Zwei Ansichten teilen sich die Ortsdaten: die **Weltkarte** als 2,5D-Diorama
und **Wo liegt was?** als Fahnenspiel. Beide lesen dieselben Daten; die
Stadtkarte von FamilieParty ist ein eigener Weg-Graph und steht in
`docs/WELTKARTE-REAL.md`.

## Was da ist

| Stelle | Inhalt |
| --- | --- |
| `app/(welt)/weltkarte` | `/weltkarte` – das Diorama, `?view=handy` für die Handyansicht |
| `app/(welt)/wo-liegt-was` | `/wo-liegt-was` – Einzelspiel, optional `?orte=5&practice=1` |
| `components/welt/WorldDiorama.tsx` | Bühne mit Pins, Kamera und Detailkarten |
| `components/welt/WoLiegtWas.tsx` | Fahnenspiel am selben Gerät |
| `components/welt/WoLiegtWasPad.tsx`, `WoLiegtWasTv.tsx` | Raumvariante über `/spiele/woliegtwas` |
| `lib/welt/places.ts` | Kanonisches Ortsmodell aus `data/world/places.json`, `WORLD_PINS` |
| `lib/welt/map.ts` | Pin-Layout und Trefferprüfung auf der Karte |
| `lib/welt/wo-liegt-was/logic.ts` | Punkte, Zoom, Goldring, Haversine |
| `lib/welt/wo-liegt-was/room.ts` | Raumzustand für TV und Handys |

## Regeln, die gelten

- Ein Ort ohne vollständige Lizenzangabe wird nie geladen: `isValidPlace`
  verlangt Quelle, Lizenz, Urheber und URL – oder bewusst `photoPending`
  ohne Bild und ohne Credit.
- Wertung: 8/5/3/2 nach Distanz, exakt gleiche Distanzen teilen die Punkte.
- Goldring: 25 km weltweit, 2 km in DACH, 200 m lokal.
- Für FamilieParty zählen nur Pins mit `mapPin`; `worldGamePlaces()` übersetzt
  sie in das Format des Fahnenspiels.

## Offene Punkte

- Mehrere lokale Fotos zeigen nicht den genannten Ort. Solche Zeilen fallen
  über `photoPending` aus dem Spiel, statt ein falsches Bild zu zeigen.
- `npm run welt:pruefen` prüft die Ortsdatei gegen diese Regeln.

## Verhältnis zu FamilieParty

Die Weltkarte ist kein Spielbrett. FamilieParty zieht über einen festen
Weg-Graphen (`lib/familieparty/board-graph.ts`, 20 Felder, zwei Gabelungen);
die Weltkarte zeigt Orte und Fotos. Gemeinsam ist nur die Ortsdatei.
