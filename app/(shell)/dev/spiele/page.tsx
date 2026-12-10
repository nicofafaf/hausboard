import Link from "next/link";
import { notFound } from "next/navigation";
import Stage from "@/components/shell/Stage";
import JoinCodeForm from "@/components/spiele/JoinCodeForm";
import { AREA_NAV, GUEST_NAV } from "@/lib/shell/nav";
import { stageCards, withRunning } from "@/lib/shell/stage";

export const dynamic = "force-dynamic";

/**
 * Nur für die Entwicklung: die Bühne ohne Anmeldung, auch mit Laufzustand.
 * `?laufend=0` zeigt den ruhigen Zustand, `?gast=1` den Gast-Blick.
 */
export default async function DevStagePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();

  const params = await searchParams;
  const guest = params.gast === "1";
  const running = params.laufend === "0"
    ? []
    : [{ code: "2048", game: "familieparty" as const, round: 3, totalRounds: 10 }];

  const cards = withRunning(stageCards(), running, { guest });
  const start = cards.findIndex((card) => card.status !== null);

  return (
    <Stage
      title="Spiele"
      context={<JoinCodeForm />}
      cards={cards}
      nav={guest ? GUEST_NAV : AREA_NAV}
      activeHref="/bereich/spiele"
      initialIndex={start >= 0 ? start : 0}
    />
  );
}
