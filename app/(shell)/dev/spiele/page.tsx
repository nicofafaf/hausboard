import Link from "next/link";
import { notFound } from "next/navigation";
import GamesStage from "@/components/spiele/GamesStage";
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

  return (
    <GamesStage
      cards={withRunning(stageCards(), running, { guest })}
      nav={guest ? GUEST_NAV : AREA_NAV}
      activeHref="/bereich/spiele"
    />
  );
}
