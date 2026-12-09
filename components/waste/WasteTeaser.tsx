import Link from "next/link";
import WasteConfirm from "@/components/waste/WasteConfirm";
import { diffDays, formatDate, weekdayShort, type DayKey } from "@/lib/date";
import { pickupWhen, type WastePickup, type WasteView } from "@/lib/haushalt/waste";

/** Startseiten-Karte: nächster Termin samt Bestätigung, Details auf /muell. */
export default function WasteTeaser({
  view,
  dayKey,
  openPickups = [],
}: {
  view: WasteView;
  dayKey: DayKey;
  /** Rausgestellt, aber noch nicht reingeholt. */
  openPickups?: WastePickup[];
}) {
  const nextPickups = view.nextPickups;
  const laterThisWeek = nextPickups.length
    ? view.upcoming.filter(
        (pickup) => pickup.date > nextPickups[0].date && diffDays(dayKey, pickup.date) <= 7,
      )
    : [];
  const allPutOut =
    nextPickups.length > 0 && nextPickups.every((pickup) => pickup.confirmation?.putOutAt);
  const allBroughtIn =
    nextPickups.length > 0 && nextPickups.every((pickup) => pickup.confirmation?.broughtInAt);
  const next = nextPickups[0];
  const when = !next
    ? ""
    : allBroughtIn
      ? next.daysUntil <= 0
        ? "Heute erledigt"
        : "Erledigt"
      : allPutOut
        ? next.daysUntil <= 0
          ? "Heute rausgestellt"
          : "Für morgen rausgestellt"
        : pickupWhen(next.date, dayKey);

  return (
    <section className="panel waste-teaser">
      <div className="review__head">
        <h2 className="panel__title">Müll</h2>
        <span className="review__label">
          {view.configuredCount === 0 ? "einrichten" : "nächster Termin"}
        </span>
      </div>
      {nextPickups.length > 0 ? (
        <div className={`waste-teaser__body waste-tone--${nextPickups[0].tone}`}>
          <div className="waste-teaser__badges">
            {nextPickups.map((pickup) => (
              <span key={pickup.kind} className="waste-badge">
                {pickup.label}
              </span>
            ))}
          </div>
          <p className="waste-teaser__when">{when}</p>
          <p className="waste-teaser__date">{formatDate(nextPickups[0].date)}</p>
          <div className="waste-teaser__confirms">
            {nextPickups.map((pickup) => (
              <WasteConfirm key={pickup.kind} pickup={pickup} showKind={nextPickups.length > 1} />
            ))}
          </div>
          {laterThisWeek.length > 0 ? (
            <ul className="waste-teaser__later">
              {laterThisWeek.slice(0, 4).map((pickup) => (
                <li key={`${pickup.kind}-${pickup.date}`} className={`waste-tone--${pickup.tone}`}>
                  <span className="waste-teaser__later-day">
                    {weekdayShort(pickup.date)} {pickup.date.slice(8, 10)}.
                  </span>
                  <span className="waste-badge">{pickup.short}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <p className="panel__meta empty">
          {view.configuredCount === 0
            ? "Noch kein Rhythmus hinterlegt. Einmal eintragen, dann ist Ruhe."
            : "Kein kommender Termin eingetragen."}
        </p>
      )}
      {openPickups.length > 0 ? (
        <p className="waste-teaser__open">
          Noch draußen:{" "}
          {openPickups
            .map(
              (pickup) =>
                `${pickup.short} (seit ${Math.abs(diffDays(dayKey, pickup.date))} ${
                  Math.abs(diffDays(dayKey, pickup.date)) === 1 ? "Tag" : "Tagen"
                })`,
            )
            .join(", ")}
        </p>
      ) : null}
      <div className="evening__actions">
        <Link className="btn btn--quiet" href="/muell">
          Müllplan öffnen
        </Link>
      </div>
    </section>
  );
}
