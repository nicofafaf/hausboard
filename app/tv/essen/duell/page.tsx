import { forbidden, redirect } from "next/navigation";
import type { Metadata } from "next";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvDuell from "@/components/tv/TvDuell";
import AutoRefresh from "@/components/ui/AutoRefresh";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { latestDuel } from "@/lib/wochenpack/duelStore";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Koch-Duell am TV · HausBoard" };

/** Koch-Duell am TV: Keyart-Muster, Zuschauen, Ergebnis und Stand wie bisher. */
export default async function DuellTvPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const duel = await latestDuel();

  return (
    <>
      <TvPagePresence stage="essen" title="Koch-Duell" hint="Zuschauen" />
      <TvDuell duel={duel} viewerId={null} canDraw={false} />
      <AutoRefresh enabled={Boolean(duel && duel.status !== "done")} ms={2000} />
    </>
  );
}
