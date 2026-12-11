import { NextResponse } from "next/server";
import { getSetting } from "@/lib/repo";
import { CALENDAR_TOKEN_KEY } from "@/lib/kalender/config";
import { buildCalendar } from "@/lib/kalender/calendar";
import { loadCalendarInput } from "@/lib/kalender/load";
import { tokensMatch } from "@/lib/tokens";

export const dynamic = "force-dynamic";

/**
 * Kalender-Abo für Apple und Google. Geschützt allein durch den Token im Pfad.
 * Öffentliche Termine: Müll, Wochenaufgaben, Familienparty, Wochenpack.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const expected = await getSetting(CALENDAR_TOKEN_KEY);
  if (!expected || !tokensMatch(expected, token.replace(/\.ics$/i, ""))) {
    return new NextResponse("Nicht gefunden", { status: 404 });
  }

  const calendar = buildCalendar(await loadCalendarInput());
  return new NextResponse(calendar, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="hausboard.ics"',
      "Cache-Control": "private, max-age=300",
    },
  });
}
