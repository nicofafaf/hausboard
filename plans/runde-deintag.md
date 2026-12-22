# Runde 9 – Dein Tag, Müllkarte, Sonntagsritual

Basis `origin/freebuff/runde-taler` (`a08de51`), Branch `freebuff/runde-deintag`.
Kein Deploy, kein Merge nach `main`.

## Was gebaut wurde

- **Müll in Prisma**: `WasteAppointment` (kind, date, unique kind+date) und
  `WasteCycle` (kind @id, rhythm, startOn). Migration `20261222210000_runde_deintag`.
  Reine Regeln in `lib/muell/karte.ts` (4 Arten mit `--waste`-Farben, Vorausrechnung
  weekly / every_2_weeks / every_4_weeks aus Stichtag, 120-Tage-Horizont, Dedupe,
  „Heute/Morgen/in N Tagen“, leerer Zustand). DB/CRUD in `lib/muell/store.ts`,
  Admin-Actions mit `requireAdmin` in `lib/muell/actions.ts`.
- **Admin-Pflege**: 5. Tab „Müll“ in `/verwalten` (`/verwalten?tab=muell`,
  `MuellManager`): Termin anlegen/löschen, Art und Datum wählen, optional Rhythmus
  je Art. `VerwaltenDeck` bekommt den Tab-Inhalt als ReactNode-Prop von der
  Server-Page.
- **Müllkarte**: `MuellKarte` auf `/tag` (kompakt: nächster Termin groß, 2 folgende,
  „Noch N weitere Termine“) und `/haus` (volle Folgeliste). Leer: „Keine Termine
  gepflegt.“ + Knopf „Termine nachtragen“ (nur Admin sieht den Knopf).
- **`/tag`**: Kopf mit Vorname, Wochenpunkten, Taler, Gerätedienst; heute fällige
  eigene Aufgaben direkt abhakbar (`completeDeinTagTaskAction`, Sitzung entscheidet
  die Person, Tipp gilt als Bestätigung wie im Aufgaben-Blatt), erledigte abgesetzt;
  „Als Nächstes“ + Müll-Hinweis; bei vielen Aufgaben die ersten 3 direkt, Rest per
  „Alle N Aufgaben zeigen“ (Details). Einstiege: Kachel auf Startseite und `/haus`,
  Sonntags-Hinweis auf Startseite und `/tag` nur am Sonntag.
- **Sonntagsritual `/sonntag`**: URL-Schritte `?schritt=0..3`.
  (a) `finishWeekAction` → `ensureWeeklyTalerBonus` (idempotent über `ref`),
  (b) Rückblick aus `loadTalerWeek`, (c) Budget über `parseEuroToCents` +
  `setMealBudgetCents`, (d) Rotation + Müll der neuen Woche. Weiches Einblenden,
  Messing-Fortschritt, keine Konfetti/Emojis/Neon.
- **TV**: `/tv/muell` (`MuellTv`, nächster Termin riesig, folgende Termine) und
  `/tv/sonntag` (`SonntagTv`, 4 Bereiche per Wischen/Pfeiltasten/Weiter). Beide
  melden sich über `useTvPageReport` an `/api/tv/remote/report` und hören
  `/api/tv/buehne` – so stehen sie in der Fernbedienungs-Vorschau, und jede neue
  Eingabe führt zurück auf `/tv/buehne`.
- **Fernbedienung**: `TV_REMOTE_PAGES` (`muell`→`tvmuell`, `sonntag`→`tvsonntag`),
  neue Befehlsart `{kind:"page", page}`, neue Stufen in `TV_STAGES`; zwei Tasten
  unter „TV-ANSICHTEN“ in `TvRemote`. Die 7 bisherigen Bereiche unverändert.

## Entscheidungen und Gelerntes

- **Am Sonntag wird die laufende Woche abgeschlossen.** `ensureWeeklyTalerBonus`
  nimmt die Vorwoche von `dayKey`. Am Sonntag ruft das Ritual deshalb
  `sonntagRitualDay(dayKey)` (= Montag danach) auf, sonst wäre am 27.12. die KW 51
  statt der KW 52 abgeschlossen worden. Unter der Woche bleibt der Tag selbst.
  Test in `lib/deintag/deintag.test.ts`.
- **Bestehende Taler-Logik nicht nachgebaut**: `loadTalerWeek` bucht die Woche
  bereits beim Laden idempotent. Der Knopf „Woche abschließen“ meldet ehrlich
  „Woche abgeschlossen – nichts doppelt gebucht.“, wenn nichts Neues zu buchen war.
- **Direktes Abhaken in `/tag`** muss `confirm: true` entsprechen
  (`completeTaskForPersonAction`), sonst verschwinden gemeinsame Aufgaben nach
  einem Tipp als offene Meldung, statt abgesetzt unter „erledigt“ zu stehen.
- **Leere Müllkarte ohne erfundene Termine**; Rhythmus nur aus gepflegtem Stichtag,
  nie geraten.
- **TV-Seiten außerhalb der Bühne** brauchen die Meldung an die Fernbedienung
  selbst (`useTvPageReport`); ohne sie fehlen Titel/Hinweis in der Vorschau.
- `body:has(.tagpage|.snt|.mtv|.stv)` blendet die Shell aus – gleiche Technik wie
  bei den TV-Seiten der Vorrunden.

## Prüfungen

Siehe `messwerte.md`: tsc 0, 232 Testdateien / 1625 Tests, Build 0,
`migrate deploy` und `migrate reset` in leerem Schema, Playwright-Messung mit
0 Konsolenfehlern, Screenshots in `screenshots/runde-deintag/`.

## Offen

- Sehr lange Tageslisten auf `/tag` klappen auf; aufgeklappt scrollt die Seite.
- Kein Export, kein Push, kein Import externer Termine.
