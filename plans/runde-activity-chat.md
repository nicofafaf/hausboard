# Runde: Beobachtungen aus dem Activity-Chat (2026-12-29)

Zwei Beobachtungen aus dem Activity-Chat, beide mit Prüfungen in
`scripts/runde-ruhe2-check.mjs` und Screenshots unter `screenshots/runde-ruhe2/`.

## 1. Beitritts-/Koppelseite bleibt bei 1280×720 lesbar

Ursache: Die Koppelseite `/fernbedienung` ist ohne Anmeldung in den Shell-Rahmen
mit HausBoard-Kopf gesetzt. Im Fehlerzustand (falscher Code, abgelaufen, Netz weg)
kamen Fehlermeldung und bis zu drei Knöpfe darunter; die Seite wurde 845 px hoch
und der „Verbinden“-Knopf wurde bei 720 px abgeschnitten. Der Beitrittshinweis in
der Activity-TV-Lobby brach `…/verbinden` mitten im Wort, weil der Bindestrich-
freie Host mit Port zu lang für die Karte war.

- `/fernbedienung`: Im Fehlerzustand löst genau eine Aktionsgruppe den Weg heraus
  (bei Netz weg: „Nochmal versuchen“ und „Code neu eingeben“ nebeneinander am TV);
  der große „Verbinden“-Knopf kehrt zurück, sobald das Feld leer ist. Auf der
  Route `body.r-tvr` rücken Kopf und Fußabstand enger (Kopf-Link bleibt 56 px).
- Activity-Lobby: „Am Handy:“ steht oben, die Adresse darunter als eigener Block;
  `verbinden` ist `white-space: nowrap` mit `wbr` vor dem Pfad. Gebrochen wird
  höchstens vor `verbinden`, nie im Wort.

Messwerte vorher → nachher (Koppelseite, unangemeldet):

| Zustand | Größe | vorher | nachher |
| --- | --- | --- | --- |
| Code unvollständig | 1280×720 | docH 845 (Knopf abgeschnitten) | docH 720, Knopf endet bei 620 |
| Netz weg | 1280×720 | docH 845 + 3 Knöpfe | docH 720, 2 Knöpfe nebeneinander, Ende 657 |
| Netz weg | 390×844 | docH 860 | docH 844, Link endet bei 764 |
| Activity-Lobby-Hinweis | 1280×720 | `…/verbinde` + `n` | Host-Zeile + `verbinden` ganz (123 px, 1 Zeile) |

## 2. Spiele-Hub am Handy: Nachbarkarte bewusst angeschnitten

Vorher: Karte 211 px breit, Nachbarkarte hart am rechten Rand abgeschnitten,
Fokusring klebte links (8 px). Nachher (gilt für alle Bühnenreihen ≤ 899 px):

- Karte `min(calc(100vw - 114px), 320px)` → 276 px bei 390; Abstand 20 px.
- Links 42 px Rand, rechts 72 px Scroll-Padding; `scroll-snap-type: x mandatory`
  und `scroll-padding-left: 42px` rasten jede Karte auf dieselbe linke Kante ein.
- Randverlauf als Pseudo-Elemente der Reihe: rechts 28 px, links 24 px, ohne
  Klickwirkung. Die vorige Karte verschwindet nach dem Wischen hinter dem linken
  Verlauf; die aktive Karte samt 3-px-Ring bleibt im sicheren Rand (≥ 16 px).
- Nach dem Wischen (140 ms Ruhe) wird die Karte an der Snap-Kante aktiv; der
  Fokusring bleibt damit auf der sichtbaren Karte. Pfeiltasten springen am Handy
  direkt auf die Snap-Kante (`inline: "start"`).
- Kartenname am Handy 20 px; die Skala 1,08 bleibt unverändert. TV unverändert.

Messwerte 390×844 vorher → nachher: Karte 211 → 276 px; Nachbar ab 241 (harter
Schnitt) → ab 338 (52 px Anschnitt, davon 28 px Verlauf); Fokusring links
8 px → 28 px (Rahmen links 31 px); Doc 390×844 in beiden Fällen. Nach Wischen
(Aktivkarte 2) und an der letzten Karte: Snap bei 296/1184 px, Kartenhöhen und
Seitenhöhe unverändert.

## Prüfung

`node scripts/runde-ruhe2-check.mjs`: 40 Prüfungen (13 neu für diese Runde),
Screenshots `fernbedienung-code-fehler-*`, `fernbedienung-netz-weg-*`,
`activity-beitritt-*`, `verbinden-*`, `spiele-hub-*` bei 390×844, 1280×720,
1920×1080. Dazu `npx tsc --noEmit`, `npm run build`, `npx vitest run lib/tv`,
`npm run check:tv`.
