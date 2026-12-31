# HausBoard: eigene Welt, eigene Figuren (Plan 2026-12-30 23:25)

Nicos Wunsch: wie Mario Party und Fall Guys ein **eigenes Ganzes** aus Grafiken, Assets, Figuren und Geschichte. Nicht nur Icons, sondern eine Welt, die man wiedererkennt.

## 1 Die Geschichte in fünf Sätzen

1. Das Haus an der Rathausstraße ist alt und wach. Es hat drei Lichter, eines je Bewohner.
2. Wer im Haus hilft, hält die Lichter hell. Wer nachlässt, lässt sie flackern.
3. Drei stille Hüter gehören zum Haus und sehen zu: der Schlüsselwart, die Chronistin, der Mondwächter.
4. Sie geben Aufgaben, zählen Taler, rufen zum Spiel und krönen am Sonntag den Wächter der Woche.
5. Gäste kommen mit einer eigenen Laterne ins Haus und werden für die Zeit des Spiels mitgeführt.

Keine Witze, keine Alberei. Der Ton ist ruhig und alt, wie ein Herrenhaus bei Nacht: Messing, Kerzen, dunkles Holz, warmer Schein, kalte Fenster.

## 2 Die fiktiven Figuren (eigene Figuren, nicht die Familie)

| Figur | Rolle im Haus | Aufgabe in der App | Gestalt |
| --- | --- | --- | --- |
| Der Schlüsselwart | Hüter der Türen und Aufgaben | vergibt Aufgaben, öffnet neue Räume, steht am Anfang | groß, breit, Mantel aus dunklem Filz, Messingring am Gürtel, Laterne in der Hand, Gesicht im Schatten, ruhige Augen |
| Die Chronistin | schreibt auf, was geschah | Sonntagsrückblick, Serie, Wochenstatistik, Tagebuch | schmale Figur, langer Rock, Feder und Buch, Brille aus Messing, Haare streng |
| Der Mondwächter | sorgt für Ruhe bei Nacht | Abendmodus, Ruhezeit, Pausen, Standby, Uhr | hoch und schmal, silberner Mantel, Mondsichel als Lampe, bewegt sich langsam |
| Der Talerhüter | wiegt und zahlt | Taler, Belohnungen, Shop | klein, rund, Samtkissen mit Münzen, Waage in der Hand, immer freundlich |
| Der Wettmeister | ruft zum Spiel | Lobby, Glücksrad, Start, Sieg, Rangliste | energisch,ärmel hochgekrempelt, Messingschild am Hals, Drehrad unter dem Arm |
| Die kleine Flamme | Lehrling des Hauses | führt neue und junge Spieler, gibt den ersten Tipp, feiert mit | winzig, ein Docht mit Augen, hüpft, versteckt sich in Laternen, wächst mit der Serie |

Dazu: **die Bewohner selbst** (Nico, Selina, Lukas) als echte Figuren aus der Figuren-Werkstatt, und **Gäste** mit eigener Laternenfarbe. Die fiktiven Figuren sind Rahmen und Begleiter, die echten sind die Helden.

## 3 Was die Figuren sichtbar macht (Assets)

- **Figuren als 3D-Modelle:** eigen gebaut im Figuren-Werkstatt-Stil, eine Datei je Figur, riggbar (Kopf, Arme, Mantel, Lampe). Nur eigene Modelle, kein fremdes Material (öffentliches Repo).
- **Eigene Posen:** stehen, winken, warten, überreichen, feiern, nicken. Je Figur fünf Posen, übergreifend benannt.
- **Eigene Grafiken:** ein Bild je Figur als Postkarte (Start, Sieg, Rückblick), Messingrahmen, dunkler Grund, warmes Licht.
- **Eigene Zeichen:** ein Siegel je Figur (Schlüssel, Feder, Mond, Waage, Rad, Flamme) in der bestehenden Symbolreihe.
- **Eigene Klänge:** kurze Motive je Figur, vom Handy gespielt, leise, CC0 oder Eigenbau, in AUDIO_CREDITS.md gelistet.
- **Hintergrundvideos:** Kamin, Kerzen am Tisch, Fenster im Mondlicht, Flur mit Laterne. Stumm, nahtloser Loop, dunkler Schleier darüber.
- **Eigene Geschichte im Text:** kurze Sätze je Figur (zwei Zeilen), die im Rückblick und bei der Begrüßung erscheinen. Deutsch, ruhig, keine Witze.

## 4 Wo die Figuren erscheinen

| Ort | Figur | Auftritt |
| --- | --- | --- |
| TV-Start / Dia-Show | Mondwächter, Chronistin | Rahmen, Uhr, Rückblick |
| Aufgabe erledigt | Schlüsselwart | nicken, Licht heller, Münze klingt |
| Taler und Belohnungen | Talerhüter | Waage kippt, Münzen fallen |
| Lobby und Spiele | Wettmeister, kleine Flamme | Rad, Start, Sieg |
| Siegerehrung | Wettmeister plus Siegerfigur | Kranz, Runde, Applaus |
| Sonntagsrückblick | Chronistin | Buch auf, Woche vorlesen |
| Abend und Ruhe | Mondwächter | Licht runter, Bild weich |
| Erster Start, Gast | kleine Flamme | führt zur ersten Aufgabe |

## 5 Produktion in Stufen

1. **M1 Entwurf:** Silhouetten und Farbwerte aller sechs, auf Papier und als Karte, zur Abnahme.
2. **M2 Modelle:** 3D-Modelle mit fünf Posen, Test am TV bei 1280×720.
3. **M3 Szenen:** die acht festen Abläufe mit Figuren, Ton und Bewegung, nach der Design-Bibel.
4. **M4 Videos:** vier Hintergrundclips, klein, mit Poster, Laden nach der ersten Sekunde.
5. **M5 Geschichte:** Texte, Namen, Siegel, Klänge, ein eigener Bereich „Das Haus“ in der App, wo man alles lesen kann.

## 6 Prüfungen

- jede Figur bei 1280×720 und 1920×1080 auf 3 m lesbar
- Namen und Rollen an einer Stelle definiert, keine doppelten
- Videos stumm, unter 3 MB, pausiert bei reduced-motion
- öffentliches Repo ohne fremde Assets, AUDIO_CREDITS.md vollständig
- Playwright: Begrüßung, Aufgabe erledigt, Sieg, Rückblick mit richtiger Figur

## 7 Zusatz 23:27: Die Welt gehört dem Spiele-Bereich

Der Spiele-Bereich bekommt ein eigenes Ganzes, wie eine Spielwelt: eigener Ort, eigene Figur, eigene Geschichte, eigene Assets. Der Alltag (Aufgaben, Essen, Müll) bleibt ruhig, die Welt lebt im Spiele-Bereich (TV `/tv/spiele`, Handy `/bereich/spiele`, Lobby, Bühne).

### Der Ort: Der Salon
- Ein Saal im alten Haus: dunkles Holz, Messing, Kerzen, ein großer runder Tisch, das Rad an der Wand, ein Vorhang vor der Bühne.
- Der Salon ist sichtbar als 3D-Raum und als Hintergrundvideo (Loop), mit warmem Licht je nach Lage (offene Spiele hell, neue Spiele mit Schein).
- Beim Betreten: Vorhang auf, der Wettmeister tritt an den Tisch, die kleine Flamme setzt sich auf die Schulter.

### Die Figuren des Salons
| Figur | Im Salon | Spiel / Aufgabe |
| --- | --- | --- |
| Der Wettmeister | Hausherr des Salons, führt jede Partie | Lobby, Glücksrad, Start, Sieg, Rangliste, FamilieParty |
| Die kleine Flamme | Lehrling, sitzt auf der Schulter, zündet an | neue Spieler, erster Tipp, Team-Auslosung, Activity |
| Der Talerhüter | Kassenwart am Ende des Tisches | Einsatz, Gewinn, Taler, Schwarzmarkt |
| Der Mondwächter | Zeitwächter am Fenster | Nullstunde, Timer, letzte 10 Sekunden |
| Der Schlüsselwart | Wächter der Tür | Kopfgeld, Aufgabenkarten, Freischaltungen |
| Die Chronistin | schreibt den Abend mit | Punktekonto, Ruhm, Bestenliste, Rückblick der Spiele |

### Eigene Welt im Spiele-Bereich
- **Karte:** der Salon als Übersicht mit sechs Plätzen, je Spiel ein Platz mit Figur, Licht und Gruppenstärke (2 bis 8 Spieler).
- **Eigene Assets je Spiel:** ein Siegel, ein Bild der Figur am Platz, ein eigener Klang (3 bis 5 s), eine eigene Sieg-Pose.
- **Eigene Geschichte:** jeder Platz hat zwei Sätze Sage (deutsch, ruhig, keine Witze), freigeschaltet nach der ersten Partie. Bereich „Der Salon“ mit allen sechs Texten.
- **Eigene Bühnengrafiken:** Hintergrund und Rahmen für jede Bühne (Activity, FamilieParty, Kopfgeld, Nullstunde, Schwarzmarkt, Brett).
- **Eigene Figuren auf der Bühne:** der Gastgeber sitzt oder steht am Rand, reagiert auf Treffer, Fehler, Sieg.

### Stufen
1. Entwurf Salonkarte, sechs Siegel, sechs Figuren-Silhouetten (zur Abnahme).
2. Hintergrundvideo Salon plus stehende Figuren (3D, fünf Posen).
3. Salon-Übersicht am TV und Handy mit den sechs Plätzen.
4. Sechs Spielbühnen mit Figur, Siegel, Klang, Sage.
5. Feiern und Siegerehrung im Salon (Wettmeister, Konfetti aus Messing, Runde der Figuren).
