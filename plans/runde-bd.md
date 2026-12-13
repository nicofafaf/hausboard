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

## Runde BE
- Die zehn Spiele mit eigener Bühne stehen in FAMILY_MINIGAME_ACTIVE_IDS.
  Tests prüfen die Struktur (keine feste Zahl mehr): jedes Angebot hat Modul,
  Metasatz, Ziel; die zehn sind enthalten; Dauer kommt aus dem Modul.
- Beleg der Auswahl: ?only=wahl am Entwicklungszugang zeigt die drei Karten
  mit gameId und Titel (nur Dev). Partie 090683: Gleichklang, Bass-Takt,
  Blind-Stopp angeboten, Gleichklang gespielt.
- Messung: TV 28 px, kein Inhalt unter dem Spielrahmen (cut 0), Rahmen 560 px,
  Handy-Text 16 px, Knöpfe 48 bis 220 px, tiefster Knopf 686 px.

## Runde BF
- Übergänge: components/familieparty/tvstage/Uebergang.tsx (Runden-Zusammenfassung,
  Minispiel-Start 2,2 s), CSS-Motion in app/familieparty.css (Würfel, Karte,
  letzte Runde, Plätze nacheinander), prefers-reduced-motion schaltet alles ab.
- Messung: window.__bf sammelt {name,start,end}; ZugSequenz schreibt jede Phase.
  Gemessen: Würfel 447 ms, Lauf 360 ms. Offen: Rundenwechsel und Kartenzählung
  im Messlauf nicht ausgelöst.
