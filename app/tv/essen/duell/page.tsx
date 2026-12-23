import { forbidden, redirect } from "next/navigation";
import { Icon } from "@/components/ui/hb";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import TvPagePresence from "@/components/tv/TvPagePresence";
import type { Metadata } from "next";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import KochDuell from "@/components/essen/KochDuell";
import AutoRefresh from "@/components/ui/AutoRefresh";
import { latestDuel } from "@/lib/wochenpack/duelStore";
import "../../../wochenpack.css";
import "../../../essen/essen.css";
import "../../../essen/duell/duell.css";
import "../essen-tv.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Koch-Duell am TV · HausBoard" };

export default async function DuellTvPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const duel = await latestDuel();

  return (
    <>
      <TvPagePresence stage="essen" title="Koch-Duell" hint="Zuschauen" />
      <main className="ktv ktv--shelf etv tvframe">
      <TvFace topic="essen" />
      <header className="ktv__top tvframe__head">
        <span className="ktv__brand"><Icon name="plate" size={32} variant="filled" /> Essen</span>
        <span className="ktv__week">Koch-Duell</span>
        <span className="ktv__count">Zuschauen</span>
        <TvClock />
      </header>
      <KochDuell duel={duel} viewerId={null} canDraw={false} mode="tv" />
      <AutoRefresh enabled={Boolean(duel && duel.status !== "done")} ms={2000} />
      </main>
    </>
  );
}
