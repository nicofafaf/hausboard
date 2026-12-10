import Link from "next/link";
import Stage from "@/components/shell/Stage";
import WasteStageBody from "@/components/waste/WasteStageBody";
import { requireFamily } from "@/lib/auth";
import { addDays, todayKey } from "@/lib/date";
import { buildWasteView, pickupWhen } from "@/lib/haushalt/waste";
import { confirmWasteStageAction } from "@/lib/haushalt/wasteActions";
import {
  listShoppingItems,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
} from "@/lib/repo";
import { AREA_NAV } from "@/lib/shell/nav";
import { wasteStageCards } from "@/lib/shell/wasteStage";

export const dynamic = "force-dynamic";

export const metadata = { title: "Müll · HausBoard" };

/**
 * Müll als Bühne: der nächste echte Termin groß in der Mitte, „Erledigt“
 * bestätigt ihn für die Familie. Danach die folgenden Termine und der Weg in
 * den Abfallkalender. Keine Termine werden geschätzt.
 */
export default async function WasteStagePage() {
  await requireFamily();
  const dayKey = todayKey();
  const [schedules, exceptions, confirmations, shopping] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
    listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1)),
    listShoppingItems(),
  ]);
  const view = buildWasteView(schedules, dayKey, confirmations, exceptions);
  const openShopping = shopping.filter((item) => !item.done).length;
  const cards = wasteStageCards(view, dayKey, openShopping);

  const next = view.nextPickups;
  const date = next[0]?.date ?? null;
  const days = next[0]?.daysUntil ?? null;
  const allPutOut = next.length > 0 && next.every((pickup) => pickup.confirmation?.putOutAt);
  const kinds = next.map((pickup) => pickup.kind).join(",");

  const action =
    next.length === 0 ? null : allPutOut ? (
      <span className="stage__done">Rausgestellt ✓</span>
    ) : days !== null && days <= 1 && date ? (
      <form action={confirmWasteStageAction}>
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="kinds" value={kinds} />
        <button type="submit" className="stage__cta">
          Erledigt
        </button>
      </form>
    ) : (
      <Link className="stage__cta" href="/muell">
        Müllplan
      </Link>
    );

  return (
    <Stage
      title="Müll"
      context={
        <p className="stage__day">
          {next.length === 0 ? "Kein Termin geplant" : pickupWhen(next[0].date, dayKey)}
        </p>
      }
      cards={cards}
      nav={AREA_NAV}
      activeHref="/bereich/muell"
      bodies={
        next.length > 0
          ? { "waste-next": <WasteStageBody pickups={next} days={next[0].daysUntil} /> }
          : undefined
      }
      actions={action ? { "waste-next": action } : undefined}
    />
  );
}
