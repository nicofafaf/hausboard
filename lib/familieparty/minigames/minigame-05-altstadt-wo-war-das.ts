/**
 * Karte 05 · Altstadt: Wo war das? (Neckarsulm, 12 s, Muster D).
 *
 * Ein lizenziertes Ortsfoto liegt unter einem 5×4-Raster. Gesucht ist das
 * Feld, in dem das genannte Motiv steht; gewertet wird der Feldabstand
 * (Zeilen plus Spalten), kleinste Summe gewinnt.
 *
 * Fotos kommen ausschließlich aus `data/familieparty/orts_fotos.json`. Fehlt
 * dort ein Bild oder ein vollständiger Bildnachweis, fällt die Karte aus dem
 * Deck – es gibt kein Platzhalterbild. Liegt gar kein gültiges Foto vor, meldet
 * `ortsFotoVerfuegbar()` false und das Deck lässt die Karte aus.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameImage,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import { scoreRows } from "./scoring";
import { cardPhone, cardTv, copy, pickOne } from "./karten-common";
import fotosJson from "@/data/familieparty/orts_fotos.json";

export const RATING_COLUMNS = 5;
export const RATING_ROWS = 4;

export interface OrtsFoto {
  id: string;
  ort: string;
  motiv: string;
  src: string;
  alt: string;
  feld: number;
  credit: { source: string; license: string; author: string; url: string };
}

function isComplete(value: unknown): value is OrtsFoto {
  if (!value || typeof value !== "object") return false;
  const foto = value as Partial<OrtsFoto>;
  const credit = foto.credit as Partial<OrtsFoto["credit"]> | undefined;
  return Boolean(
    foto.id &&
      foto.ort &&
      foto.motiv &&
      foto.src &&
      foto.alt &&
      Number.isInteger(foto.feld) &&
      (foto.feld as number) >= 0 &&
      (foto.feld as number) < RATING_COLUMNS * RATING_ROWS &&
      credit &&
      credit.source &&
      credit.license &&
      credit.author &&
      credit.url,
  );
}

/** Nur Fotos mit vollständigem Nachweis; nie ein Platzhalter. */
export function ortsFotos(raw: unknown = fotosJson.fotos): OrtsFoto[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isComplete)
    .map((foto) => ({ ...foto, credit: { ...foto.credit } }));
}

export function ortsFotoVerfuegbar(): boolean {
  return ortsFotos().length > 0;
}

export function ortsFotoDistance(a: number, b: number): number {
  return Math.abs(Math.floor(a / RATING_COLUMNS) - Math.floor(b / RATING_COLUMNS)) +
    Math.abs((a % RATING_COLUMNS) - (b % RATING_COLUMNS));
}

/** Mittelpunkt eines Feldes in Prozent der Bildfläche. */
export function feldMitte(feld: number): { x: number; y: number } {
  const spalte = feld % RATING_COLUMNS;
  const zeile = Math.floor(feld / RATING_COLUMNS);
  return {
    x: (spalte + 0.5) * (100 / RATING_COLUMNS),
    y: (zeile + 0.5) * (100 / RATING_ROWS),
  };
}

/** Zoomstufe nach der Auflösung: doppelt hinein auf das gesuchte Feld. */
export const ORTSFOTO_ZOOM = 2.4;

/** Foto samt Zoom und Treffer-Marke; beides erscheint erst nach der Auflösung. */
export function ortsBild(foto: OrtsFoto, aufgeloest: boolean): FamilyMinigameImage {
  const mitte = feldMitte(foto.feld);
  return {
    src: foto.src,
    alt: foto.alt,
    ...(aufgeloest
      ? {
          zoom: { scale: ORTSFOTO_ZOOM, x: mitte.x, y: mitte.y },
          marker: { x: mitte.x, y: mitte.y, label: `Feld ${fieldName(foto.feld)}` },
        }
      : {}),
  };
}

interface FotoState {
  playAt: number;
  foto: OrtsFoto;
  guesses: Record<string, number | null>;
}

const altstadtWoWarDas: FamilyMinigameModule<FotoState> = {
  id: "karte-05-altstadt-wo-war-das",
  title: "Altstadt: Wo war das?",
  description: "Ein Altstadtfoto und ein 5×4-Raster: Finde das Feld mit dem Motiv.",
  durationMs: 12_000,
  start(context) {
    const pool = ortsFotos();
    if (pool.length === 0) throw new Error("Kein lizenziertes Ortsfoto im Katalog.");
    return {
      playAt: context.playAt,
      foto: pickOne(pool, context.random),
      guesses: Object.fromEntries(context.players.map((player) => [player.id, null])),
    };
  },
  input(state, playerId, input) {
    if (input.kind !== "cell") return state;
    const value = Number(input.index ?? input.value);
    if (!Number.isInteger(value) || value < 0 || value >= RATING_COLUMNS * RATING_ROWS) return state;
    if (!(playerId in state.guesses) || state.guesses[playerId] !== null) return state;
    return { ...copy(state), guesses: { ...state.guesses, [playerId]: value } };
  },
  evaluate(state, players) {
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const guess = state.guesses[player.id];
      const valid = guess !== null;
      const distance = valid ? ortsFotoDistance(guess, state.foto.feld) : 0;
      return {
        playerId: player.id,
        name: player.name,
        score: valid ? 0 - distance : 0,
        label: valid ? `${distance} Felder daneben` : "kein Tipp",
        valid,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreRows(rows, players);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => {
        const guess = state.guesses[row.playerId];
        return [
          row.playerId,
          {
            value: guess === null ? 0 : ortsFotoDistance(guess, state.foto.feld),
            display: guess === null ? "kein Tipp" : `${ortsFotoDistance(guess, state.foto.feld)} Felder`,
            unit: "Felder",
            better: "lower" as const,
            recordEligible: guess !== null,
          },
        ];
      }),
    );
    evaluation.solution = `${state.foto.ort}: ${state.foto.motiv} steht im Feld ${fieldName(state.foto.feld)}.`;
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const cells = Array.from({ length: RATING_COLUMNS * RATING_ROWS }, (_, index) => ({
      label: fieldName(index),
      tone:
        phase === "result"
          ? index === state.foto.feld
            ? ("good" as const)
            : ("idle" as const)
          : ("idle" as const),
    }));
    const rows = players.map((player) => {
      const guess = state.guesses[player.id];
      const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
      return {
        playerId: player.id,
        name: player.name,
        status:
          phase === "result"
            ? row?.label ?? "–"
            : guess === null
              ? "sucht noch"
              : `Feld ${fieldName(guess)}`,
        value: guess === null ? "?" : fieldName(guess),
        tone: phase === "result"
          ? row?.valid
            ? ("good" as const)
            : ("bad" as const)
          : guess === null
            ? ("waiting" as const)
            : ("done" as const),
      };
    });
    const view = cardTv(
      "karte-05-altstadt-wo-war-das",
      phase,
      "Altstadt: Wo war das?",
      phase === "result"
        ? `Aufgelöst: ${state.foto.motiv}`
        : `Wo steht ${state.foto.motiv}?`,
      `${state.foto.ort} · Feldabstand zählt, nicht die genaue Kachel.`,
      cells,
      RATING_COLUMNS,
      rows,
    );
    view.image = {
      ...ortsBild(state.foto, phase === "result"),
      credit: `Foto: ${state.foto.credit.author} · ${state.foto.credit.license} · ${state.foto.credit.source}`,
    };
    if (phase === "result" && evaluation) view.solution = evaluation.solution;
    return view;
  },
  phone(state, playerId, _players, _now, phase) {
    const guess = state.guesses[playerId] ?? null;
    return cardPhone(
      "karte-05-altstadt-wo-war-das",
      phase,
      "Altstadt: Wo war das?",
      `Tippe das Feld mit ${state.foto.motiv}.`,
      "grid",
      {
        columns: RATING_COLUMNS,
        options: Array.from({ length: RATING_COLUMNS * RATING_ROWS }, (_, index) => ({
          id: String(index),
          label: fieldName(index),
        })),
        image: ortsBild(state.foto, phase === "result"),
        submitted: guess !== null,
        disabled: phase !== "task" || guess !== null,
        status: guess === null ? "Ein Tipp, dann ist Ruhe." : `Dein Feld: ${fieldName(guess)}.`,
        detail: "Nähe zählt: Der Feldabstand entscheidet.",
      },
    );
  },
};

export function fieldName(index: number): string {
  const row = Math.floor(index / RATING_COLUMNS);
  const column = index % RATING_COLUMNS;
  return `${String.fromCharCode(65 + row)}${column + 1}`;
}

export default altstadtWoWarDas;
