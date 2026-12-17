# AUDIO_CREDITS – FamilieParty (Welle L)

Alle Toneffekte unter `public/assets/familieparty/audio/` sind echte, heruntergeladene Aufnahmen aus **CC0-1.0**-Quellen (keine eigene Synthese, keine erfundenen Credits). Jeder Clip liegt als OGG Vorbis und MP3, mono, 44,1 kHz, je Datei ≤ 50 KB. Bearbeitung (Zuschnitt, Ausblendung, Lautstärke, Tonhöhe, Echo, Zusammenbau) ist bei CC0 erlaubt und unten je Clip genannt. Kurze Clips (unter 0,4 s) wurden auf ca. −1,5 dBFS Spitze angehoben und nicht auf eine Ziellautheit gezwungen; ihre Lautheit steht als RMS-Pegel in dBFS im Messbericht.

## Quellen

| Kürzel | Werk | Autor | Lizenz | URL | Lizenz-URL |
| --- | --- | --- | --- | --- | --- |
| K-CAS | Kenney Casino Audio | Kenney Vleugels (Kenney.nl) | CC0 1.0 | https://kenney.nl/assets/casino-audio | https://creativecommons.org/publicdomain/zero/1.0/ |
| K-RPG | Kenney RPG Audio | Kenney Vleugels (Kenney.nl) | CC0 1.0 | https://kenney.nl/assets/rpg-audio | https://creativecommons.org/publicdomain/zero/1.0/ |
| K-INT | Kenney Interface Sounds | Kenney Vleugels (Kenney.nl) | CC0 1.0 | https://kenney.nl/assets/interface-sounds | https://creativecommons.org/publicdomain/zero/1.0/ |
| K-UI | Kenney UI Audio | Kenney Vleugels (Kenney.nl) | CC0 1.0 | https://kenney.nl/assets/ui-audio | https://creativecommons.org/publicdomain/zero/1.0/ |
| K-DIG | Kenney Digital Audio | Kenney Vleugels (Kenney.nl) | CC0 1.0 | https://kenney.nl/assets/digital-audio | https://creativecommons.org/publicdomain/zero/1.0/ |
| K-IMP | Kenney Impact Sounds | Kenney Vleugels (Kenney.nl) | CC0 1.0 | https://kenney.nl/assets/impact-sounds | https://creativecommons.org/publicdomain/zero/1.0/ |
| OGA-PERC | Cinematic percussion loop | Marwan Antonios | CC0 1.0 | https://opengameart.org/content/cinematic-percussion-loop | https://creativecommons.org/publicdomain/zero/1.0/ |
| OGA-LOOPS | 30 CC0 SFX loops | rubberduck | CC0 1.0 | https://opengameart.org/content/30-cc0-sfx-loops | https://creativecommons.org/publicdomain/zero/1.0/ |
| OGA-WIN | Win Jingle | Fupi | CC0 1.0 | https://opengameart.org/content/win-jingle | https://creativecommons.org/publicdomain/zero/1.0/ |

Zusätzliche direkte Datei-URLs (OpenGameArt):

- OGA-PERC: https://opengameart.org/sites/default/files/Cinematic%20percussion%20loop%202.wav (Packseite nennt „Produced and composed by Marwan Antonios“, Lizenz CC0)
- OGA-LOOPS: https://opengameart.org/sites/default/files/sfx_loops.zip (Datei `water_flowing.ogg`, Packseite „30 CC0 SFX loops“ von rubberduck, Lizenz CC0)
- OGA-WIN: https://opengameart.org/sites/default/files/winfretless_0.ogg (Packseite „Win Jingle“ von Fupi, Lizenz CC0)
- Kenney-Packs: Download jeweils über die Packseite („Download“), `License.txt` im Pack nennt „Creative Commons Zero, CC0“ und Kenney Vleugels (Kenney.nl).

## Audio-Matrix A-01 bis A-12

| ID | Auslöser | Soll | Clips |
| --- | --- | --- | --- |
| A-01 | Würfel-Klackern (Wurf) | 1 Clip, 0,90 s, mit Aufprall-Stopp | wuerfel-01 |
| A-02 | Schritt (Figurenzug) | 2 Varianten, 0,15 s | schritt-01, schritt-02 |
| A-03 | Taler (Ein-/Auszahlung) | 0,60 s, mit Münzring | taler-01 |
| A-04 | Schlüssel (Ereignis) | 1,00 s, 3 Tonlagen je Variante | schluessel-01, schluessel-02, schluessel-03 |
| A-05 | Karten-Zug (Handkarte) | Papier-Zupf, 0,25 s | karte-01 |
| A-06 | Duell-Alarm (Duellstart) | Signal 0,80 s, Vibrationsmuster [180, 90, 180, 90, 260] ms | duell-alarm-01 |
| A-07 | Shop-Kauf (Kauf) | Kassen-Ton, 0,50 s | shop-kauf-01 |
| A-08 | Schleuse/Finale (Tor, Finale) | Tor-Schaben, Wasser, Fanfare | schleuse-tor-01, schleuse-wasser-01, sieges-fanfare-01 |
| A-09 | UI-Klick (Fokus, Bestätigen) | 2 Clips, 0,08 s | ui-klick-01, ui-klick-02 |
| A-10 | Sieges-Fanfare (Podest) | 2,50 s | sieges-fanfare-01 |
| A-11 | Verlierer-Trost (Nicht-Sieger) | 6 Punkte in zwei Schritten (3 + 3) | trost-01 … trost-06 |
| A-12 | Laufender Minispiel-Rhythmus (Start) | 10-s-Loop aus 3,33-s-Phrase, keine Melodie | rhythmus-loop-01 |

## Clips, Quellen und Messwerte

Messwerkzeug: `/tmp/fp-ff/ffmpeg`/`ffprobe` (statisches FFmpeg 7.1, Filter `ebur128=peak=true` und `astats`). Vollständige Rohwerte je Datei: `public/assets/familieparty/audio/messung.json`.

| Clip-ID | Matrix | Kürzel | Quelldatei / Bearbeitung | Dauer OGG / MP3 | OGG: Größe, Lautheit, Spitze | MP3: Größe, Lautheit, Spitze |
| --- | --- | --- | --- | --- | --- | --- |
| `wuerfel-01` | A-01 | K-CAS | Audio/dice-shake-2.ogg (0–0,70 s) + Audio/die-throw-1.ogg (0,12–0,32 s) · Rasseln plus Aufprall-Stopp, 0,90 s | 0.9 s / 0.94 s | 11168 B, -32.6 LUFS (I), -3.0 dBFS TP | 7775 B, -30.9 LUFS (I), -1.2 dBFS TP |
| `schritt-01` | A-02 | K-RPG | Audio/footstep00.ogg (0–0,15 s) · Schritt Variante 1, 0,15 s | 0.15 s / 0.183 s | 4702 B, -20.2 dBFS RMS, -1.8 dBFS Peak | 1714 B, -20.8 dBFS RMS, -1.8 dBFS Peak |
| `schritt-02` | A-02 | K-RPG | Audio/footstep01.ogg (0–0,15 s) · Schritt Variante 2, 0,15 s | 0.15 s / 0.183 s | 4550 B, -19.3 dBFS RMS, -1.6 dBFS Peak | 1714 B, -19.7 dBFS RMS, -1.8 dBFS Peak |
| `taler-01` | A-03 | K-RPG | Audio/handleCoins.ogg (0–0,60 s) · Taler mit Münzring, 0,60 s | 0.6 s / 0.627 s | 8435 B, -24.9 LUFS (I), -1.7 dBFS TP | 5267 B, -26.6 LUFS (I), -1.6 dBFS TP |
| `schluessel-01` | A-04 | K-RPG | Audio/metalClick.ogg, Tonhöhe −2 Halbtöne (asetrate 0,891), Echo, 1,00 s · Schlüssel tief | 1.0 s / 1.045 s | 9483 B, -26.0 LUFS (I), -1.5 dBFS TP | 8611 B, -26.1 LUFS (I), -1.7 dBFS TP |
| `schluessel-02` | A-04 | K-RPG | Audio/metalClick.ogg, Originaltonhöhe, Echo, 1,00 s · Schlüssel mittel | 1.0 s / 1.045 s | 9131 B, -26.2 LUFS (I), -1.6 dBFS TP | 8611 B, -26.1 LUFS (I), -2.2 dBFS TP |
| `schluessel-03` | A-04 | K-RPG | Audio/metalClick.ogg, Tonhöhe +2 Halbtöne (asetrate 1,122), Echo, 1,00 s · Schlüssel hoch | 1.0 s / 1.045 s | 8717 B, -27.0 LUFS (I), -2.0 dBFS TP | 8611 B, -27.2 LUFS (I), -2.9 dBFS TP |
| `karte-01` | A-05 | K-INT | Audio/pluck_002.ogg, auf 0,25 s aufgefüllt · Karten-Zug / Papier-Zupf, 0,25 s | 0.247 s / 0.287 s | 4358 B, -26.6 dBFS RMS, -4.2 dBFS Peak | 2550 B, -26.8 dBFS RMS, -4.2 dBFS Peak |
| `duell-alarm-01` | A-06 | K-DIG | Audio/threeTone1.ogg (0–0,80 s) · Duell-Alarm-Signal, 0,80 s | 0.797 s / 0.836 s | 7679 B, -17.9 LUFS (I), -7.3 dBFS TP | 6939 B, -18.4 LUFS (I), -7.8 dBFS TP |
| `shop-kauf-01` | A-07 | K-INT | Audio/confirmation_004.ogg (0–0,50 s) · Shop-Kauf / Kassen-Ton, 0,50 s | 0.49 s / 0.522 s | 5154 B, -18.0 LUFS (I), -8.8 dBFS TP | 4431 B, -18.4 LUFS (I), -9.0 dBFS TP |
| `schleuse-tor-01` | A-08 | K-RPG | Audio/doorOpen_1.ogg (0–0,76 s) + K-IMP Audio/impactMetal_heavy_000.ogg (0,01–0,18 s) · Schleusentor schabt und stoppt, 0,93 s | 0.93 s / 0.967 s | 10704 B, -19.8 LUFS (I), -0.5 dBFS TP | 7984 B, -20.1 LUFS (I), -1.1 dBFS TP |
| `schleuse-wasser-01` | A-08 | OGA-LOOPS | water_flowing.ogg aus sfx_loops.zip (0–1,80 s) · Wasser an der Schleuse, 1,80 s | 1.8 s / 1.829 s | 17755 B, -22.4 LUFS (I), -11.6 dBFS TP | 14880 B, -22.7 LUFS (I), -12.0 dBFS TP |
| `ui-klick-01` | A-09 | K-UI | Audio/click1.ogg (0–0,08 s) · UI-Klick Fokus, 0,08 s | 0.077 s / 0.104 s | 3933 B, -22.4 dBFS RMS, -1.7 dBFS Peak | 1087 B, -23.1 dBFS RMS, -3.0 dBFS Peak |
| `ui-klick-02` | A-09 | K-UI | Audio/click2.ogg, auf 0,08 s aufgefüllt · UI-Klick Bestätigen, 0,08 s | 0.077 s / 0.104 s | 3814 B, -17.7 dBFS RMS, -1.6 dBFS Peak | 1087 B, -18.2 dBFS RMS, -1.8 dBFS Peak |
| `sieges-fanfare-01` | A-10 | OGA-WIN | winfretless.ogg (0–2,50 s, Ausblendung 0,6 s) · Sieges-Fanfare Podest, 2,50 s | 2.5 s / 2.534 s | 18362 B, -18.0 LUFS (I), -4.2 dBFS TP | 20523 B, -18.4 LUFS (I), -4.4 dBFS TP |
| `trost-01` | A-11 | K-INT | Audio/pluck_002.ogg, Tonhöhe −0 Halbtöne, 0,45 s · Trost-Punkt 1 von 6 | 0.447 s / 0.496 s | 4549 B, -21.1 LUFS (I), -3.3 dBFS TP | 4222 B, -21.3 LUFS (I), -3.2 dBFS TP |
| `trost-02` | A-11 | K-INT | Audio/pluck_002.ogg, Tonhöhe −1 Halbtöne, 0,45 s · Trost-Punkt 2 von 6 | 0.447 s / 0.496 s | 4648 B, -20.8 LUFS (I), -1.8 dBFS TP | 4222 B, -21.3 LUFS (I), -2.3 dBFS TP |
| `trost-03` | A-11 | K-INT | Audio/pluck_002.ogg, Tonhöhe −2 Halbtöne, 0,45 s · Trost-Punkt 3 von 6 | 0.447 s / 0.496 s | 4746 B, -20.5 LUFS (I), -0.5 dBFS TP | 4222 B, -20.8 LUFS (I), -2.2 dBFS TP |
| `trost-04` | A-11 | K-INT | Audio/pluck_002.ogg, Tonhöhe −3 Halbtöne, 0,45 s · Trost-Punkt 4 von 6 | 0.447 s / 0.496 s | 4804 B, -20.6 LUFS (I), -1.0 dBFS TP | 4222 B, -21.0 LUFS (I), -2.8 dBFS TP |
| `trost-05` | A-11 | K-INT | Audio/pluck_002.ogg, Tonhöhe −4 Halbtöne, 0,45 s · Trost-Punkt 5 von 6 | 0.446 s / 0.496 s | 4787 B, -21.1 LUFS (I), -1.1 dBFS TP | 4222 B, -21.5 LUFS (I), -2.2 dBFS TP |
| `trost-06` | A-11 | K-INT | Audio/pluck_002.ogg, Tonhöhe −5 Halbtöne, 0,45 s · Trost-Punkt 6 von 6 | 0.446 s / 0.496 s | 4874 B, -21.9 LUFS (I), -1.0 dBFS TP | 4222 B, -22.0 LUFS (I), -2.4 dBFS TP |
| `rhythmus-loop-01` | A-12 | OGA-PERC | Cinematic percussion loop 2.wav, Phrase 0–3,0 s mit atempo 0,9 → 3,333 s, dreimal wiederholt = 10,0 s · Minispiel-Rhythmus, 10-s-Loop, 3,33-s-Phrase, keine Melodie | 9.958 s / 10.005 s | 41173 B, -19.9 LUFS (I), -7.5 dBFS TP | 40286 B, -20.4 LUFS (I), -8.3 dBFS TP |

Lizenz je Clip: **CC0 1.0** (Quelle siehe Kürzel in der Quellen-Tabelle). Keine CC-BY-Pflicht, keine Namensnennung nötig; die Nennung hier ist freiwillig und vollständig.

## Bearbeitung

- Encoder: `libvorbis` und `libmp3lame`, mono, 44,1 kHz, 64 kbit/s; Loop `rhythmus-loop-01` mit 32 kbit/s, damit 10 s unter 50 KB bleiben.
- Lautheit: Einzelclips auf ca. −18 LUFS normiert, soweit die Spitze (−1,5 dBFS) es zulässt; Loop ca. −20 LUFS. Clips unter 0,4 s: Spitzenbegrenzung statt Lautheitsnormierung, Messung per RMS (dBFS).
- `wuerfel-01` (0,90 s): `dice-shake-2.ogg` 0–0,70 s + Aufprall aus `die-throw-1.ogg` 0,12–0,32 s.
- `schluessel-01..03` (1,00 s): `metalClick.ogg` in drei Tonlagen (−2 / 0 / +2 Halbtöne) mit kurzem Echo und Stille bis 1,0 s.
- `schleuse-tor-01` (0,93 s): `doorOpen_1.ogg` 0–0,76 s + Metall-Aufprall `impactMetal_heavy_000.ogg`.
- `trost-01..06` (je 0,45 s): `pluck_002.ogg` in sechs absteigenden Tonlagen (−0 bis −5 Halbtöne), im Spiel in zwei Schritten zu je drei Punkten gespielt.
- `rhythmus-loop-01` (10,0 s): erste 3,0-s-Phrase des CC0-Percussion-Loops, mit `atempo=0,9` auf 3,333 s gedehnt, dreimal nahtlos wiederholt; reine Percussion, keine Melodie.
- `sieges-fanfare-01` (2,50 s): `winfretless.ogg` 0–2,50 s mit 0,6-s-Ausblendung; dient auch als Fanfare in A-08.
