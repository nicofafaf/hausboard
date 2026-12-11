import Link from "next/link";
import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import EssenWeekBand, { type BandDay } from "@/components/essen/EssenWeekBand";
import KistenRegal from "@/components/essen/KistenRegal";
import { prisma } from "@/lib/db";
import { startOfIsoWeek, todayKey, weekKeyOf, weekdayShort } from "@/lib/date";
import { weekDates } from "@/lib/wochenpack/recipes";
import { STAGE_BY_ID } from "@/lib/wochenpack/stages";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { lockWeekPackAction } from "@/lib/wochenpack/actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essen · HausBoard" };

function euro(cents: number): string {
  return `${Math.round(cents / 100)} €`;
}

function shortDish(name: string): string {
  const first = name.split(/[\s–—-]+/)[0] ?? name;
  return first.length > 8 ? `${first.slice(0, 7)}…` : first;
}

export default async function EssenPage({
  searchParams,
}: {
  searchParams: Promise<{ zutaten?: string }>;
}) {
  const params = await searchParams;
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const startsOn = startOfIsoWeek(day);
  const [{ active, boxes, balance, preview, weekFull }, peopleCount] = await Promise.all([
    loadShelf(weekKey),
    prisma.person.count({ where: { active: true, role: { in: ["ADMIN", "FAMILY"] } } }),
  ]);
  const dates = weekDates(startsOn);
  const cardsByDay = new Map(
    (active?.cards ?? [])
      .filter((card) => card.drawIndex < (active?.revealedCount ?? 0))
      .map((card) => [card.dayIndex, card]),
  );
  const days: BandDay[] = dates.map((date, index) => {
    const card = cardsByDay.get(index);
    return {
      index,
      label: weekdayShort(date),
      date: date.slice(8, 10) + ".",
      cardId: card?.id ?? null,
      title: card?.recipe.name ?? null,
      short: card ? shortDish(card.recipe.name) : null,
      stage: card ? STAGE_BY_ID[card.stage].word : null,
      color: card ? STAGE_BY_ID[card.stage].color : null,
    };
  });
  const cost = (active?.cards ?? [])
    .filter((card) => card.drawIndex < (active?.revealedCount ?? 0))
    .reduce((sum, card) => sum + (card.recipe.costCents ?? 0), 0);
  const revealed = active?.revealedCount ?? 0;

  return (
    <EssenShell
      title="Essen"
      sentence="Sieben Tage, drei Kisten. Erst ziehen, dann tauschen, am Ende festlegen."
      week={weekKey.split("-W")[1]}
    >
      {params.zutaten ? (
        <p className="ess__notice" role="status">
          Woche festgelegt. {params.zutaten} Zutaten liegen in der Einkaufsliste.
        </p>
      ) : null}

      <section className="ess__block" aria-labelledby="ess-week-title">
        <div className="ess__blockhead">
          <div>
            <p className="ess__kicker">Diese Woche</p>
            <h2 className="ess__blocktitle" id="ess-week-title">
              {active ? (revealed === 7 ? "Die Woche steht." : `${revealed} von 7 Gerichten.`) : "Noch kein Gericht."}
            </h2>
          </div>
          {!active || revealed < 7 ? (
            <Link className="ess__action" href="/essen/kisten">
              {active ? "Weiterziehen" : "Alltagskiste öffnen"}
            </Link>
          ) : active.lockedAt ? (
            <Link className="ess__action" href="/essen/einkauf">
              Zum Einkauf
            </Link>
          ) : weekFull ? (
            <form action={lockWeekPackAction}>
              <input type="hidden" name="weekKey" value={active.weekKey} />
              <input type="hidden" name="boxId" value={active.boxId} />
              <button type="submit" className="ess__action">
                Woche festlegen
              </button>
            </form>
          ) : (
            <Link className="ess__action" href={`/essen/kisten/${active.boxId}`}>
              Weiterziehen
            </Link>
          )}
        </div>
        <EssenWeekBand days={days} editable={Boolean(active && revealed > 0)} />
      </section>

      <KistenRegal boxes={boxes} balance={balance} preview={preview} weekFull={weekFull} />

      <footer className="ess__sum">
        <span>diese Woche {euro(cost)}</span>
        <span aria-hidden>·</span>
        <span>{peopleCount} Personen</span>
        <Link href="/essen/sammlung">Sammlung</Link>
        <Link href="/essen/einkauf">Einkauf ansehen</Link>
      </footer>
    </EssenShell>
  );
}
