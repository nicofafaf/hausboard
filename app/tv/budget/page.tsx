import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvBudgetStart, { type BudgetKarte } from "@/components/tv/TvBudgetStart";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { formatEuro } from "@/lib/taler/woche";
import { loadTalerWeek } from "@/lib/taler/store";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Budget · TV · HausBoard" };

/** Budget am TV: eigenes Keyart, Kopf wie der Start, die vorhandenen Budgetposten als Karten. */
export default async function TvBudgetPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const { s } = await serverS();

  const view = await loadTalerWeek(todayKey());
  const review = view.current;
  const leftCents = Math.max(0, review.budgetCents - review.totalSpentCents);
  const weekNo = view.weekKey.split("-W")[1] ?? view.weekKey;

  // Der Satz nennt, wie viel vom Wochenbudget noch übrig ist (oder warum nichts steht).
  const status = !review.hasEntries
    ? s("Noch keine Ausgabe eingetragen.")
    : !review.hasBudget
      ? `Diese Woche ${formatEuro(review.totalSpentCents)} ausgegeben.`
      : leftCents > 0
        ? s("Noch {x} vom Wochenbudget übrig.", { x: formatEuro(leftCents) })
        : s("Wochenbudget aufgebraucht.");

  // Das ruhige Feld zeigt die wichtigste Zahl: was diese Woche ausgegeben wurde.
  const feld = `${formatEuro(review.totalSpentCents)} ausgegeben`;

  // Was beim Sparen noch offen ist, in einem kurzen Satz wie auf der alten Karte.
  const zielText = !review.hasEntries
    ? s("Noch keine Ausgabe eingetragen")
    : !review.hasBudget
      ? s("Wochenbudget am Handy setzen")
      : review.totalSpentCents >= review.budgetCents
        ? s("Wochenbudget aufgebraucht")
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
      offen: review.hasBudget ? s("Von {x} Budget", { x: formatEuro(review.budgetCents) }) : s("Kein Budget gesetzt"),
      href: "/tv/buehne",
      symbol: "ausgegeben",
    },
    {
      slug: "gespart",
      titel: "Gespart",
      wert: formatEuro(review.savedCents),
      meta: s("Ziel {x}", { x: formatEuro(review.goalCents) }),
      offen: zielText,
      href: "/tv/buehne",
      symbol: "gespart",
    },
    {
      slug: "wochenbudget",
      titel: s("Wochenbudget"),
      wert: formatEuro(review.budgetCents),
      meta: s("Woche {n}", { n: weekNo }),
      offen: review.hasBudget
        ? leftCents > 0
          ? s("Noch {x} übrig", { x: formatEuro(leftCents) })
          : "Aufgebraucht"
        : s("Am Handy setzen"),
      href: "/tv/buehne",
      symbol: "wochenbudget",
    },
    {
      slug: "rueckblick",
      titel: s("Wochenrückblick"),
      wert: s("{n} {was}", { n: review.totalPoints, was: review.totalPoints === 1 ? s("{n} Punkt", { n: "" }).trim() : s("{n} Punkte", { n: "" }).trim() }),
      meta: s("{n} Taler", { n: review.totalTaler }),
      offen: review.bonusGranted ? s("Gutschrift am Montag · Bonus {x} Taler", { x: review.bonusTaler }) : s("Gutschrift am Montag"),
      href: "/tv/buehne",
      symbol: "rueckblick",
    },
  ];

  return (
    <>
      <TvPagePresence stage="budget" title={s("Budget")} hint={status} />
      <TvBudgetStart titel={s("Budget")} status={status} feld={feld} karten={karten} />
    </>
  );
}
