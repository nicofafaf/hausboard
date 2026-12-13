# Runde BJ

## Behoben
- `Strecke schätzen` / Schätzspiele (`mode: "range"`) zeigen jetzt den Grund der Sperre:
  "Deine Schätzung steht: N m. Warte auf die Auswertung." oder
  "Noch gesperrt: die Schätzung startet erst, wenn der Countdown vorbei ist."
- Schieber und Wertanzeige sind 44 px hoch (`.fp-pad__range input[type="range"]`).
- Ursache laut Code: `disabled: phase !== "task" || guess !== null` in
  `lib/familieparty/minigames/minigame-04-neckarturm-wie-weit.ts:169`.
  Der Knopf bleibt also nur außerhalb des Aufgabenfensters gesperrt.

## Offen
- Volle Partie bis zur Siegerehrung: nicht gefahren. Der Automat blieb in Runde 2,
  weil das Aufgabenfenster des Schätzspiels im 1-s-Takt verpasst wurde.
- Tabelle je Runde, Comeback-Prüfung, Dauer Rundenwechsel als Zahl,
  Kartenzählung, Staffelung: offen.
