# Runde 26 – Abnahme Teil 1 abschließen und live rollen

## Ziel
Die in Runde 25 offenen Befunde beheben, neu messen und die Änderungen live rollen (Branch `freebuff/stand-2026-12-22`, Server `/opt/hausboard` Branch `main`, kein Rollback vor grünem Build).

## Änderungen
1. **TV-Sammlung `/tv/essen/sammlung`:** `TV_COLLECTION_PAGE_SIZE` 21 → 8 (4×2-Raster), große Karten, vollständiger Gerichtname bei ≥ 28 px ohne Clamp, Stufe/Zeit darunter, Blättern über `?seite=` und ↑↓/PageUp/PageDown, Fußzeile „Seite x / y · N Gerichte“.
2. **Lange Namen `/tv/essen/alltag`, `/essen/kisten/alltag`:** `shortenDishName`-Ellipsis entfernen, Namen bis 46/60 Zeichen vollständig, längere per Umbruch (kein `text-overflow`/`line-clamp`-Ellipsis).
3. **Verborgene Dialog- und Spielschirme:** rohe kleine Schriftwerte in `packs.css`, `dishsheet.css`, `quickTask.css`, `world-diorama.css`, `familieparty*` durch Design-Tokens (`--ds-type-mobile-*`/`--ds-type-tv-*`) ersetzen, kleine Werte ≥ 16 px (TV ≥ 28 px). Schirme mit Playwright öffnen und messen.
4. **`scripts/tv-welle-i-check.mjs`:** alle 19 Bühnen inkl. `/tv/essen/alltag`, `/tv/essen/duell`, `/tv/essen/sammlung`, `/tv/rueckblick`, `/tv/familieparty`.
5. **QA-Leerzustände:** Testdaten-Skript (nur QA-DB) für leere Zustände auf `/heute`, `/muell`, `/meine`, `/kalender`, `/woche`; mit Playwright als Gast/QA-Nutzer prüfen und belegen.
6. **Belege:** alle Skripte neu laufen lassen (`design-t`, `design-rs`, `design-pq`, `tv-welle-i`, `assets:check`, `tsc`, `build`, `test`), Screenshots `screenshots/abnahme-2/`, Protokoll `docs/abnahme-teil-1.md` nachtragen.
7. **Live:** Typen auf Server-Kopie prüfen, `main` mit `freebuff/stand-2026-12-22` mergen (`app/dev/familieparty` mit `devKaufAction`/`devItemAction` erhalten und Aufrufer anpassen), Build im Hintergrund, `/tmp/build.log`, health und Seiten prüfen.

## Abnahmekriterien
- `design-pq-check` meldet für `/tv/essen/sammlung` 0 abgeschnittene Textboxen; 21 → 8 Karten/Seite, Fußzeile korrekt.
- Keine Ellipsis mehr auf `/tv/essen/alltag` und `/essen/kisten/alltag`; lange Namen vollständig.
- Keine rohen `font-size`-Werte < 16 px in den genannten CSS-Dateien; geöffnete Schirme messen ≥ 16 px (Handy) bzw. ≥ 28 px (TV).
- `tv-welle-i-check` prüft 19 Bühnen × 2 Auflösungen = 38 Fälle, alle grün.
- Leere Zustände auf den fünf Seiten im Browser belegt.
- `tsc`, `build`, `test`, `assets:check`, `design-t`, `design-rs`, `design-pq` grün.
- Live: Health 200, Seiten 200, Container healthy, Commit-Hash notiert.

## Regeln
Palette unverändert, keine neuen Abhängigkeiten, keine Emojis, kein Neon, keine KI-Bilder, keine Tokens/Passwörter im Repo oder in der Antwort, kein Deploy vor grünem Build.

## Ergebnis (23.12.2026)

- Code fertig: 4×2-Sammlung, vollständige Gerichtnamen, Tokens statt roher Kleinschrift, 42 TV-Fälle, QA-Leerstand `hausboard_leer`.
- Prüfungen grün: `design-t` (61/61, 19/19), `design-rs` (61/61, 19/19), `design-pq` (56/56, 19/19, Sammlung `clipped=0`), `tv-welle-i` (42 Fälle, 0 Fehler), `assets:check`, `tsc`, `build`, `npm test` (251 Dateien, 1732 Tests).
- Belege: `tmp/r26-abnahme.log`, `tmp/r26-screens.log`, `tmp/r26-leer.log`, `screenshots/abnahme-2/`; Protokoll in `docs/abnahme-teil-1.md`.
- Live-Rollout: blockiert, weil in der Umgebung kein SSH-Schlüssel/Passwort für `root@167.233.173.198` liegt (`Permission denied (publickey,password)`); Branch ist committet und gepusht.
