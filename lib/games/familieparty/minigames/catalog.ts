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
}

const metric = (
  key: string,
  name: string,
  unit: string,
  better: "lower" | "higher",
  record = true,
): FamilyMinigameMetric => ({ key, name, unit, better, record });

export const FAMILY_MINIGAME_META: Record<FamilyMinigameId, FamilyMinigameMeta> = {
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
};

export function familyMinigameMeta(id: FamilyMinigameId): FamilyMinigameMeta {
  return FAMILY_MINIGAME_META[id];
}

/** Übungsdauer: Zeitspiel max(12 s, D/2), Überleben 15 s, Rennen die Strecke, maximal 45 s. */
export function familyMinigamePracticeDuration(id: FamilyMinigameId, durationMs: number): number {
  const meta = FAMILY_MINIGAME_META[id];
  if (meta.duelCapable) return Math.min(45_000, Math.max(15_000, durationMs));
  if (meta.form === "survival" || meta.form === "estimate") {
    return Math.min(45_000, Math.max(12_000, 15_000));
  }
  if (meta.form === "race") return Math.min(45_000, durationMs);
  return Math.min(45_000, Math.max(12_000, Math.round(durationMs / 2)));
}
