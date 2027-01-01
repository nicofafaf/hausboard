# PWA-Prüfung: Ergebnis vom 2027-01-01

Prüfskript: `scripts/w9-p2-check.mjs` · Aufruf: `node scripts/w9-p2-check.mjs`
Modus: **Chromium-Emulation im Harness** (Produktions-Build, eigene Datenbank, Pixel-7-Größe 412×915, `isMobile`, `hasTouch`, `locale de-DE`). **Kein echtes Gerät.**
Aufbau seit W12 P3: **30 Prüfpunkte** (17 Browser-Prüfungen + 13 vorbereitete Geräte-Prüfpunkte: Abweichung G1–G10, Vollständigkeit iPhone, Vollständigkeit Android, Abgleich mit dem Skript-Protokoll; leer = nicht am Gerät getestet). Dauer und Endstand des letzten Laufs stehen im Laufprotokoll `screenshots/wellen/` und in der Laufausgabe von `node scripts/w9-p2-check.mjs`.

> **Am echten Gerät:** Siehe „Geräte-Checkliste in 20 Minuten“ unten und das
> Protokollformular `docs/pwa-geraeteprotokoll.md` (dort neu: „Ein Wert in
> unter 2 Minuten (Kurzstrecke)“, „Messkarte: in 5 Minuten zum ersten Wert“,
> „Messkarte G1–G10“ mit JSON-Feld, „Vorlage: neue Geräte-Messung anlegen“
> und Kopiervorlage). Hier steht nur, was das Skript ohne Gerät gemessen hat.
> Am Gerät getestet ist noch nichts; alle Werte in
> `docs/pwa-geraetemessungen.json` bleiben offen.

## Geräte-Checkliste in 20 Minuten (am echten Gerät)

Nur mit zwei Handys (iPhone und Android) und Netz. Zeitplan: Vorbereitung
3 min, iPhone 7 min, Android 7 min, Abgleich 3 min. Jede Zeile G1–G10 einmal
je Gerät in das Formular `docs/pwa-geraeteprotokoll.md` eintragen
(B = bestanden, NB = nicht bestanden, NZ = nicht zutreffend).

Voraussetzung für G8 und G9: Zwei neue Fassungen können während der Prüfung
auf dem Server bereitgestellt werden (durch eine zweite Person; Fassung 1 für
G8, Fassung 2 für G9). G8/G9 fallen sonst auf „NZ“ und werden später nachgeholt.
Der Skriptlauf `node scripts/w9-p2-check.mjs` dauert 1–2 Minuten und kann in
der Vorbereitung parallel zu Installation und Kopf-Tabelle laufen. Am Ende den
Abgleich (3 Fragen unter „Abgleich mit dem Skript-Protokoll“) in
`docs/pwa-geraetemessungen.json` unter `abgleich` eintragen und
`node scripts/w9-p2-check.mjs` laufen lassen. Der Ablauf wurde am Schreibtisch
als Trockenlauf geprüft (W13 P4); Messwerte sind weiterhin offen, am Gerät
getestet ist nichts.

| Zeile | Dauer | Was du tippst | Was du sehen musst | In Protokoll |
|---|---|---|---|---|
| G1 | 60 s | `https://hausnsu.de` öffnen und anmelden. iPhone: Teilen-Symbol → „Zum Home-Bildschirm“ → Hinzufügen. Android: Menü (drei Punkte) → „App installieren“ (oder „Zum Startbildschirm hinzufügen“). Dann die App über das neue Symbol öffnen. | Die App öffnet sich im eigenen Fenster ohne Adressleiste. Du bist angemeldet. | G1: Datum, Gerät, Version, Ergebnis |
| G2 | 15 s | In der App die Startseite ansehen (`https://hausnsu.de/`). | Start mit Aufgaben und Navigation ist da, nichts bleibt leer oder lädt endlos. | Protokoll G2 |
| G3 | 15 s | In der App zu Einkauf wechseln (`https://hausnsu.de/einkauf`). Danach die App einmal schließen (App-Umschalter) und über das Symbol neu öffnen. | Die Einkaufsliste ist sichtbar; nach dem Neustart erscheint die Startseite aus dem Cache. | Protokoll G3 |
| G4 | 20 s | Flugmodus einschalten (iPhone: Kontrollzentrum → Flugzeug-Symbol; Android: Schnelleinstellungen → Flugzeug-Symbol). App ganz schließen und über das Symbol neu öffnen. | Die Startseite zeigt den letzten Stand oder die ruhige Seite „Offline – Kein Netz …“. Kein Fehlerbild des Browsers. | Protokoll G4 |
| G5 | 20 s | In der App zu Einkauf wechseln (`https://hausnsu.de/einkauf`). | Die zuletzt geladene Liste bleibt sichtbar, oben der ruhige Streifen „Offline – letzter Stand“. Kein leerer Bildschirm. | Protokoll G5 |
| G6 | 20 s | In der App einen Artikel abhaken. | Der Haken reagiert ruhig, ohne Fehlermeldung. Der Stand wird offline nicht gespeichert. | Protokoll G6 |
| G7 | 20 s | Flugmodus ausschalten (gleiche Stelle wie in G4). App neu laden (herunterziehen oder schließen und öffnen). | Der aktuelle Stand erscheint, der Offline-Streifen ist weg. | Protokoll G7 |
| G8 | 40 s | App geöffnet lassen. Jemand rollt auf dem Server neue Fassung 1 aus. Warte bis zu 15 Sekunden. Erscheint das Banner nicht: App schließen, online neu öffnen, wieder warten. Tippe dann auf „Später“. | Unten erscheint das Banner „Neue Fassung bereit.“ mit den Knöpfen „Neu laden“ und „Später“. Nach „Später“ ist das Banner weg, die Seite lädt nicht neu. | Protokoll G8 |
| G9 | 30 s | Jemand rollt neue Fassung 2 aus. Warte bis zu 15 Sekunden. Tippe dann auf „Neu laden“. | Das Banner erscheint erneut. Nach „Neu laden“ lädt die Seite neu und die neue Fassung ist aktiv, das Banner ist weg. | Protokoll G9 |
| G10 | 10 s | Während der Wartezeit in G8/G9 auf einem Fernseher oder Rechner `https://hausnsu.de/tv` öffnen und einige Sekunden offen lassen. | Der TV zeigt keinen Update-Hinweis. | Protokoll G10 |

Bei einem Fehlschlag (**NB**) kurz notieren, was du getippt hast und was zu
sehen war, und den Text später in `docs/pwa-geraetemessungen.json` unter
`messungen.G…` eintragen. Ist eine Zeile nicht prüfbar (keine neue Fassung,
kein TV), trage **NZ** mit Grund ein. Für den Abgleich muss in der Spalte
„Gerät“ „iPhone“ bzw. „Android“ stehen; das Skript ordnet die Einträge daran
zu.

Was nur am Gerät geht und hier nicht gemessen wurde: das Verhalten von Safari
(WebKit) auf iOS und Chrome auf Android, der echte Flugmodus-Schalter, der
Start über das Homescreen-Symbol, der echte Update-Hinweis nach einem
Server-Ausrollen, Push-Mitteilungen, Hintergrund-Aktualisierung und der Wechsel
zwischen WLAN und mobilen Daten. Alle Zahlen in diesem Dokument stammen aus der
Chromium-Emulation.

## Was das Skript misst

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

Vorgehen: Online werden alle 36 erreichbaren Shell-Seiten unter `app/(shell)/` plus die dynamische Route `/bereich/spiele/einzelspiel/karte-01-hafen-blitz` einmal geladen (Status 200, Inhalt vorhanden), danach `context.setOffline(true)` und jede Route erneut geöffnet.
`/dev/*` ist bewusst ausgenommen: nie im Cache, immer Netz. `/dev/heute` liefert online die 404-Seite (sichtbarer Text „404 This page could not be found.“, Next-Streaming mit HTTP-Status 200), `/dev/styleguide` ist nur für Admin erreichbar (Status 200); offline geht der `fetch` auf `offline` und es liegt kein `/dev`-Pfad im Cache.

- **37/37 Routen grün**: 37 zeigen den letzten guten Stand mit ruhigem Streifen, 0 die ruhige Offline-Seite.
- Keine Browser-Fehlerseite, kein Überlauf: Breite überall **412/412 px**.
- Cache vor Offline: **152 Pfade** in `hausboard-shell-v4` (37 Seiten + statische Dateien unter `/_next/static/` und `/icons/`).
- Umleitungs-Aliasse offline als **letzter guter Stand** ihres Ziels über die Karte `ALIAS_ZIELE` in `public/sw.js`: `/heute` (→ `/`) 244 Zeichen, `/rueckblick` (→ `/verlauf`) 534 Zeichen, `/verwaltung` (→ `/verwalten`) 307 Zeichen, `/zuruecksetzen` (→ `/einstellungen`) 2897 Zeichen; alle mit Streifen, 412/412.
- Dynamische Route `/bereich/spiele/einzelspiel/karte-01-hafen-blitz`: online Status 200, 384 Zeichen, im Cache; offline letzter guter Stand, 426 Zeichen, 412/412, Streifen.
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
| `/bereich/spiele/einzelspiel/karte-01-hafen-blitz` | 200 | 384 | letzter guter Stand | 426 | 412/412 | ja |
| `/bereich/verwaltung` | 200 | 265 | letzter guter Stand | 307 | 412/412 | ja |
| `/bestaetigen` | 200 | 368 | letzter guter Stand | 410 | 412/412 | ja |
| `/einkauf` | 200 | 314 | letzter guter Stand | 356 | 412/412 | ja |
| `/einstellungen` | 200 | 2855 | letzter guter Stand | 2897 | 412/412 | ja |
| `/figur` | 200 | 445 | letzter guter Stand | 487 | 412/412 | ja |
| `/gast-info` | 200 | 179 | letzter guter Stand | 221 | 412/412 | ja |
| `/haushalt` | 200 | 192 | letzter guter Stand | 234 | 412/412 | ja |
| `/heute` | 200 | 202 | letzter guter Stand (Ziel `/`) | 244 | 412/412 | ja |
| `/kalender` | 200 | 175 | letzter guter Stand | 217 | 412/412 | ja |
| `/konto` | 200 | 557 | letzter guter Stand | 599 | 412/412 | ja |
| `/mehr` | 200 | 197 | letzter guter Stand | 239 | 412/412 | ja |
| `/meine` | 200 | 1281 | letzter guter Stand | 1323 | 412/412 | ja |
| `/muell` | 200 | 378 | letzter guter Stand | 420 | 412/412 | ja |
| `/papierkorb` | 200 | 205 | letzter guter Stand | 247 | 412/412 | ja |
| `/personen` | 200 | 566 | letzter guter Stand | 608 | 412/412 | ja |
| `/rueckblick` | 200 | 492 | letzter guter Stand (Ziel `/verlauf`) | 534 | 412/412 | ja |
| `/tage` | 200 | 194 | letzter guter Stand | 236 | 412/412 | ja |
| `/verwalten` | 200 | 265 | letzter guter Stand | 307 | 412/412 | ja |
| `/verwaltung` | 200 | 265 | letzter guter Stand (Ziel `/verwalten`) | 307 | 412/412 | ja |
| `/vorlagen` | 200 | 1963 | letzter guter Stand | 2044 | 412/412 | ja |
| `/woche` | 200 | 1131 | letzter guter Stand | 1173 | 412/412 | ja |
| `/woche/pack` | 200 | 831 | letzter guter Stand | 873 | 412/412 | ja |
| `/woche/zug` | 200 | 451 | letzter guter Stand | 493 | 412/412 | ja |
| `/wochenrueckblick` | 200 | 764 | letzter guter Stand | 806 | 412/412 | ja |
| `/zuruecksetzen` | 200 | 2855 | letzter guter Stand (Ziel `/einstellungen`) | 2897 | 412/412 | ja |

Die Offline-Zeichenzahl liegt beim letzten guten Stand um 42 Zeichen über der Online-Zahl: das ist der Streifen „Offline – letzter Stand. Erneut versuchen“.

## 3. Verhalten nach Reconnect

| Messpunkt | Rohwert |
|---|---|
| Vor Reconnect (offline) | `navigator.onLine=false`, Offline-Streifen sichtbar |
| Nach `context.setOffline(false)`, 900 ms, ohne Neuladen | `navigator.onLine=true`, Streifen weg (`false`) |
| `/api/events` | `fetch` → `antwort:200` |
| `/einkauf` neu geladen | 314 Zeichen (online vorher 314), Titel „Einkauf · HausBoard“, kein Streifen, Liste da |

## 4. Geräte-Abweichungen (vorbereitet, leer = nicht am Gerät getestet)

Die Geräte-Checks G1–G10 aus der 20-Minuten-Checkliste haben je einen eigenen
Prüfpunkt in `scripts/w9-p2-check.mjs` („Abweichung G1: …“ bis „Abweichung G10: …“).
Gelesen wird `docs/pwa-geraetemessungen.json` (Aufbau: `messungen.G4 = [{ datum, geraet, version, ergebnis, abweichung }]`).

W12 P3 ergänzt drei weitere Geräte-Prüfpunkte:

- „Geräteprotokoll iPhone vollständig (G1–G10)“ und „Geräteprotokoll Android vollständig (G1–G10)“: Ohne Einträge grün mit „nicht am Gerät getestet (0 von 10 Zeilen eingetragen)“. Sobald eine Zeile eingetragen ist, müssen alle zehn Zeilen vollständig sein (Datum, Gerät, Version, Ergebnis B/NB/NZ) und dürfen keine Abweichung melden.
- „Abgleich mit dem Skript-Protokoll“: liest `abgleich` (`abweichend`, `zeile`, `skriptDatum`) aus `docs/pwa-geraetemessungen.json`. Ohne Eintrag grün mit „nicht am Gerät getestet (kein Abgleich eingetragen)“; mit Eintrag gelten dieselben Regeln (Abweichung oder Widerspruch = rot).

- Solange die Datei leer ist (Stand jetzt), meldet jeder Punkt grün: „keine Abweichung eingetragen (nicht am Gerät getestet)“ bzw. „nicht am Gerät getestet“ bei den drei neuen Punkten.
- Nach einem echten Gerätetest trägst du die Zeile zusätzlich zur Tabelle in `docs/pwa-geraeteprotokoll.md` dort ein.
- Ergebnis `B` ohne Abweichung ergibt „bestanden laut Geräteprotokoll: …“; `NB`, ein Abweichungstext oder ein unvollständiger Eintrag macht den Punkt rot und der Lauf endet mit Exit 1.
- Die Prüfung ist vorbereitet und lauffähig; als „am Gerät getestet“ gilt weiterhin nichts, bis echte Einträge vorliegen.

## Was nur am echten Gerät geht (nicht gemessen)

- **Echtes iOS/Android:** Flugmodus-Schalter des Systems, Verhalten von Safari (WebKit) bzw. Chrome auf dem Gerät, Speichergrenzen des Systems für den Cache. Hier ist alles Chromium-Emulation; WebKit wurde nicht gemessen.
- **Installierte PWA vom Homescreen:** echter Start über das Symbol, Standalone-Fenster, Splashscreen. Die Standalone-Bedingung ist hier nur per `matchMedia`-Override emuliert.
- **Update-Hinweis auf realem Gerät:** Ausrollen einer neuen Fassung auf dem Server und Wiedersehen der installierten App im Vordergrund. Hier wurde die neue Fassung durch Ersetzen von `public/sw.js` mit erhöhtem Cache-Namen im laufenden Prüfserver nachgestellt.
- **Push, Mitteilungen, Hintergrund-Aktualisierung** auf dem Gerät.
- **Verbindungswechsel** (WLAN ↔ mobile Daten, schlechtes Netz mit Timeouts): hier nur hart online/offline.

Diese Punkte prüfst du mit der Checkliste G1–G10 oben und trägst das Ergebnis in
`docs/pwa-geraeteprotokoll.md` ein.

## Produktänderung, die dafür nötig war

W10 P4: `/dev/*` ist in `public/sw.js` und `lib/pwa/offline.ts` als immer frisch ausgenommen; die vier Umleitungs-Aliasse bildet `ALIAS_ZIELE` in `public/sw.js` auf ihre Ziele ab (der Cache-Name bleibt `hausboard-shell-v4`, weil sich das Format nicht ändert). `scripts/w9-p2-check.mjs` prüft die neuen Routen online und offline und schützt `public/sw.js` mit `scripts/lib/sw-sperre.mjs`.

`public/sw.js` hielt offline bisher nur `/` und `/einkauf`. Für alle Shell-Seiten gilt jetzt dasselbe Netz-zuerst-Muster (letzter guter Stand, sonst ruhige Offline-Seite), und gebündelte Dateien unter `/_next/static/` und `/icons/` kommen aus dem Cache. Cache-Name: `hausboard-shell-v4`. Außerdem behandelte die alte Pfadprüfung `startsWith("/activity")` auch `/activity-begriffe` fälschlich als „immer frisch“ (damit offline nicht verfügbar); das ist auf `/activity` und `/activity/*` eingegrenzt. `lib/pwa/offline.ts` und `lib/pwa/offline.test.ts` sowie `scripts/w6-p2-check.mjs` sind entsprechend angepasst. Die Bedienoberfläche der App bleibt unverändert.
