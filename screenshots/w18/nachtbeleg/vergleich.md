# Nachtmodus-Beleg W18

Erstellt: 2027-01-02T04:19:52.542Z

| Lauf | Uhr Berlin | Ergebnis | Dauer | VM-Last vorher → nachher |
|---|---|---|---|---|
| Tag | 12:00 Berlin (2027-01-02T11:00:00.000Z) | 37/37 grün, 0 rot, Exit 0 | 123.83 s | 7.92 9.10 11.16 → 15.06 12.00 11.99 |
| Nacht | 23:00 Berlin (2027-01-02T22:00:00.000Z) | 37/37 grün, 0 rot, Exit 0 | 131.82 s | 15.06 12.00 11.99 → 15.96 13.55 12.57 |

Ergebnisstatus gleich: ja
Ergebnis-JSONs: 0 von 7 nach Normalisierung gleich, 7 mit Detailabweichung.
Screenshots: 90 gemeinsame Paare, davon 85 bei 23:00 messbar dunkler.

## Feste Schwellen (W18 P3)

- Detaildateien: 6 / max 10
- Detailfelder gesamt: 911 / max 1500
- Detailfelder je Datei: 792 / max 1200
- Prüfaussagen-Abweichungen: 0 / max 0
- Screenshot-Paare: 90 / min 3; dunkler: 85 / min 3

## Screenshot-Paare mit Nachtwirkung (Auswahl)

| Datei | Tag-Mittel | Nacht-Mittel | Verhältnis Nacht/Tag | Pixelabweichung |
|---|---|---|---|---|
| screenshots/w10/w10-p1-familieparty-test_dialog-familieparty-ergebnis-1280x720.png | 28.36 | 25.26 | 0.8907 | 50.21 % |
| screenshots/w8/p4-nullstundehand-390x844.png | 33.61 | 24.22 | 0.7207 | 46.11 % |
| screenshots/w9/w9-p3-nullstundehand-390x844.png | 33.61 | 24.22 | 0.7207 | 46.11 % |
| screenshots/w10/w10-p1-familieparty-test_dialog-familieparty-minigame-turm-1280x720.png | 59.83 | 44.06 | 0.7365 | 39.06 % |
| screenshots/w12/w12-p5-update-banner-update-banner-mehr-en-390x844.png | 30.55 | 25.05 | 0.8201 | 37.15 % |
| screenshots/w8/p4-bonfoto-390x844.png | 16.44 | 13.25 | 0.8059 | 28.84 % |
| screenshots/w9/w9-p3-bonfoto-390x844.png | 16.44 | 13.25 | 0.8059 | 28.84 % |
| screenshots/w9/w9-p1-tv-uebersicht-1280x720.png | 28.03 | 25.19 | 0.8986 | 26.14 % |

## JSON-Detailabweichungen (keine Prüfaussage)

- screenshots/w10/w10-p1-ergebnis.json: seitenzeiten.statistik.median, seitenzeiten.statistik.mittel, seitenzeiten.statistik.p90, seitenzeiten.statistik.summe, seitenzeiten.summeKategorien.nav, seitenzeiten.summeKategorien.screenshot, seitenzeiten.summeKategorien.spezial, seitenzeiten.summeKategorien.text, seitenzeiten.summeKategorien.warten, seitenzeiten.top20[0].gesamt, seitenzeiten.top20[0].route, seitenzeiten.top20[1].gesamt
- screenshots/w10/w10-p1-seitenzeiten.json: seiten[0].gesamt, seiten[0].nav, seiten[0].route, seiten[0].screenshot, seiten[0].spezial, seiten[0].text, seiten[0].warten, seiten[1].gesamt, seiten[1].nav, seiten[1].route, seiten[1].screenshot, seiten[1].text
- screenshots/w6/tv-audit.json: routes[2].data.textCount, routes[2].ring.label, routes[3].data.textCount, routes[4].data.textCount, routes[6].data.textCount, routes[12].data.focusStart.label, routes[12].data.focusStart.tag, routes[12].data.textCount, routes[12].ring.cls, routes[12].ring.label, routes[12].ring.tag, routes[13].data.textCount
- screenshots/w7/p3-ergebnis.json: results[3].detail, results[12].detail
- screenshots/w8/p4-ergebnis.json: results[16].text
- screenshots/wellen/startzeiten.json: eintraege.w13-p2.normiertMs, eintraege.w5-p1.normiertMs, eintraege.w5-p10.normiertMs, eintraege.w5-p11.normiertMs, eintraege.w5-p12.normiertMs, eintraege.w5-p13.normiertMs, eintraege.w5-p2.normiertMs, eintraege.w5-p3.normiertMs, eintraege.w5-p4.normiertMs, eintraege.w5-p5.normiertMs, eintraege.w5-p6.normiertMs, eintraege.w5-p7.normiertMs
- screenshots/wellen/uebersicht.json: kosten.browserMs, kosten.browserStartMs, kosten.jeSkript[0].browserS, kosten.jeSkript[0].kontextS, kosten.jeSkript[0].kontexte, kosten.jeSkript[0].screenshotS, kosten.jeSkript[0].screenshots, kosten.jeSkript[0].script, kosten.jeSkript[1].browserS, kosten.jeSkript[1].kontextS, kosten.jeSkript[1].kontexte, kosten.jeSkript[1].script

Gesamt: grün
