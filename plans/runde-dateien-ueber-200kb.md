# Runde: ungenutzte Dateien über 200 KB entfernen

Basis: `freebuff/stand-2026-12-22` bei `455c11c`. Kein Deploy.

## Auftrag

Alle Dateien über 200 KB (204.800 Bytes) finden, die von der laufenden App
(Next.js-Build, `public/`, TV- und Handy-Seiten) weder referenziert noch
importiert werden. Jeden Kandidaten nachprüfen, pro Kandidat ein eigener
Commit. Nichts löschen, was in `plans/`, `screenshots/`, `keyarts/`,
`public/kulissen/`, `public/` als Asset oder in Tests gebraucht wird.
Screenshots und Keyarts nur löschen, wenn sie nirgends referenziert werden.
Im Zweifel behalten.

## Vorgehen

1. Bestand: `git ls-files`, `stat`, alle Dateien > 204.800 Bytes →
   **2271 Dateien, 1.447.000.993 Bytes (1.380,0 MiB)**. Davon 1984 in
   `screenshots/`, 198 in `docs/screenshots/`, 89 in `public/`, `docs/`,
   `plans/`, `tmp/`, `prisma/`.
2. Referenz-Scan über alle Textdateien des Repos (Code, Skripte, `plans/`,
   `docs/`, `data/`, HTML/CSS/JSON, Tests; `package-lock.json` und
   `screenshots/` ausgenommen):
   - Dateiname (Basename) irgendwo genannt → referenziert, bleibt.
   - Ordner der Datei (Pfad oder Name, auch in `path.join(...)`) irgendwo
     genannt → Ordner ist ein dokumentierter/erzeugter Screenshot- oder
     Asset-Ordner, bleibt.
3. Für jeden übrig gebliebenen Ordner zusätzlich per `git grep` nach dem
   Ordnernamen (mit und ohne Anführungszeichen) in `scripts/`, `tmp/`,
   `plans/`, `docs/` geprüft, damit auch `path.join("screenshots", name)`
   auffällt.
4. Ergebnis: **28 Screenshot-Ordner (254 Dateien > 200 KB, 122.734.037
   Bytes)** werden nirgends genannt, und **`public/vendor/draco/`**
   (3 Dateien, 1.063.920 Bytes) wird laut
   `public/assets/familieparty3d/README.md` seit Runde 64 (Meshopt) vom
   Brett nicht mehr geladen; kein Code fragt `/vendor/draco/` an,
   `scripts/runde-64-check.mjs` prüft nur, dass keine Anfrage dorthin geht.

## Gelöscht (je Datei ein Commit, `chore: ungenutzte Datei <Pfad> entfernen`)

| Ordner | Dateien > 200 KB | Bytes | MiB |
| --- | ---: | ---: | ---: |
| `screenshots/fp-show/` | 62 | 24.159.299 | 23,04 |
| `screenshots/tv-layout/` | 22 | 10.128.792 | 9,66 |
| `screenshots/runde-kaputte-stellen/` | 10 | 9.462.675 | 9,02 |
| `screenshots/design-n/` | 4 | 9.444.425 | 9,01 |
| `screenshots/runde-kisten/` | 17 | 8.298.171 | 7,91 |
| `docs/screenshots/heilbronn/` | 13 | 7.468.223 | 7,12 |
| `screenshots/runde-mythic/` | 17 | 7.391.627 | 7,05 |
| `screenshots/runde-11/` | 11 | 5.911.923 | 5,64 |
| `screenshots/haus-app/` | 8 | 5.279.909 | 5,04 |
| `screenshots/runde-wochenzug/` | 14 | 4.164.132 | 3,97 |
| `screenshots/design-p/` | 9 | 3.989.614 | 3,80 |
| `screenshots/baustein-2/` | 5 | 3.810.514 | 3,63 |
| `docs/screenshots/wochenpack/` | 9 | 3.534.993 | 3,37 |
| `screenshots/design-h/` | 10 | 3.131.064 | 2,99 |
| `screenshots/runde-tv-koppeln/` | 5 | 2.483.143 | 2,37 |
| `screenshots/runde-rotation/` | 6 | 2.444.055 | 2,33 |
| `screenshots/runde-taler/` | 6 | 1.746.313 | 1,67 |
| `screenshots/essen/` | 3 | 1.586.627 | 1,51 |
| `screenshots/runde-ap-vorher/` | 3 | 1.256.907 | 1,20 |
| `screenshots/runde-ao/` | 3 | 1.254.036 | 1,20 |
| `screenshots/start-desktop/` | 2 | 1.176.037 | 1,12 |
| `screenshots/kiste/` | 4 | 1.086.116 | 1,04 |
| `screenshots/runde-ah/` | 1 | 968.546 | 0,92 |
| `screenshots/fp-handy/` | 4 | 897.077 | 0,86 |
| `screenshots/runde-e/` | 2 | 542.176 | 0,52 |
| `screenshots/anmeldung/` | 2 | 473.554 | 0,45 |
| `screenshots/tv-kopplung/` | 1 | 410.498 | 0,39 |
| `screenshots/runde-12/` | 1 | 233.591 | 0,22 |
| **Summe Screenshots** | **254** | **122.734.037** | **117,05** |

Dazu ein Commit `chore: ungenutzten Draco-Decoder public/vendor/draco entfernen`:
`draco_decoder.js` (719.410), `draco_decoder.wasm` (285.747),
`draco_wasm_wrapper.js` (58.763) = **1.063.920 Bytes (1,01 MiB)**.

**Frei geworden: 257 Dateien, 123.797.957 Bytes = 118,06 MiB (123,8 MB).**
Dateien > 200 KB im Repo: 2271 (1.447.000.993 Bytes) → 2015 (1.323.261.799
Bytes). 255 Commits (`455c11c..HEAD`), 254 Datei-Commits und ein
Ordner-Commit.

## Behalten und warum (im Zweifel behalten)

- **Nur in Doku/Plänen genannt:** `public/art/keyart/hdri/artist_workshop_2k.hdr`
  (6,4 MB, in `docs/asset-herkunft.md`, `docs/keyart-richtungen/index.html`,
  `docs/weltklasse-plan.md`), `public/art/keyart/heute-v1.png` und
  `heute-v1-1280x720.png`, `public/art/keyart/tex/wood_table_001_*.jpg`,
  `docs/keyart-richtungen/master-1920x1080-a.png` samt `a-` bis `e-*.png`.
  Als Assets nicht vom App-Code geladen, aber in Doku referenziert → bleiben.
- **In Tests/README/Generatoren genannt:** alle `public/assets/familieparty3d/*.glb`
  (`taler.glb` in `lib/familieparty/brett-assets.test.ts`, übrige in
  `public/assets/familieparty3d/README.md` und `*-generator.html`),
  `vendor/three.module.js`, `public/3d/*`, `public/images/wo-liegt-was/*`
  (`data/…/places.json`), `public/kulissen/kopfgeld-tisch.png`,
  `public/art/keyart/start/*`.
- **Datenbank:** `prisma/migrations/20261211200000_wochenpack/migration.sql`
  (1,6 MB) bleibt.
- **Prototypen:** `plans/prototypen/fonts/Inter.ttf`, `InterTight.ttf`
  (in `plans/prototypen/leitbild.css` referenziert).
- **Skript-Arbeitsdatei:** `tmp/ar-haushalt.png` (in `tmp/ar-ui3.mjs`).
- **Screenshot-Ordner, die von Skripten/Plänen genannt werden:** z. B.
  `screenshots/tv-erreichbarkeit/` (Check schreibt dorthin),
  `screenshots/runde-ba/`, `runde-bb/`, `design-r/`, `tv-*-keyart/` usw.
  – Ordner in `plans/`, `scripts/` oder `tmp/` genannt → alle Dateien bleiben.
- **`screenshots/design-i/vorher/`** (19 Dateien > 200 KB, 5,4 MB): der
  Nachbarordner `design-i/nachher/` ist Standard-Ausgabe von
  `scripts/tv-welle-i-check.mjs`; „vorher“ ist die Vorher-Hälfte derselben
  Reihe → bleibt.
- **`public/vendor/draco/` gelöscht**, die zugehörige Zeile in
  `public/assets/familieparty3d/README.md` bleibt als Hinweis stehen.

## Offen (nicht in dieser Runde gelöscht)

- **`docs/screenshots/` direkt:** 180 nicht einzeln referenzierte Bilder
  über 200 KB (142,2 MB, z. B. `stage-*.png`, `p19-*.png`, `detail-*.png`,
  `familieparty-*.png`). Der Ordner ist in `docs/FAMILIEPARTY_STAND.md` und
  Skripten als Ablage genannt, einzelne Namen werden nicht mehr genannt →
  im Zweifel behalten. Kandidaten für eine eigene Runde nach Prüfung, welche
  Doku-Seite weggefallen ist.
- **Kleine Dateien (< 200 KB) in den gelöschten Ordnern** und andere
  unreferenzierte Dateien unter der Grenze: nicht angefasst (Auftrag: über
  200 KB). In den 28 Ordnern bleiben z. B. `screenshots/fp-show/` mit 40
  kleinen Dateien, `runde-11/` mit 18, `runde-tv-koppeln/` mit 17.
- **Einzelne Dateien in genannten Ordnern**, deren Name nirgends vorkommt
  (196 Dateien, 85,2 MB, z. B. in `screenshots/fp-show/`,
  `runde-kisten/`, `runde-mythic/`): Ordner ist referenziert → bleiben.

## Prüfungen

- `npx tsc --noEmit` → 0.
- `npx vitest run lib/familieparty/brett-assets.test.ts lib/shell/areas.test.ts`
  → 2 Dateien, 26 Tests grün.
- `npm run build` → 0 (Compiled successfully in 2.6 min).
- `npm run check:tv` → **19 grün, 0 rot**, Dauer 12:16 min, `EXIT=0`
  (u. a. `tv-alle-seiten-check`, `tv-erreichbarkeit-check`,
  `handy-fehlwege-check`, `tv-spieluebergang-check`).
- Kein Deploy.
