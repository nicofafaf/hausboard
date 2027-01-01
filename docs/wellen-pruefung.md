# Wellen-Prüfung (W5 bis W8)

Ein Befehl läuft alle Prüfskripte der Wellen nacheinander:

```
npm run check:wellen
```

Aufbau der Skripte: `scripts/wN-pM-check.mjs` je Punkt (W5: 1–13, W6: 1–12, W7: 1–5, W8: vorhandene p1..pN).
W8 wird zur Laufzeit erkannt: liegt ein `scripts/w8-pN-check.mjs` da, läuft es mit.

## Filter

```
node scripts/check-wellens.mjs --nur w5,w7    nur diese Wellen
node scripts/check-wellens.mjs --ab w6        ab Welle 6 bis zur letzten
node scripts/check-wellens.mjs --nur w8      nur Welle 8
```

## Was der Lauf zeigt

- Je Skript eine Zeile: `OK   w5-p1   1.2 s` oder `ROT  w7-p3   183.4 s  Exit 1`.
- Bei Rot: die letzten Zeilen der Ausgabe, die Ursache (Exit-Code oder Zeitüberschreitung 15 min) und der Befehl zum Einzelnachlauf.
- Am Ende die Übersicht je Welle (gesamt, grün, rot, Zeit), die Liste der roten Skripte und die Gesamtzeit.
- Bericht als JSON: `screenshots/wellen/uebersicht.json` mit je Skript Name, Welle, Ergebnis, Exit-Code, Dauer und Ausgabe-Ende.

Exit-Code 0 heißt: alles grün. Sonst 1.

## Hinweise

- Statische Skripte (W5 fast alle, W6, W7 P1/P2) brauchen nur Node und Vitest.
- Die Browser-Skripte (W6 P5, W7 P3–P5, W8) starten den Harness (`scripts/lib/tv-check-env.mjs`): eingebettetes Postgres, Build, Server, Chromium. Der Harness baut nur neu, wenn sich App-Dateien geändert haben. Ein voller Lauf kann deshalb einige Minuten dauern; die Reihenfolge ist so gewählt, dass das erste Browser-Skript den Build teilt.
- Der Läufer setzt in dieser Umgebung selbst `LD_LIBRARY_PATH` auf `/tmp/chromedeps/root/...` und `FONTCONFIG_PATH` auf `/tmp/chromedeps/etc/fonts` (ersatzweise `/tmp/chromedeps/root/etc/fonts`), wenn die Ordner vorhanden sind. Auf anderen Rechnern bleiben die Werte unberührt.
- Jedes Browser-Skript nutzt seine eigene eingebettete Datenbank. Ein Lauf verändert keine echten Daten.
- Der Seed setzt im Prüf-Harness automatisch die Prüfdaten (Tausch, Urlaub, Einkauf, Testfoto).
