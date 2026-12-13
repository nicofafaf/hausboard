import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
const prisma = new PrismaClient();
const snapshot = JSON.parse(readFileSync("tmp/aj-snapshot.json", "utf8"));
const removed = await prisma.taskCompletion.deleteMany({ where: { createdAt: { gte: new Date(Date.now() - 25 * 60 * 1000) } } });
for (const row of snapshot) {
  await prisma.task.update({
    where: { id: row.id },
    data: { rhythm: row.rhythm, dueOn: row.dueOn, cadence: row.cadence, monthsCsv: row.monthsCsv, seasonFrom: row.seasonFrom, seasonTo: row.seasonTo },
  });
}
const left = await prisma.task.findMany({ select: { rhythm: true } });
console.log("ENTFERNT", removed.count, "RHYTHMEN", JSON.stringify(left.reduce((acc, t) => { acc[t.rhythm] = (acc[t.rhythm] ?? 0) + 1; return acc; }, {})));
await prisma.$disconnect();
