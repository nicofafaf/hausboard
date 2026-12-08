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
    form: "duel",
    metric: metric("siege", "Rundensiege", "Siege", "higher"),
    goal: "Im echten Spiel gewinnt, wer in Best of 3 zuerst zwei Runden holt. Fehlstart verliert die Runde.",
  },
  blindstopp: {
    form: "duel",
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
    form: "race",
    metric: metric("zielzeit", "Zielzeit", "ms", "lower"),
    goal: "Im echten Spiel gewinnt, wer die Strecke zuerst und mit den wenigsten Fehlern abschließt.",
  },
  duelltipp: {
    form: "duel",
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
    metric: metric("zielzeit", "Zielzeit", "ms", "lower"),
    goal: "Im echten Spiel endet das Rennen, sobald die erste Person im Ziel ist; die Zielzeit entscheidet.",
  },
};

export function familyMinigameMeta(id: FamilyMinigameId): FamilyMinigameMeta {
  return FAMILY_MINIGAME_META[id];
}

/** Übungsdauer: Zeitspiel max(12 s, D/2), Überleben 15 s, Rennen die Strecke, maximal 45 s. */
export function familyMinigamePracticeDuration(id: FamilyMinigameId, durationMs: number): number {
  const meta = FAMILY_MINIGAME_META[id];
  if (meta.form === "duel") return Math.min(45_000, Math.max(15_000, durationMs));
  if (meta.form === "survival" || meta.form === "estimate") {
    return Math.min(45_000, Math.max(12_000, 15_000));
  }
  if (meta.form === "race") return Math.min(45_000, durationMs);
  return Math.min(45_000, Math.max(12_000, Math.round(durationMs / 2)));
}
