# Kochbuch (Runde Y)

## Bestand
- Bestand = Einkaufsliste (offen und erledigt, inklusive Kategorie „Vorrat“) plus
  die Zutaten der Essenskarten dieser Woche („Küche“). Eine eigene Vorratsliste
  hat die App nicht; die Einkaufsliste ist der Bestand.
- Vergleich: gleicher Name oder gleiches Grundwort (letztes Wort), Umlaute auf
  den Grundlaut, einfache Mehrzahl (Tomate/Tomaten). Mengen zählen nicht.
- Reine Gewürze (Salz, Pfeffer, Öl, Zucker, Mehl, Wasser) zählen immer als da.
- Alles in `lib/kochbuch/stock.ts`, reine Funktionen, Tests daneben.

## Seiten
- `/essen/sammlung` ist das Kochbuch: Suche oben, drei Filter (Standard
  „Kann ich kochen“), die Liste scrollt, 61 Kategorie-Reiter unten (Alle + 60).
- Der Inspektor (`DishSheet`) bekommt `availability` (kann ich kochen / es
  fehlt) und `plain` (kein Seltenheitsband, keine Seriennummer).
- „Fehlt was“ öffnet ein kleines Blatt mit genau den fehlenden Zutaten und dem
  Knopf „Fehlende auf die Einkaufsliste“ (`lib/kochbuch/actions.ts`).

## Gelernt
- CSS, das zu einer Komponente gehört, muss auf jeder Seite geladen werden, die
  die Komponente nutzt. `DishSheet` war im DOM, aber unsichtbar, weil die
  Regeln nur in `app/packs/packs.css` lagen. Jetzt in
  `components/packs/dishsheet.css`.
- Filter-Chips mit langen Beschriftungen brauchen `flex: 0 0 auto`; mit
  `flex: 1 1 0` läuft der Inhalt aus dem Bild.
