# Runde BI

## Testpersonen (nur Testdatenbank)
- `ada` und `bo` als Person angelegt, je eine Sitzung (30 Tage) erzeugt.
- Skript: `tmp/bi-seed.mjs`. Keine echten Konten berührt.

## Partie
- `tmp/bi-partie.mjs`: TV 1920x1080, zwei Handys 390x844 mit Sitzung, Dev-Raum 086212.
- Gelaufen: 4 Züge, Runde 1 vollständig, Runde 2 begonnen.
- Gemessen: Würfel 433 ms, Figur-Lauf 390 ms, Feld 2909 ms, Minispiel-Start
  2201 ms, Rundenwechsel sichtbar (Screenshot `lauf2-runde-2.png`), Dauer 2000 ms.
- Halt: beide Handys zeigen `Strecke schätzen` (`btn gamepad__primary fp-pad__bigtap`)
  gesperrt. Ohne Schätzwert kein Klick, also kein weiterer Zug.

## Balance
- Nach Runde 1: Ada 21 Taler, Bo 21 Taler, kein Schlüssel. Gleichstand.
- Zu wenig Daten für eine Änderung. Werte unverändert.
