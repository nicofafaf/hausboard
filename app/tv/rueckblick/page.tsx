import ReviewTv from "@/components/tv/ReviewTv";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { requireTvPage } from "@/lib/auth";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildWeekSummary } from "@/lib/haushalt/weekSummary";
import { endOfIsoWeek, startOfIsoWeek, todayKey } from "@/lib/date";
import { listJokersBetween, loadSnapshot } from "@/lib/repo";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wochenrückblick · HausBoard TV" };

/** Eigener TV-Bildschirm; läuft ohne Anmeldung wie die übrige Bühne. */
export default async function TvReviewPage() {
  await requireTvPage();
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const summary = buildWeekSummary({
    dayKey,
    people: snapshot.people,
    tasks: buildTaskViews(snapshot),
    completions: snapshot.completions,
    jokers: await listJokersBetween(startOfIsoWeek(dayKey), endOfIsoWeek(dayKey)),
  });
  return (
    <>
      <TvPagePresence
        stage="chronik"
        title="Wochenrückblick"
        hint="Was diese Woche geschafft wurde"
      />
      <ReviewTv summary={summary} />
    </>
  );
}
