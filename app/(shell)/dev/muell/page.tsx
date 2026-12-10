import Link from "next/link";
import { notFound } from "next/navigation";
import Stage from "@/components/shell/Stage";
import WasteStageBody from "@/components/waste/WasteStageBody";
import { addDays, todayKey } from "@/lib/date";
import { buildWasteView, pickupWhen, type WasteScheduleView } from "@/lib/haushalt/waste";
import { confirmWasteStageAction } from "@/lib/haushalt/wasteActions";
import { AREA_NAV } from "@/lib/shell/nav";
import { wasteStageCards } from "@/lib/shell/wasteStage";

export const dynamic = "force-dynamic";

/**
 * Nur für die Entwicklung: die Müll-Bühne ohne Anmeldung, damit das Bild
 * prüfbar ist. Die Termine sind Beispielwerte, keine echten Hausdaten.
 * `?leer=1` zeigt den ruhigen Plan, `?morgen=1` den Termin am nächsten Tag.
 */
export default async function DevWastePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const dayKey = todayKey();
  const empty = params.leer === "1";
  const start = params.morgen === "1" ? addDays(dayKey, 1) : dayKey;

  const schedules: WasteScheduleView[] = empty
    ? []
    : [
        { kind: "rest", rhythm: "weekly", startOn: start, note: null },
        { kind: "bio", rhythm: "weekly", startOn: start, note: null },
        { kind: "papier", rhythm: "every_2_weeks", startOn: addDays(dayKey, 4), note: null },
        { kind: "gelb", rhythm: "every_4_weeks", startOn: addDays(dayKey, 9), note: null },
      ];

  const view = buildWasteView(schedules, dayKey);
  const cards = wasteStageCards(view, dayKey, 3);
  const next = view.nextPickups;
  const date = next[0]?.date ?? null;
  const days = next[0]?.daysUntil ?? null;
  const kinds = next.map((pickup) => pickup.kind).join(",");

  const action =
    next.length === 0 ? null : days !== null && days <= 1 && date ? (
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
