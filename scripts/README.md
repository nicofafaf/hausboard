# Prüfungen unter `scripts/`

## JSON-Backup

```bash
npm run backup:json -- export [datei.json]
npm run backup:json -- import datei.json
npm run backup:json:check
```

`export` schreibt alle Haushaltsdaten (Personen, Aufgaben, Abschlüsse, Einkauf, Müll,
Wochenplan, Budget, Taler, Spiele-Stände, besondere Tage) in eine JSON-Datei.
Anmeldegeheimnisse, Sitzungen, Passkeys, Push-Schlüssel, Kalender-Token und
TV-Kopplungen stehen nicht darin. `import` ersetzt die Haushaltsdaten in einer
Transaktion; Anmeldung und Geheimnisse bleiben erhalten. Derselbe Export läuft
also Admin-Knopf in den Einstellungen (`/api/sicherung/json`); das Einlesen geht
dort per Dateiauswahl (Sicherheitswort nötig). `backup:json:check` ist der echte
Test mit eigener eingebetteter Postgres: Migrationen, Export, Bestand ändern,
Import, Vergleich (11 Prüfungen).

## Alle TV-Prüfungen mit einem Befehl

```bash
npm ci
npm run check:tv
```

`npm run check:tv` baut alles Nötige selbst auf und räumt es danach wieder auf:

- **Datenbank:** eine eigene, eingebettete Postgres-Instanz (aus dem devDependency
  `embedded-postgres`) in einem temporären Ordner, mit Migrationen und Seed.
- **Build und Server:** `npm run build` nur, wenn der Build fehlt oder älter ist
  als der Quellcode; danach ein eigener Server auf freiem Port mit
  `HAUSBOARD_FERNBED_TESTFEHLER=1` (für den Fehlerzustand der Fernbedienung).
- **Anmeldung:** Die Prüfskripte legen ihre Anmeldezustände selbst an
  (Admin, Familie, TV) und löschen die Sitzungen und Dateien wieder.
- **Chromium:** Playwright-Chromium wird geprüft und bei Bedarf mit
  `npx playwright install chromium` nachinstalliert.

Am Ende steht eine grün/rot-Liste mit Dauer je Prüfung und die Gesamtzeit.
Exit-Code ist 1, sobald ein Lauf rot ist.

### Was der Rechner einmalig braucht

- Node.js und npm (Abhängigkeiten über `npm ci`, inklusive Playwright-Browser).
- Auf Linux die Systembibliotheken für Chromium:
  `sudo npx playwright install-deps chromium`. Fehlen sie, nennt der Befehl diesen
  Handgriff und beendet sich mit Exit-Code 1.
- Kein Docker, kein laufender Server und keine `.env` nötig.

### Was liegen bleibt

- Screenshots und Berichte unter `screenshots/` (z. B. `screenshots/runde-ruhe2/`,
  `screenshots/keyart-karten/messung.json`).
- Sonst nichts: Server, Datenbank, Sitzungen und Zustandsdateien werden entfernt.

### Einzelne Prüfung oder Teilmengen

```bash
npm run check:tv -- --list
npm run check:tv -- --only=runde-ruhe2-check
npm run check:tv -- --only=runde-ruhe2-check,keyart-karten-check
node scripts/runde-ruhe2-check.mjs
```

Jedes TV-Prüfskript funktioniert auch einzeln: Es startet Datenbank, Build,
Server (mit Testfehler-Variable, wo nötig) und Chromium selbst.

### Mit eigenem Server oder eigener Datenbank

- `BASE=http://127.0.0.1:3000` nutzt einen laufenden Server. Für
  `runde-ruhe2-check` muss dieser mit `HAUSBOARD_FERNBED_TESTFEHLER=1` gestartet
  sein und zusätzlich `TV_CHECK_SERVER_TESTFEHLER=1` gesetzt werden; sonst
  startet das Skript selbst einen passenden Server. `npm run check:tv` setzt
  beides für seine Läufe.
- `TV_CHECK_DATABASE_URL=postgresql://…` nutzt eine vorhandene Postgres-Datenbank
  (Migrationen und Seed laufen darauf). Achtung: Das ist eine Prüf-Datenbank.
- `AUTH_STATE=…`, `TV_STATE=…`, `FAMILY_STATE=…`, `SELINA_STATE=…` überschreiben
  die selbst angelegten Anmeldezustände. Gesetzte Dateien werden nicht gelöscht.

### Die Prüfungen in `check:tv`

| Name | Prüft |
| --- | --- |
| `runde-58-check` | Design-Bibel und Asset-Bestand |
| `runde-59-check` | Keyarts auf `/dev/kunst` |
| `runde-60-check` | Kartenmotive 1–7 |
| `runde-60b-check` | Kartenmotive 8–14 |
| `runde-61-check` | Startseite `/` |
| `runde-62-check` | Bühnen `/bereich/spiele`, `/fernbedienung`, `/mehr` |
| `runde-63-check` | TV-Start und Bühne |
| `runde-ruhe-check` | Müll, Woche, Fernbedienung |
| `runde-ruhe2-check` | Ruhe 2: `/muell`, `/woche`, `/fernbedienung`, Fehlerzustand, fünf TV-Bereiche |
| `keyart-karten-check` | Keyarts und Kartenmotive |
| `fernbedienung-ruhig-check` | Fernbedienung am Handy: Abfragetakt, Pause im Hintergrund, Backoff, Maße |
| `fernbedienung-aufgaben-check` | Aufgabenliste am Handy: Suche, Filter, Nachladen, leerer und Fehlerzustand |
| `tv-alle-seiten-check` | Alle TV-Seiten (inkl. Übersicht, Koppeln, Erinnerung, Zug, Budget, Sonntag): 28/56 px, Kontrast, kein Scrollen, kein `:has()` |
| `handy-fehlwege-check` | Handy-Fehlwege: falscher Code, abgelaufener Code, Netz weg beim Tippen, TV nicht erreichbar, Weg zurück |
