import { NextResponse } from "next/server";
import { todayKey } from "@/lib/date";
import { getSetting, listWasteExceptions, listWasteSchedules } from "@/lib/repo";
import { WASTE_FEED_TOKEN_KEY, buildWasteCalendar, tokensMatch } from "@/lib/haushalt/wasteFeed";
import { pickupFor, wasteOccurrences } from "@/lib/haushalt/waste";

export const dynamic = "force-dynamic";

/**
 * Öffentliches Kalender-Abo, geschützt allein durch den Token im Pfad.
 * Liefert ausschließlich Abholtage – keine Aufgaben, keine privaten Bereiche.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const expected = await getSetting(WASTE_FEED_TOKEN_KEY);
  if (!expected || !tokensMatch(expected, token)) {
    return new NextResponse("Nicht gefunden", { status: 404 });
  }

  const today = todayKey();
  const [schedules, exceptions] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
  ]);
  const pickups = schedules
    .flatMap((schedule) =>
      wasteOccurrences(schedule, today, exceptions, 180)
        .filter((occurrence) => occurrence.date >= today)
        .map((occurrence) =>
          pickupFor(schedule.kind, schedule, occurrence.date, today, null, occurrence.movedFrom),
        ),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));

  const calendar = buildWasteCalendar(pickups, new Date());
  return new NextResponse(calendar, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="hausboard-muell.ics"',
      "Cache-Control": "private, max-age=300",
    },
  });
}
