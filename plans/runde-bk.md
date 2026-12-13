# Runde BK

## Gebaut
- `tmp/bk-partie.mjs`: Abfrage alle 150 ms, Aktion nur bei Zustandswechsel,
  Schieber/Zahlenfeld vor dem Knopfdruck setzen (`input` + `change`),
  Beobachter für Rundenwechsel und Minispiel-Start, Live-Protokoll
  `/tmp/bk-live.log`, Screenshots nach `screenshots/runde-bk/`.

## Ergebnis
- Kein vollständiger Lauf. Der Automat blieb nach Zug 1 stehen.
- Live-Protokoll wurde nicht geschrieben, weil der Neustart des Laufs
  durch ein kill-Kommando die eigene Shell beendet hat (Muster `bk-partie`
  traf die Kommandozeile selbst).

## Offen
- Volle Partie bis zur Siegerehrung.
- Tabelle je Runde, Comeback-Prüfung, Dauer Rundenwechsel als Zahl,
  Kartenzählung, Staffelung der Siegerehrung.
- Werte unverändert.
