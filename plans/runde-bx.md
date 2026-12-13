# Runde BX – kein Absturz mehr, Fußzeile behoben

## Treiber
- TV in eigenem Chromium, die zwei Handys in einem zweiten Chromium.
- Screenshot über CDP `Page.captureScreenshot` mit `captureBeyondViewport: false`.
- Ergebnis: **kein Absturz** in vier Läufen, 0 Konsolenfehler.
- Belegter Lauf: Rundenstart 1297 ms, 1194 ms und 1198 ms in drei Läufen.

## Fußzeile
- Ursache von `body.scrollHeight > 1080` war `footer` **innerhalb** von
  `.fp-tv`: „FamilieParty", „Ada würfelt", „Zurück zur Konsole".
  Mit `overflow: hidden` wurde dieser Text abgeschnitten.
- Behoben: `.fp-tv > footer { display: none; }`. Die Zeile ist Bedienoberfläche,
  kein TV-Bild.
- Gemessen: 1920×1080 → doc 1080, kein sichtbarer Text unter dem Rand.
  1280×720 → doc 720, kein sichtbarer Text unter dem Rand.

## Kette
- Nicht durchgespielt. Die Handy-Seiten bleiben bei „Würfeln" stehen; der Klick
  ändert den Spielzustand nicht. Sichtbar: Würfeln, Duell fordern, Karten.
- Gesehen: **Rundenstart** (`screenshots/runde-bx/runde-1.png`).
  Nicht gesehen: Ansage, Countdown, Minispiel, Ergebnis, Rundenwechsel, Finale.

## Soll/Ist
| Stufe | Soll | Ist |
|---|---|---|
| Rundenstart | ≤ 2 s | 1194–1297 ms |
| Ansage | sichtbar | nicht gesehen |
| Countdown | 3 s | nicht gesehen |
| Ergebnis | ≤ 3 s | nicht gesehen |
| Rundenwechsel | ≤ 2 s | nicht gesehen |
| Finale | sichtbar | nicht gesehen |

## Nächster Schritt
- Warum der Würfeln-Klick nichts auslöst, klären: vermutlich ist nicht Ada am
  Zug oder die Dev-Handy-Seite sendet keine Server-Aktion.
