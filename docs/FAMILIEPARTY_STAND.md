# FamilieParty – Stand und Prüfstand

Stand: 8. Dezember 2026

## Umstellung auf den Weg-Graphen (A–D)

| Teil | Inhalt | Commit |
| --- | --- | --- |
| A | Knoten-IDs und Übersetzung zwischen Brettindex und Graph (`board-position.ts`), `CITY_FIELDS` aus dem Graphen | `af9d133` |
| B | Bewegung über `boardAdvance`, Gabelungsstopp, Abkürzungskosten, Taler-Verdopplung in den letzten fünf Runden | `f97f60b` |
| C | Phase `gabelung`, serverseitige Wegwahl, Public-State und 12 Junction-Tests | `0077c30` |
| D | Graphbrett mit SVG-Kanten, Feld-für-Feld-Animation, Kamera, Gabelung an Pad und TV, Tastaturbedienung | `303c3d9` |

Alle vier Commits liegen auf `origin/main`. `logic.ts` wurde für den Prüflauf nicht umgebaut.

## Automatischer Komplettlauf

`lib/games/familieparty/full-run.test.ts` spielt eine vollständige Partie ohne Browser:
zwei Personen, 15 Minuten, fünf Runden, feste Würfelfolge, Minispiele über ihre
Deadlines, eine manuelle Finale-Eingabe und der Rest automatisch.

Der Test prüft:

- alle fünf Runden bis `phase === "ergebnis"` und `finale.status === "ergebnis"`;
- alle fünf Viertel auf den tatsächlich gelaufenen Pfaden
  (`boeckingen`, `heilbronn`, `horkheim`, `neckarsulm-mitte`, `neckarsulm-sued`);
- mindestens zwei Gabelungsentscheidungen;
- ein Nachtfeld;
- eine Taler-Verdopplung mit +6 statt +3 (in einer Fünf-Runden-Partie zählt jede Runde zur Schlussphase);
- einen Shop-Kauf (Fahrkarte, danach im Gepäck);
- mindestens drei Glücksrunden;
- einen manuellen Finaltreffer, zwei Ergebniszeilen und mindestens eine Gewinner-ID;
- beide Figuren auf `local-schleuse-horkheim`.

Aufruf:

```bash
npx vitest run lib/games/familieparty/full-run.test.ts --reporter=verbose
```

Ergebnis: grün.

## Browserlauf

Gespielt wurde ein Raum mit zwei Personen (15 Minuten, 5 Runden) auf der
Preview, Pad-Ansicht bei 390 px. Der Lauf wurde nach einem Runner-Neustart
wiederholt; der zweite Lauf enthält den Shop-Kauf.

Belegt:

- fünf Runden bis zur Siegerehrung, inklusive Finale an der Schleuse;
- Shop in Runde 1 betreten und Fahrkarte für 5 Taler gekauft
  (`lastShop: { itemId: "fahrkarte", round: 1 }`, Gepäck `1/3`);
- Gabelungen im Browser bedient (Stadtpark und Bukowski, jeweils Hauptweg);
- Nachtfeld: im ersten Browserlauf wartete in Runde 5 „Nacht am Neckar“;
- fünf Glücksrunden im Album, davon vier verschiedene Spiele
  (Blind-Stopp fein, Merkfolge, Schleusen-Wärter, Schätzen nah dran, Schätzen);
- Finale mit einem manuellen Treffer, Siegerehrung mit Platz 1/2 und „Nochmal“.

Screenshots (außerhalb des Repositories in `artifacts/`):

- `fp-browser-round-2.png` bis `fp-browser-round-5.png` – Rundenstände des ersten Laufs;
- `fp-browser-finale.png` und `fp-browser-result.png` – Siegerehrung des ersten Laufs;
- `fp-browser-shop.png` – Shop-Kauf;
- `fp-browser-run2-round2.png` bis `fp-browser-run2-round5.png` – Rundenstände des Laufs mit Shop;
- `fp-browser-run2-finale.png` – Finale des zweiten Laufs;
- `fp-browser-run2-result.png` – Siegerehrung des zweiten Laufs;
- `fp-junction-pad2.png`, `fp-junction-320b.png`, `fp-junction-tv2.png` – Gabelung auf Pad, 320 px und TV.

## Gefundene Fehler

Im Spiel selbst trat kein Regel- oder Bewegungsfehler auf. Die Anpassungen
betrafen ausschließlich den neuen Test: falscher Zugriff auf das Finalergebnis,
veraltetes `lastField` während einer Gabelung und eine Würfelfolge, die die
Gabelung zwar traf, aber das Nachtfeld verfehlte. Der Test ist als
Regressionsschutz eingecheckt.

## Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 875 Tests in 90 Dateien grün |
| `npm run build` | 0 |

## Nicht geprüft

- Kein Deploy, keine Änderung an Assets, `catalog.ts` oder `deck.ts`.
- Der Browserlauf wurde auf dem Pad bei 390 px gefahren; das Brett selbst wurde
  separat auf Pad, 320 px und TV geprüft, nicht in jeder Runde des Komplettlaufs.
- Die In-Memory-Räume überleben keinen Runner-Neustart. Der zweite Lauf musste
  deshalb neu gestartet werden; die Screenshots und der Node-Test bleiben die
  belastbaren Belege.
- Kein vollständiger Durchlauf auf einem echten Zweitgerät; die zweite Person
  wurde über eine bestehende Sitzung im selben Browser ausgeführt.
