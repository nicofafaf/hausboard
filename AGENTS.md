# Arbeitsregeln für dieses Repository (ECC)

Übernommen aus ECC (github.com/affaan-m/ECC, MIT, v2.2.3) und auf HausBoard zugeschnitten.
Diese Datei gilt für jede Runde in jedem Chat. Sie ersetzt keine Aufträge, sie setzt die Latte.

## Der Ablauf jeder Runde

```
plan -> test -> implement -> review -> verify -> remember -> improve
```

1. **Research & Reuse.** Vor neuem Code zuerst prüfen, ob es das im Repo schon gibt (Suche, `lib/`, `components/`).
   Dann offizielle Doku der Bibliothek. Erst dann selbst schreiben. Bewährte Muster übernehmen statt neu erfinden.
2. **Plan.** Vor dem ersten Edit: was wird geändert, welche Dateien, was ist das Abnahmekriterium.
3. **Test zuerst.** Verhalten als Test beschreiben, Test muss zuerst rot sein, dann grün. Ausnahme: reine Optik,
   dort ersetzt ein Screenshot-Beleg den Test.
4. **Implementieren.** Kleinste Änderung, die den Test grün macht. Kein Umbau "nebenbei".
5. **Review.** Eigenen Diff lesen wie ein Fremder: toter Code, doppelte Logik, `any`, verschluckte Fehler,
   fehlende Barrierefreiheit, fehlende Mobile-Prüfung. Kritische Punkte vor dem Push beheben.
6. **Verify.** Behauptungen nur mit Messung: Zahlen mit Messwerkzeug und Rohwert nennen, Screenshots ansehen,
   Befehl und Ergebnis zeigen. "Sollte jetzt laufen" ist kein Ergebnis.
7. **Remember.** Was gelernt wurde, in `plans/` oder in der Doku festhalten, damit die nächste Runde es weiß.
8. **Improve.** Wenn ein Fehler zweimal auftrat: Ursache beheben, nicht die Stelle flicken.

## Harte Abnahmekriterien für HausBoard / FamilieParty

- `npx tsc --noEmit` 0 Fehler, Tests grün, `npm run build` 0. Ohne das kein Push.
- fps nur mit eigener Messung und genanntem Werkzeug; am TV im laufenden Zug >= 50 Median bei 1280x720 **und** 1920x1080.
- Optik: Screenshot bei 1280x720, 1920x1080 und Handy 390x844. Der Ersteller schaut ihn selbst an, bevor er "fertig" sagt.
- Lesbarkeit: TV-Text >= 28 px aus 3 m, Klickziele >= 44 px, Farbe nie allein als Information.
- Server bleibt autoritativ: das Handy bekommt nie die Lösung und nie fremde Eingaben.
- Ein Push pro Runde auf `main`. Nie zwei Chats gleichzeitig auf `main`; parallel nur in eigenem Ordner/Clone auf eigenem Branch.
- Farben: #0b0d10 Hintergrund, #c9a227 Messing, #f2efe9 warmes Licht. Kein Neon, kein Stilbruch.
- Öffentliches Repo: keine NC-Quellen, keine losen lizenzgeschützten Pakete, keine KI-Bilder für die 30 Karten.
- Oberflächentexte deutsch, Du-Form, kurz. Keine Debug-Daten auf dem Bildschirm.

## Was "fertig" nicht heißt

- Nicht fertig: Gerüst mit Platzhaltertext, "funktioniert grundsätzlich", ungetestete Annahme, Screenshot fehlt.
- Fertig: der Fall ist im laufenden Spiel sichtbar, gemessen, belegt, und ein Fremder kann es ohne Erklärung bedienen.

## Bericht am Rundenende

Kurz und belegbar: was gebaut, welche Dateien, welche Prüfungen mit Ergebnis, SHA, was offen bleibt.
