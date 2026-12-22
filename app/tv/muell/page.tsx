import type { Metadata } from "next";
import MuellTv from "@/components/muell/MuellTv";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { loadMuellKarte } from "@/lib/muell/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Müllkarte · TV · HausBoard" };

/** Müllkarte am TV: nächster Termin riesig, danach die folgenden. */
export default async function TvMuellPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;
  const view = await loadMuellKarte(todayKey());
  return <MuellTv view={view} />;
}
