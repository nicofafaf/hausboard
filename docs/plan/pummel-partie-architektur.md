# FamilieParty nach Pummel-Party-Bauplan — Ist-Stand, Soll und Lücken

Stand: 10. Dezember 2026 · Basis: `main` @ `674b194` („Brett-Runde 2: Spline-Rundkurs, Fluss, Brücken und Kulisse in 3D“)

## 0. Grundlage und fehlende Vorgaben

- `AGENTS.md` liegt seit Commit `caf4742` („AGENTS.md: ECC-Arbeitsregeln und Abnahmekriterien fuer alle Runden“) auf `main`; der Merge `8dc5f7c` hat ihn in den Stand gebracht. Diese Analyse startete auf `674b194`, also vor der Datei. Die Regeln sind nachgelesen und gelten für die Roadmap: Test zuerst, Messung statt Behauptung, `tsc`/Tests/Build vor dem Push, Screenshots bei 1280, 1920 und 390, TV-Text ≥ 28 px, Ziele ≥ 44 px, Server autoritativ.
- `plans/` gibt es weiterhin nicht. `AGENTS.md` nennt `plans/` als Ablage für Gelerntes; die vorhandene Planung liegt unter `docs/familieparty/FAMILIEPARTY-PLAN.md`, `docs/FAMILIEPARTY_STAND.md` und `docs/masterplan.md`.
- Der Bauplan (sechs Säulen, sieben Prinzipien, Leitplanken) kommt aus dem Auftrag, nicht aus dem Repo. Wo Repo-Doku und Auftrag sich widersprechen, steht das hier ausdrücklich.

## 1. Was heute wirklich läuft

Es gibt **zwei** Brettkerne:

| Kern | Dateien | Erreichbar? | Rolle |
| --- | --- | --- | --- |
| Raum-Kern | `lib/familieparty/logic.ts`, `lib/games/engine.ts`, `lib/gameActions.ts` | ja, über `/spiele/familieparty/[code]` und `/tv` | die gespielte Partie |
| Lokaler v2-Kern | `lib/familieparty/board-engine.ts`, `game-v2.ts`, `economy-v2.ts`, `items-v2.ts`, `components/familieparty/v2/*` | nein | stillgelegt |

Beleg für die Stilllegung: `app/familieparty/brett/page.tsx:8-15` leitet auf `/familieparty` um und sagt im Kommentar „Das lokale Brett (`game-v2`) ist stillgelegt“. Der Masterplan behauptet trotzdem „Eine Spiel-Engine“ (`docs/masterplan.md:47-50`). Das ist heute falsch: beide Kerne liegen im Repo, und beide haben eigene Tests.

Das 3D-Brett ist dagegen **live**: `FamiliePartyTv.tsx:23` importiert `BrettLive`, `FamiliePartyTv.tsx:1096` rendert es; `BrettLive.tsx:36-37` wählt fest das TV-Budget. Die 3D-Ansicht ist also nicht optional, obwohl `brettViewFrom` einen 2D-Standard behauptet (`brett-budget.ts:113-121`) — diese Funktion wird nur im Test benutzt (siehe Abschnitt 9).

Die 30 Karten sind **Minispielkarten**, keine Handkarten: `cards.ts:1-7` sagt „reine Anzeige-Daten: Das Spiel entscheidet nichts über sie“. `design.ts:47-49` legt das Kartenformat auf 750×1000; die SVG-Datei beginnt mit `viewBox="0 0 750 1000"` (z. B. `public/assets/familieparty/cards/schluessel-museum.svg:1`). 128×128 gibt es für Karten nicht.

## 2. Säule 1 — Zug-Zustandsautomat mit Takt

### Soll

Ein serverseitiger Zugautomat mit klaren Zuständen: Zug-Start und Fokus → Handkarten-Phase (optional eine Karte) → Würfelwurf mit höchstens 1,2 s Spannung → Lauf mit 0,22 s je Feld und mitfahrender Kamera → sichtbare und hörbare Feldauslösung (2–3 s) → nach der vollen Runde Minispiel oder Duell plus Rang-Update. Jeder Zustand hat einen Timeout; der Modus „Flott“ hat Skip-Regeln.

### Ist

| Punkt | Ist | Beleg |
| --- | --- | --- |
| Zustände | `lobby`, `wurf`, `feld`, `gabelung`, `finale`, `ergebnis` | `lib/games/types.ts:169-193` |
| Server liefert den Zug fertig | Wurf, Weg und Feldwirkung kommen in **einem** Zustand | `lib/familieparty/zug-sequenz.ts:1-6` |
| Animation | reine Nachstellung im TV, kein Server-Takt | `components/familieparty/useZugLauf.ts:33-130` |
| Würfel | 800 ms | `zug-sequenz.ts:9` |
| Schritt | 180 ms | `zug-sequenz.ts:11` |
| Feldwirkung | 900 ms, danach ist die Sequenz zu Ende | `zug-sequenz.ts:15` |
| Gesamtdauer | hart auf 2000–3000 ms begrenzt | `zug-sequenz.ts:16-17`, `:68` |
| Handkarten-Phase | fehlt | kein Zustand in `types.ts:169-193` |
| Skip | Klick/Taste auf dem Zugband bricht die Animation ab | `ZugSequenz.tsx:56-66`, `useZugLauf.ts:128-136` |
| „Flott“ | fehlt im ganzen Repo | `rg -i "flott"` → 0 Treffer |
| Feld-Timeout | fehlt: `phase = "feld"` wartet auf Bestätigung, ohne `nextAt` | `logic.ts:606-620`; `advanceFamilieParty` behandelt nur Duell, Minispiel, Zoll, Finale: `logic.ts:2019-2026` |
| Andere Timeouts | Zoll 20 s (automatisch offen), Minispiel 10 s + 5 s Ergebnis, Duell 5 s, Finale 4 s je Versuch | `logic.ts:84-107`, `:2029-2032` |

Der Kern des Problems: Der Server ist nach dem Wurf schon fertig. Der TV spielt danach eine eigene Uhr. Der nächste Spieler kann würfeln, während der TV noch läuft; `lastMove` wechselt und die laufende Sequenz wird ersetzt. Ein 2–3-s-Feldbeat ist damit nicht garantiert.

### Lücken

1. Kein Server-Takt: Die Animation ist nicht autoritativ (`logic.ts:735-753` gibt den Zug sofort weiter).
2. Kein 220-ms-Schritt und kein 2–3-s-Feldbeat (`zug-sequenz.ts:11-17`).
3. Keine Handkarten-Phase vor dem Wurf.
4. Kein Timeout und kein Auto-Weiter im Zustand `feld`.
5. Kein Modus „Flott“, keine Skip-Regel für Moderatoren.

## 3. Säule 2 — Brett-Topologie und 3-Sekunden-Lesetest

### Soll

Eine klare Hauptroute über die fünf Viertel, eine eindeutige Laufrichtung, ein Start-Tor, zwei echte Risiko-Abzweigungen (Neckarsteg und Wartberg mit Zoll oder Folge), die Schleuse Horkheim als Finale. Höchster Kontrast für Weg (#c9a227), Felder und Figuren; Landschaft, Fluss und Wahrzeichen ruhiger und dunkler.

### Ist

| Punkt | Ist | Beleg |
| --- | --- | --- |
| Felder | 20 Knoten, Index 0–19 | `board-graph.ts:104-260` |
| Viertel | 5: Neckarsulm Mitte, Neckarsulm Süd, Heilbronn, Böckingen, Horkheim | `board-graph.ts:23-29` |
| Start | `local-marktplatz`, Index 0 | `board-graph.ts:106-113` |
| Finale | `local-schleuse-horkheim`, Index 19, ohne ausgehende Kante | `board-graph.ts:252-260`; Test: `board-graph.test.ts:204-211` |
| Gabelungen | genau zwei: Stadtpark (4→5 oder 4→9) und Bukowski (15→16 oder 15→18) | `board-graph.ts:127-135`, `:217-225`, `:263-292` |
| Abkürzungspreis | **0 Taler**, Konstante ebenfalls 0 | `board-graph.ts:91`, `:269`, `:287` |
| „Neckarsteg“ | Name der Stadtpark-Abkürzung und Name des Zollfelds 9 | `board-graph.ts:172`, `:270` |
| „Wartberg“ | nur Gelände, Wegweiser und Screenshot; **kein Knoten, keine Gabelung** | `brett-layout.ts:286`; `brett-assets.ts:263`; `board-graph.ts:104-260` |
| 3D-Weg | Messing `#c9a227` | `BrettScene.tsx:81`, `:201` |
| 2D-Weg | Start/Zoll in `#c9a227`, andere Feldarten mit eigenen Farben | `board.ts:172-184` |
| Feldtexte am TV | 12–18 px, Feldart 8–11 px | `app/familieparty.css:858-871` |
| Zweite Viertel-Liste | `FP_QUARTERS` nennt „Neckar & Schleuse“, „Bildung“, Feldnummern 1–20 anders als der Graph | `design.ts:482-490` gegen `board-graph.ts:23-29` |

Die Laufrichtung ist im 3D-Kurs eine **geschlossene Spline-Runde** (`brett-kurs.ts:1-12`, `:47-70`, `kursBahn`). Das ist optisch eine Runde, logisch aber eine Linie mit Endknoten. Ohne Start-Tor und ohne Pfeile ist die Richtung am Standbild nicht eindeutig.

### Lücken

1. Die zwei Gabelungen liegen an Stadtpark und Bukowski, nicht an Neckarsteg und Wartberg (Auftrag).
2. Beide Abkürzungen kosten 0 Taler; das Risiko ist nur der entgangene Feldertrag. Das ist keine echte Zoll- oder Folge-Entscheidung.
3. Der Wartberg ist Kulisse, keine Abzweigung.
4. Es gibt keinen 3-Sekunden-Lesetest, keine Messung der Richtungserkennung und keinen Kontrasttest Weg/Feld.
5. Zwei widersprüchliche Viertel-Definitionen (`board-graph.ts:23-29` gegen `design.ts:482-490`).

## 4. Säule 3 — Feld-Ökonomie ohne tote Felder

### Soll

Jedes der 20 Felder ändert sofort sichtbar etwas: Taler, Handkarte, Duell, Ereignis, Weindorf-Shop, Zoll oder Schlüsselprüfung an der Schleuse. Mit Klang, ohne Textwand.

### Ist — Wirkung je Feld in der gespielten Partie

| Feld | Effekt | Was passiert | Beleg |
| --- | --- | --- | --- |
| 0 Start | `start` | **nichts** | `logic.ts:459-565` hat keinen `start`-Zweig |
| 1 Museum | `schluessel` (Haus) | +1 Hausschlüssel | `logic.ts:500-503` |
| 2 Audi-Forum | `taler` | +3, in den letzten 5 Runden ×2, +2 Aufholen wenn hinten | `logic.ts:474-477` |
| 3 Weindorf | `shop` | +1 Taler „Wechselgeld“; Shop ist ohnehin immer offen | `logic.ts:542-544`; `:1212-1240` |
| 4 Stadtpark | `gabelung` | Wechsel in `phase = "gabelung"`, kein Feldertrag | `logic.ts:565-589` |
| 5 Ballei | `shop` | wie Feld 3 | `logic.ts:542-544` |
| 6 Duell am Neckar | `duell` → `kind: encounter` | **kein Duell**, sondern 2 Taler „Begegnung“ | `board.ts:55-57`; `logic.ts:509-515` |
| 7 Laube | `nacht` | −3 Taler | `logic.ts:492-494` |
| 8 Ereignis am Neckar | `ereignis` | Ereigniskarte + evtl. Sofortwirkung, startet eine Glücksrunde | `logic.ts:516-541` |
| 9 Scheuerberg | `zoll` | Zollentscheidung für alle, 20 s Fenster | `logic.ts:478-491` |
| 10 Scala | `shop` | wie Feld 3 | `logic.ts:542-544` |
| 11 Nacht am Neckar | `nacht` | −3 Taler | `logic.ts:492-494` |
| 12 Ereignis vor Böckingen | `ereignis` | wie Feld 8 | `logic.ts:516-541` |
| 13 Taler-Runde | `taler` | +3/+6/+2 | `logic.ts:474-477` |
| 14 Goldener Schlüsselfund | `schluessel` (golden) | +1 goldener Schlüssel | `logic.ts:500-503` |
| 15 Bukowski | `gabelung` + Nacht | Wechsel in `phase = "gabelung"`; Nachtstrafe greift hier nicht | `logic.ts:565-589`; `board-graph.ts:217-225` |
| 16 Rostiger Schlüsselfund | `schluessel` (rostig) | +1 rostiger Schlüssel | `logic.ts:500-503` |
| 17 Duell vor Horkheim | `duell` → `encounter` | wie Feld 6: 2 Taler | `logic.ts:509-515` |
| 18 Taler-Runde an der Schleuse | `taler` | +3/+6/+2 | `logic.ts:474-477` |
| 19 Schleuse Horkheim | `finale` | einmalig +5 Taler pro Person | `logic.ts:504-508` |

Zwei Bezeichner sind vertauscht: Knoten 16 heißt `taler-runde-horkheim`, trägt aber „Rostiger Schlüsselfund am Steg“ mit Schlüsselwirkung; Knoten 18 heißt `schluesselfund-rostig`, trägt aber „Taler-Runde an der Schleuse“ mit Talerwirkung (`board-graph.ts:229-249`). Das ist kein Anzeigefehler, sondern eine echte ID-Verwechslung.

Der Shop hängt **nicht** am Shopfeld: `buyFamiliePartyItem` prüft Zug, offenes Overlay, Runde und Gepäck, aber nicht die Position (`logic.ts:1226-1240`). Man kann also auf jedem Feld kaufen.

Der Klangplan kennt 9 Arten und ordnet Feldarten zu (`klang.ts:11-24`, `:56-66`). Für `shop` und `gabelung` gibt es keinen eigenen Klang; `feldKlangArt` gibt `null` zurück (`klang.ts:60-66`).

### Lücken

1. Startfeld ohne Wirkung.
2. Zwei Gabelungsfelder ohne direkten Feldreiz.
3. Drei Shopfelder ohne exklusiven Shop; der Shop ist überall offen.
4. Zwei Duellfelder ohne Duell (nur 2 Taler Strafe).
5. Kein Klang für Shop und Gabelung.
6. Feldtexte werden als Fließtext gezeigt (`ZugSequenz.tsx:91-99`), nicht als knappe Inszenierung.

## 5. Säule 4 — Aktives Kartensystem

### Soll

Bis zu 3 Handkarten je Spieler auf dem Handy, aus den 30 Karten mit 128×128-SVGs. Vor dem Würfeln spielbar: Bewegung ändern, Taler stehlen oder schützen, Position tauschen, Zoll umgehen. Geheim bis zum Ausspielen, dann Inszenierung am TV.

### Ist

| Punkt | Ist | Beleg |
| --- | --- | --- |
| Handkarten | **keine**. Es gibt 9 feste Gegenstände | `items.ts:5-70` |
| Maximalzahl | 3 Gegenstände | `logic.ts:82`, `:1212-1240` |
| Kauf | fester Katalog, keine 3-Zufallskarten | `items.ts:1-8` |
| Nutzung | nur am eigenen Zug, vor dem Wurf oder auf dem Feld | `logic.ts:2094-2100` |
| Geheimhaltung Handy | eigenes Gepäck wird gescoped ausgeliefert | `engine.ts:1505-1507` |
| Geheimhaltung TV | **verletzt**: der TV bekommt alle Gepäcklisten und zeigt die Gegenstandsnamen in der Spielerleiste | `engine.ts:1506-1507`; `FamiliePartyTv.tsx:818-822` |
| Inszenierung nach Einsatz | `lastItemUse` wird an alle ausgeliefert | `engine.ts:1606-1607` |
| Stehlen/Tauschen | nur im stillgelegten v2-Kern (`diebeshandschuh`, `tausch`, `weiche`) | `economy-v2.ts:119-151` |
| Kartenbilder | 750×1000, für Minispielkarten | `design.ts:47-49`, `cards.ts:1-7` |
| „Kartenhand“-Komponente | rein darstellend, ohne Regel und ohne Zustand; wird für die Minispielwahl genutzt | `FamiliePartyHand.tsx:1-5`; `FamiliePartyTv.tsx:488-496` |

Damit ist Säule 4 heute **nicht vorhanden**. Was existiert, ist ein Shop mit 9 Gegenständen. Die geforderten Wirkungen (Taler stehlen, schützen, Position tauschen, Zoll umgehen) liegen nur im toten v2-Kern. Der TV verrät außerdem alle Gepäckstücke, bevor jemand sie spielt.

### Offene Entscheidung

Der Auftrag sagt „unsere 128×128-SVGs aus den 30 Karten“. Die 30 Karten sind aber Minispiele (`cards.ts:1-7`). Eine Minispielkarte als Handaktion wäre eine zweite Bedeutung derselben Karte. Die Roadmap trennt deshalb **30 Minispielkarten** und **12 Aktionskarten** im gleichen Stil, mit 128×128-SVGs aus dem vorhandenen Generator (`scripts/familieparty-assets.mjs:1-10`). Diese Abweichung muss Nico bestätigen; sie ist im Roadmap-Paket 4 als Entscheidung markiert.

## 6. Säule 5 — Comeback und Endspannung

### Soll

Rangfolge Schlüssel → Taler → Brettposition; Gleichstand bleibt Gleichstand. Wendepunkte durch Duelle, Karten, Abkürzungsrisiko, dazu 2–3 Auszeichnungen am Ende (meiste Taler, meiste Ereignisse, mutigster Abkürzer).

### Ist

| Punkt | Ist | Beleg |
| --- | --- | --- |
| Laufende Rangfolge | **Schlüssel → Brettposition → Taler** | `logic.ts:262-269` |
| Gleichstand laufend | bleibt Gleichstand, `leaderIds` kann mehrere enthalten | `logic.ts:277-292` |
| Endrangliste | Schlüssel + Finaltreffer → bester Finalabstand → Taler → Minispielsiege → Duellsiege → **Name** | `logic.ts:1118-1172` |
| Sieger | genau eine Person, auch bei Gleichstand | `logic.ts:1169-1172` |
| Aufholen Taler | +2 auf Talerfeldern, wenn man hinten liegt | `logic.ts:101`, `:474-477` |
| Aufholen Wurf | einmal pro Partie Gratiswurf für den eindeutig Letzten | `logic.ts:754-786` |
| Aufholen Karten | bessere Ereigniskarten: **nein** | `ereignis-karten.ts` ist ein fester Stapel |
| Aufholen Shop | Rabatt: **nein** | `items.ts:9-70` feste Preise |
| Schlussbonus | **nein**; Schleusenbonus +5 gilt für alle einmal | `logic.ts:504-508` |
| Auszeichnungen | **keine** | `rg -i "auszeichnung|medaille|mutig"` → nur ein Treffer in `lib/spielewelt/audit.test.ts:161` |
| Ereigniszähler | fehlt im Raumzustand | `lib/games/types.ts:515-579` |
| Abkürzungszähler | fehlt im Raumzustand | `lib/games/types.ts:515-579` |
| Abkürzungsrisiko | 0 Taler Preis | `board-graph.ts:91` |
| Duell als Wendepunkt | Ja, aber als Tipp-Duell mit 1–10 Taler Einsatz, nicht als Best-of-3-Minispiel | `logic.ts:1916-1965` |

Die laufende Rangfolge widerspricht nicht nur dem Auftrag, sondern auch der eigene Planung: `docs/familieparty/FAMILIEPARTY-PLAN.md:21` sagt „meiste Schlüssel, dann meiste Taler, dann weiteste Position“. Der Code tauscht Taler und Position.

Die Endrangliste bricht Gleichstand immer: Nach Taler, Minispielen und Duellen entscheidet der Name alphabetisch (`logic.ts:1163`), und nur Platz 1 gewinnt (`logic.ts:1169-1172`). „Gleichstand bleibt Gleichstand“ gilt damit nur während der Partie, nicht am Ende.

### Lücken

1. Falsche Reihenfolge (Position vor Taler).
2. Kein geteilter Sieg am Ende.
3. Keine Auszeichnungen und keine Zähler dafür.
4. Kein Karten- und Shop-Vorteil für Hintenliegende.
5. Abkürzungen ohne Preis und ohne Folge; damit kein Risiko-Wendepunkt.

## 7. Säule 6 — Rollenverteilung TV und Handy

### Soll

TV ist Bühne: 3D-Welt, Kamera, Würfel, Effekte, kompakte Spielerleiste mit Name, Rang, Taler und Schlüsseln. Inhalt ≥ 28 px, Beschriftung ≥ 16 px, Debug nur mit `?debug=1`. Handy ist privates Cockpit (390×844, Ziele ≥ 44 px) und verrät nichts, bevor der TV es zeigt.

### Ist

| Punkt | Ist | Beleg |
| --- | --- | --- |
| TV-Bühne | 3D-Brett immer aktiv | `FamiliePartyTv.tsx:23`, `:1096` |
| Spielerleiste | Name 12–17 px, Schlüssel 10–14 px, Taler/Feld 9–12 px, Gepäck 8–11 px | `app/familieparty.css:989-995`, `:1008-1019`, `:1706-1709` |
| Inhaltsgröße 28 px | **verletzt**: viele Werte liegen bei 8–18 px | `app/familieparty.css:818`, `:852`, `:867`, `:914` |
| Beschriftung 16 px | **verletzt**: 8–14 px an vielen Stellen | `app/familieparty.css:852`, `:954`, `:1018` |
| Debug `?debug=1` | **fehlt** in FamilieParty; einen Debug-Schalter gibt es nur im Figuren-3D | `rg "debug"` → `components/avatar3d/*`; in `components/familieparty/` kein `?debug` |
| Handy-Größe | 390×844 ist QA-Viewport | `scripts/qa.mjs:33-37` |
| Handy-Ziele 44 px | weitgehend vorhanden für Formular-Knöpfe | `app/familieparty.css:1410`, `:1440` |
| Handy verrät nichts | Sperre während der Zugsequenz, nur ein Knopf | `FamiliePartyPad.tsx:130-170` |
| TV verrät Gepäck | **verletzt** | `FamiliePartyTv.tsx:818-822` |
| Zollentscheidung | an **beiden** Geräten: Handy der entscheidenden Person und TV | `FamiliePartyPad.tsx:1153-1176`; `FamiliePartyTv.tsx:1038-1080` |

Der QA-Lauf kennt die richtigen Schwellen: `TV_MIN_PX = 28`, `TV_MIN_LABEL = 16`, `TAP_MIN = 44` (`scripts/qa.mjs:48-53`). Er misst aber die **Raumseite** nicht: `PAGES` enthält nur `/familieparty`, nicht `/spiele/familieparty/<code>` (`scripts/qa.mjs:20-43`). Die Zugmessung läuft über die Entwicklungsroute `/dev/familieparty` (`scripts/qa.mjs:1258`, `:1448`).

### Lücken

1. TV-Typografie ist deutlich zu klein.
2. Keine kompakte Spielerleiste nach Vorgabe (Name, Rang, Taler, Schlüssel in dieser Reihenfolge und Größe).
3. Kein `?debug=1`-Schalter.
4. Der TV verrät das Gepäck aller Personen.
5. Zoll ist doppelt bedienbar (Handy und TV); die Rolle ist nicht getrennt. Das Handy der entscheidenden Person ist richtig, der TV-Knopf ist eine zweite Bühne für dieselbe Aktion.
6. Die Raumseite fehlt im QA-Standardlauf, damit auch die Abnahme.

## 8. Sieben Prinzipien — Abgleich

| Prinzip | Ist | Beleg |
| --- | --- | --- |
| 3-Sekunden-Lesetest | nicht gemessen; Feldtexte 8–18 px, Richtung ohne Tor/Pfeil | `app/familieparty.css:858-871`; `brett-kurs.ts:1-12` |
| Echte Wahl pro Zug | zwei Gabelungen, aber ohne Preis; Items vor dem Wurf | `board-graph.ts:91`; `logic.ts:2094-2100` |
| Gummiband | +2 Taler und ein Gratiswurf; keine Karten-/Shop-/Schlussvorteile | `logic.ts:474-477`, `:754-786` |
| Tempo ohne Wartezeiten | keine Feld- und Zug-Timeouts; Animation nicht serverseitig | `logic.ts:2019-2026` |
| Visuelle Hierarchie | Messingweg im 3D, aber kleine Feldtexte und zwei Viertel-Listen | `BrettScene.tsx:81`; `design.ts:482-490` |
| Ein Klang pro Kernaktion | 9 Klänge, aber kein Shop- und kein Gabelungsklang | `klang.ts:11-24`, `:60-66` |
| Asymmetrische Information | Handy gescoped, aber TV zeigt alle Gepäcke | `engine.ts:1506-1507`; `FamiliePartyTv.tsx:818-822` |

## 9. Technische Leitplanken — Abgleich

| Leitplanke | Ist | Beleg |
| --- | --- | --- |
| On-Demand-Rendering | ja, `frameloop="demand"`; Zeichnen nur bei Bewegung und 1,3 s Nachlauf | `BrettScene.tsx:974`; `:959-976` |
| 30–60 fps | QA-Fehler unter 50 fps bei 1280 und 1920 | `scripts/qa.mjs:58`, `:1440-1520` |
| Dreiecke TV < 140k | Budget steht auf **250k** | `brett-budget.ts:24-33`, besonders `:29` |
| Dreiecke Handy < 80k | Budget 80k, aber im TV-Pfad nicht genutzt (Handy rendert kein 3D-Brett) | `brett-budget.ts:35-44`, besonders `:38`; `BrettLive.tsx:36-37` |
| Anpassung bei Budgetbruch | Funktion vorhanden, im Live-Pfad **nicht verdrahtet** | `brett-budget.ts:95-107`; `BrettLive.tsx:36-37` |
| 2D-Silhouetten-Fallback | **fehlt** für WebGL-Ausfall; keine Fehlergrenze in `brett3d` | `rg "fallback|ErrorBoundary"` in `brett3d/*.tsx` → 0 |
| Server autoritativ | ja: reine Kernfunktionen, Aktionen über Server Actions | `logic.ts:735-753`; `lib/gameActions.ts:301` |
| Keine NC-Assets | nicht maschinell geprüft; Karten sind generiert, Fotos tragen Quelle/Lizenz | `scripts/familieparty-assets.mjs:1-10`; `docs/FAMILIEPARTY_STAND.md:428-429` |
| Keine KI-Bilder für die 30 Karten | ja, Generator aus `design.ts` | `scripts/familieparty-assets.mjs:1-10` |

Die Dreiecksmessung existiert (`BrettScene.tsx:857-861`), wird aber nicht ausgewertet: `BrettLive` übergibt kein `onStats` (`BrettLive.tsx:94-106`). Der Test prüft die alten 250k (`brett-budget.test.ts:13-15`).

## 10. Datenmodell (Ist)

### Gespielter Raum

`FamiliePartyRoom` in `lib/games/types.ts:515-579`:

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `positions` | `Record<string, string \| number>` | Knoten-ID, alte Spielstände dürfen Index enthalten |
| `keys` | `Record<string, {haus, golden, rostig}>` | Schlüssel je Person |
| `coins` | `Record<string, number>` | Taler |
| `turnIndex` | `number` | wer am Zug ist |
| `phase` | `GamePhase` | `wurf`, `feld`, `gabelung`, `finale`, `ergebnis` (`:169-193`) |
| `phaseAt`, `nextAt` | `number`, `number \| null` | Start und Deadline der Phase |
| `lastRoll`, `lastMove`, `lastField` | Objekte | was der TV nachspielt |
| `lastCard`, `eventDeckIndex` | Ereigniskarte, Index | fester Ereignisstapel |
| `skipTurns`, `lastSkip` | Map, Objekt | Aussetzen |
| `zoll` | `{spieler, offen, at, text}` | Zoll am Neckarsteg |
| `inventory`, `lastShopRound`, `lastShop`, `lastItemUse` | Gepäck und Shop | max. 3 Gegenstände |
| `junction`, `routeChoices` | Gabelung | Wahl und Restschritte |
| `encounter` | `{playerId, fieldId, amount}` | Begegnung = 2 Taler |
| `duel`, `lastDuel`, `duelRecord` | Duell | Tipp-Duell, 5 s |
| `minigame`, `minigameHistory`, `minigameRound`, `minigameAlbum` | Minispiel | Runde, Historie, Album |
| `finale` | Finale-Objekt | 2 Durchgänge, Fenster 900/550 ms, 4 s je Versuch |
| `leaderIds`, `winnerIds` | `string[]` | Gleichstand ist hier möglich |
| `tvPlayerId` | `string \| null` | Rennsteuerung am TV |

### Öffentliche Sicht

`publicRoom(..., audience, ...)` in `lib/games/engine.ts:1498-1625` projiziert je Gerät:

- `scoped = isTv || isSpectator ? null : viewerId` (`:1505`).
- `scopeMap` gibt am Handy nur den eigenen Eintrag zurück, am TV alle (`:1506-1507`).
- `lastItemUse` sieht der TV und die eigene Person (`:1606-1607`).
- `inventory` geht durch `scopeMap` (`:1604`) — am TV also vollständig. Das ist die Ursache der Gepäck-Verletzung.

### Karten und Gegenstände

- 30 Minispielkarten: `design.ts:115-430`, IDs und Wirkung; 750×1000.
- 9 Gegenstände: `items.ts:5-70`; Preise 5–15 Taler.
- Ereigniskarten: `ereignis-karten.ts`; fester Stapel, keine Gewichtung nach Rang.

### Stiller v2-Kern (nicht erreichbar)

`FamilyGameState` in `game-v2.ts:54-70` mit `stage`, `shop`, `offer`, `minigame`, `duel`. Dieser Kern hat Gabelungskosten und Handkarten-ähnliche Items, ist aber über keine Route erreichbar (`app/familieparty/brett/page.tsx:8-15`). Er darf nicht als Ist-Stand des Spiels gezählt werden.

## 11. Zustandsautomat der Zugschleife

### Ist (Server + TV-Nachstellung)

| Zustand | Auslöser | Übergang | Timeout | Skip |
| --- | --- | --- | --- | --- |
| `lobby` | Start durch Gastgeber | `wurf`, Person 1 | — | — |
| `wurf` | `rollFamilieParty` | sofort `feld`, `gabelung` oder Minispiel | **keiner** | — |
| `gabelung` | `chooseFamiliePartyJunction` | Restschritte laufen weiter → `feld` | **keiner** | — |
| `feld` | `resolveFamiliePartyField` | nächste Person, Rundenende, Minispiel oder Finale | **keiner** | — |
| `zoll` (in `feld`) | `decideFamiliePartyZoll` | `weiterNachFeld` | 20 s, dann Brücke offen | — |
| Minispiel | Auto-Start am Rundenende | `minispiel` → Ergebnis → `wurf` | 10 s Lauf + 5 s Ergebnis | — |
| Duell | `challengeFamiliePartyDuel` | 5 s Tippfenster → Auflösung | 5 s | — |
| `finale` | letzte Runde beendet | 2 Durchgänge je Person → `ergebnis` | 4 s je Versuch | Marke = 2. Versuch |
| `ergebnis` | Finale aufgelöst | Ende | — | — |
| TV-Zugband | `lastMove` + `lastRoll` | reine Anzeige, 0,8 s Wurf + 0,18 s/Feld + 0,5 s + 0,9 s | 2–3 s gesamt | Klick/Taste |

### Soll (verbindlich)

| Zustand | Auslöser | Übergang | Timeout | Skip |
| --- | --- | --- | --- | --- |
| `zugStart` | Server setzt nächste Person | Fokus auf Figur, 400 ms | 1 s | „Flott“: 0 ms |
| `handkarte` | Zugstart beendet | optional eine Karte → `wurf` | 8 s, dann ohne Karte | „Flott“: 1 s, dann ohne Karte |
| `wurf` | Karte gespielt oder Phase zu Ende | Würfel spannungsvoll, max. 1200 ms → `lauf` | 1,2 s hart | „Flott“: 300 ms |
| `lauf` | Würfel steht | 220 ms je Feld, Kamera folgt → `feldReiz` | `felder × 220 ms + 200 ms` | „Flott“: 80 ms je Feld |
| `feldReiz` | letztes Feld erreicht | Feldwirkung sichtbar und hörbar, 2000–3000 ms → `zugEnde` | 3 s hart | „Flott“: 500 ms |
| `zugEnde` | Feldreiz beendet | nächste Person oder Rundenende | 0 ms | — |
| `rundenEnde` | letzte Person fertig | Minispiel oder Duell, danach Rang-Update | 1 s | „Flott“: 0 ms |
| `gabelung` | Figur hält an | Wahl am Handy, dann Restlauf | 15 s, dann Hauptweg | „Flott“: 5 s |
| `zoll` | Feld 9 betreten | Entscheidung am Handy | 20 s, dann offen | „Flott“: 8 s, dann offen |
| `duell` | Duellfeld oder Karte | Best of 3, 8/2 Taler | 5 s je Runde | „Flott“: 2 s |
| `minispiel` | Rundenende | eine Runde, dann Rang-Update | 10 s + 5 s | „Flott“: Ergebnis 2 s |
| `finale` | letzte Runde | 2 Durchgänge, dann `ergebnis` | 4 s je Versuch | „Flott“: 2,5 s |
| `ergebnis` | Finale aufgelöst | Siegerehrung mit Auszeichnungen | — | — |

Der Server muss `zugStart` bis `zugEnde` halten: `rollFamilieParty` und `resolveFamiliePartyField` dürfen vor `nextAt` nicht weitergehen. Nur so ist der Beat sichtbar, und nur so kann „Flott“ ehrlich messen.

## 12. Offene Entscheidungen für Nico

1. **Handkarten:** 12 eigene Aktionskarten (Empfehlung) oder die 30 Minispielkarten doppelt belegen? Ohne Entscheidung bleibt Säule 4 blockiert.
2. **Gabelungen:** Neckarsteg und Wartberg als neue Knoten (Auftrag) oder die vorhandenen Stadtpark/Bukowski umbenennen und mit Preis versehen? Die zweite Variante ist deutlich kleiner.
3. **Viertel:** `BOARD_QUARTERS` (Graph) ist die Wahrheit; `FP_QUARTERS` (Design) muss gelöscht oder nachgezogen werden.
4. **Rangfolge:** Der Auftrag (Schlüssel → Taler → Position) bricht mit dem eigenen Plan (`FAMILIEPARTY-PLAN.md:13-14`). Der Auftrag gilt; die Plan-Datei wird nachgezogen.
5. **3D am TV:** Das 3D-Brett ist heute Pflicht. Soll es optional bleiben (2D-Standard) oder Pflicht mit Fallback werden? Diese Runde plant Pflicht plus Fallback.

## 13. Belegliste (Kurz)

- Zugtakt: `zug-sequenz.ts:9-17`, `:68`; `useZugLauf.ts:33-130`; `logic.ts:2019-2032`.
- Brett: `board-graph.ts:23-29`, `:91`, `:104-292`; `brett-kurs.ts:1-12`, `:47-70`; `BrettScene.tsx:81`, `:974`.
- Feldökonomie: `logic.ts:459-565`; `items.ts:1-70`; `klang.ts:56-66`.
- Karten: `cards.ts:1-7`; `design.ts:47-49`; `FamiliePartyHand.tsx:1-5`; `economy-v2.ts:119-151`.
- Rang und Ende: `logic.ts:262-269`, `:1118-1172`.
- Rollen: `FamiliePartyTv.tsx:786-855`, `:1038-1080`, `:1096`; `FamiliePartyPad.tsx:130-170`; `app/familieparty.css:989-1019`, `:1706-1709`; `scripts/qa.mjs:48-58`.
- Projektion: `engine.ts:1505-1507`, `:1604-1607`.
- Toter Kern: `app/familieparty/brett/page.tsx:8-15`; `game-v2.ts:54-70`.
