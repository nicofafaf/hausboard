# FamilieParty: Brett als Weg-Graph

Stand: 8. Dezember 2026 · Phase 1 umgesetzt, **keine UI, kein Deploy**.

Dieses Dokument beschreibt den freigegebenen Graphen. Der Gesamtplan steht in
[`FAMILIEPARTY-PLAN.md`](./FAMILIEPARTY-PLAN.md). Die Rundenlogik
(`lib/games/familieparty/logic.ts`) bleibt in dieser Phase unangetastet.

## 1. Entscheidung

Das Brett ist ein **gebauter Weg-Graph**, keine Sammlung von 20 Pins auf einer
echten Karte. Die echte Karte ist später die Bühne; die Felder sind Effekte.
Jedes Feld hat genau einen Anker:

- einen Ort aus `data/world/places.json` oder
- ein ausdrücklich benanntes Ereignis ohne Koordinate.

Die verworfene Idee „20 Pins auf der echten Karte" kommt nicht zurück.

## 2. Zahlen

| Größe | Wert |
|---|---:|
| Felder | 20 |
| Viertel | 5 × 4 |
| Ortsfelder | 11 |
| Ereignisfelder | 9 |
| Kanten | 21 |
| Gabelungen | 2 |
| Shortcut-Kosten | 2 Taler |
| Zielpositionen | 6 |
| Start | Feld 0, Marktplatz |
| Finale | Feld 19, Schleuse Horkheim |

Die Viertel sind Brettabschnitte, keine behaupteten Stadtteilgrenzen:
Neckarsulm Mitte (0–3), Neckarsulm Süd (4–7), Heilbronn (8–11),
Böckingen (12–15), Horkheim (16–19).

## 3. Felder

| # | Knoten | Viertel | Anker | Rolle |
|---:|---|---|---|---|
| 0 | `local-marktplatz` | Neckarsulm Mitte | Marktplatz | Start |
| 1 | `local-museum` | Neckarsulm Mitte | Museum | Schlüssel `haus` |
| 2 | `local-audi-forum` | Neckarsulm Mitte | Audi Forum | Taler |
| 3 | `local-weindorf` | Neckarsulm Mitte | Weindorf (pinlos) | Shop |
| 4 | `local-stadtpark` | Neckarsulm Süd | Stadtpark | **Gabelung A** |
| 5 | `local-ballei` | Neckarsulm Süd | Ballei | Taler |
| 6 | `duell-neckar` | Neckarsulm Süd | Ereignis | Duell |
| 7 | `local-laube` | Neckarsulm Süd | Laube | Nachtfeld, Zielposition |
| 8 | `ereignis-neckar` | Heilbronn | Ereignis | Ereignis |
| 9 | `local-scheuerberg` | Heilbronn | Scheuerberg | Taler |
| 10 | `local-scala` | Heilbronn | Scala-Kino | Shop, Zielposition |
| 11 | `nacht-neckar` | Heilbronn | Ereignis | Nachtfeld |
| 12 | `ereignis-boeckingen` | Böckingen | Ereignis | Ereignis |
| 13 | `taler-runde-weg` | Böckingen | Ereignis | Taler, Zielposition |
| 14 | `schluesselfund-golden` | Böckingen | Ereignis | Schlüssel `golden` |
| 15 | `local-bukowski` | Böckingen | Bukowski | **Gabelung B**, Nachtfeld |
| 16 | `taler-runde-horkheim` | Horkheim | Ereignis | Taler |
| 17 | `duell-horkheim` | Horkheim | Ereignis | Duell |
| 18 | `schluesselfund-rostig` | Horkheim | Ereignis | Schlüssel `rostig`, Zielposition |
| 19 | `local-schleuse-horkheim` | Horkheim | Schleuse Horkheim | Finale, Zielstart |

Verteilung: 5 Taler, 3 Schlüssel, 2 Shops, 2 Duelle, 2 Ereignisse, 2
Nachtfelder plus Bukowski als Nacht-Gabelung, 2 Gabelungen, Start, Finale.
Bukowski ist die einzige Gabelung mit Nacht-Modifier.

## 4. Kanten

Alle Kanten zeigen vorwärts. Es gibt keinen Rückweg und keinen Zyklus.

| von | nach | Art | Kosten |
|---|---|---|---:|
| 0 Marktplatz | 1 Museum | Weg | 0 |
| 1 Museum | 2 Audi Forum | Weg | 0 |
| 2 Audi Forum | 3 Weindorf | Weg | 0 |
| 3 Weindorf | 4 Stadtpark | Weg | 0 |
| 4 Stadtpark | 5 Ballei | Weg | 0 |
| 4 Stadtpark | 7 Laube | **Shortcut** | 2 |
| 5 Ballei | 6 Duell am Neckar | Weg | 0 |
| 6 Duell am Neckar | 7 Laube | Weg | 0 |
| 7 Laube | 8 Ereignis am Neckar | Weg | 0 |
| 8 Ereignis am Neckar | 9 Scheuerberg | Weg | 0 |
| 9 Scheuerberg | 10 Scala | Weg | 0 |
| 10 Scala | 11 Nacht am Neckar | Weg | 0 |
| 11 Nacht am Neckar | 12 Ereignis vor Böckingen | Weg | 0 |
| 12 Ereignis vor Böckingen | 13 Taler-Runde | Weg | 0 |
| 13 Taler-Runde | 14 Goldener Schlüsselfund | Weg | 0 |
| 14 Goldener Schlüsselfund | 15 Bukowski | Weg | 0 |
| 15 Bukowski | 16 Taler-Runde vor Horkheim | Weg | 0 |
| 15 Bukowski | 18 Rostiger Schlüsselfund | **Shortcut** | 2 |
| 16 Taler-Runde vor Horkheim | 17 Duell vor Horkheim | Weg | 0 |
| 17 Duell vor Horkheim | 18 Rostiger Schlüsselfund | Weg | 0 |
| 18 Rostiger Schlüsselfund | 19 Schleuse | Weg | 0 |

## 5. Gabelungen

### Stadtpark, Feld 4

- Hauptweg: 4 → 5 Ballei → 6 Duell → 7 Laube.
- Shortcut: 4 → 7 Laube, kostet 2 Taler.
- Wiedervereinigung: Feld 7.
- Shortcut spart das Talerfeld und das Duell, landet aber direkt auf dem
  Nachtfeld.

### Bukowski, Feld 15

- Hauptweg: 15 → 16 Taler → 17 Duell → 18 Rostiger Schlüssel.
- Shortcut: 15 → 18 Rostiger Schlüssel, kostet 2 Taler.
- Wiedervereinigung: Feld 18.
- Shortcut spart Taler und Duell, führt direkt zum Schlüssel.

`boardAdvance()` an einer Gabelung verlangt eine Zielwahl und wirft ohne sie.
Es gibt keinen automatischen Shortcut.

## 6. Wanderndes Ziel

Die Marke „Horkheim-Schleuse" startet auf Feld 19 und wandert:

```text
19 Schleuse
→ 1 Marktplatz
→ 7 Laube
→ 10 Scala
→ 13 Taler-Runde
→ 18 Rostiger Schlüsselfund
→ 19 Schleuse
```

- Sechs Positionen im Zyklus.
- Keine Position ist eine Gabelung.
- Nur exaktes Landen löst aus.
- Ein Treffer gibt einen Schlüssel, danach wandert die Marke.
- Die Schleuse bleibt Finalknoten, auch wenn die Marke woanders steht.

## 7. Was der Graph nicht tut

- Er ändert keine Rundenlogik.
- Er würfelt nicht.
- Er setzt keine UI.
- Er erfindet keine Koordinaten.
- Er macht aus Ereignisfeldern keine Orte.
- Er verbindet noch nicht `logic.ts`; das ist Phase 2.

## 8. Abnahme Phase 1

- `npx tsc --noEmit` → 0
- `npx vitest run lib/games/familieparty/board-graph.test.ts` → grün
- Gesamtsuite → grün
- 20 Felder, 5 × 4, 21 Kanten, zwei Gabelungen, drei Nachtfelder.
- Zielroute ohne Gabelung.
- Anker nur aus `places.json` oder benannten Ereignissen.

## 9. Nächster Schritt

Phase 2 verbindet den Graphen mit Bewegung und Regeln: Zug, Gabelung,
Zielmarke, Feldreihenfolge, letzte fünf Runden, Trosttaler und Finale.
