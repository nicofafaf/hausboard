/**
 * Ruhmesregal: Auszeichnungen, Missionen und Titel je Person.
 *
 * Die sechs Figuren sind die Schutzpatroninnen und Schutzpatrone des Regals:
 * Wettmeister, Kleine Flamme, Talerhüter, Mondwächter, Schlüsselwart,
 * Chronistin. Jede beendete Partie legt aus ihrer Chronik-Zeile ruhige
 * Einträge an: Siege, Auszeichnungen, erfüllte Aufträge und die Teilnahme.
 * Gezählt wird die Zahl der Male, nie ein Countdown. Gäste kommen nie hinein.
 *
 * Die Zuordnung der Spiele zu den Figuren steht in `plans/hausboard-welt.md`
 * (§7 „Die Figuren des Salons“): Wettmeister führt FamilieParty (Lobby, Rad,
 * Start, Sieg, Rangliste), die Kleine Flamme zündet Activity an, der
 * Talerhüter wacht über Schwarzmarkt (Einsatz, Gewinn, Taler), der Mondwächter
 * über Nullstunde (Timer), der Schlüsselwart über Kopfgeld (Aufgabenkarten,
 * Freischaltungen), und die Chronistin schreibt jede Partie mit.
 */
import { prisma } from "@/lib/db";
import type { ChronikEintrag, SpielArt } from "./chronik";

export type RuhmFigur =
  | "wettmeister"
  | "kleine-flamme"
  | "talerhueter"
  | "mondwaechter"
  | "schluesselwart"
  | "chronistin";

export type RuhmArt = "award" | "mission" | "title";

export interface RuhmFigurDefinition {
  id: RuhmFigur;
  name: string;
  sinn: string;
}

export const FIGUREN: readonly RuhmFigurDefinition[] = [
  { id: "wettmeister", name: "Wettmeister", sinn: "FamilieParty: Lobby, Rad, Start, Sieg, Rangliste" },
  { id: "kleine-flamme", name: "Kleine Flamme", sinn: "Activity: neue Spieler, Team-Auslosung" },
  { id: "talerhueter", name: "Talerhüter", sinn: "Schwarzmarkt: Einsatz, Gewinn, Taler" },
  { id: "mondwaechter", name: "Mondwächter", sinn: "Nullstunde: Timer und letzte Sekunden" },
  { id: "schluesselwart", name: "Schlüsselwart", sinn: "Kopfgeld: Aufgabenkarten und Freischaltungen" },
  { id: "chronistin", name: "Chronistin", sinn: "Schreibt den Abend mit: Ruhm, Bestenliste, Rückblick" },
];

export const RUHM_ART_LABEL: Record<RuhmArt, string> = {
  award: "Auszeichnung",
  mission: "Mission",
  title: "Titel",
};

export interface RuhmEintrag {
  personId: string;
  personName: string;
  figure: RuhmFigur;
  kind: RuhmArt;
  title: string;
  game: SpielArt | null;
}

export interface RuhmesZeile extends RuhmEintrag {
  id: string;
  count: number;
  firstAt: Date;
  lastAt: Date;
}

function alsStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function alsObjekte(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
    : [];
}

export function figurName(id: string): string {
  return FIGUREN.find((figur) => figur.id === id)?.name ?? id;
}

/**
 * Baut die Ruhm-Einträge einer beendeten Partie aus ihrer Chronik-Zeile.
 * Personen, die nicht als Haushaltsteilnehmer in der Zeile stehen, bekommen
 * nichts – Gäste also nie.
 */
export function ruhmAusChronik(eintrag: ChronikEintrag): RuhmEintrag[] {
  const out: RuhmEintrag[] = [];
  const nameVon = new Map(eintrag.participants.map((person) => [person.personId, person.name]));
  const game = eintrag.game;
  const push = (personId: unknown, figure: RuhmFigur, kind: RuhmArt, title: string, spiel: SpielArt | null) => {
    if (typeof personId !== "string") return;
    const personName = nameVon.get(personId);
    if (!personName || !title) return;
    out.push({ personId, personName, figure, kind, title, game: spiel });
  };
  const summary = eintrag.summary ?? {};
  const winnerIds = alsStrings(summary.winnerIds);

  // Chronistin: jede beendete Partie zählt für alle, die dabei waren.
  for (const person of eintrag.participants) {
    push(person.personId, "chronistin", "title", "Chronistin", null);
  }

  // FamilieParty gehört dem Wettmeister: Sieg und jede Auszeichnung der Partie.
  if (game === "familieparty") {
    for (const id of winnerIds) push(id, "wettmeister", "title", "Partiesieger", game);
    for (const award of alsObjekte(summary.awards)) {
      for (const winner of alsStrings(award.winners)) {
        push(winner, "wettmeister", "award", String(award.title ?? ""), game);
      }
    }
  } else if (game === "activity") {
    // Activity zündet die Kleine Flamme an.
    for (const id of winnerIds) push(id, "kleine-flamme", "title", "Activity-Sieg", game);
  } else if (game === "kopfgeld") {
    // Kopfgeld gehört dem Schlüsselwart: Sieg, Aufgabenkarten, Freischaltungen.
    for (const id of winnerIds) push(id, "schluesselwart", "title", "Kopfgeld-Sieger", game);
    const mvp = summary.mvp && typeof summary.mvp === "object" ? (summary.mvp as Record<string, unknown>) : {};
    push(mvp.kopfgeldjaeger, "schluesselwart", "award", "Kopfgeldjäger", game);
    push(mvp.saboteur, "schluesselwart", "award", "Saboteur", game);
    push(mvp.glueckskind, "schluesselwart", "award", "Glückskind", game);
    for (const mission of alsObjekte(summary.missionen)) {
      if (mission.erfuellt === true) {
        push(mission.personId, "schluesselwart", "mission", "Mission erfüllt", game);
      }
    }
  } else if (game === "nullstunde") {
    // Nullstunde ist die Zeit des Mondwächters.
    for (const id of winnerIds) push(id, "mondwaechter", "title", "Runde gewonnen", game);
    for (const auftrag of alsObjekte(summary.auftraege)) {
      if (auftrag.erfuellt === true) {
        push(auftrag.personId, "mondwaechter", "mission", String(auftrag.titel ?? "Auftrag erfüllt"), game);
      }
    }
  } else if (game === "schwarzmarkt") {
    // Schwarzmarkt liegt beim Talerhüter: Einsatz, Gewinn und jede Auszeichnung.
    for (const id of winnerIds) push(id, "talerhueter", "title", "Schwarzmarkt-Sieger", game);
    for (const award of alsObjekte(summary.awards)) {
      push(award.winner, "talerhueter", "award", String(award.titel ?? ""), game);
    }
  }

  // Innerhalb einer Partie zählt jede Person, Figur, Art und Titel einmal.
  const seen = new Set<string>();
  return out.filter((entry) => {
    const key = `${entry.personId}|${entry.figure}|${entry.kind}|${entry.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Schreibt einen Ruhm-Eintrag: neuer Eintrag mit Zähler 1, sonst Zähler +1. */
export async function writeRuhm(eintrag: RuhmEintrag, at: Date): Promise<void> {
  const key = {
    personId: eintrag.personId,
    figure: eintrag.figure,
    kind: eintrag.kind,
    title: eintrag.title,
  };
  await prisma.honor.upsert({
    where: { personId_figure_kind_title: key },
    create: {
      ...key,
      personName: eintrag.personName,
      game: eintrag.game,
      count: 1,
      firstAt: at,
      lastAt: at,
    },
    update: {
      personName: eintrag.personName,
      game: eintrag.game,
      count: { increment: 1 },
      lastAt: at,
    },
  });
}

/** Übergibt den Ruhm einer beendeten Partie; ein Fehler bricht den Aufrufer nie ab. */
export async function settleRuhm(eintrag: ChronikEintrag | null): Promise<void> {
  if (!eintrag) return;
  for (const ruhm of ruhmAusChronik(eintrag)) {
    try {
      await writeRuhm(ruhm, eintrag.playedAt);
    } catch (error) {
      console.error("Ruhmesregal: Eintrag nicht gespeichert.", ruhm.figure, ruhm.title, error);
    }
  }
}

/** Alle Ruhm-Einträge, geordnet nach Figur, Person, Anzahl und Titel. */
export async function ladeRuhmesregal(): Promise<RuhmesZeile[]> {
  const figurenReihenfolge = new Map(FIGUREN.map((figur, index) => [figur.id, index]));
  const rows = await prisma.honor.findMany();
  return rows
    .map((row) => ({
      id: row.id,
      personId: row.personId,
      personName: row.personName,
      figure: row.figure as RuhmFigur,
      kind: (row.kind === "award" || row.kind === "mission" ? row.kind : "title") as RuhmArt,
      title: row.title,
      game: (row.game ?? null) as SpielArt | null,
      count: row.count,
      firstAt: row.firstAt,
      lastAt: row.lastAt,
    }))
    .sort((a, b) => {
      const byFigure = (figurenReihenfolge.get(a.figure) ?? 99) - (figurenReihenfolge.get(b.figure) ?? 99);
      if (byFigure !== 0) return byFigure;
      const byPerson = a.personName.localeCompare(b.personName, "de");
      if (byPerson !== 0) return byPerson;
      const byCount = b.count - a.count;
      if (byCount !== 0) return byCount;
      return a.title.localeCompare(b.title, "de");
    });
}
