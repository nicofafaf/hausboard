/**
 * Spiel-Chronik: eine Zeile je beendeter Partie aller fünf Spiele.
 *
 * Gespeichert werden nur Haushaltspersonen (Kennung „p:…“). Gäste („g:…“
 * oder istGast) kommen nie hinein – auch nicht als Sieger, Auszeichnung oder
 * Auftrag. Die Kennung `ref` (Spiel:Raum:Startzeit) macht das Schreiben
 * idempotent: ein zweiter Aufruf legt keine zweite Zeile an.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { ActivityRoom } from "@/lib/activity/engine";
import type { DayKey } from "@/lib/date";
import { familyPartyId } from "@/lib/familieparty/history";
import type { FamiliePartyRoom } from "@/lib/games/types";
import type { KopfgeldRaum } from "@/lib/kopfgeld/types";
import { AUFTRAEGE } from "@/lib/nullstunde/hinweise";
import type { NullstundeRaum } from "@/lib/nullstunde/types";
import type { SmRaum } from "@/lib/schwarzmarkt/types";

export type SpielArt = "familieparty" | "activity" | "kopfgeld" | "nullstunde" | "schwarzmarkt";

export const SPIEL_NAMEN: Record<SpielArt, string> = {
  familieparty: "FamilieParty",
  activity: "Activity",
  kopfgeld: "Kopfgeld",
  nullstunde: "Nullstunde",
  schwarzmarkt: "Schwarzmarkt",
};

export const SPIELE_REIHENFOLGE: readonly SpielArt[] = [
  "familieparty",
  "activity",
  "kopfgeld",
  "nullstunde",
  "schwarzmarkt",
];

export interface ChronikTeilnehmer {
  personId: string;
  name: string;
  score: number | null;
  rolle: string | null;
}

export interface ChronikEintrag {
  game: SpielArt;
  ref: string;
  playedAt: Date;
  durationSec: number;
  winnerName: string | null;
  result: string | null;
  participants: ChronikTeilnehmer[];
  summary: Record<string, unknown> | null;
}

/** Personen-Kennung einer Haushaltsperson; Gäste und Unbekanntes ergeben null. */
export function haushaltPerson(id: string, gast = false): string | null {
  if (gast) return null;
  return typeof id === "string" && id.startsWith("p:") ? id.slice(2) : null;
}

/** Dauer einer Partie in ganzen Sekunden, nie negativ. */
export function dauerSek(from: number | null | undefined, to: number | null | undefined): number {
  if (!from || !to || to <= from) return 0;
  return Math.round((to - from) / 1000);
}

/** Kurzes Datum in der Zeitzone des Haushalts: „29.12.“ */
export function chronikTagKurz(playedAt: Date): string {
  return playedAt.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

function istSpielArt(value: string): value is SpielArt {
  return (SPIELE_REIHENFOLGE as readonly string[]).includes(value);
}

export function chronikAusFamilieParty(room: FamiliePartyRoom): ChronikEintrag | null {
  if (!room.finished) return null;
  const playedAt = new Date(room.updatedAt || Date.now());
  const result = room.finale?.result;
  // Sieger nur als Haushaltsperson; ein Gast-Sieger bleibt ungenannt.
  const winnerIds = (result?.winnerIds ?? room.winnerIds ?? [])
    .map((id) => haushaltPerson(id, room.players.find((player) => player.id === id)?.guest))
    .filter((id): id is string => Boolean(id));
  const winnerNames = winnerIds
    .map((personId) => room.players.find((player) => player.id === `p:${personId}`)?.name)
    .filter((name): name is string => Boolean(name));
  const participants: ChronikTeilnehmer[] = room.players.flatMap((player) => {
    const personId = haushaltPerson(player.id, player.guest);
    if (!personId) return [];
    return [
      {
        personId,
        name: player.name,
        score: Math.max(0, Math.floor(room.coins[player.id] ?? 0)),
        rolle: null,
      },
    ];
  });
  const awards = (room.awards ?? []).map((award) => ({
    id: award.id,
    title: award.title,
    winners: award.winnerIds
      .map((id) => haushaltPerson(id, room.players.find((player) => player.id === id)?.guest))
      .filter((id): id is string => Boolean(id)),
  }));
  // Album: jede gespielte Karte mit allen, die sie gespielt haben (rohe
  // Kennungen; die Album-Sammlung filtert Haushalt und Katalog selbst).
  const album = (room.minigameAlbum ?? []).map((entry) => ({
    gameId: entry.gameId,
    playerIds: [...(entry.playerIds ?? [])],
  }));
  return {
    game: "familieparty",
    ref: `familieparty:${familyPartyId(room)}`,
    playedAt,
    durationSec: dauerSek(room.createdAt, room.updatedAt),
    winnerName: winnerNames.length > 0 ? winnerNames.join(" & ") : "Unentschieden",
    result: "Partie beendet",
    participants,
    summary: {
      rounds: Math.max(1, Math.trunc(room.totalRounds || room.round || 1)),
      awards,
      winnerIds,
      album,
    },
  };
}

export function chronikAusActivity(room: ActivityRoom): ChronikEintrag | null {
  if (!room.finished || room.phase !== "ergebnis") return null;
  const playedAt = new Date(room.updatedAt || Date.now());
  const teamOf = (teamId: string | null) => room.teams.find((team) => team.id === teamId) ?? null;
  const participants: ChronikTeilnehmer[] = room.players.flatMap((player) => {
    const personId = haushaltPerson(player.id, player.guest);
    if (!personId) return [];
    const team = teamOf(player.teamId);
    return [
      {
        personId,
        name: player.name,
        score: room.party ? (team?.score ?? 0) : (player.punkte ?? 0),
        rolle: room.party ? (team?.name ?? null) : null,
      },
    ];
  });
  let winnerName: string | null = null;
  const winnerIds: string[] = [];
  if (room.winnerPlayerId) {
    const winner = room.players.find((player) => player.id === room.winnerPlayerId);
    const personId = winner ? haushaltPerson(winner.id, winner.guest) : null;
    winnerName = winner && personId ? winner.name : null;
    if (personId) winnerIds.push(personId);
  } else if (room.winnerIds.length > 0) {
    const teams = room.teams.filter((team) => room.winnerIds.includes(team.id)).map((team) => team.name);
    winnerName = teams.length > 0 ? teams.join(" & ") : null;
    for (const player of room.players) {
      if (!player.teamId || !room.winnerIds.includes(player.teamId)) continue;
      const personId = haushaltPerson(player.id, player.guest);
      if (personId) winnerIds.push(personId);
    }
  }
  return {
    game: "activity",
    ref: `activity:${room.code}:${Math.trunc(room.createdAt)}`,
    playedAt,
    durationSec: dauerSek(room.createdAt, room.updatedAt),
    winnerName: winnerName ?? "Unentschieden",
    result: room.party ? "Teamrunde beendet" : "Brettrunde beendet",
    participants,
    summary: {
      modus: room.modus ?? null,
      teams: room.teams.map((team) => ({ name: team.name, score: team.score })),
      winnerIds,
    },
  };
}

export function chronikAusKopfgeld(room: KopfgeldRaum): ChronikEintrag | null {
  if (room.status !== "FINAL" || !room.finale) return null;
  const playedAt = new Date(room.updatedAt || Date.now());
  const spielerById = new Map(room.spieler.map((spieler) => [spieler.id, spieler]));
  const personOf = (spielerId: string | undefined | null): string | null => {
    if (!spielerId) return null;
    const spieler = spielerById.get(spielerId);
    return spieler ? haushaltPerson(spieler.id, spieler.istGast) : null;
  };
  const participants: ChronikTeilnehmer[] = room.finale.zeilen.flatMap((zeile) => {
    const spieler = spielerById.get(zeile.spielerId);
    if (!spieler) return [];
    const personId = haushaltPerson(spieler.id, spieler.istGast);
    if (!personId) return [];
    return [{ personId, name: spieler.name, score: zeile.endstand, rolle: `Platz ${zeile.platz}` }];
  });
  const siegerId = room.finale.zeilen.find((zeile) => zeile.platz === 1)?.spielerId ?? room.finale.podium[0];
  const sieger = siegerId ? spielerById.get(siegerId) : undefined;
  const siegerPerson = sieger ? haushaltPerson(sieger.id, sieger.istGast) : null;
  const winnerName = sieger && siegerPerson ? sieger.name : null;
  const mvp = room.finale.mvp;
  return {
    game: "kopfgeld",
    ref: `kopfgeld:${room.code}:${Math.trunc(room.createdAt)}`,
    playedAt,
    durationSec: dauerSek(room.createdAt, room.updatedAt),
    winnerName: winnerName ?? "Unentschieden",
    result: "Finale beendet",
    participants,
    summary: {
      ausloeser: room.finale.ausgeloestDurch,
      winnerIds: siegerPerson ? [siegerPerson] : [],
      mvp: {
        kopfgeldjaeger: personOf(mvp.kopfgeldjaegerId),
        saboteur: personOf(mvp.saboteurId),
        glueckskind: personOf(mvp.glueckskindId),
      },
      missionen: room.finale.zeilen.flatMap((zeile) => {
        const personId = personOf(zeile.spielerId);
        return personId ? [{ personId, missionId: zeile.missionId, erfuellt: zeile.missionErfuellt }] : [];
      }),
    },
  };
}

export function chronikAusNullstunde(room: NullstundeRaum): ChronikEintrag | null {
  if (room.status !== "ENDE" || !room.protokoll) return null;
  const protokoll = room.protokoll;
  const playedAt = new Date(room.updatedAt || Date.now());
  const spielerById = new Map(room.spieler.map((spieler) => [spieler.id, spieler]));
  const participants: ChronikTeilnehmer[] = protokoll.rollen.flatMap((rolle) => {
    const spieler = spielerById.get(rolle.spielerId);
    if (!spieler) return [];
    const personId = haushaltPerson(spieler.id, spieler.istGast);
    if (!personId) return [];
    return [
      {
        personId,
        name: spieler.name,
        score: null,
        rolle: rolle.rolle === "SABOTEUR" ? "Saboteur" : "Loyalist",
      },
    ];
  });
  const loyalistenSieg = protokoll.ausgang === "LOYALISTEN_SIEG";
  const auftraege = protokoll.rollen.flatMap((rolle) => {
    const personId = haushaltPerson(rolle.spielerId, spielerById.get(rolle.spielerId)?.istGast ?? true);
    if (!personId || !rolle.auftragId) return [];
    return [
      {
        personId,
        auftragId: rolle.auftragId,
        titel: AUFTRAEGE[rolle.auftragId]?.textKurz ?? "Auftrag",
        erfuellt: rolle.auftragErfuellt === true,
      },
    ];
  });
  const siegerRolle = loyalistenSieg ? "Loyalist" : "Saboteur";
  const winnerIds = participants.filter((person) => person.rolle === siegerRolle).map((person) => person.personId);
  return {
    game: "nullstunde",
    ref: `nullstunde:${room.code}:${Math.trunc(room.createdAt)}`,
    playedAt,
    durationSec: dauerSek(room.createdAt, room.updatedAt),
    winnerName: loyalistenSieg ? "Loyalisten" : "Saboteure",
    result: loyalistenSieg ? "Sieg der Loyalisten" : "Sieg der Saboteure",
    participants,
    summary: {
      ausgang: protokoll.ausgang,
      grund: protokoll.grund,
      auftraege,
      winnerIds,
    },
  };
}

export function chronikAusSchwarzmarkt(room: SmRaum): ChronikEintrag | null {
  if (room.status !== "ENDE" || !room.spielEnde) return null;
  const playedAt = new Date(room.updatedAt || Date.now());
  const spielerById = new Map(room.spieler.map((spieler) => [spieler.id, spieler]));
  const personOf = (spielerId: string | undefined | null): string | null => {
    if (!spielerId) return null;
    const spieler = spielerById.get(spielerId);
    return spieler ? haushaltPerson(spieler.id, spieler.istGast) : null;
  };
  const participants: ChronikTeilnehmer[] = room.spielEnde.rangliste.flatMap((eintrag) => {
    const personId = personOf(eintrag.spielerId);
    if (!personId) return [];
    const name = spielerById.get(eintrag.spielerId)?.name ?? eintrag.name;
    return [{ personId, name, score: eintrag.geld, rolle: `Platz ${eintrag.platz}` }];
  });
  const gewinner = spielerById.get(room.spielEnde.gewinnerId);
  const gewinnerPerson = gewinner ? haushaltPerson(gewinner.id, gewinner.istGast) : null;
  const winnerName = gewinner && gewinnerPerson ? gewinner.name : null;
  return {
    game: "schwarzmarkt",
    ref: `schwarzmarkt:${room.code}:${Math.trunc(room.createdAt)}`,
    playedAt,
    durationSec: dauerSek(room.createdAt, room.updatedAt),
    winnerName: winnerName ?? "Unentschieden",
    result: "Spiel beendet",
    participants,
    summary: {
      grund: room.spielEnde.grund,
      winnerIds: gewinnerPerson ? [gewinnerPerson] : [],
      awards: room.spielEnde.awards.map((award) => ({
        id: award.id,
        titel: award.titel,
        winner: personOf(award.spielerId),
      })),
    },
  };
}

// ---------------------------------------------------------------------------
// Ablage
// ---------------------------------------------------------------------------

type ChronikRow = {
  ref: string;
  game: string;
  playedAt: Date;
  durationSec: number;
  winnerName: string | null;
  result: string | null;
  participants: unknown;
  summary: unknown;
};

function teilnehmerAus(value: unknown): ChronikTeilnehmer[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is ChronikTeilnehmer =>
      Boolean(row) &&
      typeof row === "object" &&
      typeof (row as ChronikTeilnehmer).personId === "string" &&
      typeof (row as ChronikTeilnehmer).name === "string",
  );
}

export function chronikAusZeile(row: ChronikRow): ChronikEintrag | null {
  if (!istSpielArt(row.game)) return null;
  return {
    game: row.game,
    ref: row.ref,
    playedAt: row.playedAt,
    durationSec: row.durationSec,
    winnerName: row.winnerName,
    result: row.result,
    participants: teilnehmerAus(row.participants),
    summary: row.summary && typeof row.summary === "object" ? (row.summary as Record<string, unknown>) : null,
  };
}

const settled = (globalThis as unknown as { hbSpieleChronikSettled?: Set<string> }).hbSpieleChronikSettled ??=
  new Set<string>();

export function resetChronikSettledForTests(): void {
  settled.clear();
}

/** Schreibt einen Eintrag einmalig; ein bekannter `ref` ist folgenlos. */
export async function saveChronik(eintrag: ChronikEintrag): Promise<boolean> {
  if (settled.has(eintrag.ref)) return false;
  try {
    await prisma.gameChronicle.upsert({
      where: { ref: eintrag.ref },
      create: {
        ref: eintrag.ref,
        game: eintrag.game,
        playedAt: eintrag.playedAt,
        durationSec: eintrag.durationSec,
        winnerName: eintrag.winnerName,
        result: eintrag.result,
        participants: eintrag.participants as unknown as Prisma.InputJsonValue,
        summary: (eintrag.summary ?? undefined) as Prisma.InputJsonValue | undefined,
      },
      update: {},
    });
  } catch (error) {
    // Zwei Geräte schließen dieselbe Partie gleichzeitig: `ref` ist eindeutig.
    if ((error as { code?: string }).code === "P2002") {
      return false;
    }
    throw error;
  }
  settled.add(eintrag.ref);
  return true;
}

/**
 * Wie `saveChronik`, aber ein Fehler der Ablage bricht den Aufrufer nie ab.
 * Liefert true nur beim ersten Schreiben – daran hängt das Rekordbuch.
 */
export async function settleChronik(eintrag: ChronikEintrag | null): Promise<boolean> {
  if (!eintrag) return false;
  try {
    return await saveChronik(eintrag);
  } catch (error) {
    console.error("Spiel-Chronik: Eintrag nicht gespeichert.", eintrag.ref, error);
    return false;
  }
}

export async function loadLetzteChronik(): Promise<ChronikEintrag | null> {
  const row = await prisma.gameChronicle.findFirst({ orderBy: { playedAt: "desc" } });
  return row ? chronikAusZeile(row) : null;
}

/** Einträge einer Kalenderwoche (Montag bis Sonntag, Haushaltszeit). */
export async function loadChronikZwischen(from: DayKey, to: DayKey): Promise<ChronikEintrag[]> {
  const start = new Date(`${from}T00:00:00+01:00`);
  const ende = new Date(`${to}T23:59:59.999+01:00`);
  const rows = await prisma.gameChronicle.findMany({
    where: { playedAt: { gte: start, lte: ende } },
    orderBy: { playedAt: "asc" },
  });
  return rows.map(chronikAusZeile).filter((entry): entry is ChronikEintrag => entry !== null);
}
