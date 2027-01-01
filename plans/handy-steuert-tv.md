# Handy steuert, Fernseher zeigt

Stand: 31.12.2026

## Einstieg

- `/` auf dem Fernseher (TV-Sitzung oder `hausboard_tv`-Cookie) leitet auf `/empfang`.
  Dort zeigt `TvGate` mit `stay`, `passiv` und `guestQr` nur Verbindungscode und QR,
  keine Kacheln, keine Bereichsmenü-Leiste, keinen Gast-Schalter. Der Code bleibt
  beim Neuladen gleich, der QR bleibt auch mit gekoppeltem Handy sichtbar.
- `/` auf einem verbundenen Handy leitet direkt auf `/fernbedienung/steuern`.
  Nicht verbundene Handys behalten den bisherigen Start (`HandyStart`/`DesktopStart`).
- `/empfang` meldet sich über `TvPagePresence` als Online-TV und trägt
  `TvRemoteBridge`, damit das Handy sofort steuern kann.

## Handy-Steuerung

- `TvRemote` hat zusätzlich die Schnellwahl Spiele, Activity, Haus, Essen,
  Einstellungen. Ein Tipp sendet `goto`, der TV folgt über `TvRemoteBridge`.
- Die letzte Wahl steht in `localStorage` (`hausboard_steuerung_letzte_wahl`) und
  bleibt nach Neuladen aktiv; der Server-Zustand (`focus`, `nav`) bleibt ohnehin
  gespeichert.
- Gäste sehen keinen Gast-Schalter und keine Aufgaben-Knöpfe. Der Server gibt
  keinen Zugriff auf Aufgaben.
- QR-Codes vom neuen Empfang tragen `gast=1`. `/verbinden` gibt das an
  `/api/connect/redeem` weiter; Gäste bekommen ein `TvRemote` mit Rolle
  `GUEST_QR` und dürfen ohne vorherige Gastfreigabe steuern. Manuelle Codes
  bleiben wie bisher an die Gastfreigabe gebunden.

## TV-Einstellungen

- `/tv/einstellungen` ist reine Anzeige (Handy, Gäste, Letzte Wahl,
  Ruhebildschirm), ohne Knöpfe. Pfad ist in `TV_MIRROR_PATHS` freigegeben.
- Am Handy entfällt das große Detailbild, damit die Schnellwahl bei 390×844
  sichtbar bleibt und die Seite weiterhin nicht scrollt.

## Prüfung

`node scripts/handy-steuert-tv-check.mjs` prüft TV-Einstieg, QR-Gast, Admin,
Schnellwahl, letzte Wahl, Einstellungen und Maße bei 390×844, 1280×720 und
1920×1080. Screenshots liegen unter `screenshots/handy-steuert-tv/`.
