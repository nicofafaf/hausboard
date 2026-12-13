/** Nur für den Beleg des Leer-Zustands: alle fälligen Aufgaben erledigt setzen, dann löschen. */
import { PrismaClient } from "@prisma/client";
import { loadSnapshot } from "../lib/repo";
import { buildTaskViews } from "../lib/haushalt/board";

async function main() {
  const p = new PrismaClient();
  const mode = process.argv[2] ?? "set";
  if (mode === "clear") {
    const gone = await p.taskCompletion.deleteMany({ where: { id: { startsWith: "aa-empty-" } } });
    console.log("gelöscht", gone.count);
    await p.$disconnect();
    return;
  }
  const dayKey = "2026-12-12";
  const snap = await loadSnapshot(dayKey);
  const due = buildTaskViews(snap).filter((t) => t.due && !t.completedInPeriod && !t.voluntary);
  for (const task of due) {
    await p.taskCompletion.create({
      data: {
        id: `aa-empty-${task.id}`,
        taskId: task.id,
        personId: "nico",
        completedOn: dayKey,
        weekKey: "2026-W50",
        occurrenceKey: task.occurrenceKey,
        points: 0,
        source: "NORMAL",
        status: "CONFIRMED",
      },
    });
  }
  console.log("angelegt", due.length);
  await p.$disconnect();
}
main();
