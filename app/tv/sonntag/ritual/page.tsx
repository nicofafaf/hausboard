import type { Metadata } from "next";
import SonntagTv from "@/components/tv/SonntagTv";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildSonntagAusblick, parseSonntagStep, sonntagRitualDay } from "@/lib/deintag/sonntag";
import { loadMuellAdminData } from "@/lib/muell/store";
import { loadTalerWeek } from "@/lib/taler/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sonntagsritual · TV · HausBoard" };

/** Sonntagsritual am TV: vier Bereiche, per Wischen getrennt, kein Scrollen. */
export default async function TvSonntagRitualPage({
  searchParams,
}: {
  searchParams: Promise<{ schritt?: string }>;
}) {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;
  const params = await searchParams;
  const startStep = parseSonntagStep(params.schritt);
  const dayKey = todayKey();
  const [taler, muellData] = await Promise.all([
    loadTalerWeek(sonntagRitualDay(dayKey)),
    loadMuellAdminData(dayKey),
  ]);
  const ausblick = buildSonntagAusblick({
    dayKey,
    appointments: muellData.appointments,
    cycles: muellData.cycles,
  });
  return <SonntagTv taler={taler} ausblick={ausblick} startStep={startStep} />;
}
