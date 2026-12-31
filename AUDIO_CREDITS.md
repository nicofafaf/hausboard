# Ton-Herkunft (AUDIO_CREDITS)

HausBoard nutzt **keine fremden Aufnahmen und keine Audiodateien**. Alle Töne
werden zur Laufzeit mit der Web-Audio-Schnittstelle des Browsers erzeugt.
Es gibt zwei Sätze:

- **HausBoard Klang-Satz** (13 Signale) in `lib/audio/toene.ts` – der aktive
  Satz für Handy, TV und Spiele. Genutzt über `useHausAudio` und
  `lib/kisten/klang.ts`.
- **Alte fünf Namen** in `lib/sound/tones.ts` – bleiben als Aliase gültig und
  zeigen auf den HausBoard Klang-Satz (siehe unten).

Alle Signale sind eigene Kompositionen dieses Projekts, keine Fremdaufnahme,
und stehen wie der Quellcode unter **CC0 1.0** (keine Namensnennung nötig).
Regeln: höchstens 400 ms je Signal, Gain höchstens 0,055, Sinus und Dreieck,
keine schrillen Rechtecke, Ton nur nach einer echten Geste, Schalter „Töne“
unabhängig von reduzierter Bewegung.

## HausBoard Klang-Satz (`lib/audio/toene.ts`)

| Signal | Anzeige-Label | Welle | Gain | Töne (Hz, Start s, Dauer ms) | Rauschen (Start s, Dauer ms, Hz von→bis, Gain) |
| --- | --- | --- | ---: | --- | --- |
| `aufgabe` | Aufgabe abgehakt | Sinus | 0,045 | 523 @ 0,00 (110), 659 @ 0,10 (130) | – |
| `punkte` | Taler und Punkte gutgeschrieben | Sinus | 0,042 | 784 @ 0,00 (90), 988 @ 0,08 (120), 1175 @ 0,16 (110) | – |
| `kiste` | Kiste geöffnet | Dreieck | 0,045 | 196 @ 0,00 (120), 294 @ 0,09 (140), 392 @ 0,19 (160) | 0,03 (130), 900→320 Hz, Gain 0,024 |
| `fehler` | Fehler oder Warnung | Dreieck | 0,040 | 220 @ 0,00 (150), 185 @ 0,14 (180) | – |
| `spielerwechsel` | Spielerwechsel | Sinus | 0,035 | 440 @ 0,00 (100), 554 @ 0,10 (120) | – |
| `rundeStart` | Runde startet | Dreieck | 0,045 | 330 @ 0,00 (90), 440 @ 0,09 (110), 550 @ 0,19 (150) | – |
| `rundeEnde` | Runde endet | Sinus | 0,040 | 660 @ 0,00 (120), 495 @ 0,11 (150), 392 @ 0,24 (150) | – |
| `aufdecken` | Kiste oder Pack aufgedeckt | Dreieck | 0,040 | 262 @ 0,00 (90), 523 @ 0,08 (180) | 0,00 (180), 2400→700 Hz, Gain 0,022 |
| `intro` | HausBoard-Intro beim Start | Sinus | 0,042 | 262 @ 0,00 (160), 392 @ 0,14 (180), 523 @ 0,25 (140) | – |
| `richtig` | Richtig im Minispiel | Sinus | 0,045 | 659 @ 0,00 (90), 880 @ 0,08 (140) | – |
| `falsch` | Falsch im Minispiel | Dreieck | 0,040 | 277 @ 0,00 (130), 208 @ 0,12 (170) | – |
| `ticken` | Countdown-Ticken | Dreieck | 0,032 | 880 @ 0,00 (60) | – |
| `sieg` | Sieg | Sinus | 0,050 | 523 @ 0,00 (110), 659 @ 0,09 (120), 784 @ 0,19 (150), 1047 @ 0,30 (100) | – |

Quelle und Lizenz für alle 13: eigene Komposition in `lib/audio/toene.ts`,
CC0 1.0. Keine Fremdaufnahme.

## Alte fünf Namen (`lib/sound/tones.ts`)

Die alten Namen sind keine eigenen Klänge mehr, sondern Aliase auf den
HausBoard Klang-Satz:

| Alter Name | Zeigt auf | Frühere eigene Komposition (weiterhin Projekt, CC0 1.0) |
| --- | --- | --- |
| `done` | `aufgabe` | Sinus 660 → 880 Hz, Gain 0,05 |
| `sheetOpen` | `ticken` | Sinus 520 Hz, Gain 0,04 |
| `sheetClose` | `ticken` | Sinus 420 Hz, Gain 0,035 |
| `error` | `fehler` | Dreieck 300 → 240 Hz, Gain 0,04 |
| `tvSwitch` | `spielerwechsel` | Sinus 740 Hz, Gain 0,03 |

## Kistenstaffel (`lib/kisten/klang.ts`)

Kein eigener Klang: `playChestSound` spielt `kiste` (Öffnen) und `ticken`
(Stopp, leiser), `playReelPulse` spielt `ticken`. Alles über `lib/audio/toene.ts`.

## KOPFGELD (`components/kopfgeld/kfKlang.ts`)

Eigene Web-Audio-Synthese, keine Audiodateien. Neun kurze Signale: `wurf`,
`karte`, `gewinn`, `verlust`, `fehler`, `start`, `alarm` (zwei gleiche
Dreieckstöne 660 Hz), `tick` und `licht` (880 Hz). Sinus und Dreieck, Gain
0,03 bis 0,055, Dauer 45 bis 330 ms je Ton, erzeugt mit Oszillator und
Hüllkurve zur Laufzeit. Dazu `navigator.vibrate` für Haptik an der Hand.
Ein Schalter („Ton an“ / „Ton aus“, gespeichert unter `kopfgeld:stumm`) stellt
Ton und Vibration gemeinsam stumm. Ton startet erst nach einer echten Geste
(`armKlang`). Lizenz wie der Quellcode: CC0 1.0, eigene Komposition.

## Regeln für neue Töne

Neue Töne dürfen nur als eigene Web-Audio-Signale (hier gelistet) oder als
CC0-Aufnahme mit Eintrag in dieser Datei hinzukommen. Keine CC-BY-NC-Werke,
keine fremden Aufnahmen ohne Eintrag.

## Activity (Phase C)

Die Activity-Signale in `lib/activity/audio.ts` sind eigene Web-Audio-Kompositionen
dieses Projekts (Sinus/Dreieck, ≤ 400 ms je Ton, Gain ≤ 0,055) und stehen unter
**CC0 1.0**. Keine Fremdaufnahme, keine Audiodateien. Signale: Wurf, Ticken
(letzte 10 s), Gong (Ablauf), Richtig, Verstoß, Sieg. Der Stumm-Schalter am TV
speichert nur lokal im Browser (`hausboard.activity.stumm`) und ist unabhängig
von reduzierter Bewegung.

## NULLSTUNDE (`lib/nullstunde/audio.ts`)

Eigene Web-Audio-Synthese, keine Audiodateien. Zehn Signale: `tick`,
`stahlriegel`, `subbassalarm`, `lockdown`, `herzschlag`, `tresor_oeffnung`,
`protokoll_klick`, `sieg`, `gesperrt`, `beitritt`. Sinus, Dreieck und
gefiltertes Rauschen (Bandpass), Gain 0,018 bis 0,065, Dauer 28 bis 710 ms je
Signal (Summe der Teiltöne), zur Laufzeit mit Oszillator, Rauschpuffer und Hüllkurve erzeugt. Dazu
`navigator.vibrate` ausschließlich am Handy (TV vibriert nicht). Ein Schalter
(„Ton an“ / „Ton aus“, `localStorage` `nullstunde:stumm`) stellt Ton und
Vibration gemeinsam stumm und ist unabhängig von reduzierter Bewegung. Ton
startet erst nach einer echten Geste (`armKlang`). Lizenz wie der Quellcode:
CC0 1.0, eigene Komposition. Die Signal-Tabelle mit allen Frequenzen, Zeiten
und Vibrationsmustern steht in `docs/nullstunde-plan.md`, Block C.

| Signal | Welle | Gain | Dauer | Vibration (ms) |
| --- | --- | ---: | --- | --- |
| `tick` | Dreieck 880 Hz | 0,030 | 45 ms | – |
| `stahlriegel` | Sinus 147 Hz, Rauschen 1400→300 Hz, Dreieck 294 Hz, Sinus 441 Hz | ≤ 0,055 | 210 ms | 35/40/90 |
| `subbassalarm` | Sinus 55→46 Hz, Sinus 82 Hz | ≤ 0,065 | 420 ms | 90/60/90/60/180 |
| `lockdown` | Dreieck 110 Hz ×2, Sinus 165 Hz | ≤ 0,055 | 560 ms | 60/50/60 |
| `herzschlag` | Sinus 52 Hz, Sinus 48 Hz | ≤ 0,050 | 200 ms | – |
| `tresor_oeffnung` | Sinus 196/262/330/392 Hz, Rauschen 500→2400 Hz | ≤ 0,055 | 710 ms | 40/60/140 |
| `protokoll_klick` | Dreieck 520 Hz | 0,022 | 28 ms | – |
| `sieg` | Dreieck 131/165 Hz, Sinus 196 Hz | ≤ 0,055 | 640 ms | 80/60/160 |
| `gesperrt` | Dreieck 247→196 Hz | ≤ 0,045 | 270 ms | 50/60/50 |
| `beitritt` | Sinus 392 Hz | 0,035 | 60 ms | – |

Hinweis: Die längsten Signale (`subbassalarm`, `lockdown`, `tresor_oeffnung`,
`sieg`) liegen zwischen 420 und 710 ms; die frühere Regel „höchstens 400 ms je
Signal“ gilt für den HausBoard-Klang-Satz und bleibt dort unverändert. Für
NULLSTUNDE sind die langen Signale bewusst gewählt (Sub-Bass, Vorhang,
Tresor-Öffnung) und hier einzeln aufgeführt.

## Spiele-Klang-Engine (`lib/game/klang.ts`)

Eigene Web-Audio-Synthese, keine Audiodateien, CC0 1.0. Alle Signale ≤ 400 ms,
Gain ≤ 0,055, erst nach einer echten Geste. Globaler Stumm-Schalter in
`localStorage` (`hausboard.spiele.ton`, „aus“ = stumm).

| Signal | Welle | Gain | Töne (Hz, Start ms, Dauer ms) |
| --- | --- | ---: | --- |
| `fokus` | Dreieck | 0,028 | 660 @ 0 (50) |
| `druck` | Dreieck | 0,030 | 320 @ 0 (60) |
| `figuren-ruf` | Dreieck | 0,032 | zwei Töne je Figur (90 + 110 ms), z. B. Wettmeister 392/523, Kleine Flamme 659/880 |
| `landen` | Sinus | 0,050 | 90 @ 0 (120) |
| `sieg-akkord` | Dreieck | 0,045 | 262 @ 0 (110), 392 @ 70 (110), 523 @ 140 (110), 659 @ 210 (110) |
| `fehler` | Sinus | 0,036 | 180→130 @ 0 (150) |

Quelle und Lizenz für alle sechs: eigene Komposition im Projekt,
CC0 1.0. Keine Fremdaufnahme.
