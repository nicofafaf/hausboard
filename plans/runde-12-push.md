# Runde 12: Push-Benachrichtigungen

## Gebaut

- VAPID-Schlüssel kommen nur aus der Umgebung: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Fehlen sie, bleibt Push still; es wird kein Schlüssel erzeugt oder in der Datenbank gespeichert.
- Abo-Regeln: Anlegen/Erneuern über `/api/push/subscribe` (Person aus der Sitzung), Entfernen nur des eigenen Abos über `/api/push/unsubscribe` (`deleteOwnAbo`), Abmeldung löscht die Geräte-Abos der Person. Tote Endpunkte (404/410) werden sofort entfernt; Logs nennen keinen Endpunkt.
- Fünf Auslöser in `lib/push/triggers.ts` (reine Regeln) und `lib/push/triggerSend.ts` (Zustellung, einmalig über `PushRun`):
  - Aufgabe heute fällig (morgens ab 07:00, eine Nachricht je Aufgabe)
  - Müll rausstellen (am Tag selbst ab 07:00; den Vorabend erledigt der bestehende Abendlauf)
  - Wochenzug startet (Montag früh oder am Tag des Anlegens) oder endet (Sonntag ab 18:00), mit den eigenen Aufgaben
  - TV läuft und Fernbedienung ist frei (18:00–23:00, einmal pro Abend, nur mit Schalter)
  - Essensbudget: Wochenziel gerissen oder unter 50 € gespart (einmal je Woche und Status)
- Einstellungen am Handy: Karte „Benachrichtigungen“ mit Schalter (Status „Dieses Gerät ist angemeldet.“ / „nicht angemeldet“), fünf Auslöser-Schaltern und iPhone-Hinweis (Home-Bildschirm + Erlauben).
- `PushPref` hat vier neue Spalten (`dueToday`, `weekDraw`, `tvFree`, `budget`), Migration `20261222220000_runde_push_ausloeser`.

## Prüfungen

- `npx tsc --noEmit`: 0 Fehler
- `npm run build`: Exit 0
- `npm test`: 241 Dateien, 1697 Tests grün (davon neue Tests für Auslöser, VAPID-Umgebung, Versand an eigene Geräte/Einmaligkeit, Abo-Löschen und Logs ohne Endpunkt)
- Einstellungen bei 390×844, 1280×720 und mit iPhone-Kennung geprüft; Auslöser-Schalter in der Datenbank persistent geprüft.

## Server

In `/opt/hausboard/.env` (oder wo der Server seine Umgebung liest) setzen:

```
VAPID_PUBLIC_KEY=<öffentlicher Schlüssel>
VAPID_PRIVATE_KEY=<privater Schlüssel>
VAPID_SUBJECT=mailto:<deine-adresse>
```

Schlüssel erzeugen mit `npx web-push generate-vapid-keys`; danach `npx prisma migrate deploy` (oder `npm run db:migrate`) und Neustart. Ohne die drei Werte bleibt Push still.
