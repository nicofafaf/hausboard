# Runde BD: Bibliothek auf zehn Spiele

- Neu: spurfolge, gleichklang, halteband, signalwechsel, saatkorb in
  lib/familieparty/minigames/bibliothek.ts (BIBLIOTHEK_MODULES).
- TV-Bühnen liegen in components/familieparty/tvstage/FlagshipStage.tsx;
  jede Bühne braucht dort einen Zweig und einen Klang in CUE.
- Handy: components/familieparty/minigame/MinispielRahmen.tsx ist der
  gemeinsame Rahmen; jeder Modus in MinigamePad hängt darunter.
- Messung: Testpartie über /dev/familieparty?code=...&a=minigame&spiel=<id>
  (nur mit FP_DEV_ROUTE=1), TV 1920x1080, Handys 390x844.
- Ergebnis BD: TV-Text min 28 px, Handy-Text min 16 px, Knöpfe min 44 px,
  Rahmen 560 px hoch, kein Rahmeninhalt unter y=780.
