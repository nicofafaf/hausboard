import { prisma } from "../lib/db";
import { loadSnapshot } from "../lib/repo";
import { buildMyTasks } from "../lib/haushalt/meine";
import { openEveningRows } from "../lib/haushalt/evening";

const dayKey = "2026-12-12";

async function main() {
  const snapshot = await loadSnapshot(dayKey);
  for (const person of snapshot.people.filter((entry) => entry.active)) {
    const mine = buildMyTasks(snapshot, person.id, dayKey);
    const rows = openEveningRows(mine.today);
    console.log(
      person.id,
      "heute offen:",
      rows.length,
      "muss heute:",
      rows.filter((row) => row.mustToday).length,
      rows.slice(0, 3).map((row) => row.title),
    );
  }
  await prisma.$disconnect();
}

void main();
