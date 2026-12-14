# Großer Plan

70 Schritte in 13 Etappen. Jeder Schritt hat vier Zeilen: Ziel, Ansicht, Bedienung, Fertig.
Kein Produktcode in diesem Dokument. Es ist die Reihenfolge zum Abarbeiten.

## Etappen

- **A Fundament (1–5):** Werte, Messlatte, Datenvertrag, Rahmen, leere Zustände.
- **B Anmelden & Geräte (6–11):** Code, Passkey, TV koppeln, Geräte merken, Gast, abmelden.
- **C Heute (12–16):** eine Sache groß, Dringlichkeit, leerer Tag, Mitternacht.
- **D Haushalt (17–22):** Aufgaben, Erledigen, Rotation, Punkte, Fairness, anlegen.
- **E Einkauf (23–27):** Liste, schnell hinzufügen, zu zweit abhaken, Laden, abschließen.
- **F Essen (28–32):** Wochenplan, Rezept, Zutaten, Vorschlag, Reste.
- **G Müll & Kalender (33–37):** Termine, Erinnerung, rausstellen, Kalender, Geburtstage.
- **H Figuren & Gäste (38–42):** Übersicht, Editor, speichern, Gast willkommen, Rechte.
- **I Spiele (43–49):** Bibliothek, Lobby, Quiz, Reaktion, zwei Spiele, FamilieParty, Ergebnis.
- **J Wohnzimmer-TV (50–55):** Dauerbetrieb, Ruhe, Blick, Aktion, Tageslicht, Fernbedienung.
- **K Handy-Controller (56–59):** verbinden, wieder verbinden, ohne WLAN, Vibration.
- **L Verwaltung & Sicherheit (60–64):** Rollen, Codes, Rechte, Notfall, Verlauf.
- **M Offline, Installation, Zugang, Ton, Abnahme (65–70).**

## Die Schritte

### 1. Werte und Raster
- **Ziel:** Farben, Abstände und Schriftgrößen kommen aus einer Datei.
- **Ansicht:** Handy 12 Spalten, 16 px Rand, Tasten unten; TV 12 Spalten, 5 % Rand, Text ab 28 px.
- **Bedienung:** keine; eine Prüfseite zeigt jede Stufe.
- **Fertig, wenn:** keine neue Ansicht feste Pixelwerte enthält.

### 2. Messlatte
- **Ziel:** Ein Skript misst Scrollhöhe, Überlappung, abgeschnittenen Text und Ziele.
- **Ansicht:** Handy 390×844, Rechner 1920×1080 und 1440×900, TV 1280×720.
- **Bedienung:** ein Befehl, danach eine JSON-Datei und drei Bilder.
- **Fertig, wenn:** das Skript auf der Startseite 0 Überlappungen und 0 abgeschnittene Texte meldet.

### 3. Daten und Zustand
- **Ziel:** Räume, Sitze und Phasen haben einen festen Vertrag.
- **Ansicht:** keine neue Ansicht; TV und Handy lesen dieselben Felder.
- **Bedienung:** keine; Tests rufen die Logik direkt auf.
- **Fertig, wenn:** Tests für Phasenwechsel, Doppeltipp und „Lösung nie am Handy" grün sind.

### 4. Rahmen und Navigation
- **Ziel:** Jede Hauptseite ist in einem Tipp erreichbar.
- **Ansicht:** Handy untere Leiste mit 5 Zielen; Rechner Leiste links; TV Fokusring.
- **Bedienung:** 1 Tipp je Ziel; ein Fehltipp öffnet die Nachbarseite und kostet 1 Zurück.
- **Fertig, wenn:** von jeder Hauptseite alle 5 Ziele in einem Tipp erreichbar sind.

### 5. Leere Zustände und Sprache
- **Ziel:** Jede Liste sagt ruhig, was fehlt, und was man tun kann.
- **Ansicht:** Handy ein Satz plus eine Taste; TV derselbe Satz in 28 px; kein „Error".
- **Bedienung:** 1 Tipp auf die angebotene Aktion; ein Fehltipp ändert nichts.
- **Fertig, wenn:** jede Liste einen leeren Satz und eine Aktion hat und kein technischer Text sichtbar ist.

### 6. Familiencode
- **Ziel:** Anmelden am Handy mit sechs Ziffern.
- **Ansicht:** Handy Ziffernfeld 72 px, Code oben; TV bleibt in Ruhe und zeigt nichts.
- **Bedienung:** 6 Ziffern plus „Weiter" = 7 Tipps; falscher Code kostet 1 Versuch, nach 3 dreißig Sekunden Pause.
- **Fertig, wenn:** Anmelden unter 15 s dauert und der Fehlertext ruhig bleibt.

### 7. Passkey
- **Ziel:** Anmelden mit Gesicht oder Finger, ohne Code.
- **Ansicht:** Handy eine Taste „Mit Passkey"; TV unverändert.
- **Bedienung:** 1 Tipp plus Bestätigung; Abbruch kostet nichts, der Code bleibt als Rückweg.
- **Fertig, wenn:** Anmelden in 1 Tipp klappt und ohne Passkey der Code weiter funktioniert.

### 8. TV koppeln
- **Ziel:** Der Fernseher gehört zum Haus, ohne Tastatur.
- **Ansicht:** TV Code 96 px und QR 240 px; Handy Kamera oder Feld, Name und Bild.
- **Bedienung:** scannen und 2 Tipps; tippen: 6 Ziffern plus 2 Tipps; falscher Code 1 Versuch.
- **Fertig, wenn:** Koppeln unter 20 s dauert und der TV den Namen zeigt.

### 9. Geräte merken
- **Ziel:** Handy und TV bleiben angemeldet.
- **Ansicht:** keine neue Ansicht; nach Neustart direkt Heute.
- **Bedienung:** 0 Tipps; Verlängern geschieht still.
- **Fertig, wenn:** nach Neustart kein Login erscheint und die Sitzung 30/180 Tage gilt.

### 10. Gast ohne Konto
- **Ziel:** Besuch kommt in 30 Sekunden rein.
- **Ansicht:** Handy Name, Bild, „Los"; TV zeigt den Gast in der Liste.
- **Bedienung:** Code, Name, Bild, Los = 4 Tipps; ein Tippfehler im Namen ist korrigierbar.
- **Fertig, wenn:** ein Gast unter 30 s drin ist und nach 6 h von allein geht.

### 11. Abmelden und Gerät entfernen
- **Ziel:** Ein Gerät verliert den Zugang, ohne andere zu stören.
- **Ansicht:** Handy Einstellungen mit Liste; TV Hilfe mit „Gerät entfernen".
- **Bedienung:** 2 Tipps plus Rückfrage; ein Fehltipp wird durch die Rückfrage abgefangen.
- **Fertig, wenn:** das Gerät danach den Code braucht und andere Geräte angemeldet bleiben.

### 12. Heute am Handy
- **Ziel:** Eine Sache groß, der Rest ruhig, ohne Scrollen.
- **Ansicht:** Handy Held 40 % Höhe, 4 Kacheln darunter, Tasten in der Daumenzone; TV dieselbe Rangfolge, größer.
- **Bedienung:** 1 Tipp auf die Hauptsache; ein Fehltipp öffnet eine Kachel, 1 Zurück.
- **Fertig, wenn:** bei 390×844 nichts scrollt und die Hauptsache zuerst steht.

### 13. Heute am Rechner
- **Ziel:** Die Startseite nutzt den großen Bildschirm.
- **Ansicht:** Leiste links 216 px, Held links, Kacheln rechts, 3 Regale unten; kein Handy-Streifen.
- **Bedienung:** 1 Tipp je Kachel; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** bei 1920 und 1440 nichts scrollt, überlappt oder abgeschnitten ist.

### 14. Dringlichkeit
- **Ziel:** Überfällig und Müll kommen nach oben, der Rest bleibt still.
- **Ansicht:** Handy eine Zeile „Heute dran"; TV eine Müll-Zeile über den Kacheln.
- **Bedienung:** 1 Tipp öffnet die Aufgabe; ein Fehltipp ändert nichts.
- **Fertig, wenn:** eine überfällige Aufgabe und ein Termin in 24 h immer oben stehen.

### 15. Leerer Tag
- **Ziel:** Ein freier Tag sieht freundlich aus, nicht kaputt.
- **Ansicht:** Handy „Nichts offen" plus ein Vorschlag; TV dieselbe Ruhe mit Uhr.
- **Bedienung:** 1 Tipp auf den Vorschlag; kein Zwang, kein Fehltipp nötig.
- **Fertig, wenn:** ein leerer Tag ohne leere Kacheln und ohne Scrollen aussieht.

### 16. Mitternacht
- **Ziel:** Um 0 Uhr zeigt Heute den neuen Tag.
- **Ansicht:** Handy wechselt Datum und Aufgaben; TV wechselt im Leerlauf.
- **Bedienung:** 0 Tipps; niemand muss neu laden.
- **Fertig, wenn:** um 00:01 der neue Tag steht, ohne Neuladen.

### 17. Aufgabenliste
- **Ziel:** Alle Aufgaben sind lesbar und filterbar.
- **Ansicht:** Handy Liste mit „Meine/Alle/Überfällig"; TV 2×3 Karten, 44 px Titel.
- **Bedienung:** Filter 1 Tipp, Aufgabe 1 Tipp; ein Fehltipp öffnet die falsche Aufgabe, 1 Zurück.
- **Fertig, wenn:** 20 Aufgaben ohne abgeschnittenen Text und mit 44-px-Zielen passen.

### 18. Aufgabe erledigen
- **Ziel:** Erledigen in einem Tipp, mit Rückweg.
- **Ansicht:** Handy Haken groß rechts; TV zeigt den neuen Stand in 1 s.
- **Bedienung:** 1 Tipp plus 5 s „Rückgängig"; ein Fehltipp kostet 1 Rückgängig.
- **Fertig, wenn:** Erledigen 1 Tipp braucht und 5 s rückgängig geht.

### 19. Wochenplan und Rotation
- **Ziel:** Jede Aufgabe hat einen Tag und eine Person.
- **Ansicht:** Handy 7 Tage als Streifen; TV 7 Spalten mit Namen.
- **Bedienung:** 1 Tipp auf den Tag, 1 auf die Person; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** jede Aufgabe genau eine Person und einen Tag hat.

### 20. Punkte und Verlauf
- **Ziel:** Man sieht, wer was zuletzt gemacht hat.
- **Ansicht:** Handy Liste mit Punkten und Datum; TV Rangliste mit 96-px-Zahl.
- **Bedienung:** 1 Tipp auf „Verlauf"; ein Fehltipp ändert nichts.
- **Fertig, wenn:** die letzten 20 Erledigungen mit Person und Datum sichtbar sind.

### 21. Faire Verteilung
- **Ziel:** Die App schlägt eine faire Verteilung vor.
- **Ansicht:** Handy Vorschlag mit Tausch; TV zeigt Balken je Person.
- **Bedienung:** „Übernehmen" 1 Tipp oder Person tauschen 2 Tipps; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** der Unterschied zwischen meisten und wenigsten Aufgaben höchstens 1 ist.

### 22. Aufgabe anlegen
- **Ziel:** Eine neue Aufgabe in unter 30 Sekunden.
- **Ansicht:** Handy Formular mit Vorschlägen; TV nur lesen.
- **Bedienung:** Titel, Rhythmus, Person, Speichern = 4 Tipps plus Tippen; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** Anlegen unter 30 s dauert und die Aufgabe sofort erscheint.

### 23. Einkaufsliste
- **Ziel:** Die Liste ist am Handy und am TV sichtbar.
- **Ansicht:** Handy nach Kategorien, offene oben; TV zeigt Anzahl und die nächsten drei.
- **Bedienung:** 1 Tipp hakt ab; ein Fehltipp kostet 1 Rückgängig.
- **Fertig, wenn:** 30 Artikel am TV ohne Scrollen und am Handy mit 56-px-Zielen lesbar sind.

### 24. Schnell hinzufügen
- **Ziel:** Ein Artikel in zwei Tipps plus Tippen.
- **Ansicht:** Handy Feld unten, Vorschläge darüber; TV zeigt den Artikel nach 1 s.
- **Bedienung:** Feld, Vorschlag, „Hinzufügen" = 3 Tipps; ein Fehltipp löscht nichts.
- **Fertig, wenn:** Hinzufügen ohne Kategoriewahl in 2 Tipps plus Tippen klappt.

### 25. Abhaken zu zweit
- **Ziel:** Zwei Handys sehen denselben Haken.
- **Ansicht:** Handy zeigt „von Nora" am Artikel; TV zeigt den Zähler.
- **Bedienung:** 1 Tipp; gleichzeitige Tipps erzeugen keinen Doppelhaken.
- **Fertig, wenn:** nach 1 s beide Geräte denselben Stand zeigen.

### 26. Laden-Modus
- **Ziel:** Im Laden ist die Liste groß, hell und sortiert.
- **Ansicht:** Handy 2 Spalten, 72-px-Zeilen, Kategorien als Tabs; TV zeigt „Einkauf läuft".
- **Bedienung:** 1 Tipp pro Artikel; ein Fehltipp kostet 1 Rückgängig.
- **Fertig, wenn:** 20 Artikel mit einer Hand in 60 s abhakbar sind.

### 27. Fertig und Rückgängig
- **Ziel:** Einkauf abschließen, ohne Daten zu verlieren.
- **Ansicht:** Handy „Fertig" mit Zusammenfassung; TV zurück zu Heute.
- **Bedienung:** 1 Tipp plus Bestätigung; 24 h Rückgängig.
- **Fertig, wenn:** Abschließen 2 Tipps braucht und 24 h rückgängig geht.

### 28. Wochenplan Essen
- **Ziel:** Sieben Tage mit Gerichten auf einen Blick.
- **Ansicht:** Handy 7 Karten, heute groß; TV 7 Spalten, Text 28 px.
- **Bedienung:** 1 Tipp öffnet ein Gericht; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** alle sieben Tage am TV ohne Scrollen lesbar sind.

### 29. Rezept öffnen
- **Ziel:** Zutaten, Zeit und Schritte an einem Ort.
- **Ansicht:** Handy Rezept mit Zutaten oben; TV zeigt das Gericht groß, Zutaten klein.
- **Bedienung:** 1 Tipp; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** ein Rezept in 1 Tipp offen ist und alle Zutaten sichtbar sind.

### 30. Zutaten in den Einkauf
- **Ziel:** Alle Zutaten eines Gerichts auf die Liste.
- **Ansicht:** Handy Auswahl mit Haken; TV zeigt „Zutaten übernommen".
- **Bedienung:** „Alle" plus „Übernehmen" = 2 Tipps; ein Fehltipp kostet 1 Rückgängig.
- **Fertig, wenn:** ein Gericht in 2 Tipps alle Zutaten hinzufügt.

### 31. Was kochen wir heute?
- **Ziel:** Drei Vorschläge, einer passt.
- **Ansicht:** Handy drei Karten mit Zeit und Zutaten; TV zeigt den Vorschlag groß.
- **Bedienung:** 1 Tipp wählt, „Andere" 1 Tipp; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** in 3 Tipps ein Gericht für heute steht.

### 32. Reste und Tausch
- **Ziel:** Reste und Tausch halten den Plan realistisch.
- **Ansicht:** Handy markiert „Reste"; TV zeigt das Wort statt eines Gerichts.
- **Bedienung:** 2 Tipps; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** ein Tag als Reste markiert und wieder getauscht werden kann.

### 33. Mülltermine
- **Ziel:** Der nächste Termin ist immer sichtbar.
- **Ansicht:** Handy Karte mit Tonne und Tag; TV Zeile über den Kacheln.
- **Bedienung:** 1 Tipp öffnet die Termine; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** der nächste Termin ohne Scrollen sichtbar ist.

### 34. Erinnerung
- **Ziel:** Am Abend kommt eine ruhige Erinnerung.
- **Ansicht:** Handy Mitteilung; TV zeigt „morgen: Gelber Sack".
- **Bedienung:** 1 Tipp öffnet, „Später" 1 Tipp; ein Fehltipp ändert nichts.
- **Fertig, wenn:** die Erinnerung nur einmal am Abend kommt und abschaltbar ist.

### 35. Rausstellen bestätigen
- **Ziel:** Man sieht, wer die Tonne rausstellt.
- **Ansicht:** Handy „Ich stelle raus"; TV zeigt den Namen.
- **Bedienung:** 1 Tipp; Zurücknehmen 1 Tipp; ein Fehltipp kostet 1 Rückgängig.
- **Fertig, wenn:** Zusage und Erledigung je 1 Tipp brauchen.

### 36. Kalender
- **Ziel:** Woche und Monat mit allen Terminen.
- **Ansicht:** Handy Wochenstreifen plus Liste; TV 7 Spalten, heutiger Tag hell.
- **Bedienung:** 1 Tipp je Tag; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** die nächsten 7 Tage am TV ohne Scrollen stehen.

### 37. Termine und Geburtstage
- **Ziel:** Abholzeiten und Geburtstage sind zur richtigen Zeit da.
- **Ansicht:** Handy Formular; TV zeigt den nächsten Termin in der Ruhe.
- **Bedienung:** 4 Tipps plus Tippen; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** ein Termin in 30 s angelegt ist und am richtigen Tag erscheint.

### 38. Figurenübersicht
- **Ziel:** Alle Personen mit Bild und letzter Aktivität.
- **Ansicht:** Handy Liste mit 72-px-Bild; TV Reihe mit 56-px-Bild.
- **Bedienung:** 1 Tipp öffnet; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** alle Personen ohne abgeschnittenen Namen sichtbar sind.

### 39. Figuren-Editor
- **Ziel:** Körper, Haare, Kleidung und Farben ändern.
- **Ansicht:** Handy Vorschau oben, Regler unten; TV zeigt die Figur groß.
- **Bedienung:** 1 Tipp je Teil, 3 Regler; ein Fehltipp kostet 1 Rückgängig.
- **Fertig, wenn:** eine Figur in unter 2 Minuten fertig ist und die Vorschau live folgt.

### 40. Speichern und Bild
- **Ziel:** Die Figur wird zum Bild für Listen und TV.
- **Ansicht:** Handy „Speichern"; TV zeigt das neue Bild nach 1 s.
- **Bedienung:** 1 Tipp; ein Fehltipp kostet 1 Rückgängig.
- **Fertig, wenn:** Speichern 1 Tipp braucht und das Bild überall gleich ist.

### 41. Gast willkommen
- **Ziel:** Gäste wissen, wo sie sind und was sie dürfen.
- **Ansicht:** Handy Begrüßung mit WLAN und Hausregeln; TV zeigt „Willkommen, Name".
- **Bedienung:** 2 Tipps; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** ein Gast in 30 s die Regeln sieht und loslegen kann.

### 42. Gastrechte und Abschied
- **Ziel:** Gäste sehen nur, was sie sollen, und gehen sauber.
- **Ansicht:** Handy Liste der Rechte; TV zeigt keine privaten Aufgaben.
- **Bedienung:** Rechte 1 Tipp, Verlassen 2 Tipps; ein Fehltipp kostet 1 Rückfrage.
- **Fertig, wenn:** ein Gast keine privaten Aufgaben sieht und nach 6 h automatisch weg ist.

### 43. Spielebibliothek
- **Ziel:** Fünf Spiele mit Dauer und Spielerzahl.
- **Ansicht:** Handy Karten; TV 5 Kacheln mit Bild und 28-px-Text.
- **Bedienung:** 1 Tipp startet die Lobby; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** jedes Spiel in 1 Tipp zur Lobby führt.

### 44. Lobby und Beitritt
- **Ziel:** Zwei bis acht Handys sammeln sich.
- **Ansicht:** TV Code 48 px und QR; Handy „Du bist dabei" plus Bereit.
- **Bedienung:** Beitritt 2 Tipps, Bereit 1 Tipp; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** zwei Handys in 20 s bereit sind und der Host startet.

### 45. Quiz
- **Ziel:** Zehn Fragen, Antworten nur am Handy.
- **Ansicht:** TV Frage 56 px, Zeit, wer geantwortet hat; Handy 4 Tasten 72 px unten.
- **Bedienung:** 1 Tipp je Frage; ein Fehltipp ist endgültig und bringt keine Punkte.
- **Fertig, wenn:** eine Runde mit 2 Handys ohne Lösung am Handy läuft.

### 46. Reaktionsduell
- **Ziel:** Fünf Runden, fair über den Server gemessen.
- **Ansicht:** TV „Warte …" dann „JETZT!"; Handy eine große Fläche.
- **Bedienung:** 1 Tipp pro Runde; zu früh kostet die Runde.
- **Fertig, wenn:** fünf Runden ohne Doppelpunkt und mit klarer Strafe laufen.

### 47. Wer bin ich / Wo liegt was
- **Ziel:** Zwei Spiele mit Übungsrunde und klarer Rollentrennung.
- **Ansicht:** TV Begriff oder Karte; Handy Ja/Nein oder Fahne setzen.
- **Bedienung:** Übung 1 Tipp, Antwort 1 Tipp; ein Fehltipp vor dem Senden kostet 1 Rückgängig.
- **Fertig, wenn:** beide Spiele mit 2 Handys vollständig laufen.

### 48. FamilieParty
- **Ziel:** Ein ganzer Abend mit Brett, Würfel und Minispielen.
- **Ansicht:** TV Stadtkarte; Handy Würfel und Entscheidungen.
- **Bedienung:** 1 Tipp je Zug; ein Fehltipp wird vor dem Senden bestätigt.
- **Fertig, wenn:** eine Partie mit 2 Handys bis zum Ergebnis läuft.

### 49. Ergebnis und Taler
- **Ziel:** Der Abend endet mit einer klaren Tafel.
- **Ansicht:** TV Podium 72 px; Handy „Nochmal" und „Nach Hause".
- **Bedienung:** 2 Tipps; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** Punkte und Taler genau einmal gutgeschrieben werden.

### 50. Dauerbetrieb
- **Ziel:** Der TV läuft ohne Anmeldung und kommt zurück.
- **Ansicht:** TV zeigt sofort den letzten Stand; Handy unverändert.
- **Bedienung:** 0 Tipps; Stromausfall und Router-Neustart ohne Eingabe.
- **Fertig, wenn:** nach Stromausfall in ≤ 60 s der letzte Stand steht.

### 51. Ruhe
- **Ziel:** Der Bildschirm ist leise, wenn nichts passiert.
- **Ansicht:** TV Uhr 160 px, Datum, Wetter, ein Satz; Handy zeigt Heute.
- **Bedienung:** 1 Taste weckt; 0 Tipps nötig.
- **Fertig, wenn:** Ruhe nach 60 s ohne Eingabe von allein erreicht wird.

### 52. Blick
- **Ziel:** Wer stehen bleibt, sieht mehr.
- **Ansicht:** TV 4–8 Kacheln, größer; Handy zeigt dieselben Bereiche.
- **Bedienung:** 1 Taste oder Handy verbindet; 30 s ohne Eingabe zurück.
- **Fertig, wenn:** Blick in 1 Aktion kommt und nach 60 s zurückfällt.

### 53. Aktion
- **Ziel:** Spiel und gemeinsame Ansicht ohne Dimmen.
- **Ansicht:** TV eine Bühne; Handy ist Controller.
- **Bedienung:** Start 1 Tipp; Ende nach dem Spiel.
- **Fertig, wenn:** Aktion nie mitten im Spiel in Ruhe fällt.

### 54. Tageslicht und Einbrennschutz
- **Ziel:** Das Bild folgt der Uhrzeit und brennt nicht ein.
- **Ansicht:** TV morgens hell, abends warm, nachts dunkel; Fläche wandert 4 px.
- **Bedienung:** 0 Tipps; alles automatisch.
- **Fertig, wenn:** vier Zeitbilder entstehen und nach 8 h keine feste helle Fläche steht.

### 55. Fernbedienung und Kacheln
- **Ziel:** Alles ist mit Pfeilen und OK bedienbar, Kacheln wachsen.
- **Ansicht:** TV Fokusring, „2 von 4"; ein neues Kachel-Feld erscheint.
- **Bedienung:** Pfeile plus OK; 30 s ohne Eingabe eine Ebene zurück.
- **Fertig, wenn:** eine neue Kachel ohne Rasteränderung erscheint.

### 56. Controller verbinden
- **Ziel:** Das Handy findet den TV in wenigen Sekunden.
- **Ansicht:** Handy Code-Feld oder Scan; TV Code und Namen.
- **Bedienung:** 2 Tipps; falscher Code kostet 1 Versuch.
- **Fertig, wenn:** Verbinden unter 20 s dauert.

### 57. Wieder verbinden
- **Ziel:** Ein Abbruch verliert den Platz nicht.
- **Ansicht:** Handy Banner „Wieder da"; TV „Warte auf Handys".
- **Bedienung:** 0 Tipps; von allein.
- **Fertig, wenn:** nach 60 s Wegsein der Sitz zurück ist.

### 58. Ohne WLAN
- **Ziel:** Klare Meldung statt stiller Fehler.
- **Ansicht:** Handy „Keine Verbindung"; TV letztes Bild mit Zeile.
- **Bedienung:** 1 Tipp „Neu versuchen"; ein Fehltipp ändert nichts.
- **Fertig, wenn:** ohne Netz kein weißer Bildschirm und kein doppelter Punkt entsteht.

### 59. Vibration und Wachhalten
- **Ziel:** Rückmeldung spüren, Bildschirm bleibt an.
- **Ansicht:** Handy kurzes Leuchten plus Vibration; TV unverändert.
- **Bedienung:** 0 Tipps; iOS bekommt sichtbaren Ersatz.
- **Fertig, wenn:** Vibration abschaltbar ist und der Bildschirm in der Runde anbleibt.

### 60. Personen und Rollen
- **Ziel:** Admin sieht alle und kann Rollen setzen.
- **Ansicht:** Handy Liste; TV zeigt keine Verwaltung.
- **Bedienung:** 3 Tipps; ein Fehltipp kostet 1 Rückfrage.
- **Fertig, wenn:** eine Rolle in 3 Tipps wechselt und sofort gilt.

### 61. Codes und Passkeys
- **Ziel:** Zugänge lassen sich sicher erneuern.
- **Ansicht:** Handy „Neuer Code", „Passkey hinzufügen"; TV nichts.
- **Bedienung:** 2 Tipps plus Bestätigung; ein Fehltipp kostet 1 Rückfrage.
- **Fertig, wenn:** der alte Code danach ungültig ist.

### 62. Rechte-Matrix
- **Ziel:** Jede Rolle hat klare Rechte.
- **Ansicht:** Handy Liste mit Häkchen; TV nichts.
- **Bedienung:** 1 Tipp je Recht; ein Fehltipp kostet 1 Rückgängig.
- **Fertig, wenn:** kein Gast private Aufgaben sehen kann.

### 63. Sicherheitswort und Notfallcode
- **Ziel:** Admin-Aktionen sind geschützt, Passwort vergessen bleibt möglich.
- **Ansicht:** Handy Eingabe; TV nichts.
- **Bedienung:** 1 Tipp plus Wort; 3 Fehler kosten 30 s Pause.
- **Fertig, wenn:** der Notfallcode genau einmal funktioniert.

### 64. Verlauf, Papierkorb, Sicherung
- **Ziel:** Nichts ist endgültig weg, alles ist wiederherstellbar.
- **Ansicht:** Handy Listen; TV nichts.
- **Bedienung:** 2 Tipps; ein Fehltipp kostet 1 Rückfrage.
- **Fertig, wenn:** eine gelöschte Person 30 Tage wiederherstellbar ist.

### 65. Offline und Abbruch
- **Ziel:** Ein Abbruch oder langsames Netz verliert nichts.
- **Ansicht:** Handy Banner mit Fortschritt; TV letztes Bild.
- **Bedienung:** 1 Tipp „Weiter"; ein Fehltipp ändert nichts.
- **Fertig, wenn:** nach Neuladen dieselbe Runde mit demselben Punktestand steht.

### 66. PWA installieren
- **Ziel:** Die App liegt auf dem Startbildschirm.
- **Ansicht:** Handy Symbol; TV Browser ohne Rahmen.
- **Bedienung:** 2 Tipps je Gerät; ein Fehltipp kostet 1 Zurück.
- **Fertig, wenn:** die App auf iPhone und Android ohne Browserleiste startet.

### 67. Android-TV-Paket
- **Ziel:** Die App startet im Kiosk aus dem TV-Menü.
- **Ansicht:** TV Startbild ohne Browser; Handy unverändert.
- **Bedienung:** 1 Tipp auf das Symbol; Zurück verlässt nicht sofort.
- **Fertig, wenn:** Installation und Start mit Fernbedienung allein klappen.

### 68. Barrierefreiheit
- **Ziel:** Jeder kann lesen, hören und bedienen.
- **Ansicht:** Handy 200 % Schrift; TV 28 px Minimum, Fokus sichtbar.
- **Bedienung:** Tastatur und Vorlesen; kein Ziel unter 44 px.
- **Fertig, wenn:** Kontrast 4,5:1, Ziele 44 px und eine Runde ohne Maus laufen.

### 69. Ton und Rückmeldung
- **Ziel:** Fünf Töne, drei Vibrationen, sonst still.
- **Ansicht:** Handy Vibration; TV Ton nur wenn eingeschaltet.
- **Bedienung:** 1 Tipp in der Hilfe; ein Fehltipp ändert nichts.
- **Fertig, wenn:** jeder Ton ein sichtbares Zeichen hat und abschaltbar ist.

### 70. Abnahme
- **Ziel:** Alles ist gemessen und belegt.
- **Ansicht:** drei Größen plus vier TV-Zustände; Screenshots und JSON.
- **Bedienung:** ein Befehl je Fläche; ein Fehltipp startet neu.
- **Fertig, wenn:** 0 Überlappungen, 0 abgeschnittene Texte, 0 Scrollen und alle Tests grün sind.

## Bewusst nicht drin

- Samsung Tizen und LG webOS.
- Apple TV und eine native iOS-App.
- Zweiter Fernseher im selben Haus.
- Bewegungsmelder, Kamera oder Mikrofon am TV.
- Wetter-, Energie- und Türklingel-Hardware.
- Spielen ohne Netz.
- Werbung, Abos, soziale Feeds.
- Freies Scrollen am TV.
- Ton als Standard am TV.
- Ein QR-Scanner in der App.

## Später dazukommen kann

- Wetter und Termine als weitere Kacheln.
- Energieverbrauch und Türklingel mit eigener Quelle.
- Fotos als Familienalbum am TV.
- Ein zweiter TV mit eigener Bühne.
- Samsung- und LG-Pakete.
- Sprachsteuerung über den TV.
- Mehrsprachigkeit.
- Ein Store-Release.
