# Activity: kein später Beitritt während der Partie

Stand: 1. Januar 2027

## Entscheidung

Nico hat klargestellt: Mitspielen geht nur in der Lobby. Läuft eine Partie,
kommt niemand mehr hinein. Der QR-Code bleibt am TV sichtbar; ein Scan sagt
ruhig „Warte, bis die Runde zu Ende ist.“ und legt keinen Spieler an.

Die Lobby-Funktionen bleiben:

- Ein-Tipp-Beitritt: Name antippen oder QR scannen, sofort dabei.
- Jede Person wechselt in der Lobby selbst das Team.
- Figur und Farbe lassen sich in der Lobby wählen.
- Gäste sehen keine Leitungs-Knöpfe.
- Sind zwei Teams besetzt, startet die Partie nach kurzem Countdown.

## Umsetzung

- `lib/activity/engine.ts`: `joinActivity` lehnt außerhalb der Lobby ab
  („Warte, bis die Runde zu Ende ist.“). Figur, Farbe und Teamwechsel sind nur
  in der Lobby erlaubt. Die Felder `lateJoin` und `joinCycle` sowie die
  Sonderwege im Brettzug sind entfernt.
- `lib/connect/server.ts` und `lib/connect/code.ts`: Ein Activity-Scan während
  der Partie liefert `409 running` mit dem ruhigen Text; es wird keine Bindung
  und kein Spieler angelegt. Nach `zurLobby` funktioniert derselbe Code wieder.
- `app/activity/[code]/page.tsx`: direkte Aufrufe während der Partie zeigen die
  Warteansicht statt „Partie beendet“.
- `components/activity/ActivityHand.tsx`, `ActivityTvApp.tsx`,
  `brett/ActivityBrettSpiel.tsx`: Spätbeitritt-Hinweis, Toast, Figur/Farbe-
  Knöpfe für Spätkommer und Teamkarten-Mitgliederzeile entfernt. Der QR bleibt
  als ruhige Einblendung am TV sichtbar.
- `lib/activity/late-join.test.ts` und die betroffenen Prüfungen sind auf
  Ablehnung während der Partie und Beitritt nach dem Rundenende umgestellt.
- Neuer Browser-Check: `scripts/activity-kein-spaetbeitritt-check.mjs`.
  Ersetzt `scripts/activity-late-join-check.mjs`.

## Abnahme

`scripts/activity-kein-spaetbeitritt-check.mjs` prüft:

1. Während der Partie bleibt der QR am TV sichtbar und geladen.
2. Ein Gast-Scan landet auf `/verbinden` mit exakt
   „Warte, bis die Runde zu Ende ist.“; die Spielerliste bleibt bei zwei.
3. Nach `end` und `zurLobby` ist die Lobby wieder offen; derselbe QR-Code nimmt
   den Gast sofort auf.
4. In der Lobby ändern sich Figur, Farbe und Team; der Gast sieht keine
   Leitungs-Knöpfe.
5. Messung Handy 390×844: Text ab 16 px, Ziele ab 44 px, kein Querscrollen.
   Messung TV 1280×450: Text ab 28 px, Ziele ab 56 px, kein Scrollen.
