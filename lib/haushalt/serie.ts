/**
 * W4 P10: Serie und Punkte. Die Serie zählt, an wie vielen Tagen in Folge
 * etwas erledigt wurde – heute zählt, sonst der Stand bis gestern. Reine
 * Regel plus kleiner Lader für die Anzeige.
 */
import { addDays, type DayKey } from "../date";
import { prisma } from "../db";

/** Aufeinanderfolgende Tage mit Erledigung, endend heute oder gestern. */
export function serieTage(tageMitErledigt: string[], heute: DayKey): number {
  const tage = new Set(tageMitErledigt);
  if (tage.size === 0) return 0;
  let cursor = tage.has(heute) ? heute : addDays(heute, -1);
  let serie = 0;
  while (tage.has(cursor)) {
    serie += 1;
    cursor = addDays(cursor, -1);
  }
  return serie;
}

export function serieLabel(tage: number): string {
  if (tage <= 0) return "";
  return tage === 1 ? "Serie: 1 Tag" : `Serie: ${tage} Tage`;
}

/** Serie einer Person aus den bestätigten Abschlüssen der letzten 60 Tage. */
export async function ladeSerie(personId: string, heute: DayKey): Promise<number> {
  try {
    const rows = await prisma.taskCompletion.findMany({
      where: {
        personId,
        status: { in: ["CONFIRMED", "AUTO"] },
        completedOn: { gte: addDays(heute, -60), lte: heute },
      },
      select: { completedOn: true },
    });
    return serieTage(
      rows.map((row) => row.completedOn),
      heute,
    );
  } catch {
    return 0;
  }
}
