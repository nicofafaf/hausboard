/**
 * Karte 21 · Deutschhof: Bildergeschichte (Bildung, 14 s, Muster C).
 *
 * Vier Szenenbilder aus dem vorhandenen lizenzierten Satz gehören in eine
 * Reihenfolge: die Reise von West nach Ost. Jedes Handy hält zwei Karten und
 * legt sie nacheinander auf einen Platz; am TV steht, was schon liegt.
 *
 * Die Bilder sind dieselben belegten Ortsfotos wie in Karte 05
 * (`data/familieparty/orts_fotos.json`), jede Zeile mit Quelle, Lizenz und
 * Urheber. Die Reihenfolge folgt den belegten Längengraden der Städte
 * (Wikipedia-Koordinaten, gerundet): Freiburg 7,85° O · Heidelberg 8,72° O ·
 * Salzburg 13,05° O · Graz 15,44° O.
 *
 * Gewertet werden die richtigen Nachbarschaftspaare der gelegten Reihenfolge.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameModule,
  FamilyMinigameRow,
} from "./types";
import {
  cardPhone,
  cardTv,
  copy,
  scoreCard,
  teamRoleOf,
  teamSetup,
  type TeamSetup,
} from "./karten-common";
import fotosJson from "@/data/familieparty/orts_fotos.json";

export interface Szene {
  id: string;
  name: string;
  motiv: string;
  src: string;
  alt: string;
  lon: number;
  credit: { source: string; license: string; author: string; url: string };
}

/** Belegte Längengrade der Städte (Wikipedia-Koordinaten, gerundet). */
const LAENGENGRADE: Record<string, number> = {
  "freiburg-muenster": 7.85,
  "heidelberg-schloss": 8.72,
  "salzburg-festung": 13.05,
  "graz-uhrturm": 15.44,
};

interface FotoZeile {
  id: string;
  ort: string;
  motiv: string;
  src: string;
  alt: string;
  credit: { source: string; license: string; author: string; url: string };
}

function istVollstaendig(foto: FotoZeile): boolean {
  return Boolean(
    foto.id &&
      foto.ort &&
      foto.motiv &&
      foto.src &&
      foto.alt &&
      foto.credit?.source &&
      foto.credit?.license &&
      foto.credit?.author &&
      LAENGENGRADE[foto.id] !== undefined,
  );
}

/** Die vier Szenen in ihrer wahren Reihenfolge: von West nach Ost. */
export function szenenReihenfolge(): Szene[] {
  return (fotosJson.fotos as FotoZeile[])
    .filter(istVollstaendig)
    .map((foto) => ({
      id: foto.id,
      name: foto.ort,
      motiv: foto.motiv,
      src: foto.src,
      alt: foto.alt,
      lon: LAENGENGRADE[foto.id],
      credit: foto.credit,
    }))
    .sort((a, b) => a.lon - b.lon);
}

export function szenenQuelle(szenen: Szene[]): string {
  return szenen
    .map((szene) => `${szene.name}: ${szene.credit.source}, ${szene.credit.license}, ${szene.credit.author}`)
    .join(" · ");
}

export const BILDER_SLOTS = 4;

interface BilderState extends TeamSetup {
  playAt: number;
  endsAt: number;
  szenen: Szene[];
  fensterMs: number;
  karten: Record<string, string[]>;
  /** `${playerId}|${fenster}` → Platz 0…3 (Trennzeichen „|“, weil IDs Doppelpunkte haben) */
  plaetze: Record<string, Record<string, number>>;
}

export function bilderTeamOf(state: TeamSetup, playerId: string): string {
  return state.teams[playerId] ?? playerId;
}

export function bilderFenster(state: { playAt: number; fensterMs: number }, now: number): number {
  const index = Math.floor((now - state.playAt) / state.fensterMs);
  return Math.max(0, Math.min(BILDER_SLOTS - 1, index));
}

export function bilderKarte(state: BilderState, playerId: string, now: number): Szene | null {
  const eigene = state.karten[playerId] ?? [];
  const szeneId = eigene[Math.min(eigene.length - 1, bilderFenster(state, now))];
  return state.szenen.find((szene) => szene.id === szeneId) ?? null;
}

/**
 * Baut aus allen Platzierungen eines Teams die Reihenfolge. Freie Plätze bleiben
 * leer: Wer nichts legt, bekommt dafür auch kein Nachbarschaftspaar geschenkt.
 */
export function bilderBestellung(state: BilderState, team: string): (string | null)[] {
  const fertig: (string | null)[] = Array.from({ length: BILDER_SLOTS }, () => null);
  const eintraege = Object.entries(state.plaetze[team] ?? {})
    .map(([key, slot]) => {
      const [playerId, fenster] = key.split("|");
      const eigene = state.karten[playerId] ?? [];
      return { playerId, fenster: Number(fenster), slot, szeneId: eigene[Number(fenster)] ?? null };
    })
    .filter((eintrag) => eintrag.szeneId !== null)
    .sort((a, b) => a.fenster - b.fenster || a.playerId.localeCompare(b.playerId));

  for (const eintrag of eintraege) {
    let platz = eintrag.slot;
    if (fertig[platz] !== null) platz = fertig.findIndex((wert) => wert === null);
    if (platz < 0) continue;
    fertig[platz] = eintrag.szeneId;
  }
  return fertig;
}

/** Zählt Nachbarschaftspaare, die auch in der wahren Reihenfolge nebeneinander liegen. */
export function bilderPaare(order: (string | null)[], szenen: Szene[]): number {
  let paare = 0;
  for (let index = 0; index + 1 < order.length; index += 1) {
    const linksId = order[index];
    const rechtsId = order[index + 1];
    if (!linksId || !rechtsId) continue;
    const links = szenen.findIndex((szene) => szene.id === linksId);
    const rechts = szenen.findIndex((szene) => szene.id === rechtsId);
    if (links >= 0 && rechts === links + 1) paare += 1;
  }
  return paare;
}

const deutschhofBildergeschichte: FamilyMinigameModule<BilderState> = {
  id: "karte-21-deutschhof-bildergeschichte",
  title: "Deutschhof: Bildergeschichte",
  description: "Vier Szenenbilder, zwei Karten je Handy: Ordnet sie von West nach Ost.",
  durationMs: 14_000,
  start(context) {
    const szenen = szenenReihenfolge();
    if (szenen.length < BILDER_SLOTS) throw new Error("Zu wenige lizenzierte Szenenbilder im Satz.");
    const teamIds = [...new Set(context.players.map((player) => context.teams[player.id] ?? player.id))];
    const karten: Record<string, string[]> = {};
    for (const team of teamIds) {
      const members = context.players
        .filter((player) => (context.teams[player.id] ?? player.id) === team)
        .map((player) => player.id)
        .sort();
      members.forEach((playerId, index) => {
        karten[playerId] = szenen
          .filter((_, position) => position % members.length === index)
          .map((szene) => szene.id);
      });
    }
    const maxKarten = Math.max(1, ...Object.values(karten).map((liste) => liste.length));
    const fensterMs = Math.max(1, Math.floor((context.endsAt - context.playAt) / maxKarten));
    return {
      ...teamSetup(context),
      playAt: context.playAt,
      endsAt: context.endsAt,
      szenen,
      fensterMs,
      karten,
      plaetze: Object.fromEntries(teamIds.map((team) => [team, {}])),
    };
  },
  input(state, playerId, input, at) {
    if (input.kind !== "choice") return state;
    if (at < state.playAt || at > state.endsAt) return state;
    const slot = Number(input.value);
    if (!Number.isInteger(slot) || slot < 0 || slot >= BILDER_SLOTS) return state;
    const team = bilderTeamOf(state, playerId);
    const eigene = state.karten[playerId] ?? [];
    if (eigene.length === 0) return state;
    const fenster = Math.min(eigene.length - 1, bilderFenster(state, at));
    const key = `${playerId}|${fenster}`;
    const teamPlaetze = state.plaetze[team];
    if (!teamPlaetze || teamPlaetze[key] !== undefined) return state;
    const next = copy(state);
    next.plaetze[team] = { ...next.plaetze[team], [key]: slot };
    return next;
  },
  evaluate(state, players) {
    const teamIds = [...new Set(players.map((player) => bilderTeamOf(state, player.id)))];
    const ergebnis = Object.fromEntries(
      teamIds.map((team) => [team, bilderPaare(bilderBestellung(state, team), state.szenen)]),
    );
    const rows: FamilyMinigameRow[] = players.map((player) => {
      const paare = ergebnis[bilderTeamOf(state, player.id)] ?? 0;
      return {
        playerId: player.id,
        name: player.name,
        score: paare,
        label: `${paare} von ${BILDER_SLOTS - 1} Nachbarschaftspaaren`,
        valid: paare > 0,
      };
    });
    const evaluation: FamilyMinigameEvaluation = scoreCard(rows, players, state.mode, state.teams);
    evaluation.coreValues = Object.fromEntries(
      rows.map((row) => [
        row.playerId,
        {
          value: ergebnis[bilderTeamOf(state, row.playerId)] ?? 0,
          display: row.valid ? `${row.score} Paare` : "kein Paar",
          unit: "Paare",
          better: "higher" as const,
          recordEligible: row.valid,
        },
      ]),
    );
    evaluation.solution = state.szenen
      .map((szene, index) => `${index + 1}. ${szene.name} (${szene.lon.toFixed(2).replace(".", ",")}° O)`)
      .join(" · ");
    return evaluation;
  },
  tv(state, players, now, phase, evaluation) {
    const teamIds = [...new Set(players.map((player) => bilderTeamOf(state, player.id)))];
    const fuehrend = [...teamIds]
      .map((team) => ({ team, paare: bilderPaare(bilderBestellung(state, team), state.szenen) }))
      .sort((a, b) => b.paare - a.paare)[0];
    const order = bilderBestellung(state, fuehrend?.team ?? "");
    // Anzeige in einer festen, nicht sortierten Reihenfolge: sonst verrät die
    // Reihenfolge der Bilder am TV schon die Lösung.
    const anzeige = [...state.szenen].sort((a, b) => a.id.localeCompare(b.id));
    const cells = anzeige.map((szene) => {
      const platz = order.indexOf(szene.id);
      return {
        label: `${platz >= 0 ? `Platz ${platz + 1}` : "Platz offen"} · ${szene.name}`,
        image: { src: szene.src, alt: szene.alt },
        tone: phase === "result" ? ("good" as const) : platz >= 0 ? ("active" as const) : ("idle" as const),
      };
    });
    const view = cardTv(
      "karte-21-deutschhof-bildergeschichte",
      phase,
      "Deutschhof: Bildergeschichte",
      phase === "result" ? "Die Reise von West nach Ost." : "Ordnet die vier Szenen: von West nach Ost.",
      `Fenster ${bilderFenster(state, now) + 1} · ${fuehrend?.paare ?? 0} von ${BILDER_SLOTS - 1} Nachbarschaftspaaren · zwei Karten je Handy`,
      cells,
      BILDER_SLOTS,
      players.map((player) => {
        const row = evaluation?.rows.find((entry) => entry.playerId === player.id);
        const eigene = state.karten[player.id] ?? [];
        return {
          playerId: player.id,
          name: player.name,
          status: phase === "result" ? row?.label ?? "–" : `${eigene.length} Karten am Handy`,
          tone: phase === "result"
            ? row?.valid
              ? ("good" as const)
              : ("bad" as const)
            : ("waiting" as const),
        };
      }),
    );
    view.footer = phase === "result" ? szenenQuelle(state.szenen) : null;
    return view;
  },
  phone(state, playerId, _players, now, phase) {
    const szene = bilderKarte(state, playerId, now);
    const team = bilderTeamOf(state, playerId);
    const key = `${playerId}|${Math.min((state.karten[playerId] ?? []).length - 1, bilderFenster(state, now))}`;
    const gesetzt = (state.plaetze[team] ?? {})[key];
    return cardPhone(
      "karte-21-deutschhof-bildergeschichte",
      phase,
      "Deutschhof: Bildergeschichte",
      "Auf welchen Platz gehört diese Szene?",
      "choice",
      {
        options: Array.from({ length: BILDER_SLOTS }, (_, index) => ({
          id: String(index),
          label: `Platz ${index + 1}`,
        })),
        columns: 2,
        layout: "zones",
        image: szene ? { src: szene.src, alt: szene.alt } : undefined,
        detail: szene
          ? `${szene.name} · ${szene.motiv} · Reise von West nach Ost`
          : "Keine eigene Karte in dieser Runde.",
        disabled: phase !== "task" || !szene || gesetzt !== undefined,
        status:
          gesetzt !== undefined
            ? `Du hast Platz ${gesetzt + 1} gewählt. Warte auf die anderen.`
            : "Platz 1 ist der westlichste Ort, Platz 4 der östlichste.",
      },
    );
  },
};

export default deutschhofBildergeschichte;
