# PWA-Prüfung: Ergebnis vom 2027-01-01

Prüfskript: `scripts/w9-p2-check.mjs` · Aufruf: `node scripts/w9-p2-check.mjs`
Modus: **Chromium-Emulation im Harness** (Produktions-Build, eigene Datenbank, Pixel-7-Größe 412×915, `isMobile`, `hasTouch`, `locale de-DE`). **Kein echtes Gerät.**
Dauer des Laufs: **58,7 s** (inklusive Datenbank vorbereiten 5,1 s und Serverstart), Endstand **13/13 grün, 0 rot**.

## 1. Update-Hinweis in emulierter installierter PWA

`display-mode: standalone` wird per `matchMedia`-Override und `navigator.standalone` emuliert.

| Messpunkt | Rohwert |
|---|---|
| Service Worker steuert, standalone aktiv | `controller=true`, `standalone=true`, Cache vorher `hausboard-shell-v4` |
| Neue Fassung ausgeliefert | `public/sw.js` mit Cache-Namen `hausboard-shell-v5` (echte Datei, danach zurückgeschrieben) |
| Banner sichtbar | `[data-update-hinweis]` sichtbar, Text „Neue Fassung bereit. Neu laden Später“ |
| Knopfmaße | „Neu laden“ 172×48 px, „Später“ 172×48 px |
| „Später“ | Banner danach weg (`false`), Marker `window.__w9Marker` noch `alt` (kein Neuladen), `navigator.onLine=true` |
| Zweite Fassung | `hausboard-shell-v6`, Banner erneut sichtbar (`true`) |
| „Neu laden“ | Marker `weg`, Cache `hausboard-shell-v6`, `controller=true` |

## 2. Flugmodus-Simulation offline für alle Shell-Routen

Vorgehen: Online werden alle 36 erreichbaren Shell-Seiten unter `app/(shell)/` einmal geladen (Status 200, Inhalt vorhanden), danach `context.setOffline(true)` und jede Route erneut geöffnet.
Nicht enthalten: `app/(shell)/dev/*` (in Produktion 404) und die dynamische Seite `bereich/spiele/einzelspiel/[game]` (braucht eine Spiel-ID).

- **36/36 Routen grün**: 32 zeigen den letzten guten Stand mit ruhigem Streifen, 4 zeigen die ruhige Offline-Seite.
- Keine Browser-Fehlerseite, kein Überlauf: Breite überall **412/412 px**.
- Cache vor Offline: **147 Pfade** in `hausboard-shell-v4` (36 Seiten + statische Dateien unter `/_next/static/` und `/icons/`).
- Ruhige Offline-Seite (105 Zeichen, Breite 412/412) bei den Umleitungs-Aliassen `/heute` (→ `/`), `/rueckblick` (→ `/verlauf`), `/verwaltung` (→ `/verwalten`), `/zuruecksetzen` (→ `/einstellungen`): die Umleitung wird nicht als Stand gespeichert, offline erscheint die ruhige Seite.
- Nie besuchte Shell-Route offline: `/papierkorb` war nicht im Cache (`warImCache=false`) und zeigt die ruhige Offline-Seite „Offline Kein Netz. Sobald die Verbindung zurück ist, lädt HausBoard den aktuellen Stand.“ (105 Zeichen, 412/412).
- `/api` bleibt im Netz: `fetch('/api/events')` offline → `offline` (kein Cache-Treffer).

### Alle Routen im Einzelnen

| Route | Online-Status | Online-Zeichen | Offline-Art | Offline-Zeichen | Breite | Streifen |
|---|---|---|---|---|---|---|
| `/` | 200 | 207 | letzter guter Stand | 244 | 412/412 | ja |
| `/activity-begriffe` | 200 | 163 | letzter guter Stand | 205 | 412/412 | ja |
| `/alltag` | 200 | 1131 | letzter guter Stand | 1173 | 412/412 | ja |
| `/ausgaben` | 200 | 608 | letzter guter Stand | 650 | 412/412 | ja |
| `/bereich/charaktere` | 200 | 445 | letzter guter Stand | 487 | 412/412 | ja |
| `/bereich/einkauf` | 200 | 314 | letzter guter Stand | 356 | 412/412 | ja |
| `/bereich/einstellungen` | 200 | 2855 | letzter guter Stand | 2897 | 412/412 | ja |
| `/bereich/haushalt` | 200 | 1131 | letzter guter Stand | 1173 | 412/412 | ja |
| `/bereich/muell` | 200 | 378 | letzter guter Stand | 420 | 412/412 | ja |
| `/bereich/spiele` | 200 | 187 | letzter guter Stand | 229 | 412/412 | ja |
| `/bereich/spiele/einzelspiel` | 200 | 385 | letzter guter Stand | 427 | 412/412 | ja |
| `/bereich/verwaltung` | 200 | 265 | letzter guter Stand | 307 | 412/412 | ja |
| `/bestaetigen` | 200 | 368 | letzter guter Stand | 410 | 412/412 | ja |
| `/einkauf` | 200 | 314 | letzter guter Stand | 356 | 412/412 | ja |
| `/einstellungen` | 200 | 2855 | letzter guter Stand | 2897 | 412/412 | ja |
| `/figur` | 200 | 445 | letzter guter Stand | 487 | 412/412 | ja |
| `/gast-info` | 200 | 179 | letzter guter Stand | 221 | 412/412 | ja |
| `/haushalt` | 200 | 192 | letzter guter Stand | 234 | 412/412 | ja |
| `/heute` | 200 | 202 | ruhige Offline-Seite | 105 | 412/412 | nein |
| `/kalender` | 200 | 175 | letzter guter Stand | 217 | 412/412 | ja |
| `/konto` | 200 | 557 | letzter guter Stand | 599 | 412/412 | ja |
| `/mehr` | 200 | 197 | letzter guter Stand | 239 | 412/412 | ja |
| `/meine` | 200 | 1281 | letzter guter Stand | 1323 | 412/412 | ja |
| `/muell` | 200 | 378 | letzter guter Stand | 420 | 412/412 | ja |
| `/papierkorb` | 200 | 205 | letzter guter Stand | 247 | 412/412 | ja |
| `/personen` | 200 | 566 | letzter guter Stand | 608 | 412/412 | ja |
| `/rueckblick` | 200 | 492 | ruhige Offline-Seite | 105 | 412/412 | nein |
| `/tage` | 200 | 194 | letzter guter Stand | 236 | 412/412 | ja |
| `/verwalten` | 200 | 265 | letzter guter Stand | 307 | 412/412 | ja |
| `/verwaltung` | 200 | 265 | ruhige Offline-Seite | 105 | 412/412 | nein |
| `/vorlagen` | 200 | 1963 | letzter guter Stand | 2044 | 412/412 | ja |
| `/woche` | 200 | 1131 | letzter guter Stand | 1173 | 412/412 | ja |
| `/woche/pack` | 200 | 831 | letzter guter Stand | 873 | 412/412 | ja |
| `/woche/zug` | 200 | 451 | letzter guter Stand | 493 | 412/412 | ja |
| `/wochenrueckblick` | 200 | 764 | letzter guter Stand | 806 | 412/412 | ja |
| `/zuruecksetzen` | 200 | 2855 | ruhige Offline-Seite | 105 | 412/412 | nein |

Die Offline-Zeichenzahl liegt beim letzten guten Stand um 42 Zeichen über der Online-Zahl: das ist der Streifen „Offline – letzter Stand. Erneut versuchen“.

## 3. Verhalten nach Reconnect

| Messpunkt | Rohwert |
|---|---|
| Vor Reconnect (offline) | `navigator.onLine=false`, Offline-Streifen sichtbar |
| Nach `context.setOffline(false)`, 900 ms, ohne Neuladen | `navigator.onLine=true`, Streifen weg (`false`) |
| `/api/events` | `fetch` → `antwort:200` |
| `/einkauf` neu geladen | 314 Zeichen (online vorher 314), Titel „Einkauf · HausBoard“, kein Streifen, Liste da |

## Was nur am echten Gerät geht (nicht gemessen)

- **Echtes iOS/Android:** Flugmodus-Schalter des Systems, Verhalten von Safari (WebKit) bzw. Chrome auf dem Gerät, Speichergrenzen des Systems für den Cache. Hier ist alles Chromium-Emulation; WebKit wurde nicht gemessen.
- **Installierte PWA vom Homescreen:** echter Start über das Symbol, Standalone-Fenster, Splashscreen. Die Standalone-Bedingung ist hier nur per `matchMedia`-Override emuliert.
- **Update-Hinweis auf realem Gerät:** Ausrollen einer neuen Fassung auf dem Server und Wiedersehen der installierten App im Vordergrund. Hier wurde die neue Fassung durch Ersetzen von `public/sw.js` mit erhöhtem Cache-Namen im laufenden Prüfserver nachgestellt.
- **Push, Mitteilungen, Hintergrund-Aktualisierung** auf dem Gerät.
- **Verbindungswechsel** (WLAN ↔ mobile Daten, schlechtes Netz mit Timeouts): hier nur hart online/offline.

## Produktänderung, die dafür nötig war

`public/sw.js` hielt offline bisher nur `/` und `/einkauf`. Für alle Shell-Seiten gilt jetzt dasselbe Netz-zuerst-Muster (letzter guter Stand, sonst ruhige Offline-Seite), und gebündelte Dateien unter `/_next/static/` und `/icons/` kommen aus dem Cache. Cache-Name: `hausboard-shell-v4`. Außerdem behandelte die alte Pfadprüfung `startsWith("/activity")` auch `/activity-begriffe` fälschlich als „immer frisch“ (damit offline nicht verfügbar); das ist auf `/activity` und `/activity/*` eingegrenzt. `lib/pwa/offline.ts` und `lib/pwa/offline.test.ts` sowie `scripts/w6-p2-check.mjs` sind entsprechend angepasst. Die Bedienoberfläche der App bleibt unverändert.
