# Runde 28 – Welle W (Anmeldung und erster Start) und Welle X (Das Haus als Schau-Stück)

## Ziel

Ein neuer Mensch ist in unter 30 Sekunden im Haus und fühlt sich dabei gut:
Personenauswahl mit Gesichtern, großes Code-Feld, warme Fehler, einmaliges
Profil (Name, Gesicht, Farbe), geführte TV-Kopplung in drei Schritten.
Das Haus wird auf `/haus/3d`, `/tv/haus` und den TV-Etagenbühnen zum
Blickfang: warmes Licht aus den Tokens, klare Raumnamen, ruhige Kamera,
sichtbare Auswahl, Etagenwechsel per Tipp und Fernbedienung.

## Welle W – Anmeldung und erster Start

- **Anmelden mit Code:** `components/auth/LoginFlow.tsx` (Personenauswahl als
  große Flächen mit `AvatarPortrait`, großes ruhiges Code-Feld, warme Sprache
  wie „Der Code passt nicht. Nochmal?“). `enterCodeAction` gibt ein Ergebnis
  zurück, die Oberfläche wechselt nach Erfolg direkt in den Start
  (`window.location.assign`). Server prüft weiter Code, Sperre und Rechte.
- **Profil beim ersten Mal:** `Person.profileDoneAt` (Migration), Route
  `/willkommen` mit `OnboardingFlow`: Schritt 1 Name, Schritt 2 Gesicht,
  Schritt 3 Farbe, danach „Fertig“ und Start. Ein Schritt pro Bildschirm,
  große Ziele.
- **TV-Kopplung:** `TvPairPage` und `TvRemote` als geführter Drei-Schritt-Moment
  (Code am TV zeigen, am Handy bestätigen, fertig). Zustände leer, falsch,
  abgelaufen, kein Code und Netz weg in warmer Sprache. Code bleibt
  sechsstellig, läuft nach fünf Minuten ab, gilt genau einmal.
- **Bedienung:** Handy-Ziele ≥ 44 px, TV-Ziele ≥ 56 px, TV-Ablauf mit
  Pfeilen, OK und Zurück; TV-Texte ≥ 28 px, kein Scrollen.

## Welle X – Das Haus als Schau-Stück

- **3D-Szene:** `HausScene.tsx` mit warmen Materialien und Licht aus
  `HAUS3D_PALETTE` (nur die vier Hausfarben), langsamer Kamera, Raumbeschriftung
  und sichtbar angehobenem, messingumrandetem ausgewähltem Raum. Kamera fährt
  bei Auswahl ruhig zum Raum; `prefers-reduced-motion` steht still.
- **TV-Etagen:** `/tv/haus` und die Etagenbühnen mit klarer Beschriftung,
  großen Zielen (≥ 56 px), Etagenwechsel per Pfeil/OK und Tipp, auswählbaren
  Räumen und sichtbarer Auswahl; kein Scrollen.
- **Ladezeit:** Messung mit Playwright am Handy (390×844, gedrosseltes WLAN
  über CDP), Ziel Haus 3D benutzbar < 3 s. LOD: geringere Auflösung,
  weniger Segmente, Beschriftung nur wo nötig; 3D lädt verzögert nach der
  sichtbaren Fläche.

## Testen und Belegen

- Tests zuerst: `lib/login/*.test.ts`, `lib/onboarding/profile.test.ts`,
  `lib/tv/pairing.test.ts`.
- `scripts/welle-wx-check.mjs`: Playwright-Szenarien „Wenn ich …, und …, dann
  sieht der andere …“ für Anmeldung, ersten Start, Kopplung und Haus-Auswahl,
  inkl. warmer Fehler, Kopplungszustände, reduced motion, Ladezeitmessung.
- Vorhandene Prüfungen: `design-t-check`, `design-rs-check`, `design-pq-check`,
  `tv-welle-i-check`, `assets:check`, `tsc --noEmit`, `npm run build`,
  `npm test`.
- Screenshots unter `screenshots/welle-w/` und `screenshots/welle-x/`,
  Ladezeit in `screenshots/welle-x/ladezeit.json`; kurzer Eintrag in
  `docs/abnahme-teil-1.md`.

## Grenzen

Kein Deploy, kein SSH. Farben unverändert, kein Neon, kein Glas, keine Emojis,
keine KI-Bilder, keine lizenzierten Pakete, keine Passwörter oder Tokens im
Repo.

## Messwerte (23.12.2026, QA-Build, Port 3012)

| Prüfung | Ergebnis |
| --- | --- |
| `scripts/welle-wx-check.mjs` | **bestanden, 0 Fehler:** Anmeldung mit 4 Gesichtern (min. 152×146 px), falscher Code warm „Der Code passt nicht. Nochmal?“, direkter Übergang nach `/willkommen`; Profil (Name, Gesicht, Farbe) gespeichert, zweites Gerät sieht „Wella“; TV-Kopplung in drei Schritten mit „kein Code“, „Netz weg“, „abgelaufen“, „Der Code passt nicht. Nochmal?“, „Fertig“ und am TV „Ein Handy ist gekoppelt.“; TV-Kopplungsseite minText 28 px, Ziele ≥ 56 px, kein Scrollen; Haus 3D am Handy mit 6 Raumnamen, Tipp-Auswahl, Kamerafahrt, Etagentaste und stillstehendem Modell bei reduzierter Bewegung; `/tv/haus` mit Pfeilen/OK/Zurück (Etage, Raum, zurück zur Bühne); TV-Bühne Haus 3D mit Pfeilen/OK/Zurück, minText 28 px, Ziele ≥ 56 px, kein Scrollen |
| Ladezeit Haus 3D am Handy | **1677 ms** im gedrosselten WLAN (390×844, 4 Mbit/s down, 1 Mbit/s up, 40 ms Latenz, CDP, Software-GL); 1076 ms lokal; Ziel < 3000 ms erfüllt; LOD niedrig (DPR 1–1,1, weniger Segmente) |
| `scripts/design-t-check.mjs` | **bestanden:** Handy 61/61 Seiten · 244/244 Zustände · TV 19/19 Bühnen · 76/76 Zustände · Fehler 0 |
| `scripts/design-rs-check.mjs` | **bestanden:** Handy 61/61 OK · TV 19/19 OK · Fehler 0 |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56 OK · TV-Flächen 19/19 OK |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** 42 Fälle, 0 Fehler, 0 Fehlschläge |
| `npm run assets:check` | bestanden (3D-Assets unverändert) |
| `npx tsc --noEmit` | 0 Fehler |
| `npm run build` | Exit 0 |
| `npm test` | 257 Testdateien, 1757 Tests grün (neu: `lib/login/people.test.ts`, `lib/login/messages.test.ts`, `lib/onboarding/profile.test.ts`, `lib/tv/pairing.test.ts` = 15 Tests) |

Screenshots: `screenshots/welle-w/` (16 Bilder: Anmeldung, warmer Fehler, Profil in drei Schritten, Start, Kopplung Handy/TV mit allen Zuständen, Fernbedienung) und `screenshots/welle-x/` (9 Bilder: Haus 3D Handy mit Auswahl und Etage, reduziert, WLAN, `/tv/haus`, TV-Bühne Haus 3D) sowie `screenshots/welle-x/ladezeit.json`.

## Offen

- Kein Deploy und kein SSH; Merge macht der Nutzer. Die Migration `20261223120000_profil_start` muss beim Merge mitlaufen (`prisma migrate deploy`).
- Prüfung auf echtem Handy und echtem TV sowie eine echte WLAN-Messung auf dem Zielgerät stehen aus (Messung hier: Chromium headless mit Software-GL und CDP-Drosselung).
- Bestehende Personen haben `profileDoneAt = null` und sehen den ersten Start nach der nächsten Anmeldung einmal.
