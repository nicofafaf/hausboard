/**
 * Katalog-Metadaten: jede Karte hat genau eine Spielform und genau einen
 * Kernwert. Die Module liefern die Werte; diese Datei beschreibt, was davon
 * gewertet und gespeichert wird.
 */
import type {
  FamilyMinigameForm,
  FamilyMinigameId,
  FamilyMinigameMetric,
} from "./types";

export interface FamilyMinigameMeta {
  form: FamilyMinigameForm;
  metric: FamilyMinigameMetric;
  /** Duelle sind eine Begegnungsform, keine eigene Kartensorte. */
  duelCapable?: boolean;
  /** Ein Satz für die Übungsauflösung: „Im echten Spiel zählt: …“. */
  goal: string;
  /** Feste Übungsdauer der Katalogkarten (15 s für A/B, 20 s für D). */
  practiceMs?: number;
}

const metric = (
  key: string,
  name: string,
  unit: string,
  better: "lower" | "higher",
  record = true,
): FamilyMinigameMetric => ({ key, name, unit, better, record });

export const FAMILY_MINIGAME_META: Record<FamilyMinigameId, FamilyMinigameMeta> = {
  // Runde BD: die fünf Spiele der Bibliothek.
  spurfolge: {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    goal: "Im echten Spiel zählt die längste richtige Spur; ein falsches Feld beendet sie.",
    practiceMs: 15_000,
  },
  gleichklang: {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    goal: "Im echten Spiel zählen nur Runden, in denen mindestens zwei Personen zugleich tippen.",
    practiceMs: 15_000,
  },
  halteband: {
    form: "time",
    metric: metric("band", "Zeit im Band", "ms", "higher"),
    goal: "Im echten Spiel zählt die Zeit im wandernden Band; Halten und Loslassen müssen passen.",
    practiceMs: 15_000,
  },
  signalwechsel: {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    goal: "Im echten Spiel zählt jedes richtige Zeichen; ein falsches kostet einen Treffer.",
    practiceMs: 15_000,
  },
  saatkorb: {
    form: "time",
    metric: metric("koerner", "Körner", "Körner", "higher"),
    goal: "Im echten Spiel zählen gefangene Körner; eine Uhr gibt es nicht.",
    practiceMs: 15_000,
  },
  "schleuse-horkheim": {
    form: "time",
    metric: metric("abweichung", "Abweichung zur Marke", "cm", "lower"),
    goal: "Im echten Spiel zählt der Abstand zur Marke nach 45 Sekunden: 64 cm, kein Zentimeter darüber.",
  },
  schleusenwaerter: {
    form: "time",
    metric: metric("abweichung", "Summe Abweichung", "cm", "lower"),
    goal: "Im echten Spiel zählen drei Schleusungen; die Summe der Abweichung entscheidet.",
  },
  glockentakt: {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    goal: "Im echten Spiel zählen perfekte und gute Schläge im Glockenmuster.",
  },
  basstakt: {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    goal: "Im echten Spiel zählen die gehaltenen Schläge; Tempodrift kostet Punkte.",
  },
  blitzduell: {
    form: "time",
    duelCapable: true,
    metric: metric("siege", "Rundensiege", "Siege", "higher"),
    goal: "Im echten Spiel gewinnt, wer in Best of 3 zuerst zwei Runden holt. Fehlstart verliert die Runde.",
  },
  blindstopp: {
    form: "estimate",
    duelCapable: true,
    metric: metric("abweichung", "Abweichung", "ms", "lower"),
    goal: "Im echten Spiel gewinnt in Best of 3, wer öfter näher an fünf Sekunden stoppt.",
  },
  blitzreaktion: {
    form: "survival",
    metric: metric("sekunden", "Überlebte Sekunden", "s", "higher"),
    goal: "Im echten Spiel zählt, wie lange du ohne Fehler reagierst.",
  },
  zahlenjagd: {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    goal: "Im echten Spiel zählen richtige Zahlen in der Zeit.",
  },
  merkfolge: {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    goal: "Im echten Spiel zählen die richtig behaltenen Schritte.",
  },
  schieber: {
    form: "time",
    metric: metric("abweichung", "Abweichung", "cm", "lower"),
    goal: "Im echten Spiel zählt die Nähe zum gemeinsamen Ziel.",
  },
  schaetzen: {
    form: "estimate",
    metric: metric("abweichung", "Abweichung", "%", "lower", false),
    goal: "Im echten Spiel zählt die Nähe deiner Schätzung; dafür gibt es keinen Rekord, sondern eine Trefferquote.",
  },
  sortieren: {
    form: "time",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel zählt, wie viele Kartenpaare du in der Zeit richtig sortierst.",
  },
  duelltipp: {
    form: "time",
    duelCapable: true,
    metric: metric("siege", "Rundensiege", "Siege", "higher"),
    goal: "Im echten Spiel gewinnt die schnellere richtige Antwort in Best of 3.",
  },
  gedaechtniswette: {
    form: "estimate",
    metric: metric("treffer", "Treffer", "Treffer", "higher", false),
    goal: "Im echten Spiel zählt, wie viele Symbole du richtig wiedererkennst; dafür gibt es eine Trefferquote statt eines Rekords.",
  },
  hafenlauf: {
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel endet das Rennen, sobald die erste Person im Ziel ist; die Zielzeit entscheidet.",
  },
  "hafenlauf-nord": {
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel zählt die Zielzeit über den Nordkai.",
  },
  "hafenlauf-sued": {
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel zählt die Zielzeit am Südkai.",
  },
  "hafenlauf-west": {
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel zählt die Zielzeit am Westtor.",
  },
  "hafenlauf-ost": {
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel zählt die Zielzeit an der Ostschleuse.",
  },
  "hafenlauf-nacht": {
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel zählt die Zielzeit bei Nacht.",
  },
  "hafenlauf-regen": {
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel zählt die Zielzeit im Regen.",
  },
  "hafenlauf-binnen": {
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "s", "lower"),
    goal: "Im echten Spiel zählt die Zielzeit durch den Binnenhafen.",
  },
  "blitzreaktion-hoch": {
    form: "survival",
    metric: metric("sekunden", "Überlebte Sekunden", "s", "higher"),
    goal: "Im echten Spiel zählt, wie lange du oben ohne Fehler reagierst.",
  },
  "blitzreaktion-tief": {
    form: "survival",
    metric: metric("sekunden", "Überlebte Sekunden", "s", "higher"),
    goal: "Im echten Spiel zählt, wie lange du unten ohne Fehler reagierst.",
  },
  "blitzreaktion-nacht": {
    form: "survival",
    metric: metric("sekunden", "Überlebte Sekunden", "s", "higher"),
    goal: "Im echten Spiel zählt, wie lange du die dunkle Bühne hältst.",
  },
  "blitzreaktion-regen": {
    form: "survival",
    metric: metric("sekunden", "Überlebte Sekunden", "s", "higher"),
    goal: "Im echten Spiel zählt, wie lange du den Regen durchhältst.",
  },
  "blitzreaktion-wind": {
    form: "survival",
    metric: metric("sekunden", "Überlebte Sekunden", "s", "higher"),
    goal: "Im echten Spiel zählt, wie lange du gegen den Wind triffst.",
  },
  "blitzreaktion-eng": {
    form: "survival",
    metric: metric("sekunden", "Überlebte Sekunden", "s", "higher"),
    goal: "Im echten Spiel zählt, wie lange du die kurzen Abstände hältst.",
  },
  "blindstopp-fein": {
    form: "estimate",
    duelCapable: true,
    metric: metric("abweichung", "Abweichung", "ms", "lower"),
    goal: "Im echten Spiel gewinnt, wer fünf Sekunden feiner trifft.",
  },
  "blindstopp-grob": {
    form: "estimate",
    duelCapable: true,
    metric: metric("abweichung", "Abweichung", "ms", "lower"),
    goal: "Im echten Spiel gewinnt, wer fünf Sekunden ohne Anzeige trifft.",
  },
  "schaetzen-nah": {
    form: "estimate",
    metric: metric("abweichung", "Abweichung", "%", "lower", false),
    goal: "Im echten Spiel zählt die Nähe deiner Schätzung im engen Korridor.",
  },
  "gedaechtniswette-kurz": {
    form: "estimate",
    metric: metric("treffer", "Treffer", "Treffer", "higher", false),
    goal: "Im echten Spiel zählt, wie viele der wenigen Symbole du richtig wiedererkennst.",
  },
  /* Etappe 1: die ersten sechs Katalogkarten. Alle sind Zeitspiele; die
   * Übung dauert 15 Sekunden (Muster A/B) oder 20 Sekunden (Muster D). */
  "karte-01-hafen-blitz": {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählen Treffer: Grün tippen, Rot stehen lassen – ein Fehltipp kostet einen Treffer.",
  },
  "karte-02-zahlenjagd-campus": {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt jede richtige Kachel; ein Fehltipp kostet nur 200 ms Sperre.",
  },
  "karte-03-merkfolge-kilianskirche": {
    form: "time",
    metric: metric("schritte", "Längste Folge", "Schritte", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt die längste fehlerfreie Glockenfolge.",
  },
  "karte-04-neckarturm-wie-weit": {
    form: "estimate",
    metric: metric("abweichung", "Abweichung", "m", "lower"),
    practiceMs: 20_000,
    goal: "Im echten Spiel gewinnt die kleinste Abweichung zur echten Strecke in Metern.",
  },
  "karte-05-altstadt-wo-war-das": {
    form: "estimate",
    metric: metric("abweichung", "Feldabstand", "Felder", "lower"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählt der Feldabstand zum richtigen Feld; die kleinste Summe gewinnt.",
  },
  "karte-06-rathaus-sortieren": {
    form: "time",
    metric: metric("paare", "Richtige Paare", "Paare", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählen die richtigen Nachbarschaftspaare; „Fertig“ in der Zeit gibt ein Paar Bonus.",
  },
  /* Etappe 2: Karten 07 bis 12. Zeitspiele üben 15 Sekunden, Schätzspiele 20. */
  "karte-07-stadtgalerie-farbcode": {
    form: "time",
    metric: metric("luecken", "Richtige Lücken", "Lücken", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt jede richtig gefüllte Lücke; die längste Serie entscheidet den Gleichstand.",
  },
  "karte-08-neckarsteg-pegel": {
    form: "estimate",
    metric: metric("abweichung", "Abweichung", "cm", "lower"),
    practiceMs: 20_000,
    goal: "Im echten Spiel gewinnt die kleinste Abweichung zum echten Pegelstand in Zentimetern.",
  },
  "karte-09-deutschhof-was-passt-nicht": {
    form: "time",
    metric: metric("treffer", "Treffer", "Treffer", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt jedes gefundene falsche Motiv; ein Fehltipp kostet 200 ms.",
  },
  "karte-10-wartberg-hoehenblick": {
    form: "estimate",
    metric: metric("abweichung", "Abweichung", "m", "lower"),
    practiceMs: 20_000,
    goal: "Im echten Spiel gewinnt die kleinste Abweichung zur belegten Höhe des Bauwerks.",
  },
  "karte-11-theresienwiese-lueckenlauf": {
    form: "time",
    metric: metric("abweichung", "Abstand zur Lücke", "%", "lower"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt der beste der drei Versuche; die Lückenmitte bringt den Bonus.",
  },
  "karte-12-schleuse-torpuzzle": {
    form: "time",
    metric: metric("sekunden", "Zeit bis Tor offen", "s", "lower"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt die Zeit, bis alle drei Ringe gleichzeitig auf ihren Marken sitzen.",
  },
  /* Etappe 3: die Teamspiele 13 bis 17. Die Punkte gehen an das Team. */
  "karte-13-neckarsteg-doppelpass": {
    form: "time",
    metric: metric("serie", "Längste Serie", "Pässe", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt die längste Ballwechsel-Serie des Teams.",
  },
  "karte-14-nsu-museum-zwillingsblick": {
    form: "time",
    metric: metric("paare", "Richtige Paare", "Paare", "higher"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählen die Paare, die ihr gemeinsam richtig benennt.",
  },
  "karte-15-stadtgalerie-team-tresor": {
    form: "time",
    metric: metric("stellen", "Offene Stellen", "Stellen", "higher"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählen die Stellen, die eure beiden Schlüsselhälften öffnen.",
  },
  "karte-16-hafen-lotsen": {
    form: "time",
    metric: metric("strecke", "Strecke bis zum Anleger", "m", "higher"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählt die Strecke, die euer Boot bis zum Anleger schafft.",
  },
  "karte-17-marktplatz-marktstand": {
    form: "time",
    metric: metric("betraege", "Richtige Beträge", "Beträge", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählen die richtig gerechneten Beträge; je Team zählt die schnellste richtige Antwort.",
  },
  /* Etappe 4: Team II, Karten 18 bis 22. Auch hier gehen die Punkte ans Team. */
  "karte-18-kilianskirche-glockenfolge": {
    form: "time",
    metric: metric("serie", "Längste Glockenfolge", "Glocken", "higher"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählt die längste gemeinsam fehlerfrei mitgetippte Glockenfolge.",
  },
  "karte-19-audi-forum-taktstrasse": {
    form: "time",
    metric: metric("takte", "Fehlerfreie Takte", "Takte", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählen nur Takte, die im Trefferfenster getippt werden; alles andere ist Ausschuss.",
  },
  "karte-20-experimenta-forschungsteam": {
    form: "time",
    metric: metric("reihenfolgen", "Richtige Reihenfolgen", "Reihenfolgen", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt jede Kugelreihe, die ihr von leicht nach schwer tippt.",
  },
  "karte-21-deutschhof-bildergeschichte": {
    form: "time",
    metric: metric("paare", "Nachbarschaftspaare", "Paare", "higher"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählen die Nachbarschaftspaare, die in der richtigen Reihenfolge liegen.",
  },
  "karte-22-boeckingen-kurierfahrt": {
    form: "time",
    metric: metric("pakete", "Angekommene Pakete", "Pakete", "higher"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählen die Pakete, die ihr in der Zeit ans Ziel bringt.",
  },
  /* Etappe 5: die Duelle 23 bis 27. Alle sind Zeitspiele im Duell-Muster E;
   * die Übung dauert 15 s, beim Turmduell 20 s wie beim Vorbild Karte 16. */
  "karte-23-marktplatz-duell-tipp": {
    form: "time",
    duelCapable: true,
    metric: metric("siege", "Rundensiege", "Siege", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel gewinnt, wer in Best of 3 öfter näher an der Mitte tippt.",
  },
  "karte-24-schleuse-zweikampf": {
    form: "time",
    duelCapable: true,
    metric: metric("signale", "Signale", "Signale", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel gewinnt, wer die meisten Torsignale zuerst erwischt.",
  },
  "karte-25-deutschhof-reizbild": {
    form: "time",
    duelCapable: true,
    metric: metric("runden", "Runden", "Runden", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel gewinnt, wer zuerst drei Schatten erkennt.",
  },
  "karte-26-neckarturm-turmduell": {
    form: "time",
    duelCapable: true,
    metric: metric("hoehe", "Höhe", "Griffe", "higher"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählt die Höhe nach zwölf Griffen; ein verpasster Griff lässt rutschen.",
  },
  "karte-27-altstadt-brezelduell": {
    form: "time",
    duelCapable: true,
    metric: metric("abweichung", "Summe Abweichung", "Schritte", "lower"),
    practiceMs: 15_000,
    goal: "Im echten Spiel gewinnt die kleinste Summe der Abweichungen.",
  },
  /* Etappe 6: Duell II. Merkfolge und Schätzung brauchen 20 s Übung, das
   * Gipfelduell 15 s wie die schnelle Variante am Turm. */
  "karte-28-bukowski-nachtduell": {
    form: "time",
    duelCapable: true,
    metric: metric("schritte", "Längste Folge", "Schritte", "higher"),
    practiceMs: 20_000,
    goal: "Im echten Spiel zählt die längste fehlerfreie Folge; bei Gleichstand die schnellere Zeit.",
  },
  "karte-29-neckarsteg-pegelduell": {
    form: "estimate",
    duelCapable: true,
    metric: metric("abweichung", "Abweichung", "cm", "lower"),
    practiceMs: 20_000,
    goal: "Im echten Spiel gewinnt die kleinste Abweichung; bei Gleichstand entscheidet das Stechen.",
  },
  "karte-30-wartberg-gipfelduell": {
    form: "time",
    duelCapable: true,
    metric: metric("hoehe", "Höhe", "Griffe", "higher"),
    practiceMs: 15_000,
    goal: "Im echten Spiel zählt die Höhe nach achtzehn schnellen Griffen.",
  },
  /* Sechs Heilbronn-Spiele: dieselbe Wirtschaft, eigene Bühne. */
  "zweirad-gang": {
    form: "time",
    duelCapable: true,
    metric: metric("abweichung", "Abweichung beim Schalten", "ms", "lower"),
    goal: "Im echten Spiel zählen drei Gänge; die Summe der Abweichung entscheidet.",
  },
  "schleuse-waerter": {
    form: "time",
    duelCapable: true,
    metric: metric("abweichung", "Abweichung zur Marke", "%", "lower"),
    goal: "Im echten Spiel zählt der Abstand zur Marke; Wasser darüber kostet doppelt.",
  },
  "glocken-takt": {
    form: "time",
    duelCapable: true,
    metric: metric("treffer", "Treffer im Takt", "Treffer", "higher"),
    goal: "Im echten Spiel zählen Treffer in drei Tempi; verpasste Schläge kosten Punkte.",
  },
  "boot-parcours": {
    form: "time",
    duelCapable: true,
    metric: metric("strecke", "Strecke", "m", "higher"),
    goal: "Im echten Spiel zählt die Strecke bis zum Steg; jede Berührung kostet Weg.",
  },
  "turm-blick": {
    form: "time",
    duelCapable: true,
    metric: metric("orte", "Erkannte Orte", "Orte", "higher"),
    goal: "Im echten Spiel zählen fünf erkannte Aussichten; schnelle richtige Tipps geben Bonus.",
  },
  "labor-mix": {
    form: "time",
    duelCapable: true,
    metric: metric("abweichung", "Abstand zur Zielfarbe", "Stufen", "lower"),
    goal: "Im echten Spiel zählen vier Mischungen; die Summe der Abweichung entscheidet.",
  },
};

export function familyMinigameMeta(id: FamilyMinigameId): FamilyMinigameMeta {
  return FAMILY_MINIGAME_META[id];
}

/** Übungsdauer: Zeitspiel max(12 s, D/2), Überleben 15 s, Rennen die Strecke, maximal 45 s. */
export function familyMinigamePracticeDuration(id: FamilyMinigameId, durationMs: number): number {
  const meta = FAMILY_MINIGAME_META[id];
  if (meta.practiceMs) return meta.practiceMs;
  if (meta.duelCapable) return Math.min(45_000, Math.max(15_000, durationMs));
  if (meta.form === "survival" || meta.form === "estimate") {
    return Math.min(45_000, Math.max(12_000, 15_000));
  }
  if (meta.form === "race") return Math.min(45_000, durationMs);
  return Math.min(45_000, Math.max(12_000, Math.round(durationMs / 2)));
}

/* -------------------------------------------------------------------------
 * Etappe 0: der 30er-Katalog und die acht Legacy-Karten.
 *
 * Alle Angaben stammen aus der Designbibel (Revision 21): Name, Ort, Viertel,
 * Modus, Aufgabendauer D, Übungstyp, Trägerbild und Spielerzahl-Matrix.
 * Wo die Bibel eine Angabe nicht hergibt, bleibt sie leer (null) und wird in
 * `CATALOG_OPEN_FIELDS` genannt – es wird nichts ergänzt.
 * ---------------------------------------------------------------------- */

export type CatalogGameId =
  | "karte-01-hafen-blitz"
  | "karte-02-zahlenjagd-campus"
  | "karte-03-merkfolge-kilianskirche"
  | "karte-04-neckarturm-wie-weit"
  | "karte-05-altstadt-wo-war-das"
  | "karte-06-rathaus-sortieren"
  | "karte-07-stadtgalerie-farbcode"
  | "karte-08-neckarsteg-pegel"
  | "karte-09-deutschhof-was-passt-nicht"
  | "karte-10-wartberg-hoehenblick"
  | "karte-11-theresienwiese-lueckenlauf"
  | "karte-12-schleuse-torpuzzle"
  | "karte-13-neckarsteg-doppelpass"
  | "karte-14-nsu-museum-zwillingsblick"
  | "karte-15-stadtgalerie-team-tresor"
  | "karte-16-hafen-lotsen"
  | "karte-17-marktplatz-marktstand"
  | "karte-18-kilianskirche-glockenfolge"
  | "karte-19-audi-forum-taktstrasse"
  | "karte-20-experimenta-forschungsteam"
  | "karte-21-deutschhof-bildergeschichte"
  | "karte-22-boeckingen-kurierfahrt"
  | "karte-23-marktplatz-duell-tipp"
  | "karte-24-schleuse-zweikampf"
  | "karte-25-deutschhof-reizbild"
  | "karte-26-neckarturm-turmduell"
  | "karte-27-altstadt-brezelduell"
  | "karte-28-bukowski-nachtduell"
  | "karte-29-neckarsteg-pegelduell"
  | "karte-30-wartberg-gipfelduell";

export type LegacyGameId =
  | "blitzreaktion"
  | "zahlenjagd"
  | "merkfolge"
  | "schieber"
  | "schaetzen"
  | "sortieren"
  | "duelltipp"
  | "gedaechtniswette";

export type AnyGameId = CatalogGameId | LegacyGameId;

export type FamilyCatalogMode = "ffa" | "team" | "duel";
export type FamilyCatalogQuarter =
  | "Neckarsulm"
  | "Neckar"
  | "Heilbronn Mitte"
  | "Bildung"
  | "Böckingen & draußen";
export type FamilyPracticeType = "A" | "B" | "C" | "D" | "E";
export type FamilyPlayerSlot = FamilyCatalogMode | "none";

export interface FamilyCatalogGame {
  id: CatalogGameId;
  name: string;
  place: string;
  quarter: FamilyCatalogQuarter;
  mode: FamilyCatalogMode;
  /** Aufgabendauer D aus der Zeitformel `taskEnd = 8 + D`. */
  durationSeconds: number;
  practiceTypes: FamilyPracticeType[];
  carrierImage: string;
  playerMatrix: { 2: FamilyPlayerSlot; 3: FamilyPlayerSlot; 4: FamilyPlayerSlot };
  /** True, sobald das Modul wirklich spielbar ist und im Deck liegen darf. */
  implemented: boolean;
  legacy: false;
}

export interface FamilyLegacyGame {
  id: LegacyGameId;
  name: string;
  implemented: true;
  legacy: true;
  /** Legacy-Karten laufen außerhalb des 30er-Decks als freie Karten. */
  mode: "ffa";
}

function playerMatrix(mode: FamilyCatalogMode): FamilyCatalogGame["playerMatrix"] {
  if (mode === "team") return { 2: "none", 3: "team", 4: "team" };
  return { 2: mode, 3: mode, 4: mode };
}

function entry(
  id: CatalogGameId,
  name: string,
  place: string,
  quarter: FamilyCatalogQuarter,
  mode: FamilyCatalogMode,
  durationSeconds: number,
  practiceTypes: FamilyPracticeType[],
  carrierImage: string,
  implemented = false,
): FamilyCatalogGame {
  return {
    id,
    name,
    place,
    quarter,
    mode,
    durationSeconds,
    practiceTypes,
    carrierImage,
    playerMatrix: playerMatrix(mode),
    implemented,
    legacy: false,
  };
}

export const MINIGAME_CATALOG: readonly FamilyCatalogGame[] = [
  entry("karte-01-hafen-blitz", "Hafen-Blitz", "Hafen", "Neckar", "ffa", 8, ["A"], "Kranarm mit grünem Licht", true),
  entry("karte-02-zahlenjagd-campus", "Zahlenjagd am Campus", "Bildungscampus", "Bildung", "ffa", 10, ["A"], "Lupe über einem Zahlenfeld", true),
  entry("karte-03-merkfolge-kilianskirche", "Merkfolge an der Kilianskirche", "Kilianskirche", "Heilbronn Mitte", "ffa", 13, ["B"], "drei Glockenfenster", true),
  entry("karte-04-neckarturm-wie-weit", "Neckarturm: Wie weit?", "Neckarturm", "Heilbronn Mitte", "ffa", 10, ["D"], "zwei Kartenmarker mit Dehnungslinie", true),
  entry("karte-05-altstadt-wo-war-das", "Altstadt: Wo war das?", "Neckarsulm Altstadt", "Neckarsulm", "ffa", 12, ["D"], "Fotorahmen über einem 5×4-Felderraster", true),
  entry("karte-06-rathaus-sortieren", "Rathaus: Sortieren", "Marktplatz mit Rathaus", "Heilbronn Mitte", "ffa", 15, ["A"], "vier Stufen", true),
  entry("karte-07-stadtgalerie-farbcode", "Stadtgalerie: Farbcode", "Stadtgalerie", "Bildung", "ffa", 10, ["B"], "drei Formen, eine Lücke", true),
  entry("karte-08-neckarsteg-pegel", "Neckarsteg: Pegel", "Neckarsteg", "Neckar", "ffa", 10, ["D"], "Wasserlinie am Steg", true),
  entry("karte-09-deutschhof-was-passt-nicht", "Deutschhof: Was passt nicht?", "Deutschhof", "Bildung", "ffa", 8, ["A"], "sechs Motive, eines passt nicht", true),
  entry("karte-10-wartberg-hoehenblick", "Wartberg: Höhenblick", "Wartberg", "Böckingen & draußen", "ffa", 10, ["D"], "Skyline mit Maßstab", true),
  entry("karte-11-theresienwiese-lueckenlauf", "Theresienwiese: Lückenlauf", "Theresienwiese", "Böckingen & draußen", "ffa", 8, ["B"], "Papierband mit Lücke", true),
  entry("karte-12-schleuse-torpuzzle", "Schleuse: Torpuzzle", "Schleuse Horkheim", "Neckar", "ffa", 12, ["B"], "drei Ringe im Tor", true),
  entry("karte-13-neckarsteg-doppelpass", "Neckarsteg: Doppelpass", "Neckarsteg", "Neckar", "team", 12, ["C"], "zwei Hände, ein Ball", true),
  entry("karte-14-nsu-museum-zwillingsblick", "NSU-Museum: Zwillingsblick", "Zweirad- und NSU-Museum", "Neckarsulm", "team", 12, ["C"], "Auge und Hand", true),
  entry("karte-15-stadtgalerie-team-tresor", "Stadtgalerie: Team-Tresor", "Stadtgalerie", "Bildung", "team", 12, ["C"], "zwei Schlüsselhälften", true),
  entry("karte-16-hafen-lotsen", "Hafen: Lotsen", "Hafen", "Neckar", "team", 12, ["C"], "Karte und Steuerrad", true),
  entry("karte-17-marktplatz-marktstand", "Marktplatz: Marktstand", "Marktplatz mit Rathaus", "Heilbronn Mitte", "team", 10, ["A"], "Münzen und Kassenbon", true),
  entry("karte-18-kilianskirche-glockenfolge", "Kilianskirche: Glockenfolge", "Kilianskirche", "Heilbronn Mitte", "team", 14, ["B"], "geteilte Glocke", true),
  entry("karte-19-audi-forum-taktstrasse", "Audi Forum: Taktstraße", "Audi Forum", "Neckarsulm", "team", 12, ["B"], "Fließband und Metronom", true),
  entry("karte-20-experimenta-forschungsteam", "experimenta: Forschungsteam", "experimenta", "Bildung", "team", 10, ["A"], "schwebender und sinkender Würfel", true),
  entry("karte-21-deutschhof-bildergeschichte", "Deutschhof: Bildergeschichte", "Deutschhof", "Bildung", "team", 14, ["C"], "vier Szenenbilder", true),
  entry("karte-22-boeckingen-kurierfahrt", "Böckingen: Kurierfahrt", "Böckingen", "Böckingen & draußen", "team", 12, ["C"], "Route mit Sperrbake", true),
  entry("karte-23-marktplatz-duell-tipp", "Marktplatz: Duell-Tipp", "Marktplatz mit Rathaus", "Heilbronn Mitte", "duel", 8, ["E"], "zwei Hände, ein Ziel", true),
  entry("karte-24-schleuse-zweikampf", "Schleuse: Zweikampf", "Schleuse Horkheim", "Neckar", "duel", 8, ["E"], "Tor und zwei Handys", true),
  entry("karte-25-deutschhof-reizbild", "Deutschhof: Reizbild", "Deutschhof", "Bildung", "duel", 7, ["E"], "fünf Motive, ein Schatten", true),
  entry("karte-26-neckarturm-turmduell", "Neckarturm: Turmduell", "Neckarturm", "Heilbronn Mitte", "duel", 12, ["E"], "zwei Türme", true),
  entry("karte-27-altstadt-brezelduell", "Altstadt: Brezelduell", "Neckarsulm Altstadt", "Neckarsulm", "duel", 7, ["E"], "Brezel mit Mitte", true),
  entry("karte-28-bukowski-nachtduell", "Bukowski: Nachtduell", "Bukowski, Hafenstraße 36", "Böckingen & draußen", "duel", 14, ["B", "E"], "flackerndes Licht, vier Formen", true),
  entry("karte-29-neckarsteg-pegelduell", "Neckarsteg: Pegelduell", "Neckarsteg", "Neckar", "duel", 7, ["D", "E"], "zwei Fähnchen am Wasser", true),
  entry("karte-30-wartberg-gipfelduell", "Wartberg: Gipfelduell", "Wartberg", "Böckingen & draußen", "duel", 12, ["E"], "zwei Kletterer an Griffen", true),
];

export const LEGACY_MINIGAMES: readonly FamilyLegacyGame[] = [
  { id: "blitzreaktion", name: "Blitzreaktion", mode: "ffa", implemented: true, legacy: true },
  { id: "zahlenjagd", name: "Zahlenjagd", mode: "ffa", implemented: true, legacy: true },
  { id: "merkfolge", name: "Merkfolge", mode: "ffa", implemented: true, legacy: true },
  { id: "schieber", name: "Schieber", mode: "ffa", implemented: true, legacy: true },
  { id: "schaetzen", name: "Schätzen", mode: "ffa", implemented: true, legacy: true },
  { id: "sortieren", name: "Sortieren", mode: "ffa", implemented: true, legacy: true },
  { id: "duelltipp", name: "Duell-Tipp", mode: "ffa", implemented: true, legacy: true },
  { id: "gedaechtniswette", name: "Gedächtnis-Wette", mode: "ffa", implemented: true, legacy: true },
];

/** Angaben, die die Designbibel für den Katalog nicht hergibt. */
export const CATALOG_OPEN_FIELDS: readonly string[] = [];

export function catalogGame(id: CatalogGameId): FamilyCatalogGame | undefined {
  return MINIGAME_CATALOG.find((game) => game.id === id);
}

export function isCatalogGameId(id: string): id is CatalogGameId {
  return MINIGAME_CATALOG.some((game) => game.id === id);
}

export function isLegacyGameId(id: string): id is LegacyGameId {
  return LEGACY_MINIGAMES.some((game) => game.id === id);
}

export function isAnyGameId(id: string): id is AnyGameId {
  return isCatalogGameId(id) || isLegacyGameId(id);
}
