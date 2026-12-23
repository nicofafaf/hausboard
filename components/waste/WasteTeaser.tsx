import { Icon, Karte, Leer, SekundaerKnopf } from "@/components/ui/hb";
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
    <Karte as="section" className="waste-teaser">
      <div className="review__head">
        <h2 className="panel__title"><Icon name="trash" size={20} /> Müll</h2>
        <span className="review__label">nächster Termin</span>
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
          <p className="waste-teaser__when">
            {when}
            <span className="waste-teaser__date"> · {formatDate(nextPickups[0].date)}</span>
          </p>
          <div className="waste-teaser__confirms">
            {nextPickups.map((pickup) => (
              <WasteConfirm key={pickup.kind} pickup={pickup} showKind={nextPickups.length > 1} />
            ))}
            <SekundaerKnopf href="/muell">
              <Icon name="trash" size={18} /> Müllplan öffnen
            </SekundaerKnopf>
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
        <Leer
          title={view.configuredCount === 0
            ? "Der Abfuhrplan ist gerade nicht erreichbar."
            : "Kein kommender Termin."}
          symbol="trash"
        />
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
    </Karte>
  );
}
