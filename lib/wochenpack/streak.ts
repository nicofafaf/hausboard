import { addDays, weekKeyOf, type DayKey } from "../date";
import { prisma } from "../db";

/**
 * Zählt Wochen in Folge mit mindestens einem gekochten Gericht. Die laufende
 * Woche darf noch leer sein, ohne die Serie zu brechen; erst wenn auch die
 * Vorwoche leer ist, beginnt die Serie bei null.
 */
export function countCookStreak(
  weekKeys: Iterable<string>,
  today: DayKey,
): number {
  const cooked = new Set(weekKeys);
  let day = today;
  if (!cooked.has(weekKeyOf(day))) day = addDays(day, -7);
  let count = 0;
  while (cooked.has(weekKeyOf(day)) && count < 520) {
    count += 1;
    day = addDays(day, -7);
  }
  return count;
}

export async function loadCookStreak(today: DayKey): Promise<number> {
  const rows = await prisma.cookedWeek.findMany({
    select: { weekKey: true },
    orderBy: { weekKey: "desc" },
    take: 520,
  });
  return countCookStreak(
    rows.map((row) => row.weekKey),
    today,
  );
}
