# Messwerte Runde „Kaputte Stellen und Zahlenabgleich“

Datum: 22.12.2026
Basis: `origin/freebuff/a4705c8bb083f1d747c9adb7` (Commit `994a5c4`)
Gemessen mit Playwright (390×844, 2×) als angemeldeter Nico (`ADMIN`).

**Wichtig:** Die „Vorher“-Werte sind live auf https://hausnsu.de gemessen. Die
„Nachher“-Werte sind auf dem eigenen Branch mit lokaler Postgres-Datenbank und
Seed gemessen. Es gab keinen Live-Deploy; live ist unverändert. Für die
Nachher-Messung wurden 7 echte Gerichte in die lokale DB gesetzt (die CSV fehlt
im Repo), eine Erledigung für Nico diese Woche (5 Punkte) und die Test-/Gast-
Konten `TEST` und `Biggi` angelegt, um Filter und Wochenpunkte zu prüfen.

## Die sieben Punkte

| # | Stelle | Vorher (live) | Nachher (Branch, lokal) |
|---|---|---|---|
| 1 | `/haus` Gruppierung | 31 offen; Gruppen: „Heute 24“, „Diese Woche 2“, „Ohne Punkte 5“; Wochenaufgaben standen unter Heute | 30 offen (davon 1 erledigt); Gruppen: „Heute fällig 14“, „Diese Woche 9“, „Später 2“, „Ohne Punkte 5“; Summe = 30 |
| 2 | `/haus` Wochenpunkte | „Diese Woche: Nico – Selina – Lukas –“, „Noch keine Punkte diese Woche.“ | „Nico 5 Punkte“, „Selina 0 Punkte“, „Lukas 0 Punkte“; Meta „5 Punkte“ |
| 3 | Startseite | „Heute dran: 29 offen“ ohne Punkte, dazu 0 Punkte | „28 offen · 71 Punkte offen“; Wochenzeile „5 Punkte diese Woche“ – beide aus `buildWahrheit` |
| 4 | `/mehr` | HTTP 404 | HTTP 200; Links: `/einstellungen`, `/gast-info`, `/personen` (nur Admin), Installationstext + `InstallHint`, „Abmelden“ |
| 5 | `/verlauf`-Filter | Live beim Messen: nur „Alle, Nico, Selina, Lukas“ (Fehler live nicht mehr sichtbar). Branch-Regel ließ aber `TEST` (Rolle ADMIN) und Dubletten zu | Mit `TEST` und `Biggi` in der DB: nur „Alle, Nico, Selina, Lukas“; kein `TEST`, kein `Biggi`/`Gregor`/`Kai`/`Kevin` im Text |
| 6 | `/essen` | Live: „1 von 7 Gerichten.“ (Pack vorhanden). Branch-Code ohne Pack zeigte „Noch kein Gericht.“ | Ohne Pack, mit 7 Rezepten: „7 Gerichte in der Speisekarte.“ und 7 echte Gerichte; Leerzustand nur bei 0 Rezepten |
| 7 | `/woche` | Nico 9 offen, Selina 0 offen mit „Keine Aufgaben in dieser Gruppe.“ | Nico 15 offen · 22 Punkte, Selina 7 offen, Lukas 6 offen, Gemeinsam 20 offen; keine leere Gruppe, keine falsche Personenzuordnung |

## TV-Prüfung 1920×1080

| Seite | Dokument | Inhalt | Kleinste Schrift | Text < 28 px |
|---|---|---|---|---|
| `/woche` (TV-Ansicht) | 1920×1080, kein Scrollen | kein Scrollen | 28 px | 0 |
| `/mehr` (neu) | 1920×1080, kein Scrollen | kein Scrollen | 15 px (nur Shell-Navigation/Zurück), Inhalt 28 px | 7 (Shell) |
| `/haus` | kein Dokument-Scrollen | `.detail__main` scrollt (2023 px > 906 px) | 12 px | 159 |
| `/essen` | 2045 px hoch | Seite scrollt | 15 px | 52 |
| `/` | 1920×1080 | kein Scrollen | 13 px | 29 |
| `/verlauf` | 1920×1080 | kein Scrollen | 15 px | 18 |

Offen: `/haus` und `/essen` scrollen am TV weiterhin; kleine Schriften liegen in
der bestehenden Shell bzw. bestehenden Seiten und wurden in dieser Runde nicht
umgebaut (Auftrag: nur die sieben Punkte).

## Screenshots

Unter `screenshots/runde-kaputte-stellen/`:

- `01-haus-gruppen-390.png` – Gruppen „Heute fällig“ usw.
- `02-haus-punkte-390.png` – Wochenpunkte pro Person
- `03-start-390.png` – Startseite mit offen + Punkten
- `04-mehr-390.png` – neue Mehr-Seite
- `05-verlauf-390.png` – Filter nur mit Bewohnern
- `06-essen-390.png` – echte Gerichte aus der Speisekarte
- `07-woche-390.png`, `07-woche-selina-390.png`, `07-woche-lukas-390.png` – Wochenplan pro Person
- `tv-haus-1920.png`, `tv-mehr-1920.png` – TV-Kontrolle

## Offene Punkte

- `speisekarte/wochenpack-gerichte.csv` fehlt im Repo. `/essen` fällt daher auf
  die Rezepte in der Datenbank zurück; die Live-DB hat 2742 Gerichte.
- `components/shell/BottomNav.tsx` und `lib/shell/nav.ts` wurden nicht geändert.
- Kein Live-Deploy; live zeigt weiter die alten Werte.
