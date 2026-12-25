# Runde: Letzte TV-Funktionsseiten im Keyart-Muster (2026-12-25/26)

Die sechs letzten TV-Funktionsseiten stehen jetzt im Keyart-Muster der bestehenden TV-Seiten:
`/tv/essen/[box]`, `/tv/essen/sammlung`, `/tv/essen/duell`, `/tv/zug/ziehen`, `/tv/sonntag/ritual`,
`/tv/erinnerung/abend`. Vollflächiges Keyart mit dunklem Verlauf links und unten, oben links HAUSBOARD mit
Messing-Raute, oben rechts Uhr, links kleines Messing-Datum, großer Serifentitel, Messingstrich, ein Satz Status,
ruhiges Feld mit 1-px-Messingkante; unten Karten mit Goldfokus. Funktionen und Inhalte bleiben vollständig.
`plans/design-neu-2026-12-25.md` gibt es im Repo nicht; die Bauformel stammt aus den vorhandenen Keyart-Seiten
und der gemeinsamen Hülle.

## Dateien

- Neu: `components/tv/TvKeyart.tsx` und `components/tv/tv-keyart.css` (gemeinsame Hülle aller sechs Seiten,
  Kopf mit Marke/Uhr, Titelblock, Bühne, Fußzeile, `useTvKeyartBack` wie TvBackMemory, reduzierte Bewegung).
- Box: `components/wochenpack/WeekPackTv.tsx`, `components/wochenpack/tv-box-keyart.css`, `app/tv/essen/[box]/page.tsx`.
- Sammlung: `components/essen/TvCollection.tsx`, `components/essen/tv-sammlung-keyart.css`.
- Duell: `components/tv/TvDuell.tsx`, `components/tv/tv-duell-keyart.css`, `app/tv/essen/duell/page.tsx`.
- Zug: `components/zug/TvZug.tsx`, `components/zug/zug-tv.css`.
- Sonntag: `components/tv/SonntagTv.tsx`, `components/tv/sonntag-tv.css`.
- Abend: `components/tv/TvReminder.tsx`, `components/tv/tv-abend-keyart.css`, `components/waste/WasteReminderCard.tsx`
  (kompakter TV-Zweig, Handy-Zweig unverändert), `app/tv/erinnerung/abend/page.tsx`.
- Prüfung: `scripts/tv-funktionen-check.mjs`, `screenshots/tv-funktionen-keyart/` (Screenshots + `messung.json`).
- Keyarts: nur vorhandene Bilder der Mutterseiten (`essen.jpg`, `zug-detail.jpg`, `sonntag-detail.jpg`,
  `erinnerung-detail.jpg`), alle bereits in `docs/asset-herkunft.md`. Keine neuen Bilder, keine fremden Quellen.

## Funktionen

- Box: Phase mit Gericht, „Nächster Zug“/„Beliebt“, Aktionen als Karten (`aktion-haupt`, `aktion-neben`).
- Sammlung: 8 Artikelkarten mit Goldfokus, Filter, Blättern, Sprung zurück zu `/tv/essen`.
- Duell: leerer Zustand als ruhiges Feld; laufendes Duell nutzt dieselben Karten (a/b).
- Zug: drei Personen-Karten, Goldfokus, Pfeiltasten, Ton an/aus, Wochenzug-Phasen und Animation bleiben erhalten.
- Sonntag: vier Schritte als Karten (Abschluss, Rückblick, Budget, Ausblick), Inhalt im ruhigen Feld,
  Zurück/Weiter, Abschluss-Overlay (Portal, `role="dialog"`) wie bisher.
- Abend: Mülltermine und Tagesaufgaben/Wochenstart als Karten; Detailfeld mit den echten Formularen
  (Zusage je Person, Erledigt), 45-s-Auto-Rückweg und Berührung außerhalb der Bedienfläche.
- Esc und Backspace führen direkt zu `/tv` und aus der Mutterseite zurück zur Mutterseite (TvBackMemory).

## Prüfung

`node scripts/tv-funktionen-check.mjs` (Playwright 1280×720 und 1920×1080, `screenshots/tv-funktionen-keyart/messung.json`):
- alle sechs Seiten laden; Titel, Datum in Messing, Marke, Uhr, Strich, Status, Feld, vollflächiges Keyart;
- Schrift ab 28 px, Ziele ab 56 px, Kontrast ab 4,5:1, nur die vier Palettefarben, kein Scrollen, nichts angeschnitten;
- Goldfokus 2 px Messing ohne Leuchtschein, Karten wechselbar, Sonntag alle vier Schritte und Overlay,
  Abend alle vier Karten mit Formularen/Feldern, Tab erreicht die Formular-Knöpfe;
- Esc/Backspace direkt und aus der App, `prefers-reduced-motion` (Übergangsdauer praktisch 0);
- Screenshots beider Größen je Seite plus Sonntag-Ausblick/-Abschluss und Abend-Heute.

Ergebnis: 0 Fehler bei 1280×720 und 1920×1080; Messwerte in `screenshots/tv-funktionen-keyart/messung.json`.
`npx tsc --noEmit` und `npm run build` grün. `npx vitest run`: die bekannten 7 roten Testdateien
(avatar3d, design/hb, design/tokens, familieparty/stage-shell, push/notifications, settings/family-codes, shell/today)
plus zwei Zeitgrenzen-Tests (`lib/wochenpack/preferences.test.ts` ~40 s bei 40-s-Limit und
`lib/wochenpack/stages.test.ts` ~6 s bei 5-s-Limit), die in dieser VM knapp über der Zeitgrenze liegen und mit
`--testTimeout=60000` beide grün sind (13 Tests). Keine dieser Dateien wurde in dieser Runde geändert.

## Hinweis zur Prüfdatenbank

Der lokale TV-Prüfstand lag auf dem 25.12.; während der Prüfung sprang die Berliner Zeit auf den 26.12., dadurch
fielen die drei Mülltermine („Morgen“/„in 1 Woche“) aus dem Abend-Reminder. Für den Durchlauf wurden die
Mülltermine der lokalen Testdatenbank vorübergehend um einen Tag verschoben und danach wieder zurückgesetzt.
Die Abend-Screenshots zeigen deshalb 27.12.2026/02.01.2027; die App-Logik ist unverändert.

## Schwachpunkte

- Die sechs Seiten nutzen die neue gemeinsame Hülle `TvKeyart`; die älteren Keyart-Seiten haben noch ihre eigenen
  Rahmen und wurden nicht umgestellt.
- Abend: Tagesabschluss ist live geprüft; der Wochenstart-Zweig ist strukturell erhalten, wurde lokal aber nicht
  live durchgespielt. Duell ist lokal nur im leeren Zustand vorhanden (kein laufendes Duell in den Testdaten).
  Box-Phasen (Fan/Regal) und Zug-Animation/Ergebnis wurden nicht live ausgelöst, um die lokalen Daten nicht zu verändern.
- Sammlung: Pfeiltasten bewegen den Goldfokus über die Artikelkarten; Filter und Blättern sind echte Knöpfe
  (die alten Tastenkürzel für Filter/Seiten sind damit teilweise abgelöst).
- Am Sonntag schließt Esc im Abschluss-Overlay das Overlay und geht zugleich zurück (wie zuvor beim Overlay-Verhalten).
- Alte, nicht mehr genutzte CSS-Regeln der früheren TV-Seiten (`collection.css`, alte `.tvw`/`.stv`-Teile in
  `tv-frame.css`) stehen noch im Repo; das Prüfskript braucht für den Abend-Teil eine Testdatenbank mit drei
  aktuellen Müllterminen.
