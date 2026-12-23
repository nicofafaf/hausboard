import type { Metadata } from "next";
import BudgetPhone from "@/components/essen/BudgetPhone";
import EssenShell from "@/components/essen/EssenShell";
import "../essen-budget-fix.css";
import { getViewer } from "@/lib/auth";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadTalerWeek } from "@/lib/taler/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essensbudget · HausBoard" };

/** Essensbudget am Handy: ausgegeben, gespart, Ausgabe eintragen in wenigen Tipps. */
export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string; eingetragen?: string; budget?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  const dayKey = todayKey();
  const view = await loadTalerWeek(dayKey);

  const notice =
    params.eingetragen === "1"
      ? "Ausgabe eingetragen."
      : params.budget === "1"
        ? "Wochenbudget gespeichert."
        : null;
  const error = params.fehler ? params.fehler.slice(0, 160) : null;

  return (
    <EssenShell
      title="Budget"
      week={weekKeyOf(dayKey).split("-W")[1]}
      back={{ href: "/essen" }}
      action={
        viewer && viewer.kind === "family" ? (
          <a href="#budgt-form-title">Ausgabe</a>
        ) : undefined
      }
    >
      <BudgetPhone view={view} notice={notice} error={error} />
    </EssenShell>
  );
}
