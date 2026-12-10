# FamilieParty — Roadmap nach Pummel-Party-Bauplan

Stand: 10. Dezember 2026 · Basis: `main` @ `674b194`

Grundlage ist der Ist-Stand in `docs/plan/pummel-partie-architektur.md`. Die Reihenfolge folgt der Wirkung auf das Spielgefühl, nicht dem Aufwand. Jedes Paket ist allein vorführbar und hat messbare Abnahmekriterien.

## Regeln für die Umsetzung

1. **Reihenfolge ist bindend.** Ein Paket beginnt erst, wenn das vorige abgenommen ist.
2. **Kein Paket ohne Messung.** Jedes Paket nennt Test, Screenshot, fps-Wert oder Bedienprüfung. Ein Paket ohne erfüllte Kriterien gilt als nicht fertig.
3. **Eine Datei, ein Besitzer pro Zeitfenster.** Drei Dateien werden von mehreren Paketen gebraucht: `lib/familieparty/logic.ts`, `components/familieparty/FamiliePartyTv.tsx`, `app/familieparty.css`. Sie dürfen nie gleichzeitig von zwei Paketen bearbeitet werden. Die Reihenfolge unten löst das. Alle anderen Pakete sind dateidisjunkt und könnten parallel laufen.
4. **Keine erfundenen Zahlen.** Wo eine Simulation einen Wert liefert, wird der gemessene Wert im Bericht genannt. Vorgaben wie „≥ 3 Prozentpunkte“ sind Schwellen, keine Behauptungen.
5. **Spiel bleibt spielbar.** Nach jedem Paket läuft eine Partie von Lobby bis Siegerehrung durch. Bricht sie, ist das Paket nicht fertig.
6. **AGENTS.md gilt.** Jedes Paket endet mit `npx tsc --noEmit` (0), `npx vitest run` (grün) und `npm run build` (0). Dazu drei Screenshots (1280×720, 1920×1080, 390×844), die der Ersteller ansieht, und eine eigene fps-Messung im laufenden Zug (Median ≥ 50 bei 1280 und 1920). Kein Push ohne diese Belege.
7. **Farbe ist nie die einzige Information.** Jede Feldart und jede Figur trägt zusätzlich Form oder Symbol (AGENTS.md, Abschnitt „Harte Abnahmekriterien“).

### Datei-Eigentum (Konfliktmatrix)

| Datei | Pakete | Regel |
| --- | --- | --- |
| `lib/familieparty/logic.ts` | 1, 3, 4, 6, 7 | nur nacheinander |
| `components/familieparty/FamiliePartyTv.tsx` | 5, 7, 8 | nur nacheinander |
| `app/familieparty.css` | 5, 7, 8, 9, 11 | nur nacheinander |
| `lib/games/types.ts` | 1, 4, 7 | nur nacheinander |
| `components/familieparty/FamiliePartyPad.tsx` | 5, 6, 9 | nur nacheinander |
| `scripts/qa.mjs` | 8, 11 | nur nacheinander |
| `components/familieparty/brett3d/BrettScene.tsx` | 2, 11 | nur nacheinander |
| `lib/familieparty/klang.ts` | 10 | allein |

Alle übrigen Dateien sind je Paket neu oder exklusiv.

---

## Paket 1 — Zugschleife mit Server-Takt

**Ziel:** Ein serverseitig gehaltener Zug mit fünf sichtbaren Zuständen, der nicht übersprungen werden kann und im Modus „Flott“ in höchstens 3 s endet.

**Warum zuerst:** Ohne diesen Takt ist jede weitere Inszenierung wirkungslos. Heute liefert der Server den Zug fertig und der TV spielt nur eine eigene Uhr (`zug-sequenz.ts:1-6`, `useZugLauf.ts:33-130`). Der nächste Spieler kann den Beat überschreiben.

**Dateien:**
- `lib/familieparty/zug-sequenz.ts` (neu: 220 ms je Feld, Würfel max. 1,2 s, Feldbeat 2–3 s, kein 3-s-Deckel)
- `lib/familieparty/zug-takt.ts` (Bildgrenze an neue Phasen anpassen)
- `lib/familieparty/logic.ts` (Zug-Gate: `turnEndsAt`, `tempo`, `skipPhase`)
- `lib/games/types.ts` (`tempo: "normal" | "flott"`, `turnEndsAt`)
- `lib/gameActions.ts` (Tempo beim Start setzen, Skip-Aktion)
- `components/familieparty/useZugLauf.ts`, `ZugSequenz.tsx`
- `components/familieparty/brett3d/BrettLive.tsx` (Phase `feldReiz` an die Szene geben)
- Tests: `lib/familieparty/zug-sequenz.test.ts` (neu), `zug-takt.test.ts`, `logic.test.ts`, `simulation.test.ts`

**Abnahmekriterien:**
1. Test: Würfelphase ≤ 1200 ms, Schrittweite 220 ms ± 10 ms, Feldbeat 2000–3000 ms, „Flott“ gesamt ≤ 3000 ms.
2. Test: `rollFamilieParty` wirft vor `turnEndsAt`; `advanceFamilieParty` beendet die Phase bei Deadline; `feld` hat einen Timeout.
3. Test: Skip setzt den Zustand auf das Ergebnis, ohne eine Aktion doppelt zu buchen.
4. `scripts/qa.mjs --code <Raum>`: fps ≥ 50 bei 1280×720 und 1920×1080; Zugband in ≥ 50 % der Messbilder sichtbar.
5. Screenshots: je ein Bild für Wurf, Lauf, Feldreiz bei 1280×720.
6. Bedienprüfung: „Flott“-Partie mit 4 Personen, keine Wartezeit über 3 s zwischen zwei Zügen.

**Abhängigkeit:** keine.

**Größe:** L (ca. 4–6 Personentage).

---

## Paket 2 — Brett-Topologie und 3-Sekunden-Lesetest

**Ziel:** Ein Brett, dessen Hauptroute, Laufrichtung und beide Abzweigungen vier von fünf Testpersonen nach 3 s richtig benennen.

**Warum:** Das Brett ist die Bühne. Heute sind die Abzweigungen Stadtpark und Bukowski, kosten 0 Taler und der Wartberg ist nur Kulisse (`board-graph.ts:91`, `:127-135`, `:217-225`; `brett-assets.ts:263`).

**Dateien:**
- `lib/familieparty/board-graph.ts` (zwei Risiko-Gabelungen Neckarsteg und Wartberg, Preis oder Folge je Abkürzung, Start-Tor, Endknoten ohne Ausgang)
- `lib/familieparty/brett-kurs.ts`, `brett-layout.ts`, `brett-gebaut.ts`, `brett-assets.ts`
- `components/familieparty/brett3d/BrettScene.tsx` (Weg `#c9a227` führen, Landschaft/Fluss/Wahrzeichen abdunkeln, Start-Tor und Richtungspfeile)
- `lib/familieparty/design.ts` (nur `FP_QUARTERS` löschen oder an `BOARD_QUARTERS` angleichen)
- Tests: `board-graph.test.ts`, `brett-kurs.test.ts`, `brett-layout.test.ts`
- neu: `scripts/brett-lesetest.mjs` (Screenshot-Serie für den Lesetest, keine Spiellogik)

**Abnahmekriterien:**
1. Test: 20 Knoten, genau 2 Gabelungen, beide Abkürzungen mit Preis ≥ 2 Taler **oder** dokumentierter Folge, azyklisch, Finale ohne ausgehende Kante, alle Knoten erreichbar.
2. Test: 5 Viertel mit je 4 Knoten; `FP_QUARTERS` stimmt mit `BOARD_QUARTERS` überein oder ist gelöscht.
3. Lesetest: 5 Personen außerhalb des Projekts, 3 s Standbild, danach 3 Fragen (Richtung, beide Abzweigungsnamen, Ziel). Bestanden bei ≥ 4/5 richtigen Antworten je Frage.
4. Kontrast: Weg gegen Feld und Figur gegen Feld ≥ 4,5:1, gemessen an den Screenshot-Pixeln.
5. Screenshots: 1280×720, 390×844, 320×568; Richtung und beide Gabelungen sind ohne Zoom erkennbar.

**Abhängigkeit:** Paket 1 (der Feldbeat muss stehen, sonst ist das Standbild nicht prüfbar).

**Größe:** L (ca. 4–6 Personentage).

---

## Paket 3 — Feld-Ökonomie ohne tote Felder

**Ziel:** Jedes der 20 Felder ändert sofort sichtbar etwas — Taler, Schlüssel, Karte, Duell, Shop, Zoll oder Schleuse — mit Klang und ohne Textwand.

**Warum:** Heute sind Start, beide Gabelungen und drei Shopfelder wirkungslos oder fast wirkungslos; zwei Duellfelder kosten nur 2 Taler (`logic.ts:459-565`, `:509-515`).

**Dateien:**
- `lib/familieparty/logic.ts` (nur `applyField`: Startgeld, Gabelungsreiz, Shopfeld bindet den Shop, Duellfeld setzt ein Duell)
- `lib/familieparty/items.ts` (Shopangebot je Feld, falls nötig)
- `lib/familieparty/ereignis-karten.ts` (Gewichtung nach Rang für das Gummiband vorbereiten)
- Tests: `economy.test.ts`, `logic.test.ts`, neu `feld-oekonomie.test.ts`

**Abnahmekriterien:**
1. Test über alle 20 `BOARD_NODES`: Jedes Feld erzeugt `coinDelta ≠ 0`, `keyDelta ≠ 0`, `card ≠ null` oder setzt genau einen Zustand (`zoll`, `encounter`, `shop`, `junction`, `duell`, `finale`). Felder ohne Wirkung: 0.
2. Test: Kauf auf einem Nicht-Shopfeld wirft; auf einem Shopfeld gelingt genau ein Kauf pro Runde.
3. Test: Duellfeld setzt `room.duel` (nicht nur `encounter`); Begegnungsstrafe bleibt separat.
4. Klang: Für alle 20 Feldarten liefert `feldKlangArt` einen Wert außer für Start (bewusst still). Der eigene Klang für Shop und Gabelung folgt in Paket 10.
5. Screenshots: 6 Felder (Taler, Schlüssel, Ereignis, Shop, Zoll, Nacht) mit sichtbarer Änderung.
6. Bedienprüfung: 20 Feldlandungen am Stück, keine Meldung „Feld ausgelöst“ ohne Zahl, Karte oder Zustand.

**Abhängigkeit:** Paket 2 (Knoten und Effekte stehen fest).

**Größe:** M (ca. 2–3 Personentage).

---

## Paket 4 — Kartenhand: Regeln und Daten

**Ziel:** Drei geheime Aktionskarten je Person, vor dem Wurf spielbar, serverseitig validiert, mit vier Wirkungsklassen.

**Warum:** Säule 4 fehlt vollständig. Heute gibt es 9 feste Gegenstände (`items.ts:5-70`), und der TV zeigt alle Gepäcke (`FamiliePartyTv.tsx:818-822`).

**Entscheidung, die dieses Paket braucht:** Die 30 vorhandenen Karten sind Minispielkarten (`cards.ts:1-7`). Dieses Paket legt **12 Aktionskarten** im gleichen Stil an, mit 128×128-SVGs aus `scripts/familieparty-assets.mjs`. Die 30 Minispielkarten bleiben unverändert. Ohne diese Entscheidung ist das Paket blockiert.

**Dateien:**
- neu: `lib/familieparty/handkarten.ts` (12 Karten, 4 Wirkungen: Bewegung, Taler stehlen/schützen, Position tauschen, Zoll umgehen)
- `lib/games/types.ts` (`hand: Record<string, string[]>`, `handReveal`)
- `lib/familieparty/logic.ts` (Ziehen am Rundenende, `playHandCard`, Phasenprüfung)
- `lib/games/engine.ts` (Projektion: eigenes Blatt ja, fremdes Blatt nein, TV nur Anzahl)
- `lib/familieparty/design.ts` + `public/assets/familieparty/hand/*.svg` (128×128)
- `scripts/familieparty-assets.mjs` (Handkarten-Ausgabe)
- Tests: neu `handkarten.test.ts`, `lib/games/engine`-Projektionstest

**Abnahmekriterien:**
1. Test: Hand fasst höchstens 3 Karten; Ziehen am Rundenende; jede Karte wirkt genau einmal und verschwindet danach.
2. Test: `playHandCard` wirft in `gabelung`, `finale`, `ergebnis` und nach dem Wurf.
3. Test: Vor dem Ausspielen enthält der TV-Zustand keine Karten-IDs; das eigene Handy sieht die eigenen IDs; fremde Handys sehen sie nicht.
4. Test: alle vier Wirkungen ändern den Raumzustand messbar (Taler vorher/nachher, Position, Zollstatus, Schutzflag).
5. Vorführung: `vitest run handkarten.test.ts --reporter=verbose` zeigt vorher/nachher je Wirkung.
6. Kein 750×1000-Bild als Handkarte; alle 12 Dateien haben `viewBox="0 0 128 128"`.

**Abhängigkeit:** Paket 3 (Feldwirkungen und Rundenende stehen).

**Größe:** L (ca. 4–6 Personentage).

---

## Paket 5 — Kartenhand: Handy und TV

**Ziel:** Die Kartenhand ist am Handy in einem Griff bedienbar und wird am TV erst beim Ausspielen inszeniert.

**Warum:** Regeln ohne Bedienung sind kein Spielgefühl. Das Handy ist das private Cockpit, der TV die Bühne.

**Dateien:**
- `components/familieparty/FamiliePartyPad.tsx` (drei Karten, große Flächen, Ausspielen)
- `components/familieparty/FamiliePartyTv.tsx` (Reveal-Bühne, keine Namen vorher)
- neu: `components/familieparty/Handkarte.tsx`, `HandkartenBuehne.tsx`
- `app/familieparty.css` (Handkartenbereich Handy, Reveal am TV)
- Tests: Render-Test für Karten, Playwright-Prüfung der TV-DOM

**Abnahmekriterien:**
1. Screenshots: 390×844 und 320×568, alle 3 Karten ohne Scrollen sichtbar.
2. `scripts/qa.mjs`: 0 Klickziel-Verstöße unter 44 px auf der Handy-Ansicht.
3. Playwright: Vor dem Ausspielen enthält die TV-Seite keinen Kartennamen; nach dem Ausspielen ist er innerhalb von 500 ms sichtbar.
4. Bedienprüfung: eine Person spielt eine Karte mit einer Hand, ohne die Seite zu scrollen.
5. Reveal am TV: 1,2 s, danach steht der Effekt (Taler, Position, Zoll) als Zahl oder Figur da.

**Abhängigkeit:** Paket 4.

**Größe:** M (ca. 2–3 Personentage).

---

## Paket 6 — Echte Duelle

**Ziel:** Ein Duellfeld startet ein 1v1-Best-of-3 mit Einsatz; Sieger +8, Verlierer +2 Taler, genau einmal.

**Warum:** Die zwei Duellfelder sind heute nur eine 2-Taler-Begegnung (`logic.ts:509-515`). Die 8 Duellkarten existieren, kommen aber nur als Rundenminispiel.

**Dateien:**
- `lib/familieparty/duel.ts` (Best-of-3, Kartenwahl aus den 8 Duellkarten)
- `lib/familieparty/logic.ts` (nur Duellabschnitt: Feld startet Duell, Auflösung genau einmal)
- `components/familieparty/FamiliePartyPad.tsx` (nur Reaktionsknopf, falls die vorhandene Fläche nicht reicht)
- Tests: `duel.test.ts`, `minigames/minigame-duell.test.ts`, `paket1.test.ts`

**Abnahmekriterien:**
1. Test: Landung auf Feld 6 oder 17 setzt `room.duel` mit Best-of-3; kein Duell auf anderen Feldern.
2. Test: Zwei Rundensiege beenden das Duell; +8/+2 werden exakt einmal gebucht, ein zweites Aufräumen bucht nichts.
3. Test: 100 simulierte Duelle enden, keines bleibt offen.
4. Screenshot: Duell am TV mit beiden Namen, Einsatz und Rundenstand.
5. Bedienprüfung: 2 Handys, Reaktionsfläche ≥ 44 px, gemessen im Browser.
6. Simulation: Talerstand nach dem Duell entspricht 8/2, nicht 8/5/3/2.

**Abhängigkeit:** Paket 5 (TV- und Handy-Bühne stehen).

**Größe:** M (ca. 2–3 Personentage).

---

## Paket 7 — Comeback und Auszeichnungen

**Ziel:** Hintenliegende bekommen echte Vorteile, Gleichstand bleibt Gleichstand, und am Ende stehen drei Auszeichnungen.

**Warum:** Die Rangfolge ist falsch (Position vor Taler), das Finale bricht Gleichstand alphabetisch, Auszeichnungen fehlen (`logic.ts:262-269`, `:1147-1172`).

**Dateien:**
- `lib/familieparty/logic.ts` (Rangfolge, Finale, Aufholen, Zähler)
- `lib/games/types.ts` (Zähler `eventCount`, `shortcutCount`, `handCardCount`)
- neu: `lib/familieparty/auszeichnungen.ts` (meiste Taler, meiste Ereignisse, mutigster Abkürzer)
- `components/familieparty/FamiliePartyTv.tsx` (nur Ergebnisbühne)
- `app/familieparty.css` (Auszeichnungsbereich)
- Tests: `finale.test.ts`, `simulation.test.ts`, neu `auszeichnungen.test.ts`

**Abnahmekriterien:**
1. Test: laufende Rangfolge ist Schlüssel → Taler → Position; ein Gleichstand liefert `winnerIds.length > 1`.
2. Test: Finale ohne Tiebreak per Name; bei Gleichstand teilen sich alle Sieger die Laterne.
3. Test: Drei Auszeichnungen, jede mit Gleichstand möglich; keine Auszeichnung ohne Datengrundlage.
4. Test: Hintenliegende erhalten eine bessere Ereigniskarte (definierte Gewichtung), einen Shop-Rabatt und einen Schlussbonus; alles serverseitig.
5. Simulation: 1000 Partien; Bericht nennt die Siegquote des Letzten vorher und nachher. Abnahme bei Anstieg ≥ 3 Prozentpunkte.
6. Screenshot: Siegerehrung mit Rang, drei Auszeichnungen und geteiltem Sieg.

**Abhängigkeit:** Paket 6 (Duelle als Wendepunkt stehen).

**Größe:** M (ca. 2–3 Personentage).

---

## Paket 8 — TV-Bühne: Lesbarkeit, Spielerleiste, Debug

**Ziel:** Der TV ist aus 3 m lesbar: Inhalt ≥ 28 px, Beschriftung ≥ 16 px, kompakte Spielerleiste mit Name, Rang, Taler und Schlüsseln, Debug nur mit `?debug=1`.

**Warum:** Die Spielerleiste liegt heute bei 8–17 px (`app/familieparty.css:989-1019`, `:1706-1709`). Die QA-Schwellen existieren, messen die Raumseite aber nicht (`scripts/qa.mjs:20-43`).

**Dateien:**
- `components/familieparty/FamiliePartyTv.tsx` (Spielerleiste, Debug-Panel)
- `app/familieparty.css` (TV-Abschnitt)
- `scripts/qa.mjs` (Raum-URL in `PAGES`, Debug-Prüfung)
- Test: neu `lib/familieparty/tv-lesbarkeit.test.ts` (statische Prüfung der CSS-Werte)

**Abnahmekriterien:**
1. `qa.mjs` auf `/spiele/familieparty/<code>/tv` bei 1280×720: 0 Verstöße gegen 28 px Inhalt und 16 px Beschriftung.
2. Spielerleiste: Name, Rang, Taler, Schlüssel in dieser Reihenfolge; Name und Zahl ≥ 16 px, keine Zeile unter 16 px.
3. Debug: ohne Parameter nicht im DOM; mit `?debug=1` sichtbar und wieder ausblendbar.
4. Screenshot: 1280×720, Spielerleiste und Feldtexte lesbar; Kontrast ≥ 4,5:1.
5. `qa.mjs` bricht den Lauf ab, wenn die Raumseite fehlt.

**Abhängigkeit:** Paket 7 (Ergebnisbühne und Rang stehen).

**Größe:** M (ca. 2–3 Personentage).

---

## Paket 9 — Handy-Cockpit

**Ziel:** Das Handy zeigt nur die eigene Entscheidung, alle Ziele sind ≥ 44 px, und bei 390×844 ist die erste Aktion ohne Scrollen da.

**Warum:** Das Handy ist heute ein Formularstapel mit aufgeklapptem Gepäck (`FamiliePartyPad.tsx:704-728`). Die 44-px-Regel gilt nur für einen Teil der Knöpfe.

**Dateien:**
- `components/familieparty/FamiliePartyPad.tsx`
- `app/familieparty.css` (Handy-Abschnitt)
- Test: `scripts/qa.mjs` (390, 320), Render-Test für fehlende Fremddaten

**Abnahmekriterien:**
1. `qa.mjs` bei 390×844 und 320×568: 0 Klickziel-Verstöße unter 44 px.
2. Messung im Browser: erste Aktion (Würfeln oder Karte spielen) liegt ohne Scrollen im Viewport.
3. DOM-Prüfung: Taler, Schlüssel und Karten anderer Personen kommen im Handy-HTML nicht vor.
4. Screenshots: 390×844 und 320×568, je eine Zugansicht und eine Gabelung.
5. Bedienprüfung: 4 Personen spielen eine Runde nur am Handy, ohne den TV zu berühren.

**Abhängigkeit:** Paket 8 (TV-Leiste und Debug sind abgenommen; die CSS-Abschnitte sind getrennt).

**Größe:** M (ca. 2–3 Personentage).

---

## Paket 10 — Ein Klang pro Kernaktion

**Ziel:** Jede Kernaktion hat genau einen unverwechselbaren Klang; das Handy bleibt standardmäßig still.

**Warum:** Es gibt 9 Klänge, aber keinen für Shop und Gabelung (`klang.ts:11-24`, `:60-66`). Der Klangplan hängt an der Zugsequenz, nicht an jeder Aktion.

**Dateien:**
- `lib/familieparty/klang.ts`
- `components/familieparty/klang-spiel.ts`
- `components/familieparty/useFeedback.ts`
- Test: `klang.test.ts`

**Abnahmekriterien:**
1. Test: 12 Kernaktionen (Wurf, Schritt, Taler, Schlüssel, Ereignis, Nacht, Zoll, Duell, Schleuse, Shop, Gabelung, Handkarte) haben 12 verschiedene Klang-IDs.
2. Test: Kein Plan enthält zwei Klänge zur selben Millisekunde.
3. Test: Handy-Ton ist standardmäßig aus, TV-Ton an; „Ton aus“ stoppt alle Klänge.
4. Hörprüfung: 3 Personen ordnen 12 Klänge den Aktionen zu; bestanden bei ≥ 10/12 richtigen Zuordnungen.
5. Screenshot/Video: Ton-Schalter am TV und am Handy sichtbar und bedienbar.

**Abhängigkeit:** Paket 9 (Handy-Aktionen stehen; die Klänge hängen an den finalen Aktionen).

**Größe:** S (ca. 1 Personentag).

---

## Paket 11 — Performance und Fallback

**Ziel:** Am TV bleiben es unter 140.000 Dreiecke, am Handy unter 80.000; die Qualität regelt sich live, und ohne WebGL bleibt ein spielbares 2D-Bild.

**Warum:** Das Budget steht auf 250.000 (`brett-budget.ts:24-30`). Die Sparleiter und die Gerätewahl sind nur in Tests benutzt; `BrettLive` wählt fest „tv“ und Stufe 0 (`BrettLive.tsx:36-37`). Einen WebGL-Fallback gibt es nicht.

**Dateien:**
- `lib/familieparty/brett-budget.ts` (140k/80k, Live-Regel)
- `components/familieparty/brett3d/BrettScene.tsx` (Dreieckszählung, Qualitätsstufe, Fehlergrenze)
- `components/familieparty/brett3d/BrettLive.tsx` (`onStats` verdrahten, 2D-Fallback)
- `app/familieparty.css` (Fallback-Fläche)
- `scripts/qa.mjs` (Dreiecksbericht, WebGL-aus-Lauf)
- Tests: `brett-budget.test.ts`, neu `brett-fallback.test.ts`

**Abnahmekriterien:**
1. `qa.mjs` meldet bei 1280×720 und 1920×1080: TV ≤ 140.000 Dreiecke und ≤ 120 Draw Calls.
2. Handy-Profil mit 3D (700 px Breite): ≤ 80.000 Dreiecke und ≤ 60 Draw Calls.
3. fps ≥ 50 in beiden Auflösungen; Qualitätsstufe steigt bei Budgetbruch oder unter 30 fps.
4. WebGL deaktiviert: Brett und Figuren sind als 2D-Silhouette sichtbar, eine Runde ist spielbar, Screenshot liegt vor.
5. Leerlauf: ≤ 2 Frames in 5 s ohne Bewegung (On-Demand-Rendering nachweisbar).
6. Test: Budget-Konstanten sind 140000/80000; ein alter Wert 250000 kommt nicht mehr vor.

**Abhängigkeit:** Paket 10 (keine Dateikonflikte, aber die Abnahme braucht die finale Szene).

**Größe:** M (ca. 3 Personentage).

---

## Paket 12 — Ein Kern und Gesamtabnahme

**Ziel:** Eine Spiel-Engine, keine tote Parallelwelt; alle Routen und Prüfungen sind grün.

**Warum:** Der stillgelegte v2-Kern und die v2-Oberflächen liegen weiter im Repo (`app/familieparty/brett/page.tsx:8-15`). Der Masterplan behauptet „Eine Spiel-Engine“ (`docs/masterplan.md:47-50`), was heute nicht stimmt. Toter Code kostet jede weitere Runde Zeit und erzeugt falsche Belege.

**Dateien (löschen oder zusammenführen):**
- `lib/familieparty/board-engine.ts`, `game-v2.ts`, `economy-v2.ts`, `items-v2.ts`
- `components/familieparty/v2/FamiliePartyLocal.tsx`, `FamiliePartyBoard.tsx`, `FamiliePartyPhone.tsx`, `DuelStage.tsx`, `MinigameHeat.tsx` und deren CSS
- `app/familieparty/brett/page.tsx` (Weiterleitung behalten, Ziel dokumentieren)
- zugehörige Tests (`game-v2.test.ts`, `board-engine.test.ts`, `economy-v2.test.ts`, `full-run.test.ts` prüfen)
- `docs/masterplan.md`, `docs/FAMILIEPARTY_STAND.md`, `docs/familieparty/FAMILIEPARTY-PLAN.md` (Ist-Stand nachziehen)

**Abnahmekriterien:**
1. `npx tsc --noEmit` und `npm run build` ohne Fehler.
2. `npx vitest run` grün; jede gelöschte Testdatei gehörte zu gelöschtem Code.
3. Kein Import auf eine gelöschte Datei (`rg "game-v2|board-engine|economy-v2|items-v2|familieparty/v2"` → 0 Treffer außer Doku).
4. Routen: `/familieparty`, `/familieparty/brett`, `/spiele/familieparty/<code>`, `/spiele/familieparty/<code>/tv` liefern 200 oder eine gewollte Weiterleitung.
5. Eine komplette Partie mit 4 Personen von Lobby bis Siegerehrung, Screenshots je Phase.
6. `scripts/qa.mjs` Gesamtlauf ohne Verstoß; Bericht liegt unter `artifacts/qa/`.

**Abhängigkeit:** Paket 11.

**Größe:** M (ca. 2–3 Personentage).

---

## Gesamtabnahme

Nach Paket 12 gilt der Bauplan als umgesetzt, wenn alle folgenden Punkte in einem Lauf belegt sind:

| Prüfung | Schwelle | Werkzeug |
| --- | --- | --- |
| Testsuite | grün, 0 Fehler | `npx vitest run` |
| Typen und Build | 0 | `npx tsc --noEmit`, `npm run build` |
| TV-Lesbarkeit | 0 Verstöße gegen 28/16 px | `scripts/qa.mjs` |
| Handy-Ziele | 0 Verstöße gegen 44 px | `scripts/qa.mjs` |
| fps im Zug | ≥ 50 bei 1280 und 1920 | `scripts/qa.mjs` |
| Dreiecke | ≤ 140k TV, ≤ 80k Handy | `scripts/qa.mjs` |
| 3-Sekunden-Lesetest | ≥ 4/5 richtig je Frage | Lesetest-Protokoll |
| Gleichstand | geteilter Sieg möglich | `finale.test.ts` |
| Handkarten geheim | TV-DOM ohne Namen vor Ausspielen | Playwright |
| WebGL aus | Runde spielbar, 2D sichtbar | `qa.mjs --ohne-webgl` |
| Kein toter Kern | 0 Importe auf v2 | `rg` |

## Nicht in dieser Roadmap

- Neue Minispiele. Die 30 Karten sind fertig (`docs/familieparty/FAMILIEPARTY-PLAN.md:256`).
- Online-Multiplayer, Konten, Ranglisten über Abende hinweg.
- Deploy oder Produktionsdaten.
- Neue 3D-Assets. Der vorhandene Bestand reicht; fehlende Requisiten bleiben weg.
- Freie Kameraführung.
