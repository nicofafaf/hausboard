/**
 * Datenbank-Seite der Müllkarte: gepflegte Termine und optionale Rhythmen.
 * Gelesen wird nur, was der Admin eingetragen hat – nichts wird von außen
 * geholt und nichts erfunden.
 */
import { prisma } from "../db";
import { todayKey, type DayKey } from "../date";
import {
  buildMuellKarte,
  isMuellArt,
  isMuellRhythmus,
  isRealDayKey,
  sortMuellTermine,
  type MuellKarteView,
  type MuellRhythmus,
  type MuellRhythmusAngabe,
  type MuellTermin,
} from "./karte";
import { expandMuell } from "./eineQuelle";

export interface MuellTerminRow extends MuellTermin {
  id: string;
}

export interface MuellAdminData {
  /** Gepflegte Einzeltermine, wie sie in der Datenbank stehen (mit ID). */
  appointments: MuellTerminRow[];
  cycles: MuellRhythmusAngabe[];
  /** Alle Termine inklusive Rhythmus und Ausnahmen – dieselbe Sicht wie die Müllkarte. */
  effective: MuellTermin[];
  view: MuellKarteView;
}

function cleanAppointments(
  rows: readonly { kind: string; date: string }[],
): MuellTermin[] {
  return rows
    .filter((row) => isMuellArt(row.kind) && isRealDayKey(row.date))
    .map((row) => ({ kind: row.kind as MuellTermin["kind"], date: row.date as DayKey }));
}

function cleanCycles(
  rows: readonly { kind: string; rhythm: string; startOn: string }[],
): MuellRhythmusAngabe[] {
  return rows
    .filter(
      (row) =>
        isMuellArt(row.kind) && isMuellRhythmus(row.rhythm) && isRealDayKey(row.startOn),
    )
    .map((row) => ({
      kind: row.kind as MuellRhythmusAngabe["kind"],
      rhythm: row.rhythm as MuellRhythmus,
      startOn: row.startOn as DayKey,
    }));
}

/**
 * Müllkarte für /tag, /haus, /tv/muell und /sonntag. Einzige Quelle sind
 * `WasteAppointment` und `WasteCycle`. Ausnahmen (`WasteException`) werden
 * genauso angewendet wie auf /muell: eine verschobene Tonne steht am neuen Tag,
 * eine ausgefallene fehlt.
 */
export async function loadMuellKarte(dayKey: DayKey = todayKey()): Promise<MuellKarteView> {
  const [appointments, cycles, exceptionRows] = await Promise.all([
    prisma.wasteAppointment.findMany({ select: { kind: true, date: true } }),
    prisma.wasteCycle.findMany({ select: { kind: true, rhythm: true, startOn: true } }),
    prisma.wasteException.findMany({ select: { kind: true, date: true, movedTo: true } }),
  ]);
  const exceptions = exceptionRows.filter(
    (row) => isMuellArt(row.kind) && (row.movedTo === null || isRealDayKey(row.movedTo)),
  );
  const expanded = expandMuell({
    appointments: cleanAppointments(appointments),
    cycles: cleanCycles(cycles),
    exceptions: exceptions.map((row) => ({
      kind: row.kind as MuellTermin["kind"],
      date: row.date as DayKey,
      movedTo: row.movedTo as DayKey | null,
    })),
    dayKey,
  });
  return buildMuellKarte({ appointments: expanded, cycles: [], dayKey });
}

/** Alles für den Admin-Bereich: Termine, Rhythmen und die aktuelle Karte. */
export async function loadMuellAdminData(dayKey: DayKey = todayKey()): Promise<MuellAdminData> {
  const [appointments, cycles, exceptionRows] = await Promise.all([
    prisma.wasteAppointment.findMany({
      select: { id: true, kind: true, date: true },
      orderBy: [{ date: "asc" }, { kind: "asc" }],
    }),
    prisma.wasteCycle.findMany({
      select: { kind: true, rhythm: true, startOn: true },
      orderBy: { kind: "asc" },
    }),
    prisma.wasteException.findMany({ select: { kind: true, date: true, movedTo: true } }),
  ]);
  const cleanTerms = cleanAppointments(appointments);
  const clean = cleanCycles(cycles);
  const idByKey = new Map<string, string>();
  for (const row of appointments) {
    if (isMuellArt(row.kind) && isRealDayKey(row.date)) idByKey.set(`${row.kind}|${row.date}`, row.id);
  }
  const sorted = sortMuellTermine(cleanTerms).map((termin) => ({
    ...termin,
    id: idByKey.get(`${termin.kind}|${termin.date}`) ?? "",
  }));
  const effective = expandMuell({
    appointments: cleanTerms,
    cycles: clean,
    exceptions: exceptionRows
      .filter((row) => isMuellArt(row.kind) && (row.movedTo === null || isRealDayKey(row.movedTo)))
      .map((row) => ({
        kind: row.kind as MuellTermin["kind"],
        date: row.date as DayKey,
        movedTo: row.movedTo as DayKey | null,
      })),
    dayKey,
  });
  return {
    appointments: sorted,
    cycles: clean,
    effective,
    view: buildMuellKarte({ appointments: effective, cycles: [], dayKey }),
  };
}

export async function addWasteAppointment(input: {
  kind: string;
  date: string;
}): Promise<void> {
  await prisma.wasteAppointment.upsert({
    where: { kind_date: { kind: input.kind, date: input.date } },
    update: {},
    create: { kind: input.kind, date: input.date },
  });
}

export async function deleteWasteAppointment(id: string): Promise<void> {
  if (!id) return;
  await prisma.wasteAppointment.deleteMany({ where: { id } });
}

export async function saveWasteCycle(input: {
  kind: string;
  rhythm: string;
  startOn: string;
}): Promise<void> {
  await prisma.wasteCycle.upsert({
    where: { kind: input.kind },
    update: { rhythm: input.rhythm, startOn: input.startOn },
    create: { kind: input.kind, rhythm: input.rhythm, startOn: input.startOn },
  });
}

export async function deleteWasteCycle(kind: string): Promise<void> {
  await prisma.wasteCycle.deleteMany({ where: { kind } });
}
