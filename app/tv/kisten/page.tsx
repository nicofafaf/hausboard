import type { Metadata } from "next";
import KistenStaffelTv from "@/components/kisten/KistenStaffelTv";
import TvPagePresence from "@/components/tv/TvPagePresence";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { loadKistenOverview } from "@/lib/kisten/store";
import { effectiveSound } from "@/lib/sound/tones";
import "../../wochenpack.css";
import "@/components/kisten/kisten.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kistenstaffel · TV · HausBoard" };

/** Der Kisten-Zug groß am TV: lesbar aus drei Metern, kein Scrollen. */
export default async function TvKistenPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;

  const overview = await loadKistenOverview();
  const sound = viewer.kind === "family" ? effectiveSound(viewer.soundOn, viewer.role) : false;

  return (
    <>
      <TvPagePresence stage="kisten" title="Kistenstaffel" hint="Talerkisten und Schlüssel" />
      <KistenStaffelTv initial={overview} soundEnabled={sound} />
    </>
  );
}
