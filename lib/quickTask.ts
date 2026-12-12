import { prisma } from "./db";

/** Die schnelle Aufgabe kennt nur vier Rhythmen; alles andere bleibt im großen Formular. */
export const QUICK_RHYTHMS = [
  { value: "weekly", label: "Wöchentlich" },
  { value: "daily", label: "Täglich" },
  { value: "every_2_weeks", label: "Alle 2 Wochen" },
  { value: "weekly_rotation", label: "Wöchentlich (Rotation)" },
] as const;

export type QuickRhythm = (typeof QUICK_RHYTHMS)[number]["value"];

export interface QuickArea {
  id: string;
  name: string;
  floor: string;
}

export interface QuickTemplate {
  key: string;
  title: string;
  areaId: string;
  points: number;
  rhythm: QuickRhythm;
  /** Nur bei eigenen Vorlagen gesetzt; zuletzt benutzte Aufgaben haben keine ID. */
  customId?: string;
}

export interface QuickTaskPanelData {
  areas: QuickArea[];
  recent: QuickTemplate[];
  templates: QuickTemplate[];
}

export function quickRhythm(value: string): QuickRhythm {
  return QUICK_RHYTHMS.some((rhythm) => rhythm.value === value)
    ? (value as QuickRhythm)
    : "weekly";
}

/**
 * Daten für den kleinen Aufgaben-Knopf. Zuletzt benutzte Aufgaben kommen aus
 * den eigenen Aufgaben, Vorlagen ausschließlich aus der eigenen Ablage.
 */
export async function loadQuickTaskPanel(personId: string): Promise<QuickTaskPanelData> {
  const [areaRows, taskRows, templateRows] = await Promise.all([
    prisma.area.findMany({
      where: { type: "SHARED" },
      select: { id: true, name: true, floor: true },
      orderBy: [{ floorOrder: "asc" }, { sortOrder: "asc" }],
    }),
    prisma.task.findMany({
      where: {
        archivedAt: null,
        deletedAt: null,
        area: { type: "SHARED" },
        OR: [{ owners: { some: { personId } } }, { assigneeId: personId }],
      },
      select: { id: true, title: true, areaId: true, points: true, rhythm: true },
      orderBy: { sortOrder: "desc" },
      take: 3,
    }),
    prisma.taskTemplate.findMany({
      where: { personId },
      select: { id: true, title: true, areaId: true, points: true, rhythm: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ]);

  const areaById = new Map(areaRows.map((area) => [area.id, area]));
  const areaIdSet = new Set(areaRows.map((area) => area.id));

  const recent: QuickTemplate[] = taskRows
    .filter((task) => areaIdSet.has(task.areaId))
    .map((task) => ({
      key: `recent:${task.id}`,
      title: task.title,
      areaId: task.areaId,
      points: task.points,
      rhythm: quickRhythm(task.rhythm),
    }));

  const templates: QuickTemplate[] = templateRows
    .filter((template) => areaIdSet.has(template.areaId))
    .map((template) => ({
      key: `template:${template.id}`,
      customId: template.id,
      title: template.title,
      areaId: template.areaId,
      points: template.points,
      rhythm: quickRhythm(template.rhythm),
    }));

  return {
    areas: areaRows.map((area) => ({
      id: area.id,
      name: area.name,
      floor: area.floor,
    })),
    recent,
    templates,
  };
}
