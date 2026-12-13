/**
 * Jedes Minispiel gehört genau einer Kategorie: Glück, Geschick oder Wissen.
 *
 * Glück heißt: der Ausgang hängt überwiegend vom Zufall ab, Übung hilft wenig.
 * Geschick heißt: Timing, Reaktion oder Zielen entscheiden; Übung hilft.
 * Wissen heißt: Erinnern, Ordnen oder Erkennen entscheiden; Übung hilft.
 *
 * Die Liste deckt alle Spiele ab, die in der Partie vorkommen können.
 */
export type MinigameKategorie = "glueck" | "geschick" | "wissen";

export const MINIGAME_KATEGORIE: Record<string, { kategorie: MinigameKategorie; grund: string }> = {
  // Glück: Schätzen ohne sichere Information, der Zufall trägt den Ausgang.
  "glockentakt": { kategorie: "glueck", grund: "Der Takt wird geschätzt, ohne sichtbaren Anhaltspunkt." },
  "basstakt": { kategorie: "glueck", grund: "Der Bass trifft zufällig ins Fenster." },
  "blindstopp": { kategorie: "glueck", grund: "Ohne Sicht auf die Uhr bleibt nur Raten." },
  "karte-04-neckarturm-wie-weit": { kategorie: "glueck", grund: "Eine Strecke wird geschätzt." },
  "karte-08-neckarsteg-pegel": { kategorie: "glueck", grund: "Der Pegelstand wird geraten." },
  "karte-10-wartberg-hoehenblick": { kategorie: "glueck", grund: "Die Höhe wird geschätzt." },
  "karte-28-bukowski-nachtduell": { kategorie: "glueck", grund: "Im Dunkeln zählt der Zufallstreffer." },
  "labor-mix": { kategorie: "glueck", grund: "Die Mischung trifft zufällig." },
  "turm-blick": { kategorie: "glueck", grund: "Der Blickwinkel wird geschätzt." },

  // Geschick: Reaktion, Timing, Zielen.
  "blitzduell": { kategorie: "geschick", grund: "Wer schneller tippt, gewinnt." },
  "schleusenwaerter": { kategorie: "geschick", grund: "Das Tor muss im richtigen Moment aufgehen." },
  "karte-01-hafen-blitz": { kategorie: "geschick", grund: "Reaktion auf ein plötzliches Signal." },
  "karte-11-theresienwiese-lueckenlauf": { kategorie: "geschick", grund: "Lücken müssen im Lauf getroffen werden." },
  "karte-12-schleuse-torpuzzle": { kategorie: "geschick", grund: "Die Torfolge muss im Takt sitzen." },
  "karte-13-neckarsteg-doppelpass": { kategorie: "geschick", grund: "Zwei Tipps müssen zusammenpassen." },
  "karte-16-hafen-lotsen": { kategorie: "geschick", grund: "Das Boot wird am Hindernis vorbeigesteuert." },
  "karte-19-audi-forum-taktstrasse": { kategorie: "geschick", grund: "Der Takt muss gehalten werden." },
  "karte-22-boeckingen-kurierfahrt": { kategorie: "geschick", grund: "Die Fahrt verlangt schnelles Lenken." },
  "karte-23-marktplatz-duell-tipp": { kategorie: "geschick", grund: "Der schnellere Tipp gewinnt das Duell." },
  "karte-24-schleuse-zweikampf": { kategorie: "geschick", grund: "Zwei Personen tippen um die Wette." },
  "karte-26-neckarturm-turmduell": { kategorie: "geschick", grund: "Schnelles Tippen im Duell." },
  "karte-27-altstadt-brezelduell": { kategorie: "geschick", grund: "Reaktion im Duell." },
  "karte-29-neckarsteg-pegelduell": { kategorie: "geschick", grund: "Schnelle Schätzung im Duell." },
  "karte-30-wartberg-gipfelduell": { kategorie: "geschick", grund: "Schnelles Tippen im Duell." },
  "karte-31-zweirad-gang": { kategorie: "geschick", grund: "Der Gang muss im richtigen Moment wechseln." },
  "karte-32-boot-parcours": { kategorie: "geschick", grund: "Der Parcours verlangt Lenken und Timing." },
  "boot-parcours": { kategorie: "geschick", grund: "Der Parcours verlangt Lenken und Timing." },

  // Wissen: Erinnern, Ordnen, Erkennen.
  "karte-02-zahlenjagd-campus": { kategorie: "wissen", grund: "Zahlen müssen in der richtigen Reihenfolge sitzen." },
  "karte-03-merkfolge-kilianskirche": { kategorie: "wissen", grund: "Eine Folge wird gemerkt und wiederholt." },
  "karte-05-altstadt-wo-war-das": { kategorie: "wissen", grund: "Orte müssen erinnert werden." },
  "karte-06-rathaus-sortieren": { kategorie: "wissen", grund: "Begriffe werden nach Wissen geordnet." },
  "karte-07-stadtgalerie-farbcode": { kategorie: "wissen", grund: "Ein Farbschema wird entschlüsselt." },
  "karte-09-deutschhof-was-passt-nicht": { kategorie: "wissen", grund: "Die falsche Sache muss erkannt werden." },
  "karte-14-nsu-museum-zwillingsblick": { kategorie: "wissen", grund: "Gleiche Bilder müssen erkannt werden." },
  "karte-15-stadtgalerie-team-tresor": { kategorie: "wissen", grund: "Ein Code wird gemeinsam erschlossen." },
  "karte-17-marktplatz-marktstand": { kategorie: "wissen", grund: "Preise und Waren werden zugeordnet." },
  "karte-18-kilianskirche-glockenfolge": { kategorie: "wissen", grund: "Die Glockenfolge wird gemerkt." },
  "karte-20-experimenta-forschungsteam": { kategorie: "wissen", grund: "Reihenfolgen werden erschlossen." },
  "karte-21-deutschhof-bildergeschichte": { kategorie: "wissen", grund: "Bilder werden in die richtige Folge gebracht." },
  "karte-25-deutschhof-reizbild": { kategorie: "wissen", grund: "Ein Bild muss erkannt werden." },
  "gleichklang": { kategorie: "wissen", grund: "Gleiche Klänge müssen erkannt werden." },
  "spurfolge": { kategorie: "wissen", grund: "Eine Spur wird gemerkt und nachgezeichnet." },
  "halteband": { kategorie: "geschick", grund: "Halten verlangt Gefühl für den Moment." },
  "signalwechsel": { kategorie: "geschick", grund: "Das Signal muss schnell wechseln." },
  "saatkorb": { kategorie: "wissen", grund: "Mengen werden eingeschätzt und geordnet." },
};

export function kategorieVon(gameId: string): MinigameKategorie {
  return MINIGAME_KATEGORIE[gameId]?.kategorie ?? "geschick";
}

export function grundVon(gameId: string): string {
  return MINIGAME_KATEGORIE[gameId]?.grund ?? "Kein Eintrag";
}
