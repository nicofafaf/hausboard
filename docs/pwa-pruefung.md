# PWA-Prüfung: Flugmodus, Offline-Fallback und Update-Hinweis

Kurz und praktisch. Das Prüfskript `scripts/w8-p3-check.mjs` stellt die Fälle im
Chromium-Browser nach. Echte Geräte (iPhone, Android) werden dort **nicht**
getestet – die Listen unten sind für den Handtest am echten Gerät.

**Am Gerät in 20 Minuten (W12):** Der kurze Ablaufplan G1–G10 steht in
`docs/pwa-pruefung-ergebnis.md` und `docs/pwa-geraeteprotokoll.md` (Vorbereitung
3 min, iPhone 7 min, Android 7 min, Abgleich 3 min; Tabellen für iPhone und
Android mit Datum, Gerät, Version, Ergebnis, Abweichung). Abweichungen und
Abgleich trägst du zusätzlich in `docs/pwa-geraetemessungen.json` ein;
`scripts/w9-p2-check.mjs` prüft sie als 13 vorbereitete Geräte-Prüfpunkte
(G1–G10, Vollständigkeit je Gerät, Abgleich; leer = nicht am Gerät getestet).
Die Abschnitte unten sind die ausführliche Fassung desselben Ablaufs.

## Was das Prüfskript misst

- **Nachtmodus über die Uhrzeitgrenze:** gefälschte Uhr im laufenden Browser,
  ohne Neuladen. App (`/`) und TV (`/tv`) kippen bei 20:58:30 → 21:00:30 von
  `data-nacht=0` auf `1`, bei 06:58:30 → 07:00:30 zurück von `1` auf `0`.
- **Offline-Fallback (Flugmodus):** Android-Emulation (Pixel 7) und
  iPhone-Emulation (iPhone 13) in Chromium. Start und Einkauf laden einmal
  online, dann `setOffline(true)`: `/` und `/einkauf` zeigen den letzten guten
  Stand oder die ruhige Offline-Seite, `/api/events` scheitert offline. Danach
  wieder online: die App lädt normal.
- **Update-Hinweis in installierter PWA:** `display-mode: standalone` wird
  emuliert. Eine echte neue Service-Worker-Fassung (erhöhter Cache-Name) wird
  ausgeliefert; das Banner „Neue Fassung bereit." erscheint, „Später" lädt
  nicht neu, „Neu laden" lädt neu und der neue Cache ist aktiv.

Aufruf: `node scripts/w8-p3-check.mjs`

## Flugmodus am iPhone (Safari, installierte PWA)

1. `https://hausnsu.de` in Safari öffnen und anmelden.
2. Teilen-Symbol → **Zum Home-Bildschirm** → Hinzufügen.
3. Die App einmal über das neue Home-Bildschirm-Symbol öffnen, damit der
   Service Worker Start und Einkauf speichert. Danach einmal neu laden.
4. Auch `https://hausnsu.de/einkauf` in der App öffnen und warten, bis die
   Liste da ist.
5. Flugmodus einschalten.
6. App vom Home-Bildschirm öffnen: Start zeigt den letzten guten Stand oder die
   ruhige Seite „Offline". Kein Fehlerbild des Browsers.
7. In der App zu Einkauf wechseln (oder die App mit `/einkauf` öffnen): die
   zuletzt geladene Liste bleibt sichtbar. Abhaken speichert offline nicht –
   der Stand kommt nach dem Abhaken online wieder.
8. Flugmodus aus, App neu laden: der aktuelle Stand erscheint.

Grenze: iOS speichert den Cache nur, solange die PWA nicht vom System
entfernt wird. Nach langer Pause kann der erste Offline-Start die ruhige
Offline-Seite zeigen.

## Flugmodus an Android (Chrome, installierte PWA)

1. `https://hausnsu.de` in Chrome öffnen und anmelden.
2. Menü (drei Punkte) → **App installieren** (oder „Zum Startbildschirm
   hinzufügen") → Installieren.
3. Installierte App öffnen, einmal Start und einmal Einkauf laden.
4. Flugmodus einschalten (Schnelleinstellungen).
5. App aus dem App-Umschalter öffnen oder auf das Symbol tippen: Start und
   Einkauf zeigen den letzten Stand bzw. die ruhige Offline-Seite.
6. `/api`-Aktionen (Live-Aktualisierung, Abhaken) laufen offline ins Leere –
   das ist so gewollt, alles andere kommt aus dem Cache.
7. Flugmodus aus, App neu laden: alles ist wieder frisch.

## Update-Hinweis am echten Handy (installierte PWA)

1. PWA auf dem Handy installieren (siehe oben) und geöffnet lassen.
2. Auf dem Server eine neue Fassung ausrollen.
3. Die installierte App öffnen oder in den Vordergrund holen. Nach wenigen
   Sekunden erscheint unten ruhig das Banner **„Neue Fassung bereit."** mit
   den Knöpfen **„Neu laden"** und **„Später"**.
4. **„Später"** schließt nur das Banner. Die App lädt nicht von selbst neu.
5. **„Neu laden"** lädt die Seite neu. Danach ist die neue Fassung aktiv.
6. Bleibt das Banner aus: App aus dem App-Umschalter schließen, online neu
   öffnen und ein paar Sekunden warten. Hilft das nicht, einmal von Hand neu
   laden – dann prüft der Service Worker beim nächsten Öffnen erneut.

Hinweis: Der TV (Seiten unter `/tv`) zeigt den Update-Hinweis nie, nur Handy
und Rechner.
