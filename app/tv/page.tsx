import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import TvHaushalt from "@/components/tv/TvHaushalt";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { loadTvOverview } from "@/lib/tv/overviewServer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "TV · HausBoard" };

/**
 * /tv ist die Haushalts-Übersicht für alle: ohne Anmeldung, ohne
 * Kopplungscode und ohne Fernbedienungs-Seite dazwischen. Die sechs Ansichten
 * wechseln alle 90 Sekunden von selbst; Koppeln liegt weiter unter /tv/koppeln.
 */
export default async function TvPage() {
  const viewer = await getTvPageViewer();
  if (!canSeeTv(viewer)) forbidden();
  const data = await loadTvOverview(todayKey());
  return <TvHaushalt data={data} />;
}
