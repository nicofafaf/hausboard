/**
 * Album-Sammlung FamilieParty: je Haushaltsperson und Katalogkarte (1 bis 30)
 * ein dauerhafter Eintrag. Jede beendete Partie füllt die Karten, die eine
 * Person mitgespielt hat; Gäste und freie Karten außerhalb des 30er-Decks
 * kommen nie hinein. Das Album gehört zur Chronik (es wird aus ihrem Eintrag
 * geschrieben) und steht neben dem Ruhmesregal.
 */
import { prisma } from "@/lib/db";
import { MINIGAME_CATALOG } from "@/lib/familieparty/minigames/catalog";
import { haushaltPerson, type ChronikEintrag } from "./chronik";

export const ALBUM_GROESSE = 30;

export interface AlbumKarte {
  id: string;
  nummer: number;
  name: string;
  ort: string;
}

/** Die 30 Katalogkarten in fester Reihenfolge (1 bis 30). */
export const ALBUM_KARTEN: readonly AlbumKarte[] = MINIGAME_CATALOG.map((game, index) => ({
  id: game.id,
  nummer: index + 1,
  name: game.name,
  ort: game.place,
}));

const ALBUM_IDS = new Set(ALBUM_KARTEN.map((karte) => karte.id));
const ALBUM_REIHENFOLGE = new Map(ALBUM_KARTEN.map((karte, index) => [karte.id, index]));

export function istAlbumKarte(id: string): boolean {
  return ALBUM_IDS.has(id);
}

export interface AlbumEintrag {
  cardId: string;
  personId: string;
  personName: string;
}

/**
 * Karten einer beendeten FamilieParty: je Haushaltsperson, die die Karte
 * mitgespielt hat. Freie (Legacy-)Karten und Gäste bleiben außen vor.
 */
export function albumAusChronik(eintrag: ChronikEintrag): AlbumEintrag[] {
  if (eintrag.game !== "familieparty" || !eintrag.summary) return [];
  const nameVon = new Map(eintrag.participants.map((person) => [person.personId, person.name]));
  const album = Array.isArray(eintrag.summary.album) ? eintrag.summary.album : [];
  const out: AlbumEintrag[] = [];
  const seen = new Set<string>();
  for (const roh of album) {
    if (!roh || typeof roh !== "object") continue;
    const entry = roh as Record<string, unknown>;
    const cardId = typeof entry.gameId === "string" ? entry.gameId : "";
    if (!istAlbumKarte(cardId)) continue;
    const playerIds = Array.isArray(entry.playerIds) ? entry.playerIds : [];
    for (const raw of playerIds) {
      if (typeof raw !== "string") continue;
      const personId = haushaltPerson(raw);
      if (!personId) continue;
      const personName = nameVon.get(personId);
      if (!personName) continue;
      const key = `${personId}|${cardId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ cardId, personId, personName });
    }
  }
  return out;
}

/** Schreibt einen Album-Eintrag: neuer Fund mit Zähler 1, sonst Zähler +1. */
export async function writeAlbumKarte(eintrag: AlbumEintrag, at: Date): Promise<void> {
  const key = { personId: eintrag.personId, cardId: eintrag.cardId };
  await prisma.albumCard.upsert({
    where: { personId_cardId: key },
    create: {
      ...key,
      personName: eintrag.personName,
      count: 1,
      firstAt: at,
      lastAt: at,
    },
    update: {
      personName: eintrag.personName,
      count: { increment: 1 },
      lastAt: at,
    },
  });
}

/** Übergibt das Album einer beendeten Partie; ein Fehler bricht den Aufrufer nie ab. */
export async function settleAlbum(eintrag: ChronikEintrag | null): Promise<void> {
  if (!eintrag) return;
  for (const karte of albumAusChronik(eintrag)) {
    try {
      await writeAlbumKarte(karte, eintrag.playedAt);
    } catch (error) {
      console.error("Album: Karte nicht gespeichert.", karte.cardId, karte.personId, error);
    }
  }
}

export interface AlbumPerson {
  personId: string;
  personName: string;
  /** Karten-IDs in Katalog-Reihenfolge (1 bis 30). */
  karten: string[];
  anzahl: number;
}

export interface AlbumStand {
  personen: AlbumPerson[];
  gesamt: number;
}

/**
 * Liest das Album: alle Haushaltspersonen (auch mit null Karten) mit ihren
 * Karten in fester Reihenfolge.
 */
export async function ladeAlbum(): Promise<AlbumStand> {
  const [rows, personen] = await Promise.all([
    prisma.albumCard.findMany(),
    prisma.person.findMany({
      where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
      select: { id: true, name: true },
    }),
  ]);
  const nachId = new Map<string, AlbumPerson>();
  const anlegen = (personId: string, personName: string): AlbumPerson => {
    let person = nachId.get(personId);
    if (!person) {
      person = { personId, personName, karten: [], anzahl: 0 };
      nachId.set(personId, person);
    }
    return person;
  };
  for (const person of personen) anlegen(person.id, person.name);
  for (const row of rows) {
    if (!istAlbumKarte(row.cardId)) continue;
    const person = anlegen(row.personId, row.personName);
    if (!person.karten.includes(row.cardId)) person.karten.push(row.cardId);
  }
  const liste = [...nachId.values()];
  for (const person of liste) {
    person.karten.sort(
      (a, b) => (ALBUM_REIHENFOLGE.get(a) ?? 99) - (ALBUM_REIHENFOLGE.get(b) ?? 99),
    );
    person.anzahl = person.karten.length;
  }
  liste.sort((a, b) => a.personName.localeCompare(b.personName, "de"));
  return { personen: liste, gesamt: ALBUM_GROESSE };
}
