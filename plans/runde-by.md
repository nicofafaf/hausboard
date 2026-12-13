# Runde BY – Würfeln und echter Login

## Befund
- In Runde BX war die Handy-Seite **nicht angemeldet**. Die sichtbaren Knöpfe
  „1" bis "9", „C", „OK" und „Mit Face ID anmelden" sind der **Login-Bildschirm**
  von HausBoard, nicht das Spiel.
- Damit ist klar: „Würfeln tut nichts" war ein Fehler im Testweg. Die Klicks
  gingen an den Login-Schirm, nicht an das Spiel.
- Beweis: `screenshots/runde-by/00-handy-familieparty.png` und der Seitentext
  „Wer ist da? · ODER MIT PIN · Code eingeben".

## Echter Login
- Testkonto `ada` hat jetzt einen PIN (`123456`), gesetzt über
  `lib/codes.hashCode` in der Test-Datenbank. `bo` hat `654321`.
- Der Login über die PIN-Tastatur hat **nicht abgeschlossen**: nach sechs
  Ziffern und „OK" bleibt die Seite „Wer ist da?".
- Ursache nicht gefunden. Verdacht: Der Klick auf „OK" wird vom
  Face-ID-Bereich überlagert, oder der PIN wird nicht übernommen.

## Stufen
- Keine Stufe gespielt. Keine Screenshots der Kette, keine Zeitmessung.
- Handy-Prüfung (44 px, 16 px, kein Scrollen) nicht gemacht.

## Offen
- PIN-Login im Browser automatisieren oder von Hand durchführen.
- Danach: `/familieparty` → Partie starten → `/familieparty/spiel/tv?code=…` →
  am Handy würfeln → Zustand prüfen.
