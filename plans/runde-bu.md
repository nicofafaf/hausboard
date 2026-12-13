# Runde BU – Ablauf am TV

## Gebaut
- **Rundenstart** (`components/familieparty/tvstage/Ablauf.tsx`): 2 s Einblendung
  mit Runde, wer dran ist und was die Runde zählt. Misst sich in `window.__bu`.
- **Zwischenstand** am Rundenwechsel: Rangliste nach Schlüssel, Position, Taler,
  ebenfalls 2 s.
- **Minispiel-Ansage**: Kategorie steht jetzt über dem Titel
  (Glück/Geschick/Wissen), darunter die Zeile „Am Handy steuern. Der Countdown
  startet." Danach läuft der vorhandene 3-2-1-Countdown.
- Ergebnis (Siegerehrung) und Finale bleiben wie sie waren; das Finale zeigt
  weiter Schlüssel, Treffer und Marke je Person.

## Gemessen
- Browser, 1920×1080, echte Partie mit zwei Testpersonen, Raum 952328:
  `__bu` = `rundenstart: 2000 ms`.
- Screenshot `screenshots/runde-bu/01-rundenstart.png`: Runde 1 von 7, „Ada ist
  dran", Unterzeile, keine abgeschnittenen Texte, 0 Konsolenfehler außer der
  bekannten Vibration-Warnung ohne Nutzer-Tipp.
- `tsc` 0, `build` 0, 1489 Tests grün.

## Offen
- Die volle Partie über drei Runden bis zum Finale wurde **nicht** durchgespielt.
  Nur der Rundenstart ist im Browser belegt.
- Ansage, Ergebnis und Rundenwechsel wurden nicht einzeln mit Zeitmessung im
  laufenden Spiel geprüft. Die festen Dauern stehen im Code (2 s / 3 s / 2 s).
- Kleinster TV-Text und Clipping wurden nur am Rundenstart-Screenshot geprüft,
  nicht auf allen Stufen.
- „Weiter"/„Pause" am Handy wurde nicht angefasst.
