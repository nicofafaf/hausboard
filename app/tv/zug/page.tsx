import TvZug from "@/components/zug/TvZug";
import TvPagePresence from "@/components/tv/TvPagePresence";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { effectiveSound } from "@/lib/sound/tones";
import { loadZugView } from "@/lib/zug/server";
import { canStartWeekDraw } from "@/lib/zug/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wochenzug · TV · HausBoard" };

/** Der Wochenzug am TV: dunkler Raum, Lichtsäulen, Karten, ruhige Verteilung. */
export default async function TvZugPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;

  const dayKey = todayKey();
  const view = await loadZugView(dayKey);
  const sound = viewer.kind === "family" ? effectiveSound(viewer.soundOn, viewer.role) : false;

  return (
    <>
      <TvPagePresence stage="zug" title="Wochenzug" hint="Start am Handy unter Zug" sync={false} />
      <TvZug initial={view} sound={sound} canStart={canStartWeekDraw(viewer)} />
    </>
  );
}
