import type { WasteMonthView } from "@/lib/haushalt/waste";

const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

/** Monatsraster mit den Abholungen – zum Planen von Urlaub und Feiertagen. */
export default function WasteMonth({ month }: { month: WasteMonthView }) {
  return (
    <div className="waste-month">
      <div className="waste-month__head">
        <h3 className="subhead">{month.label}</h3>
        <span className="review__label">
          {month.pickupCount === 0
            ? "keine Termine"
            : month.pickupCount === 1
              ? "1 Termin"
              : `${month.pickupCount} Termine`}
        </span>
      </div>
      <div className="waste-month__grid" role="grid" aria-label={`Mülltermine ${month.label}`}>
        {WEEKDAYS.map((day) => (
          <div key={day} className="waste-month__weekday" aria-hidden="true">
            {day}
          </div>
        ))}
        {month.weeks.flat().map((cell, index) => (
          <div
            key={cell.date ?? `leer-${index}`}
            className={
              "waste-month__day" +
              (cell.date ? "" : " waste-month__day--empty") +
              (cell.isToday ? " waste-month__day--today" : "")
            }
          >
            {cell.dayOfMonth ? <span className="waste-month__num">{cell.dayOfMonth}</span> : null}
            {cell.pickups.slice(0, 2).map((pickup) => (
              <span
                key={pickup.kind}
                className={`waste-month__pickup waste-tone--${pickup.tone}`}
                title={`${pickup.label} rausstellen`}
              >
                {pickup.short}
              </span>
            ))}
            {cell.pickups.length > 2 ? (
              <span
                className="waste-month__pickup waste-month__pickup--more"
                title={cell.pickups.map((pickup) => pickup.label).join(", ")}
              >
                +{cell.pickups.length - 2}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
