import type { Metadata } from "next";
import TvZug from "@/components/zug/TvZug";
import TvPagePresence from "@/components/tv/TvPagePresence";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { effectiveSound } from "@/lib/sound/tones";
import { loadZugView } from "@/lib/zug/server";
import { canStartWeekDraw } from "@/lib/zug/store";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Wochenzug · TV · HausBoard" };

/** Die Ziehung am TV: dunkler Raum, Lichtsäulen, Karten, ruhige Verteilung. */
export default async function TvZugZiehenPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;

  const { s } = await serverS();
  const dayKey = todayKey();
  const view = await loadZugView(dayKey);
  const sound = viewer.kind === "family" ? effectiveSound(viewer.soundOn, viewer.role) : false;

  return (
    <>
      <TvPagePresence stage="zug" title={s("Wochenzug")} hint={s("Ziehung am TV")} />
      <TvZug initial={view} sound={sound} canStart={canStartWeekDraw(viewer)} />
    </>
  );
}
