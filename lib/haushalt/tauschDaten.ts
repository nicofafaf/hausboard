/**
 * W5 P7: Datenbankseite des Tauschs. Liest offene Anfragen mit Aufgabentitel
 * und Namen für die Handy-Anzeige und den Chronik-Block.
 */
import { prisma } from "../db";
import { todayKey } from "../date";
import { loadSnapshot } from "../repo";
import { tauschStatus, tauschStatusText, type TauschStatus } from "./tausch";

export interface TauschAnzeige {
  id: string;
  taskId: string;
  titel: string;
  vonName: string;
  anName: string;
  vonId: string;
  anId: string;
  status: TauschStatus;
  statusText: string;
  ichHabeBestaetigt: boolean;
  wartetAufName: string | null;
}

function nameOf(known: Map<string, string>, id: string): string {
  return known.get(id) ?? "Unbekannt";
}

/** Offene Tausch-Anfragen, an denen die Person beteiligt ist. */
export async function ladeOffeneTausche(personId: string): Promise<TauschAnzeige[]> {
  try {
    const [rows, snapshot] = await Promise.all([
      prisma.taskHandover.findMany({
        where: {
          status: "PENDING",
          OR: [{ fromPersonId: personId }, { toPersonId: personId }],
        },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      loadSnapshot(todayKey()).catch(() => null),
    ]);
    const namen = new Map<string, string>();
    for (const person of snapshot?.people ?? []) namen.set(person.id, person.name);
    const titel = new Map<string, string>();
    for (const task of snapshot?.tasks ?? []) titel.set(task.id, task.title);
    const out: TauschAnzeige[] = [];
    for (const row of rows) {
      const status = tauschStatus(row);
      if (status === "abgeschlossen" || status === "abgelehnt") continue;
      const vonName = nameOf(namen, row.fromPersonId);
      const anName = nameOf(namen, row.toPersonId);
      const ichHabeBestaetigt =
        personId === row.fromPersonId ? Boolean(row.fromConfirmedAt) : Boolean(row.toConfirmedAt);
      const wartetAufName =
        status === "wartetAufGeber" ? vonName : status === "wartetAufNehmer" ? anName : null;
      out.push({
        id: row.id,
        taskId: row.taskId,
        titel: titel.get(row.taskId) ?? "Aufgabe",
        vonName,
        anName,
        vonId: row.fromPersonId,
        anId: row.toPersonId,
        status,
        statusText: tauschStatusText(status, wartetAufName),
        ichHabeBestaetigt,
        wartetAufName,
      });
    }
    return out;
  } catch {
    return [];
  }
}

/** Letzte Tausch-Einträge für die Hauschronik. */
export async function ladeTauschChronik(limit = 5): Promise<string[]> {
  try {
    const rows = await prisma.houseNotice.findMany({
      where: { kind: "TAUSCH" },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { text: true },
    });
    return rows.map((row) => row.text);
  } catch {
    return [];
  }
}
