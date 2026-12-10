# HausBoard: Masterplan

Stand: 10. Dezember 2026

HausBoard ist eine Familien-App: Haushalt, ein Partyspiel am Fernseher, eine
Spiele-Bibliothek, eine Welt und die Technik dahinter. Live:
<https://167-233-173-198.sslip.io>.

## Die fünf Teile

| Teil | Routen | Code |
| --- | --- | --- |
| Haushalt | `/heute`, `/woche`, `/verlauf`, `/haus`, `/bereich/*`, `/figur`, `/einstellungen`, `/haushalt`, `/muell` | `app/(shell)/`, `lib/haushalt/` |
| FamilieParty (Flaggschiff) | `/familieparty`, `/familieparty/spiel`, `/familieparty/spiel/tv`, `/spiele/familieparty/[code]`, TV, Zuschauer | `app/familieparty/`, `lib/familieparty/`, `components/familieparty/` |
| Spiele-Bibliothek | `/spiele`, `/spiele/solo`, `/spiele/beitreten`, `/spiele/[game]` | `app/spiele/`, `lib/games/`, `components/spiele/` |
| Welt | `/weltkarte`, `/wo-liegt-was`, `/spiele/welt` | `app/(welt)/`, `lib/welt/`, `lib/spielewelt/`, `components/welt/` |
| Technik | `/api/health`, `/api/events`, `/api/push`, `/tv` | `app/api/`, `lib/push/`, `lib/db/` |

## Ordnerstruktur

```
app/(shell)/        Haushalt: Konsole und ihre Bereiche
app/familieparty/   Partie, Brett, TV, Zuschauer
app/spiele/         Bibliothek, Solo, Beitritt, Raum
app/(welt)/         Weltkarte und Wo liegt was (URLs bleiben /weltkarte, /wo-liegt-was)
app/api/            health, events, push, spiele, welt, muell, qr, sicherung
components/shell/   Rahmen der Konsole
components/familieparty/  Pad, TV, Brett, Rennen
components/spiele/  Raum-Controller, TV, Memory
components/welt/    Diorama, Fahnen, Spielewelt-Bühne
components/ui/      Kopf, Navigation, Hinweise
lib/haushalt/       Aufgaben, Räume, Müll, Einkauf, Punkte
lib/familieparty/   Brett, Ökonomie, 30 Minigames
lib/games/          Raum-Engine für Quiz, Reaktion, Wer bin ich
lib/welt/           Orte, Karte, Wo liegt was
lib/shell/          Die sechs Bereiche und ihre Karten
lib/push/, lib/db/  Push und Datenbank
docs/               masterplan.md, ECC_PLAN.md, familieparty/, pruefung/
```

## Drei Regeln

1. **Eine Spiel-Engine.** FamilieParty läuft über `lib/familieparty/logic.ts`;
   die Spielewelt hat mit `lib/spielewelt/` eine eigene, kleine Engine; alles
   andere teilt `lib/games/engine.ts`. Kein zweites Brett, keine zweite
   Partylogik. Der lokale v2-Kern wurde am 10. Dezember 2026 entfernt;
   `/familieparty/brett` leitet auf `/familieparty`.
2. **Eine Navigationsquelle.** `lib/shell/areas.ts` bestimmt die sechs
   Bereiche, `lib/shell/games.ts` die Spiele-Karten. Keine Route wird an zwei
   Stellen gepflegt.
3. **Ein Doku-Ort.** Dieser Masterplan ist der Einstieg. Details stehen in
   `docs/FAMILIEPARTY_STAND.md`, `docs/familieparty/`, `docs/WELTKARTE.md`,
   `docs/SPIELEWELT.md` und `docs/ECC_PLAN.md`.

## Abnahme

- [ ] `npm test` grün; jede gelöschte Testdatei gehörte zu gelöschtem Code.
- [ ] `npx tsc --noEmit` ohne Fehler.
- [ ] `npm run build` ohne Fehler.
- [ ] Jede Route aus `lib/shell/areas.ts` liefert 200 oder eine gewollte
      Weiterleitung.
- [ ] Keine gelöschte Route ist in `app/`, `components/` oder `lib/` verlinkt.
- [ ] Öffentliche URLs unverändert.
- [ ] Ein Commit je logischem Schritt, deutsche Nachricht.

## Prüfplan

Der Prüfplan steht in `docs/ECC_PLAN.md`. Er ist im Repository-Stand
`6c02098` nicht vorhanden; bis er vorliegt, gelten die Punkte oben.

## Nicht mehr im Projekt

Kartentisch (Schwimmen, Poker), alter Partymodus, Räume, Spielabend,
Hausrallye, Rallye und die Abendspiele sind am 9. Dezember 2026 entfernt.
FamilieParty und die Spielewelt ersetzen sie.

Der lokale v2-Brettabend (`lib/familieparty/board-engine`, `game-v2`,
`economy-v2`, `items-v2` und `components/familieparty/v2/`) ist am
10. Dezember 2026 entfernt. Live bleibt nur der Raum mit Code.
