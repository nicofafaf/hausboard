/**
 * Papierkorb: lesen, zurückholen, aufräumen. Nur serverseitig.
 *
 * Aufgaben und Einkaufszeilen werden nach 30 Tagen wirklich gelöscht.
 * Personen bleiben als inaktive Zeile erhalten – so bleibt der Verlauf mit
 * Punkten lesbar, auch wenn der Name nicht mehr im Papierkorb steht.
 */
import { prisma } from "./db";
import { trashCutoff } from "./papierkorb";

export interface TrashTaskRow {
  id: string;
  title: string;
  areaName: string;
  points: number;
  deletedAt: string;
}

export interface TrashShoppingRow {
  id: string;
  name: string;
  quantity: string | null;
  category: string;
  deletedAt: string;
}

export interface TrashPersonRow {
  id: string;
  name: string;
  role: string;
  deletedAt: string;
}

export interface TrashData {
  tasks: TrashTaskRow[];
  shopping: TrashShoppingRow[];
  people: TrashPersonRow[];
}

export async function listTrash(now: Date = new Date()): Promise<TrashData> {
  const cutoff = trashCutoff(now);
  const [tasks, shopping, people] = await Promise.all([
    prisma.task.findMany({
      where: { deletedAt: { not: null, gt: cutoff } },
      include: { area: { select: { name: true } } },
      orderBy: { deletedAt: "desc" },
    }),
    prisma.shoppingItem.findMany({
      where: { deletedAt: { not: null, gt: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
    prisma.person.findMany({
      where: { deletedAt: { not: null, gt: cutoff } },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  return {
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      areaName: task.area.name,
      points: task.points,
      deletedAt: task.deletedAt!.toISOString(),
    })),
    shopping: shopping.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      category: item.category,
      deletedAt: item.deletedAt!.toISOString(),
    })),
    people: people.map((person) => ({
      id: person.id,
      name: person.name,
      role: person.role,
      deletedAt: person.deletedAt!.toISOString(),
    })),
  };
}

/** Nach 30 Tagen endgültig weg; Personen nur aus dem Papierkorb nehmen. */
export async function purgeTrash(now: Date = new Date()): Promise<void> {
  const cutoff = trashCutoff(now);
  await Promise.all([
    prisma.task.deleteMany({ where: { deletedAt: { lte: cutoff } } }),
    prisma.shoppingItem.deleteMany({ where: { deletedAt: { lte: cutoff } } }),
    prisma.person.updateMany({
      where: { deletedAt: { lte: cutoff } },
      data: { deletedAt: null, codeHash: null, codeSetAt: null },
    }),
  ]);
}

export async function softDeleteTask(id: string): Promise<void> {
  await prisma.task.updateMany({
    where: { id, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}

export async function restoreTask(id: string): Promise<void> {
  await prisma.task.updateMany({ where: { id }, data: { deletedAt: null } });
}

export async function restoreShoppingItemFromTrash(id: string): Promise<void> {
  await prisma.shoppingItem.updateMany({ where: { id }, data: { deletedAt: null } });
}

export async function restorePerson(id: string): Promise<void> {
  await prisma.person.updateMany({
    where: { id, deletedAt: { not: null } },
    data: { active: true, deletedAt: null },
  });
}
