# Spiele-Analyse: Neugier und Wiederspielwert

Stand: 31. Dezember 2026
Basis: Branch `freebuff/stand-2026-12-22`, Commit `1f237ef93cee340ef5bf148f050cfb842f5d7db7`.
Geprüft: Quellcode dieses Commits und die TV-Seiten am 31.12.2026
(`/tv/spiele`, `/tv/activity`, `/tv/familieparty`, `/tv/kopfgeld`,
`/tv/nullstunde`, `/tv/schwarzmarkt` antworten mit HTTP 200).
Keine Änderung am Spielcode, kein Deploy.

Gegenstand: die fünf Spiele Activity, FamilieParty (Brett und Minispiele),
Kopfgeld, Nullstunde, Schwarzmarkt. Dazu das Metaspiel ringsum.

Nicht Gegenstand: die alten Spiele `quiz`, `reaktion`, `werbinich`,
`woliegtwas` (`lib/games/types.ts`), die Spielewelt/Blitzduell
(`lib/spielewelt`) und die Haushaltsflächen Kistenstaffel und Rückblick.
Sie werden nur erwähnt, wo sie das Metaspiel betreffen.

---

## 1. Zusammenfassung (eine Seite)

**Kurzurteil.** Alle fünf Spiele haben einen klaren Kern und echte
Entscheidungen. Was fehlt, liegt fast nie im Regelwerk, sondern danach:
Nur FamilieParty schreibt etwas in die Datenbank. Activity, Kopfgeld,
Nullstunde und Schwarzmarkt leben vollständig im Speicher
(`lib/activity/runtime.ts:63–71`, `lib/kopfgeld/runtime.ts:25–34`,
`lib/nullstunde/runtime.ts:27–36`, `lib/schwarzmarkt/runtime.ts:56–65`).
Nach dem Abend ist der Abend weg. Damit fehlt der Familie nach vier Wochen
jeder Grund, ein Spiel wieder aufzumachen, außer der Lust auf den Moment.

**Was schon trägt.**

- FamilieParty hat ein Gedächtnis: Bestenliste je Minispiel (`SoloRecord`,
  `prisma/schema.prisma:409–421`), Partieverlauf (`FamiliePartyHistory`,
  `prisma/schema.prisma:836–849`), Taler mit Wochen-Deckel von 100 je Person
  (`lib/familieparty/taler.ts:12–20`) und sechs Auszeichnungen
  (`lib/familieparty/auszeichnungen.ts:50–84`).
- Jede Runde hat eine echte Entscheidung unter Unsicherheit: Risiko 3/4/5
  (Activity), Gabelung und Shop (FamilieParty), Bank und Sabotage (Kopfgeld),
  Zugriff und Lockdown (Nullstunde), Angebot und Seitenwette (Schwarzmarkt).
- Die Figuren-Regel der Design-Bibel ist in Activity am weitesten umgesetzt:
  sechs Figuren, sechs Farben, Farbe nie allein (`lib/activity/figuren.ts:2–18`).

**Was fehlt.**

- Fortschritt über den Abend hinaus für vier von fünf Spielen.
- Ruhm: Auszeichnungen und Missionen werden berechnet und dann vergessen.
- Überraschungen für Spiele: Kistenstaffel, Wochenpack und Chronik gehören
  zum Essen (`lib/mythic/chronik.ts`), nicht zum Spielen.
- Der Wochenpokal ist bewusst ehrlich leer, weil die Datenquelle fehlt
  (`lib/moments/moments.ts:6`).

**Die 10 wirksamsten Maßnahmen (Reihenfolge = erwartete Wirkung).**
Kennungen führen in die Kapitel. Aufwand: klein = unter einem Tag,
mittel = ein bis drei Tage, groß = mehr als drei Tage (Schätzung).

| # | Maßnahme | Spiel | Kennung | Welle | Aufwand | Wirkung |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Spiel-Chronik: jede beendete Partie wird gespeichert und am TV-Hub sowie im Rückblick gezeigt | alle fünf | M1 | W-A | mittel | hoch |
| 2 | Rekordbuch dauerhaft machen: Bestwerte und Übungsmerker überleben den Neustart | FamilieParty, Activity | M2 | W-A | mittel | hoch |
| 3 | Ruhmes-Regal: Auszeichnungen, Missionen und Titel je Person sammeln und zählen | alle fünf | M3 | W-B | mittel | hoch |
| 4 | Zielvorschau und Schlusszug-Bühne: „Noch 2 Felder bis zum Ziel“, Spannungs-Schleier vor dem entscheidenden Wurf | Activity | A1 | W-A | klein | hoch |
| 5 | Album-Sammlung: „X von 30 Karten gespielt“ bleibt erhalten | FamilieParty | F2 | W-B | mittel | hoch |
| 6 | Tarn-Hinweis für Saboteure: jeder Saboteur hält einen falschen Hinweis und kann mitreden | Nullstunde | N1 | W-B | mittel | hoch |
| 7 | Spielwoche: ein ruhiges Wochenziel für Spiele, ohne Countdown und ohne Verlustdrohung | Metaspiel | M4 | W-C | mittel | mittel bis hoch |
| 8 | Begriff in der Pause auflösen: der TV zeigt nach der Wertung, welcher Begriff gesucht war | Activity | A5 | W-A | klein | mittel bis hoch |
| 9 | Kopfgeld-Ansage: Wechsel und Wachstum des Kopfgelds werden am TV inszeniert | Kopfgeld | K2 | W-B | mittel | mittel |
| 10 | Abendwertung: „Nochmal“ startet die nächste Partie, die Sitzung bleibt als Stand | Schwarzmarkt | S2 | W-C | mittel | mittel |

**Leitplanke.** Jede Maßnahme bleibt in den Grenzen von
`docs/hausboard-spielerisches-design.md` Abschnitt 6: keine Near-Miss-
Inszenierung, keine Verlust-Warnung mit Uhrzeit, keine Lootbox, kein Kauf,
kein Konfetti, kein Neon. Überraschung gibt es bei der Sache, nicht beim Wert.

---

## 2. Grundlage: Design-Bibel-Stand und Ableitung

Verbindlich sind `docs/design-bibel.md` (Farben, Typografie, Fokus, Bewegung,
Ton) und die Ergänzung `docs/hausboard-spielerisches-design.md` (Stand
30. Dezember 2026, Commit `1f237ef9`).

**Was die Ergänzung festlegt.**

- Grundsatz: Ruhe bleibt die Basis, Feier ist die Ausnahme.
- Ein Moment hat drei Teile: Vorbereitung, Ergebnis, Ausklang
  (Abschnitt 1, Prinzip 1).
- Zehn Prinzipien (Abschnitt 2): unter anderem Antwort in 100 ms,
  Häufigkeit regiert die Lautstärke, das Ende ist der Höhepunkt, die Figur
  zeigt das Gefühl vor dem Text, sichtbarer Fortschritt zieht, gemeinsam im
  selben Raum, Überraschung ja, Druck nein.
- Feste Abläufe für Sieg, Lobby, Rad, Serie und Wochen-Champion
  (Abschnitt 4 a bis h).
- Drei Stufen: Alltag (≤ 400 ms), Belohnung (≤ 1,5 s), Höhepunkt (≤ 4,6 s,
  selten, überspringbar) (Abschnitt 5).

**Spielgefühl.** „Spielgefühl“ ist in der Ergänzung kein eigener Abschnitt,
sondern die Summe aus Abschnitt 1 („Was es zum Spiel macht“) und den zehn
Prinzipien. Jede Änderung in dieser Analyse nennt die Nummer des Prinzips.

**Sechs Figuren.** Die sechs festen Activity-Figuren stehen in
`lib/activity/figuren.ts:2–18` und werden im Menü erklärt
(`components/activity/ActivityMainMenu.tsx:155`: „Sechs Farben, sechs
Figuren“). Die Ergänzung spricht allgemein von „Familienfiguren“
(Abschnitt 4a). Die Figuren stehen heute nur da; erst A4 lässt sie antworten.

**Salon.** Der Begriff „Salon“ kommt weder in `docs/design-bibel.md` noch in
`docs/hausboard-spielerisches-design.md` vor. Diese Analyse liest ihn als
„Gemeinsam im selben Raum“ (Prinzip 8: TV ist die Bühne, das Handy ist die
private Hand) und als Bühne des TVs. Das ist eine Auslegung und steht in den
offenen Fragen.

**Abgeleitete Regeln für alle Vorschläge.**

1. Jede neue Szene ist ein Baustein mit einem Grund und einer Figur.
2. Vorbereitung dauert höchstens 240 ms (Spannungs-Schleier), Zahlen laufen
   500 ms, Feiern höchstens 4,6 s und sind mit OK oder Zurück abbrechbar.
3. Zufall bekommt keine Near-Miss-Rahmung. Ein ehrlicher Abstand zu einem
   eigenen Bestwert ist erlaubt (F4), aber nur bei Können-Spielen, nicht bei
   Schätz- oder Zufallswerten.
4. Kein Zustand drängt: keine Uhrzeit gegen die Serie, keine „nur heute“-
   Hinweise, keine künstliche Knappheit.
5. Bei `prefers-reduced-motion` bleibt der Zustand als Text lesbar.
6. Texte am TV ≥ 28 px, Ziele ≥ 56 px, Handy ≥ 16 px und ≥ 44 px.

---

## 3. Activity

**Bestand in vier Zeilen.**

- Ziel: Eine Figur erreicht zuerst das Ziel auf dem Rundweg (Klassik 32 Felder,
  Blitz 16; `lib/activity/brett.ts:8–9`, `lib/activity/engine.ts:68–69`).
- Ablauf: Team wählt Risiko 3/4/5 (Klassik) oder würfelt; Figur läuft;
  Feldart bestimmt die Aufgabe (Zeichnen, Pantomime, Beschreiben, Doppel);
  60 s Zugzeit, 12 s Pause (`engine.ts:50–54, 118–119, 1293–1335`).
- Entscheidung: Risikostufe (Punkte und Schritte bei Erfolg) und „Richtig“ /
  „Weiter“ am TV; „Nochmal“ nach dem Sieg mit denselben Teams
  (`engine.ts:993, 1966`).
- Ende: Siegerfigur im Ziel, Punktestand; gespeichert: nichts (Raum im
  Speicher, `lib/activity/runtime.ts:63–71`).

**Kern, erster Moment, nächster Reiz.** Der Kern ist die Wette auf die eigene
Truppe: Wie viel Risiko traut sich das Team bei diesem Begriff zu? Der erste
Moment ist das Rad in der Lobby, das die Teams einteilt (`engine.ts:940–948`).
Der nächste Reiz ist die Karte auf dem Handy des Vorlesers und die Frage, ob
das Team sie in 60 s schafft.

**Drei Stärken.**

1. Die Risikowahl ist eine echte Entscheidung mit sichtbarem Einsatz: Die
   Risikostufe ist zugleich die Punktzahl, die Darstellungsart zieht der
   Server (Prinzip 8, Autonomie und Kompetenz, Q3; `engine.ts:1293–1335`).
2. Der Rundweg hat neun Feldarten, darunter Doppel (2 Punkte), Ereignis,
   Bonus und Pech; das gibt Rhythmus und kleine Überraschungen
   (`brett.ts:27–59`, `engine.ts:1466–1521`).
3. Großer, sauberer Vorrat: 1115 Begriffe in `data/activity.json`, innerhalb
   einer Partie kein Begriff doppelt (`pool.ts:1–8`, `engine.ts:1199–1239`).
   Sechs Figuren und sechs Farben, Farbe immer mit Figur und Name
   (`figuren.ts:2–18`).

**Drei Schwächen.**

1. **Nichts bleibt.** `ActivityStats` (meiste Treffer je Person, schnellster
   Zug, höchstes Risiko, `engine.ts:87–93`) und das Ergebnis leben nur im
   Raum. Es gibt keinen Schreibpfad in die Datenbank. Kein Rekord, kein
   Verlauf, kein Grund für morgen.
2. **Die Ziellinie ist stumm.** Kurz vor dem Ziel zeigt der TV keine Nähe und
   keinen besonderen Zug; erst `finishBoardWin` beendet die Partie
   (`engine.ts:1530–1552`). Die Zeigarnik-Lücke wird nicht benannt (Q2).
3. **Der Begriff verschwindet.** `ActivityTurnResult` speichert den Begriff
   nicht (`engine.ts:175–183`), und der TV zeigt ihn nach der Wertung nicht.
   Wer nicht gelöst hat, erfährt nie, was es war. Außerdem gilt `usedIds` nur
   je Lobby (`engine.ts:1199–1230`): In der nächsten Partie können dieselben
   Begriffe sofort wieder kommen.

**Fünf Änderungen.**

| Kennung | Änderung | Prinzip und Quelle | Aufwand | Wirkung | Betroffene Dateien | Messkriterium |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | Zielvorschau und Schlusszug-Bühne: Steht eine Figur ≤ 3 Felder vor dem Ziel, zeigt der TV in der Zugleiste „Noch 2 Felder bis zum Ziel“. Kann der nächste Wurf das Ziel erreichen, läuft vor der Karte ein Spannungs-Schleier (240 ms) mit der Zeile „Zug um den Sieg“. | Prinzip 5 (Ende ist Höhepunkt, Q4) und Prinzip 7 (Zeigarnik, Q2) | klein | hoch | `lib/activity/engine.ts` (abgeleitete Sicht), `components/activity/ActivityTv.tsx`, `components/activity/tv-activity.css` | In 5 Testpartien erscheint die Zeile in 100 % der Züge mit Abstand ≤ 3; der Schleier läuft höchstens einmal je Partie und höchstens 400 ms; bei reduzierter Bewegung nur Text. |
| A2 | Begriffsgedächtnis über Partien: Die zuletzt gespielten Begriffe je Familienperson (nicht Gast) merken, etwa die letzten 200, und beim Ziehen überspringen. Ist der Vorrat erschöpft, fällt der Filter still zurück. | Prinzip 8 (Autonomie, Q3) und Informationslücke (Q1): Abwechslung hält die Lücke offen | mittel | mittel | `lib/activity/engine.ts`, `lib/activity/pool.ts`, `lib/activity/runtime.ts`, `prisma/schema.prisma` | Zwei Partien hintereinander (je 2 Runden) teilen 0 Begriffe; ein Test belegt den Rückfall auf den vollen Vorrat. |
| A3 | Rekordbuch: Nach Partieende den Bestwert je Modus speichern (meiste Treffer, schnellster Zug, höchstes gewagtes Risiko) und im Ergebnis sowie am Spiele-Hub als eine Zeile zeigen: „Rekord: 18 Begriffe in 60 s · Ada“. | Prinzip 7 (Zeigarnik, Q2) und Kompetenz (Q3) | mittel | mittel bis hoch | `lib/activity/engine.ts`, `lib/activity/runtime.ts`, `prisma/schema.prisma`, `components/activity/ActivityTv.tsx`, `app/tv/spiele/page.tsx` | Der Rekord ist nach einem Prozess-Neustart noch da; ein neuer Rekord wird genau einmal je Partie angezeigt (Test). |
| A4 | Die Figur antwortet zuerst: Bei „Richtig“ macht die Figur des Vorlesers einen Hüpfer (320 ms), der Teampunkt zählt in 500 ms hoch, darunter „+4“. Bei „Weiter“ nur ein Nicken (240 ms). Kein Ton am TV. | Prinzip 2 (Antwort in 100 ms), Prinzip 6 (Figur zeigt das Gefühl, Q10) und die Bausteine „Hüpfer“, „Nicken“, „Zahlen-Hochlauf“ (`docs/hausboard-spielerisches-design.md` Abschnitt 3) | klein | mittel | `components/activity/ActivityTv.tsx`, `components/activity/tv-activity.css` | Die sichtbare Reaktion beginnt in ≤ 100 ms nach der Wertung; Dauer 320 ms; bei reduzierter Bewegung 0 dekorative Animationen. |
| A5 | Begriff in der Pause auflösen: Nach jeder Wertung bleibt der gesuchte Begriff die vollen 12 s Pause am TV stehen, mit der Zeile „Gesucht war: …“ und der Darstellungsart. Vor der Wertung erscheint er nie. | Prinzip 5 (Ausklang, Q4) und Zeigarnik (Q2): offene Lücke wird geschlossen | klein | mittel bis hoch | `lib/activity/engine.ts` (Begriff in `ActivityTurnResult`), `components/activity/ActivityTv.tsx` | In 100 % der Züge steht der Begriff während der ganzen Pause am TV; ein Test prüft, dass `publicRoom` ihn vor der Wertung nicht enthält. |

**Wiederkehr-Gründe.** Täglich: keiner, und das bleibt so. Wöchentlich: der
Activity-Rekord am Spiele-Hub (A3) und die Chronik (M1). Anlassbezogen: Gäste
und Feiern; dort trägt der niedrige Einstieg (Rad, Teams, 60 s).

---

## 4. FamilieParty (Brett und Minispiele)

**Bestand in vier Zeilen.**

- Ziel: die meisten Schlüssel, danach Taler, danach Position; am Ende Finale
  an der Schleuse Horkheim und Siegerehrung
  (`lib/familieparty/logic.ts`, `lib/games/types.ts`).
- Ablauf: 2 bis 6 Personen (`logic.ts:102–103`), 15 bis 120 Minuten; Zug:
  Ereignis- oder Handkarte, Würfeln am Handy, Figur zieht am TV, Feldeffekt
  (Taler, Schlüssel, Nacht, Zoll, Duell, Gabelung, Abkürzung, Shop), danach
  Rundenminispiel oder Duell; die letzten fünf Runden verdoppeln Gewinne.
- Entscheidung: Handkarte, Shop (höchstens drei Gegenstände), Gabelung,
  Zoll, Duellgegner und Einsatz, 1-aus-3-Wahl des Minispiels, Wett auf den
  Sieger, Übung ja/nein, Stern für 20 Taler.
- Ende: Sterne zählen doppelt, drei Schlussboni, sechs Auszeichnungen,
  Finale, Podium. Gespeichert: `SoloRecord` (Bestwert je Person und
  Minispiel, `prisma/schema.prisma:409–421`), `FamiliePartyHistory`
  (`prisma/schema.prisma:836–849`), Taler mit Deckel 100 je Person und Woche
  (`lib/familieparty/taler.ts:12–20`). Bestenliste und Übungsmerker liegen
  nur im Speicher (`lib/familieparty/records.ts:1–7`,
  `lib/familieparty/practice-seen.ts:1–7`).

**Kern, erster Moment, nächster Reiz.** Der Kern ist der Weg durch die Stadt
mit knappen Mitteln: drei Gegenstände, ein Stern, ein Finale. Der erste Moment
ist die Karte, die das Handy würfelt und die am TV über die Stadt läuft. Der
nächste Reiz ist die nächste Runde: Welches Minispiel kommt, welches Feld
wartet, wer führt.

**Drei Stärken.**

1. **Eingebaute Spannungskurve.** Aufholen ist doppelt eingebaut: Aufwind bei
   Rückstand und der Comeback-Preis aus dem größten Rückstand
   (`logic.ts:233–245, 283`); die letzten fünf Runden verdoppeln Gewinne. Das
   hält die Partie bis zum Schluss offen (Q7, Bonus-Sterne in Mario Party).
2. **Entscheidungen mit Reibung.** Shop, Gabelung, Zoll und 1-aus-3-Wahl
   stellen echte Fragen; die Wahl des Minispiels gibt der aktiven Person
   Autonomie (Q3). Alle 26 aktiven Minispiele stehen zur Auswahl
   (`lib/familieparty/minigames/framework.ts:109`), der Katalog umfasst
   30 Karten (`karte-01` bis `karte-30`, `minigames/catalog.ts:230–418`).
3. **Sichtbarer Fortschritt im Detail.** Neue Bestwerte werden gemeldet
   (`logic.ts:2527–2528`), die Familiensiege zählen, sechs Auszeichnungen und
   drei Schlussboni krönen das Ende (`auszeichnungen.ts:50–84`,
   `lib/familieparty/endbonus.ts:39–78`). Das folgt Prinzip 5 und 7.

**Drei Schwächen.**

1. **Das Gedächtnis ist flüchtig.** Bestenliste und Übungsmerker liegen auf
   `globalThis` (`records.ts:1–7`, `practice-seen.ts:1–7`). Ein Neustart des
   Servers löscht beides, obwohl mit `SoloRecord` und `recordStore.ts` (Zeile
   48–118) die Ablage schon existiert. Das Album der gespielten Minispiele
   lebt nur im Raum (`logic.ts:499, 2508`): Es gibt kein „X von 30 Karten“.
2. **Der TV verrät zu wenig.** Er zeigt „Danach: Runde X · Person“
   (`components/familieparty/FamiliePartyTv.tsx:1412`), aber nicht, welche Art
   Runde kommt oder welcher Rekord in Reichweite liegt. Die Vorfreude
   (Prinzip 1) bleibt allgemein.
3. **Kein Anschluss an den letzten Abend.** `loadFamilyPartyHistory`
   (`history.ts:80`) liest die Partien; der Startbildschirm zeigt nur die vier
   Kacheln aus `lib/familieparty/brettTiles.ts`. Wer zuletzt gewonnen hat,
   steht nirgends, wenn die Familie neu startet.

**Fünf Änderungen.**

| Kennung | Änderung | Prinzip und Quelle | Aufwand | Wirkung | Betroffene Dateien | Messkriterium |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | Rekordbuch dauerhaft: Bestwerte und Übungsmerker über `SoloRecord`/`recordStore.ts` schreiben und lesen statt über `globalThis`. | Prinzip 7 (Zeigarnik, Q2); vorhandene Ablage nutzen | mittel | hoch | `lib/familieparty/records.ts`, `lib/familieparty/practice-seen.ts`, `lib/familieparty/recordStore.ts`, `lib/familieparty/logic.ts`, `prisma/schema.prisma` | Test: Nach simuliertem Prozess-Neustart liefert `personalBest` denselben Wert; eine neue Bestmarke erscheint genau einmal. |
| F2 | Album-Sammlung: Jede gespielte Katalogkarte (1 bis 30) wird je Haushalt einmalig gespeichert; der Start zeigt „23 von 30 Karten gespielt“ als eine Zeile, die Kartenansicht markiert neue Karten still. | Prinzip 7 (sichtbarer Fortschritt, Q2); Sammlung als Kompetenz (Q3) | mittel | hoch | `lib/familieparty/logic.ts` (`minigameAlbum`), `prisma/schema.prisma`, `lib/games/types.ts`, `components/tv/TvFamiliePartyStart.tsx` | Nach drei Partien und Neustart bleibt der Stand; bereits gespielte Karten zählen nicht doppelt (Test). |
| F3 | „Nächste Runde“ konkret: Vor dem Zug nennt der TV die Art der nächsten Runde (Rundenminispiel, Duell oder Teamspiel) und den Familienrekord der letzten gleichen Art. Der konkrete Kartentitel bleibt verborgen, damit die 1-aus-3-Wahl fair bleibt. | Prinzip 1 (Vorbereitung, Q10); Informationslücke (Q1) | mittel | mittel | `lib/familieparty/logic.ts` (Deckplan), `components/familieparty/FamiliePartyTv.tsx` | Die Zeile steht vor jedem Zug; ein Test prüft, dass kein Kartenname und keine Handkarten-ID im TV-DOM auftauchen. |
| F4 | Rekord in Reichweite: Erreicht ein Lauf einen Wert innerhalb von 10 % unter dem persönlichen Bestwert, steht im Ergebnis eine sachliche Zeile: „Rekord: 34 · 2 Punkte entfernt.“ Nur bei Können-Spielen, nie bei Schätzspielen oder Übungen. | Prinzip 7 (Zeigarnik, Q2); Grenze aus `hausboard-spielerisches-design.md` Abschnitt 6: kein Near-Miss | klein | mittel | `lib/familieparty/records.ts`, `lib/familieparty/logic.ts:2527`, `components/familieparty/FamiliePartyTv.tsx` | Zeile erscheint genau dann, wenn der Abstand ≤ 10 % ist; bei Schätzspiel und Übung nie (Test). |
| F5 | Letzte Partien am Start: Eine ruhige Zeile am TV-Start nennt Datum, Sieger und Rundenzahl der letzten Partie, etwa „28.12. · Siegerin: Ada · 7 Runden“. Quelle ist `loadFamilyPartyHistory`. | Prinzip 7 und SDT-Zugehörigkeit (Q3) | klein | mittel | `app/tv/familieparty/page.tsx`, `components/tv/TvFamiliePartyStart.tsx`, `lib/familieparty/history.ts` | Nach einer beendeten Partie und Neustart erscheint die Zeile; höchstens eine Zeile, kein Scrollen. |

**Wiederkehr-Gründe.** Täglich: keiner. Wöchentlich: der Stand der
Kartensammlung (F2), die letzten Partien (F5) und der Rekord am Hub. Gäste:
Die Karten sind der Grund, „noch eine Runde“ zu spielen.

---

## 5. Kopfgeld

**Bestand in vier Zeilen.**

- Ziel: als Erste das Ziel erreichen (36 Felder Standard, 20 Blitz); am Ende
  zählen Endstand, erfüllte Mission und Bonus (`lib/kopfgeld/types.ts:11–24`).
- Ablauf: 2 bis 6 Personen; sieben Phasen von TURN_START bis FINAL_REVEAL;
  Sabotagefenster (4 s), Würfeln, Feldauflösung, Duell oder Bank, Zusammen-
  fassung (`types.ts:18, 39–46`).
- Entscheidung: Sabotagekarte und Ziel, Konter, Arena-Gegner, Bankrisiko
  (SICHER, HOCH, ALL_IN), Duell-Eingabe (`engine.ts:60–64, 1321–1328`).
- Ende: Finale mit Podium, Missionen und drei MVPs (Kopfgeldjäger, Saboteur,
  Glückskind); „Nochmal“ über RESTART (`KopfgeldTvFinale.tsx:99–105`,
  `engine.ts:1421`). Gespeichert: nichts (`lib/kopfgeld/runtime.ts:25–34`).

**Kern, erster Moment, nächster Reiz.** Der Kern ist die Hetzjagd auf die
Spitze: Wer allein führt, trägt das Kopfgeld, und das Kopfgeld wächst. Der
erste Moment ist das eigene geheime Ziel auf dem Handy. Der nächste Reiz ist
das 4-Sekunden-Fenster, in dem die anderen eine Karte auf den Tisch legen
können.

**Drei Stärken.**

1. **Das Kopfgeld erneuert die Rollen von selbst.** Wer allein führt, wird
   Träger; der Wert steigt mit jeder überlebten Runde von 2 bis 4, nach drei
   Runden gibt es ein Schild (`engine.ts:286–336`). Das erzeugt Nähe und
   Dynamik ohne neue Regel. Vergleichbar mit den Bonus-Sternen in Mario Party
   (Q7).
2. **Geheime Missionen.** Sechs Missionen, Fortschritt nur auf dem eigenen
   Handy (`engine.ts:52–58, 67–79`, `types.ts:59–68`). Jede Person hat einen
   eigenen Grund, auf eine bestimmte Feldart zu hoffen (Q1, Q3).
3. **Jede Runde bindet alle.** 8 Sabotagekarten, zwei Konter (SCHILD und
   SPIEGEL), fünf Duellarten und die Bank mit drei Risikostufen
   (`content.ts:33–45, 65–72`). Wer nicht dran ist, kann kontern
   (`types.ts:18`).

**Drei Schwächen.**

1. **Kein Einstieg in 10 Sekunden.** Kopfgeld, Mission, Sabotagefenster, Bank,
   Arena, Syndikat und Verrat kommen in den ersten Minuten zusammen. Eine
   „So geht's“-Tafel wie im Activity-Menü fehlt (Suche „So geht“ in
   `components/kopfgeld`: kein Treffer).
2. **Der Wechsel des Kopfgelds ist eine Kopfzeile.** Der TV zeigt den Stand
   oben rechts („Kopfgeld: Ada · 3 Felder · Schild“,
   `KopfgeldTvApp.tsx:393–397`), aber der Moment, in dem es jemanden trifft,
   hat keine Bühne. Prinzip 5 bleibt hier ungenutzt.
3. **Das Finale ist eine Liste.** Podium, Missionen, Bonus, Chips und MVPs
   stehen gleichzeitig auf dem Bildschirm („Endstand, Chips, Arena, Schlucke,
   Sitz“, `KopfgeldTvFinale.tsx:42–100`). Die Auflösung hat keine Reihenfolge,
   und am Ende wird nichts gespeichert.

**Fünf Änderungen.**

| Kennung | Änderung | Prinzip und Quelle | Aufwand | Wirkung | Betroffene Dateien | Messkriterium |
| --- | --- | --- | --- | --- | --- | --- |
| K1 | „So geht's“-Tafel vor dem ersten Start: drei Sätze (Kopfgeld jagen, geheime Mission erfüllen, mit Sabotage und Konter eingreifen), ein OK führt weiter. Einmal je Lobby, nicht in jeder Partie. | Prinzip 1 (Bühne vor Botschaft) und Kompetenz (Q3); Ablauf (a) der Ergänzung | klein | mittel | `components/kopfgeld/KopfgeldTvApp.tsx`, `components/kopfgeld/kopfgeld-tv.css` | Tafel erscheint genau vor dem ersten START; OK schließt sofort; bei „Nochmal“ erscheint sie nicht erneut. |
| K2 | Kopfgeld-Moment: Wechselt der Träger oder steigt der Wert, dunkelt der TV 240 ms ab (Spannungs-Schleier), die Figur des Trägers wächst 6 %, darunter „Kopfgeld auf Ada: 3 Felder“. Höchstens 900 ms, mit OK abbrechbar. | Prinzip 1 und 5 (Ende ist Höhepunkt, Q4); Bausteine „Spannungs-Schleier“ und „Aufstieg“ | mittel | mittel | `components/kopfgeld/KopfgeldTvApp.tsx`, `components/kopfgeld/KopfgeldTvRing.tsx`, `components/kopfgeld/kopfgeld-tv.css` | Jedes KOPFGELD-Ereignis hat genau einen Moment; Dauer ≤ 900 ms; bei reduzierter Bewegung nur Text. |
| K3 | Sabotagefenster sichtbar: Die 4 s laufen als ruhiger Ring am TV und als Zeile „Jetzt Karte spielen“ am Handy, mit einem Vibrationsimpuls. Kein Ton am TV. | Prinzip 2 (Antwort in 100 ms) und Prinzip 8 (gemeinsam im selben Raum) | klein | mittel | `components/kopfgeld/KopfgeldTvApp.tsx`, `components/kopfgeld/KopfgeldHand.tsx`, `kopfgeld-tv.css`, `kopfgeld-handy.css` | Zustand ist bei TV und Handy während der vollen 4 s sichtbar; Beginn in ≤ 100 ms nach Phasenwechsel (Test mit Zeitstempel). |
| K4 | Finale in drei Schritten: 1. Podium ohne Bonus, 2. Missionen mit erfüllt/offen und Bonus, 3. Endstand und MVPs. Jeder Schritt höchstens 2,5 s, OK springt zum Ende; gesamte Folge im vorhandenen Rahmen `KOPFGELD_FINALE_MS` (7 s). | Prinzip 5 (Peak-End, Q4) und Prinzip 1 (Vorbereitung, Ergebnis, Ausklang) | mittel | mittel | `components/kopfgeld/KopfgeldTvFinale.tsx`, `components/kopfgeld/kopfgeld-tv.css` | Drei Schritte in fester Reihenfolge; OK beendet die Folge sofort; bei reduzierter Bewegung steht alles sofort da. |
| K5 | Kopfgeld-Chronik: Jede beendete Partie wird gespeichert (Datum, Podium, drei MVPs, Dauer) und am TV-Start als eine Zeile gezeigt: „Letzte Partie: 28.12. · Sieger: Ada · Kopfgeldjäger: Bo“. Teil der Spiel-Chronik M1. | Prinzip 7 (Zeigarnik, Q2) und Zugehörigkeit (Q3) | mittel | mittel | `prisma/schema.prisma`, `lib/kopfgeld/runtime.ts` oder Server, `app/tv/kopfgeld/page.tsx`, `components/kopfgeld/KopfgeldTvApp.tsx` | Eintrag überlebt Prozess-Neustart; höchstens eine Zeile am Start, kein Scrollen. |

**Wiederkehr-Gründe.** Täglich: keiner. Wöchentlich: der eigene
Missionen-Fortschritt wird nicht übertragen (Missionen gelten je Partie);
bleibend sind Chronik (K5) und die Frage, ob man seinen MVPs-Titel verteidigt.
Anlassbezogen: 6 Personen, 20 Minuten Blitz.

---

## 6. Nullstunde

**Bestand in vier Zeilen.**

- Ziel: Der Tresor öffnet sich (Loyalisten) oder die Sicherungen brennen
  durch (Saboteure). 3 bis 8 Personen, 1 Saboteur bei 3 bis 5, 2 ab 6
  (`lib/nullstunde/types.ts:5–6, 111–113`).
- Ablauf: Dossier (10 s) → Tresor (150 s Standard mit 4 Zylindern und 3
  Sicherungen, 120 s Eskalation mit 5 und 2) → Lockdown-Abstimmung (30 s,
  Timer friert ein) → Protokoll (`types.ts:9–21, 66–86`).
- Entscheidung: Zugriff übernehmen, Ziffer eingeben (richtig +15 s, falsch
  eine Sicherung), Lockdown auslösen, stimmen, Hinweise auswerten
  (`engine.ts:811–867`).
- Ende: Protokoll mit Code, Rollen, Aufträgen, Eingaben, Abstimmungen und
  Schlucken; „Nochmal“ startet mit neuen Rollen (`engine.ts:242–259`).
  Gespeichert: nichts (`lib/nullstunde/runtime.ts:27–36`).

**Kern, erster Moment, nächster Reiz.** Der Kern ist die Informationslücke:
Alle Hinweise zusammen haben genau eine Lösung, jeder hält nur einen Teil
(`hinweise.ts:7, 307–312`). Der erste Moment ist das Dossier auf dem Handy.
Der nächste Reiz ist die Frage, wem man glaubt.

**Drei Stärken.**

1. **Die Lücke ist fair gerechnet.** Jeder Loyalist hat mindestens einen
   Hinweis, und der Code ist aus der Gesamtheit eindeutig lösbar
   (`hinweise.ts:289–291, 307–312`). Genau das ist Loewensteins Informations-
   lücke (Q1).
2. **Misstrauen als Inhalt.** Ein bis zwei Saboteure, 14 Aufträge und ein
   geheimer Lockdown mit Mehrheit (`types.ts:12–13, 88–103`). Das ist die
   soziale Spannung, die Among Us trägt (Q5).
3. **Starke Auflösung.** Das Protokoll läuft am TV Zeile für Zeile
   (`components/nullstunde/NullstundeTvApp.tsx:80–146, 373–375`), inklusive
   Rollen, Aufträgen, Hinweisen und Schlucken. Peak-End ist hier schon gebaut
   (Q4).

**Drei Schwächen.**

1. **Der Saboteur steht mit leeren Händen da.** Saboteure erhalten keine
   Hinweise (`hinweise.ts:291`). Wer als Einzige/r nichts beitragen kann, ist
   durch die einfache Frage „Wie viele Hinweise hast du?“ entlarvt. In Among Us
   bekommen Betrüger Scheinaufgaben, gerade damit sie mitmachen können (Q5).
2. **„Nochmal“ setzt alles auf null.** Die Runde zählt hoch, aber Stand,
   Rollenverteilung und Ausgang der Sitzung werden nirgends geführt
   (`engine.ts:242–259`). Nach zwei Runden gibt es keinen Serienstand; nur die
   Schlucke je Person stehen über die Sitzung.
3. **Der Lesedruck ist fest getaktet.** Das Dossier dauert immer 10 s und der
   Tresor startet danach von selbst (`types.ts:9`, `NullstundeTvApp.tsx:764–768`).
   Wer langsam liest, verliert Zeit, ohne es zu wollen. Überraschung ja,
   Druck nein.

**Fünf Änderungen.**

| Kennung | Änderung | Prinzip und Quelle | Aufwand | Wirkung | Betroffene Dateien | Messkriterium |
| --- | --- | --- | --- | --- | --- | --- |
| N1 | Tarn-Hinweis für Saboteure: Jeder Saboteur erhält einen oder zwei Hinweise, die dem echten Code widersprechen. Die wahren Hinweise der Loyalisten bleiben eindeutig lösbar; der Tarn-Hinweis steht im Protokoll als „falsche Fährte“. | Among-Us-Scheinaufgaben (Q5) und Informationslücke (Q1): der Saboteur muss bluffen, nicht schweigen | mittel | hoch | `lib/nullstunde/hinweise.ts`, `lib/nullstunde/engine.ts` (`starteRunde`), `lib/nullstunde/types.ts` | Test: Der echte Code erfüllt weiterhin alle Loyalisten-Hinweise und ist deren einzige Lösung; jeder Tarn-Hinweis widerspricht dem Code. |
| N2 | Sitzungsserie über „Nochmal“: Im Raum werden Runden, Siege (Loyalisten zu Saboteuren) und die eigene Rollenfolge gezählt. Steht im Protokoll unter „Diese Sitzung“ und bleibt beim „Nochmal“ erhalten. | Prinzip 7 (Fortschritt, Q2); Zugehörigkeit (Q3) | klein | mittel | `lib/nullstunde/types.ts` (`NullstundeRaum`), `lib/nullstunde/engine.ts`, `components/nullstunde/NullstundeTvApp.tsx` | Nach der zweiten Runde zeigt das Protokoll den Serienstand; ein Test belegt, dass er nach „Nochmal“ erhalten bleibt und erst ein neuer Raum ihn löscht. |
| N3 | Dossier endet auf „Bereit“: Jede Person drückt am Handy „Bereit“; der Tresor startet, sobald alle bereit sind, spätestens nach 15 s von selbst. Der TV zeigt „3 von 5 bereit“. | Prinzip 9 (kein Druck), Autonomie (Q3) | klein | mittel | `lib/nullstunde/engine.ts`, `lib/nullstunde/types.ts`, `components/nullstunde/NullstundeHand.tsx`, `NullstundeTvApp.tsx` | Der Tresor startet nie vor der letzten Bereitschaft und nie nach 15 s Dossier; Test mit 3 Sprechern. |
| N4 | „So geht's“-Tafel am TV: drei Sätze (Hinweise sind geteilt, dreht den Tresor oder sperrt jemanden, der Saboteur will es verhindern), einmal je Lobby, OK führt weiter. | Prinzip 1 (Bühne vor Botschaft) und Kompetenz (Q3) | klein | mittel | `components/nullstunde/NullstundeTvApp.tsx`, `components/nullstunde/nullstunde-tv.css` | Tafel vor dem ersten START; erscheint nicht erneut nach „Nochmal“. |
| N5 | Nullstunden-Chronik: Jede beendete Runde wird gespeichert (Datum, Ausgang, Grund, Rollenverteilung, Dauer, ob der Saboteur-Auftrag erfüllt war) und am TV-Start als eine Zeile gezeigt. Teil der Spiel-Chronik M1. | Prinzip 7 (Zeigarnik, Q2) | mittel | mittel | `prisma/schema.prisma`, `lib/nullstunde/runtime.ts` oder Server, `app/tv/nullstunde/page.tsx`, `components/nullstunde/NullstundeTvApp.tsx` | Eintrag überlebt Prozess-Neustart; die Zeile nennt höchstens Ausgang, Datum und eine Person. |

**Wiederkehr-Gründe.** Täglich: keiner. Wöchentlich: die Frage, welche Rolle
man in dieser Woche noch nicht hatte (mit N2 sichtbar). Anlassbezogen: 4 bis 8
Personen; das Spiel ist der Grund, mehr Leute an den TV zu holen.

---

## 7. Schwarzmarkt

**Bestand in vier Zeilen.**

- Ziel: als Letzte oder mit dem meisten Geld und Leben übrig bleiben. 3 bis 8
  Personen; Standard 15 Runden, 100.000 Startgeld, 3 Leben; Blitz 8 Runden,
  75.000, 2 Leben (`lib/schwarzmarkt/types.ts:6–7, 76–84`).
- Ablauf: Geber prüft den Koffer (10 s) und wählt ein Ziel; Ziel nimmt an oder
  schiebt mit einem Preis zurück (10.000 bis 30.000); Geber nimmt an oder
  zahlt; parallel wetten die Übrigen auf WAHRHEIT oder BLUFF; Reveal 4 s
  (2 s Stille); jede dritte Runde Auktion um einen Schwarzen Umschlag
  (`types.ts:9–26`).
- Entscheidung: Zielwahl, annehmen oder zurückschieben, Preis, Seitenwette
  (5.000, 15.000, 30.000), Gebot in der Auktion, ggf. Koffer selbst annehmen
  (`types.ts:400–409`, `engine.ts:382–411, 429–467`).
- Ende: Rangliste und drei Auszeichnungen (Der Eiskalte, Die Witwenmacherin,
  Der Zocker); Ausgeschiedene bleiben als Wett-Jury aktiv
  (`engine.ts:415–427, 681–763`). Gespeichert: nichts
  (`lib/schwarzmarkt/runtime.ts:56–65`).

**Kern, erster Moment, nächster Reiz.** Der Kern ist Bluffen unter Druck: Nur
der Geber kennt den Koffer. Der erste Moment ist die 2-Sekunden-Stille vor dem
Öffnen (`types.ts:12–18`). Der nächste Reiz ist die Seitenwette: Wer hat Recht,
wenn das Ziel zurückschiebt?

**Drei Stärken.**

1. **Jede Runde bindet alle.** Geber, Ziel, Wettende und ausgeschiedene Jury
   haben je eine Rolle (`engine.ts:415–427, 429–467`). Das ist die
   „alle im selben Raum“-Stärke von Jackbox (Q6).
2. **Die Spannungskurve schützt sich selbst.** GOLD bleibt bei 50 Gewicht,
   SCHARF startet bei 20 und sinkt in Runde 1, bei letztem Leben und dünner
   Lebensdecke (`umschlaege.ts:30–47`). Keine frühe Massenausscheidung.
3. **Klare Auszeichnungen und ein fairer Ausgang.** Drei Titel aus echten
   Zählern (`types.ts:141–147`, `engine.ts:681–763`), und wer ausscheidet,
   bleibt als Wett-Jury dabei. Das senkt die Frustration einer Eliminierung.

**Drei Schwächen.**

1. **Kein Einstieg in 15 Sekunden.** Geber, Ziel, Preis, Zurückschieben,
   Seitenwette und Auktion sind viel für die erste Runde. Eine
   „So geht's“-Tafel fehlt (Suche „So geht“ in `components/schwarzmarkt`:
   kein Treffer).
2. **„Nochmal“ löscht den Abend.** `setzeSpielerZurueck` setzt Geld, Leben
   und alle Statistik zurück (`engine.ts:290–312`). Zwei Partien hintereinander
   haben keinen gemeinsamen Stand.
3. **Die Statistik bleibt unsichtbar.** `SmSpieler` führt sechs Zähler je
   Person (Annehmen, scharfer Koffer, Wett-Einsatz, richtig, falsch, Bluff
   erwischt; `types.ts:141–147`). Am Ende sieht man nur drei Titel, und nichts
   davon wird gespeichert. Auch die letzte Runde hat keine eigene Ansage.

**Fünf Änderungen.**

| Kennung | Änderung | Prinzip und Quelle | Aufwand | Wirkung | Betroffene Dateien | Messkriterium |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | „So geht's“-Tafel am TV: drei Sätze (nur der Geber kennt den Koffer, das Ziel nimmt an oder schiebt mit Preis zurück, die Übrigen wetten), einmal je Lobby, OK führt weiter. | Prinzip 1 (Bühne vor Botschaft) und Kompetenz (Q3) | klein | mittel | `components/schwarzmarkt/SchwarzmarktTvApp.tsx`, `components/schwarzmarkt/schwarzmarkt-tv.css` | Tafel vor dem ersten START; erscheint nach „Nochmal“ nicht erneut. |
| S2 | Abendwertung über „Nochmal“: Der Raum führt eine Sitzungstabelle (Partien, Siege je Person, Titel je Person) und zeigt sie am Spielende und nach jedem „Nochmal“. Kein neuer Speicher nötig. | Prinzip 7 (Fortschritt, Q2); Zugehörigkeit (Q3) | mittel | mittel | `lib/schwarzmarkt/types.ts`, `lib/schwarzmarkt/engine.ts` (`starteSpiel`), `components/schwarzmarkt/SchwarzmarktTvApp.tsx` | Nach der zweiten Partie im selben Raum steht die Abendwertung am Ende; ein Test belegt, dass sie ein neuer Raum wieder bei null beginnt. |
| S3 | Spielerzahlen am Ende: Eine ruhige Tabelle nennt je Person die vorhandenen Zähler (Annahmen, scharfer Koffer zugestellt, Wett-Einsatz, richtige und falsche Wetten). Nur am Ende, nie während der Partie. | Prinzip 7 (Zeigarnik, Q2) und Ruhm-Gedanke (M3) | klein | mittel | `lib/schwarzmarkt/engine.ts` (Endsicht), `components/schwarzmarkt/SchwarzmarktTvApp.tsx` | Tabelle erscheint für alle Personen am Spielende; Werte stimmen mit den Engine-Zählern überein (Test). |
| S4 | Schwarzmarkt-Chronik: Jede beendete Partie wird gespeichert (Datum, Gewinner, Rangliste, Titel) und am TV-Start als eine Zeile gezeigt. Teil der Spiel-Chronik M1. | Prinzip 7 (Q2) | mittel | mittel | `prisma/schema.prisma`, `lib/schwarzmarkt/runtime.ts` oder Server, `app/tv/schwarzmarkt/page.tsx`, `components/schwarzmarkt/SchwarzmarktTvApp.tsx` | Eintrag überlebt Prozess-Neustart; höchstens eine Zeile am Start. |
| S5 | Letzte Runde mit Abstand: In der Schlussrunde zeigt der TV „Letzte Runde“ und den Abstand zum Führenden, etwa „Ada führt mit 15.000 vor Bo“, berechnet aus `sicht.spieler`. Keine Prognose, keine Chance. | Prinzip 7 (Zielgradient, Q2) und Prinzip 5 (Ende als Höhepunkt, Q4) | klein | mittel | `lib/schwarzmarkt/types.ts` (vorhandene Regeln), `components/schwarzmarkt/SchwarzmarktTvApp.tsx` | Zeile erscheint genau in Runde `maxRunden` und in keiner anderen; Abstand stimmt mit den Geldwerten überein (Test). |

**Wiederkehr-Gründe.** Täglich: keiner. Wöchentlich: Chronik (S4), Abendwertung
(S2) und die Titel. Anlassbezogen: 5 bis 8 Personen, Blitz mit 8 Runden.

---

## 8. Metaspiel: was fehlt, damit die Familie nach vier Wochen spielt

**Was es heute gibt.**

- **Taler** entstehen aus Aufgaben (1 Haushaltspunkt = 2 Taler) und aus
  FamilieParty-Partien, gedeckelt auf 100 je Person und Woche
  (`lib/taler/rules.ts:12–20`, `lib/familieparty/taler.ts:12–20`). Echtgeld
  gibt es nicht. Die vier anderen Spiele zahlen keine Taler.
- **Kistenstaffel** und **Wochenpack** sind für Gerichte und Rezepte, nicht
  für Spiele (`lib/kisten/staffel.ts:1–40`, `lib/mythic/chronik.ts`).
- **Rückblick** fasst Woche, Punkte und offene Aufgaben zusammen
  (`app/tv/rueckblick/page.tsx`).
- **Serien** gibt es nur für Haushalt und Kochen: Wochen in Folge mit einer
  erledigten Aufgabe (`lib/haushalt/wochenStatistik.ts:18–34`) oder gekochtem
  Gericht (`lib/wochenpack/streak.ts:1–11`).
- **Momente** kennen Aufgabe, Auszahlung, Sonntag und Pokal; der Wochenpokal
  ist bewusst leer, weil die Datenquelle fehlt (`lib/moments/moments.ts:6–9`).

**Was fehlt.**

1. **Fortschritt:** vier von fünf Spielen schreiben nichts. Es gibt keinen
   Verlauf „welche Spiele, wie oft, mit wem“. Die Spiel-Chronik M1 schließt das
   und liefert zugleich die Datenquelle für den leeren Wochenpokal.
2. **Ruhm:** Auszeichnungen (FamilieParty 6, Schwarzmarkt 3, Kopfgeld 3 MVPs,
   Nullstunde-Aufträge, Activity-Rekorde) werden berechnet und vergessen. Es
   gibt keine Sammlung je Person.
3. **Taler:** Spielen zahlt nur in FamilieParty. Eine Ausweitung auf alle
   Spiele würde die Aufgabe „Taler verdienen“ entwerten. Vorschlag: Spielen
   bleibt talerfrei, Ruhm tritt an die Stelle. Das steht in den offenen
   Fragen.
4. **Überraschungen:** Der Spiele-Hub (`app/tv/spiele/page.tsx:87–147`) zeigt
   sieben Karten; zwei davon, Kistenstaffel und Rückblick, gehören zum
   Haushalt. Für Spiele gibt es keinen überraschenden Anlass.
5. **Wiederkehr:** Es gibt keinen täglichen Haken (gut so) und keinen
   wöchentlichen Grund für Spiele (Lücke).

**Metaspiel-Änderungen.**

| Kennung | Änderung | Prinzip und Quelle | Aufwand | Wirkung | Betroffene Dateien | Messkriterium |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | **Spiel-Chronik:** Ein neues Modell `GameNight` speichert je beendeter Partie: Spiel, eindeutiger Schlüssel (Raumcode), Datum, Dauer, Spielerliste, Sieger, kurze Zusammenfassung. Geschrieben in denselben Übergängen, in denen die Räume auf beendet wechseln. Anzeige: eine Zeile am TV-Hub („Letzte Partie: …“) und eine neue Karte im Rückblick („Gespielt: 3 Partien · 1× FamilieParty, 2× Nullstunde“). Der leere Wochenpokal (`moments.ts:6`) bekommt damit eine echte Quelle. | Prinzip 7 (Zeigarnik, Q2) und Peak-End (Q4): das Ende bleibt sichtbar | mittel | hoch | `prisma/schema.prisma`, `lib/activity/runtime.ts`, `lib/kopfgeld/runtime.ts`, `lib/nullstunde/runtime.ts`, `lib/schwarzmarkt/runtime.ts`, `lib/familieparty/history.ts`, `app/tv/spiele/page.tsx`, `app/tv/rueckblick/page.tsx` | Nach jeder beendeten Partie steht genau ein Eintrag in der Datenbank (eindeutiger Schlüssel, Test); nach Neustart zeigt der Hub die letzte Partie; der Rückblick zählt sie mit. |
| M2 | **Rekordbuch dauerhaft:** F1 und A3 zusammen; Bestwerte je Person und Spiel liegen in der Datenbank, der Hub zeigt je Spiel eine Rekordzeile. | Prinzip 7 (Q2) | mittel | hoch | siehe F1 und A3 | Nach Neustart sind alle Bestwerte da; höchstens eine Zeile je Spiel am Hub. |
| M3 | **Ruhmes-Regal:** Je Person werden Titel und Auszeichnungen gezählt (nicht bezahlt): FamilieParty-Auszeichnungen, Kopfgeld-MVPs, Schwarzmarkt-Titel, erfüllte Saboteur-Aufträge, Activity-Rekorde. Anzeige als ruhige Liste im Spiele-Hub und in der Chronik. Kein Rang, kein Kauf, kein Taler. | Kompetenz und Zugehörigkeit (Q3); Prinzip 7 (Q2); Titel-Charakter der Mario-Party-Bonus-Sterne (Q7) | mittel | hoch | `prisma/schema.prisma` (z. B. `GameHonor` je Person und Titel mit Zähler), Schreibpfade der fünf Spiele, `app/tv/spiele/page.tsx` | Zweimal derselbe Titel erhöht den Zähler auf 2 (Test); Titel ändern weder Punkte noch Taler. |
| M4 | **Spielwoche:** Ein Ziel je ISO-Woche, abgeleitet aus der Chronik, etwa „Spielt diese Woche eine Partie mit mindestens vier Personen“ oder „Entdeckt zwei neue Karten“. Anzeige als „1 von 2“ am Hub. Kein Countdown, kein Hinweis „läuft ab“, kein Druck. Am Montag beginnt die neue Woche. | Prinzip 7 und 9; Serien als Stand, nicht als Drohung (Q8, Q9) und die Abläufe (g) und (h) der Ergänzung | mittel | mittel bis hoch | `lib/taler/woche.ts` oder neues Modul `lib/spiele/woche.ts`, `app/tv/spiele/page.tsx`, `components/tv/TvSpieleStart.tsx` | Der Fortschritt wird ausschließlich aus Chronik-Einträgen berechnet (Test mit festen Daten); kein Text enthält eine Restzeit. |
| M5 | **Überraschung des Abends:** Höchstens ein Vorschlag je Tag, nur wenn der Hub geöffnet wird, aus Chronik und Rekorden abgeleitet, etwa „Heute: Activity, Rekord 18 Begriffe knacken“. Nie zwei Tage dieselbe Empfehlung, keine Benachrichtigung. | Prinzip 9 (Überraschung ja, Druck nein) und Q1 (Neugier braucht eine konkrete Lücke) | klein | mittel | `lib/spiele/empfehlung.ts`, `app/tv/spiele/page.tsx` | Höchstens ein Vorschlag je Kalendertag; bei zwei aufeinanderfolgenden Tagen verschieden (Test); keine Push-Nachricht. |

**Wiederkehr-Gründe, ruhig geordnet.**

- **Täglich:** keiner. Spiele sind kein täglicher Pflichttermin.
- **Wöchentlich:** Spielwoche (M4), Rückblick mit Chronik (M1), Ruhmes-Regal
  (M3). Das passt zur bestehenden Aufgaben-Serie, die den Montag als Takt hat.
- **Anlassbezogen:** Gäste, Geburtstag, Sonntag, Feiertag. Hier zählt, dass
  die Spiele in unter einer Minute startbar sind (Lobby, Code, QR).

---

## 9. Grenzen und Designregeln

**Grenzen aus der Design-Ergänzung (Abschnitt 6).**

- Keine Near-Miss-Inszenierung, keine Doppel-Ergebnisreste, kein Token als
  Einsatz. Deshalb ist F4 eine sachliche Zeile zu einem Bestwert bei
  Können-Spielen und keine „Fast geschafft“-Vorführung.
- Keine Verlust-Warnung mit Uhrzeit, kein Countdown gegen eine Serie, keine
  künstliche Knappheit. M4 zeigt nur „1 von 2“, nie die Restzeit.
- Keine Lootbox, kein Kauf, kein Glück gegen Geld. Kisten (Kistenstaffel)
  bleiben beim Essen.
- Kein Konfetti, kein Neon, kein Blau, keine Emojis, keine Witze.
- Jede Feierfolge ist mit OK oder Zurück abbrechbar, dauert höchstens 4,6 s
  und wird bei `prefers-reduced-motion` auf Endzustand plus 200 ms reduziert.
- Ton nur vom Handy, nie am TV, nur nach Geste, Schalter „Töne“ gilt.

**Was diese Analyse bewusst nicht vorschlägt.**

- Keine Änderung an Regeln, Punkten oder Siegbedingungen der fünf Spiele.
  Ausnahme ist N1 (Tarn-Hinweis), weil es eine Fairnesslücke schließt; es ist
  als Option in der Lobby zu bauen.
- Keine Taler für die vier Spiele ohne eigene Einnahmequelle (siehe offene
  Fragen).
- Keine Rangliste über Personen hinweg. Ruhm (M3) ist eine Sammlung von
  Titeln, kein Vergleich.
- Keine tägliche Erinnerung, keine Push-Nachricht für Spiele.

**Nebenbefund.** Die alte Spielewelt/Blitzduell nutzt Neonfarben
(`lib/spielewelt/engine.ts:27–32`: Cyan, Magenta, Limette, Warmlicht). Sie
widerspricht der Farbregel der Design-Bibel. Sie ist nicht Teil dieser
Analyse und steht in den offenen Fragen.

---

## 10. Vier Wellen (W-A bis W-D)

Jede Welle endet mit einer Prüfung nach `AGENTS.md`: `npx tsc --noEmit` 0
Fehler, Tests grün, `npm run build` 0, Screenshots bei 1280 × 720,
1920 × 1080 und 390 × 844. Neue Szenen brauchen eine Messung der Antwortzeit
(≤ 100 ms) und einen Lauf mit reduzierter Bewegung.

| Welle | Ziel | Maßnahmen | Eintrittsbedingung | Abnahme |
| --- | --- | --- | --- | --- |
| **W-A: Fundament** | Jede Partie hinterlässt eine Spur; die drei jüngsten Spiele erklären sich in 10 Sekunden. | M1 Spiel-Chronik, M2 Rekordbuch (F1, A3), A1 Zielvorschau, A4 Figur antwortet, A5 Begriff auflösen, F5 Letzte Partien, K1, N4, S1 „So geht's“-Tafeln, K3 Sabotagefenster sichtbar | Keine Regeländerung nötig. Datenmodell `GameNight` geklärt (offene Frage 3). | Ein Lauf über je eine Partie aller fünf Spiele schreibt fünf Chronik-Einträge, die einen Prozess-Neustart überleben. Kein neuer Text wird ohne reduzierte Bewegung anders verstanden. |
| **W-B: Sammlung und Bühne** | Was man geschafft hat, bleibt sichtbar; die entscheidenden Momente bekommen eine Bühne. | M3 Ruhmes-Regal, F2 Album, F3 Nächste Runde, F4 Rekord in Reichweite, N1 Tarn-Hinweis, N3 Dossier „Bereit“, K2 Kopfgeld-Moment, K4 Finale in Schritten, S3 Spielerzahlen, S5 Letzte Runde | W-A ist live; N1 hat einen eigenen Test für die Eindeutigkeit der Hinweise. | Ein Titel wird nach zwei Partien als `2` gezählt; das Album bleibt nach Neustart; N1-Test grün; alle Bühnenstücke abbrechbar und bei reduzierter Bewegung statisch. |
| **W-C: Rhythmus** | Ein ruhiger Wochen-Takt für Spiele, der nicht drängt. | M4 Spielwoche, A2 Begriffsgedächtnis, N2 Sitzungsserie, S2 Abendwertung | W-A und W-B liefern die Daten (Chronik, Rekorde). | Die Spielwoche wird nur aus Chronik-Einträgen berechnet (Test mit festen Daten); kein Text enthält eine Restzeit; die Sitzungsserien überleben „Nochmal“ und enden mit dem Raum. |
| **W-D: Feinheit und Überraschung** | Der letzte Schliff: leise Überraschung, saubere Barrierefreiheit, keine offenen Reste. | M5 Überraschung des Abends, Wochenpokal aus Chronik-Daten füllen (`lib/moments/moments.ts:6`), Solo-Rekorde für das Memory-Einzelspiel, ein vollständiger Prüflauf über alle fünf Spiele nach `AGENTS.md` | W-C ist live; die Chronik hat mindestens zwei Wochen Daten. | Je Tag höchstens ein Vorschlag; der Pokal zeigt eine echte Zahl oder bleibt ehrlich leer; fps-Messung am TV ≥ 50 Median bei 1280 × 720 und 1920 × 1080. |

**Reihenfolge-Begründung.** W-A bringt zuerst das Gedächtnis (M1, M2),
weil alle späteren Maßnahmen darauf aufbauen und weil kein anderes Mittel so
direkt beantwortet, warum die Familie morgen wieder spielt. W-B macht das
Gedächtnis sichtbar und feiert. W-C gibt den Wochen-Takt. W-D ist Feinarbeit
und eine echte Überraschung, kein Pflichtprogramm.

---

## 11. Offene Fragen an dich

1. **„Salon“ und „sechs Figuren“:** Der Begriff „Salon“ steht weder in
   `docs/design-bibel.md` noch in `docs/hausboard-spielerisches-design.md`.
   Ich habe ihn als „Gemeinsam im selben Raum“ (Prinzip 8, TV-Bühne) gelesen
   und „6 Figuren“ als die Activity-Figuren (`lib/activity/figuren.ts:2`).
   Welche Quelle meinst du?
2. **Taler für Spiele:** Sollen Activity, Kopfgeld, Nullstunde und Schwarzmarkt
   Taler geben, oder bleibt Spielen talerfrei und „Ruhm“ (M3) tritt an die
   Stelle? Bei Talern braucht es einen gemeinsamen Wochen-Deckel mit
   FamilieParty.
3. **Datenschutz der Chronik:** Darf die Spiel-Chronik personenbezogen
   gespeichert werden (Sieger, Titel je Familienmitglied), oder nur die Partie
   als Ganzes? Gäste werden nie gespeichert, oder?
4. **Tarn-Hinweis (N1):** Soll der falsche Hinweis für Saboteure immer gelten
   oder als Option in der Lobby stehen? Er verändert das Gleichgewicht.
5. **Wochenpokal:** Soll der ehrlich leere Pokal (`lib/moments/moments.ts:6`)
   aus der Spiel-Chronik gefüllt werden, oder bleibt er beim Haushalt?
6. **Spielewelt/Blitzduell:** Sie nutzt Neonfarben (`lib/spielewelt/engine.ts:27–32`)
   und widerspricht der Farbregel. Soll sie bleiben, angepasst oder stillgelegt
   werden?
7. **Messdaten:** Dürfen die Messkriterien in Tests und Simulationen geprüft
   werden (so sind sie hier formuliert), oder sollen einzelne Werte aus dem
   echten Familienbetrieb anonym gezählt werden?

---

## 12. Quellen

**HausBoard**

- `docs/design-bibel.md` (Farben, Typografie, Fokus, Bewegung, Ton, Grenzen)
- `docs/hausboard-spielerisches-design.md` (Stand 1f237ef9: Kurzurteil, zehn Prinzipien, Bausteine, feste Abläufe, Grenzen, Abnahmekriterien, Quellen)
- `docs/ACTIVITY.md`, `docs/nullstunde-plan.md`, `docs/schwarzmarkt-plan.md`, `docs/SPIELEWELT.md`, `docs/FAMILIEPARTY_STAND.md`
- Code wie je Kapitel angegeben (Commit `1f237ef93cee340ef5bf148f050cfb842f5d7db7`)

**Forschung und Psychologie**

- Q1 Loewenstein, G. (1994). The psychology of curiosity: A review and reinterpretation. *Psychological Bulletin*, 116(1), 75–98. https://doi.org/10.1037/0033-2909.116.1.75
- Q2 Zeigarnik-Effekt: APA Dictionary of Psychology, https://dictionary.apa.org/zeigarnik-effect; NN/g, „How to Use the Zeigarnik Effect in UX“, https://www.nngroup.com/videos/zeigarnik-effect
- Q3 Ryan, Rigby & Przybylski (2006). The Motivational Pull of Video Games: A Self-Determination Theory Approach. https://link.springer.com/article/10.1007/s11031-006-9051-8
- Q4 NN/g, „The Peak–End Rule: How Impressions Become Memories“, https://www.nngroup.com/articles/peak-end-rule
- Q9 NN/g, „Deceptive Patterns in UX“, https://www.nngroup.com/articles/deceptive-patterns

**Spiele und Praxis**

- Q5 WIRED (2021), „The Science of Why Your Friends Shot You From an Airlock“ (Among Us, Aufmerksamkeit, Erinnerung, Misstrauen), https://www.wired.com/story/among-us-social-deduction-games-psychology
- Q6 Jackbox Games, „How to Play“ (Raum, TV, Handys), https://www.jackboxgames.com/how-to-play
- Q7 Brandon the Game Dev, „5 Lessons from Mario Party for Board Game Developers“ (Bonus-Sterne, Aufholen), https://brandonthegamedev.com/5-lessons-from-mario-party-for-board-game-developers
- Q8 Duolingo Blog, „The Duolingo Streak Uses Habit Research“, https://blog.duolingo.com/how-duolingo-streak-builds-habit

Hinweis: Alle Zahlen im Text sind aus dem Quellcode gezählt (Datei und Zeile
jeweils genannt) oder als Schätzung gekennzeichnet (Aufwand). Es gibt keine
erfundenen Messwerte und keine erfundenen Zitate.
