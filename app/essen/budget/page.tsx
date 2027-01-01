import type { Metadata } from "next";
import BudgetPhone from "@/components/essen/BudgetPhone";
import EssenShell from "@/components/essen/EssenShell";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";
import "../essen-budget-fix.css";
import { getViewer } from "@/lib/auth";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadTalerWeek } from "@/lib/taler/store";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essensbudget · HausBoard" };

/** Essensbudget am Handy: ausgegeben, gespart, Ausgabe eintragen in wenigen Tipps. */
export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string; eingetragen?: string; budget?: string }>;
}) {
  const { s } = await serverS();
  const params = await searchParams;
  const viewer = await getViewer();
  const dayKey = todayKey();
  const view = await loadTalerWeek(dayKey);

  const notice =
    params.eingetragen === "1"
      ? s("Ausgabe eingetragen.")
      : params.budget === "1"
        ? s("Wochenbudget gespeichert.")
        : null;
  const error = params.fehler ? params.fehler.slice(0, 160) : null;

  return (
    <EssenShell
      title={s("Budget")}
      week={weekKeyOf(dayKey).split("-W")[1]}
      back={{ href: "/essen" }}
      action={
        viewer && viewer.kind === "family" ? (
          <SekundaerKnopf href="#budgt-form-title">
            <Icon name="plus" size={18} /> {s("Ausgabe")}
          </SekundaerKnopf>
        ) : undefined
      }
    >
      <BudgetPhone view={view} notice={notice} error={error} />
    </EssenShell>
  );
}
