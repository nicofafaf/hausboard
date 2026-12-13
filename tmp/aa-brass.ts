/** Nur für den Beleg: Lukas kurz über die Erwartung bringen, dann zurücksetzen. */
import { PrismaClient } from "@prisma/client";
import { loadSnapshot } from "../lib/repo";
import { buildTaskViews } from "../lib/haushalt/board";

async function main() {
  const p = new PrismaClient();
  const mode = process.argv[2] ?? "set";
  if (mode === "clear") {
    const gone = await p.taskCompletion.deleteMany({ where: { id: "aa-brass" } });
    console.log("gelöscht", gone.count);
    await p.$disconnect();
    return;
  }
  const dayKey = "2026-12-12";
  const snap = await loadSnapshot(dayKey);
  const tasks = buildTaskViews(snap).filter((t) => t.due && !t.completedInPeriod && !t.voluntary);
  const openPoints = tasks.reduce((s, t) => s + t.points, 0);
  const earned = snap.completions.reduce((s, c) => s + c.points, 0);
  const people = snap.people.filter((x) => x.active);
  const lukas = people.find((x) => x.name === "Lukas")!;
  const lukasEarned = snap.completions.filter((c) => c.personId === lukas.id).reduce((s, c) => s + c.points, 0);
  const brass = await p.taskCompletion.findUnique({ where: { id: "aa-brass" } });
  const base = lukasEarned - (brass?.points ?? 0);
  const others = earned - lukasEarned;
  // 100 % heißt: 3L >= L + andere + offen, also L >= (andere + offen) / 2.
  const target = Math.ceil((others + openPoints) / 2) + 1;
  const need = target - base;
  console.log({ openPoints, earned, target, lukasEarned, need });
  await p.taskCompletion.upsert({
    where: { id: "aa-brass" },
    create: {
      id: "aa-brass", taskId: "w-kueche", personId: lukas.id, completedOn: dayKey,
      weekKey: "2026-W50", occurrenceKey: "aa-brass", points: Math.max(need, 1),
      source: "NORMAL", status: "CONFIRMED",
    },
    update: { points: Math.max(need, 1) },
  });
  console.log("gesetzt", need);
  await p.$disconnect();
}
main();
