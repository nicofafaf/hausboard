import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvBudgetStart, { type BudgetKarte } from "@/components/tv/TvBudgetStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { formatEuro } from "@/lib/taler/woche";
import { loadTalerWeek } from "@/lib/taler/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Budget · TV · HausBoard" };

/** Budget am TV: eigenes Keyart, Kopf wie der Start, die vorhandenen Budgetposten als Karten. */
export default async function TvBudgetPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const view = await loadTalerWeek(todayKey());
  const review = view.current;
  const leftCents = Math.max(0, review.budgetCents - review.totalSpentCents);
  const weekNo = view.weekKey.split("-W")[1] ?? view.weekKey;

  // Der Satz nennt, wie viel vom Wochenbudget noch übrig ist (oder warum nichts steht).
  const status = !review.hasEntries
    ? "Noch keine Ausgabe eingetragen."
    : !review.hasBudget
      ? `Diese Woche ${formatEuro(review.totalSpentCents)} ausgegeben.`
      : leftCents > 0
        ? `Noch ${formatEuro(leftCents)} vom Wochenbudget übrig.`
        : "Wochenbudget aufgebraucht.";

  // Das ruhige Feld zeigt die wichtigste Zahl: was diese Woche ausgegeben wurde.
  const feld = `${formatEuro(review.totalSpentCents)} ausgegeben`;

  // Was beim Sparen noch offen ist, in einem kurzen Satz wie auf der alten Karte.
  const zielText = !review.hasEntries
    ? "Noch keine Ausgabe eingetragen"
    : !review.hasBudget
      ? "Wochenbudget am Handy setzen"
      : review.totalSpentCents >= review.budgetCents
        ? "Wochenbudget aufgebraucht"
        : review.savedCents >= review.goalCents
          ? "Ziel erreicht"
          : `Noch ${formatEuro(review.goalCents - review.savedCents)} bis zum Ziel`;

  const eintraege = (anzahl: number) => `${anzahl} ${anzahl === 1 ? "Eintrag" : "Einträge"}`;

  const karten: BudgetKarte[] = [
    {
      slug: "ausgegeben",
      titel: "Ausgegeben",
      wert: formatEuro(review.totalSpentCents),
      meta: eintraege(review.entryCount),
      offen: review.hasBudget ? `Von ${formatEuro(review.budgetCents)} Budget` : "Kein Budget gesetzt",
      href: "/tv/buehne",
      symbol: "ausgegeben",
    },
    {
      slug: "gespart",
      titel: "Gespart",
      wert: formatEuro(review.savedCents),
      meta: `Ziel ${formatEuro(review.goalCents)}`,
      offen: zielText,
      href: "/tv/buehne",
      symbol: "gespart",
    },
    {
      slug: "wochenbudget",
      titel: "Wochenbudget",
      wert: formatEuro(review.budgetCents),
      meta: `Woche ${weekNo}`,
      offen: review.hasBudget
        ? leftCents > 0
          ? `Noch ${formatEuro(leftCents)} übrig`
          : "Aufgebraucht"
        : "Am Handy setzen",
      href: "/tv/buehne",
      symbol: "wochenbudget",
    },
    {
      slug: "rueckblick",
      titel: "Wochenrückblick",
      wert: `${review.totalPoints} ${review.totalPoints === 1 ? "Punkt" : "Punkte"}`,
      meta: `${review.totalTaler} Taler`,
      offen: review.bonusGranted ? `Gutschrift am Montag · Bonus ${review.bonusTaler} Taler` : "Gutschrift am Montag",
      href: "/tv/buehne",
      symbol: "rueckblick",
    },
  ];

  return (
    <>
      <TvPagePresence stage="budget" title="Budget" hint={status} />
      <TvBudgetStart titel="Budget" status={status} feld={feld} karten={karten} />
    </>
  );
}
