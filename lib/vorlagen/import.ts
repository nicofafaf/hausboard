/**
 * Vorlagen einspielen: idempotent über Paketkennung + Aufgabenschlüssel.
 * Der Stand liegt in der Setting-Tabelle, damit kein Schemawechsel nötig ist.
 */
import { getSetting, setSetting } from "@/lib/repo";
import { prisma } from "@/lib/db";
import {
  VORLAGE_BELOHNUNGEN,
  VORLAGE_PAKETE,
  VORLAGE_SONNTAG_KEY,
  vorlageDetails,
  type VorlageBelohnung,
} from "./catalog";

export const VORLAGEN_STAND_KEY = "vorlagen:stand";

export interface VorlagenStand {
  pakete: string[];
  aufgaben: string[];
  belohnungen: string[];
  sonntag: boolean;
  updatedAt: string;
}

export interface VorlagenImportWunsch {
  pakete?: string[];
  belohnungen?: string[];
  sonntag?: boolean;
}

export interface VorlagenImportErgebnis {
  stand: VorlagenStand;
  neu: { pakete: number; aufgaben: number; belohnungen: number };
}

const LEER: VorlagenStand = {
  pakete: [],
  aufgaben: [],
  belohnungen: [],
  sonntag: false,
  updatedAt: "",
};

export async function ladeVorlagenStand(): Promise<VorlagenStand> {
  const roh = await getSetting(VORLAGEN_STAND_KEY);
  if (!roh) return { ...LEER };
  try {
    const parsed = JSON.parse(roh) as Partial<VorlagenStand>;
    return {
      pakete: Array.isArray(parsed.pakete) ? parsed.pakete.filter((k): k is string => typeof k === "string") : [],
      aufgaben: Array.isArray(parsed.aufgaben) ? parsed.aufgaben.filter((k): k is string => typeof k === "string") : [],
      belohnungen: Array.isArray(parsed.belohnungen)
        ? parsed.belohnungen.filter((k): k is string => typeof k === "string")
        : [],
      sonntag: parsed.sonntag === true,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
    };
  } catch {
    return { ...LEER };
  }
}

export async function gespeicherteBelohnungen(): Promise<VorlageBelohnung[]> {
  const stand = await ladeVorlagenStand();
  const wanted = new Set(stand.belohnungen);
  return VORLAGE_BELOHNUNGEN.filter((reward) => wanted.has(reward.key));
}

/** Spielt die Auswahl ein. Bereits vorhandene Pakete/Aufgaben/Belohnungen bleiben unberührt. */
export async function importiereVorlagen(wunsch: VorlagenImportWunsch): Promise<VorlagenImportErgebnis> {
  const stand = await ladeVorlagenStand();
  const pakete = new Set(stand.pakete);
  const aufgaben = new Set(stand.aufgaben);
  const belohnungen = new Set(stand.belohnungen);
  const neu = { pakete: 0, aufgaben: 0, belohnungen: 0 };

  const wahlPakete = new Set((wunsch.pakete ?? []).filter((k) => typeof k === "string"));
  const wahlBelohnungen = new Set((wunsch.belohnungen ?? []).filter((k) => typeof k === "string"));

  for (const pkg of VORLAGE_PAKETE) {
    if (!wahlPakete.has(pkg.key)) continue;
    if (!pakete.has(pkg.key)) {
      pakete.add(pkg.key);
      neu.pakete += 1;
    }
    if (aufgaben.has(pkg.task.key)) continue;
    const id = `vorlage:${pkg.task.key}`;
    const vorhanden = await prisma.task.findUnique({ where: { id }, select: { id: true } });
    if (!vorhanden) {
      const area = await prisma.area.findUnique({ where: { id: pkg.task.areaId }, select: { id: true } });
      const areaId = area?.id ?? (await prisma.area.findFirst({ select: { id: true } }))?.id;
      if (!areaId) continue;
      await prisma.task.create({
        data: {
          id,
          areaId,
          scope: "SHARED",
          title: pkg.task.title,
          details: vorlageDetails(pkg.task),
          points: pkg.task.points,
          mandatory: true,
          rhythm: pkg.task.rhythm.type,
          monthsCsv: null,
          seasonFrom: null,
          seasonTo: null,
          cadence: pkg.task.weekday ? `weekday:${pkg.task.weekday}` : null,
          dueOn: null,
          sortOrder: 500 + VORLAGE_PAKETE.findIndex((entry) => entry.key === pkg.key),
        },
      });
    }
    aufgaben.add(pkg.task.key);
    neu.aufgaben += 1;
  }

  for (const reward of VORLAGE_BELOHNUNGEN) {
    if (!wahlBelohnungen.has(reward.key)) continue;
    if (belohnungen.has(reward.key)) continue;
    belohnungen.add(reward.key);
    neu.belohnungen += 1;
  }

  if (wunsch.sonntag && !stand.sonntag) {
    neu.pakete += 1;
  }

  const next: VorlagenStand = {
    pakete: [...pakete],
    aufgaben: [...aufgaben],
    belohnungen: [...belohnungen],
    sonntag: stand.sonntag || wunsch.sonntag === true,
    updatedAt: new Date().toISOString(),
  };
  await setSetting(VORLAGEN_STAND_KEY, JSON.stringify(next));
  return { stand: next, neu };
}

export function offenePakete(stand: VorlagenStand): string[] {
  const vorhanden = new Set(stand.pakete);
  return VORLAGE_PAKETE.filter((pkg) => !vorhanden.has(pkg.key)).map((pkg) => pkg.key);
}

export { VORLAGE_SONNTAG_KEY };
