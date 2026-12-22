import type { Metadata } from "next";
import BudgetTv from "@/components/tv/BudgetTv";
import TvPagePresence from "@/components/tv/TvPagePresence";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { loadTalerWeek } from "@/lib/taler/store";
import "./budget-tv.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Budget und Rückblick · TV · HausBoard" };

/** Essensbudget und Wochenrückblick groß am TV, lesbar aus drei Metern. */
export default async function TvBudgetPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;
  const view = await loadTalerWeek(todayKey());
  return (
    <>
      <TvPagePresence stage="budget" title="Budget und Rückblick" hint="Essensbudget und Wochenrückblick" />
      <BudgetTv view={view} />
    </>
  );
}
