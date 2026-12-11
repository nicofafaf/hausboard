import { leftDaysLabel, type WeekStartScreen } from "@/lib/haushalt/weekStartScreen";

/**
 * Der Sonntagscheck am Handy: vier ruhige Zeilen, absichtlich kompakt.
 * Die ausführliche Wochenansicht beginnt darunter.
 */
export default function WeekStartBlock({ view }: { view: WeekStartScreen }) {
  const taskLine = view.people
    .filter((person) => person.taskCount > 0)
    .map((person) =>
      person.personId === "shared"
        ? `${person.name} ${person.taskCount}`
        : `${person.name} ${person.taskCount} · ${person.points} P`,
    )
    .join(" · ");
  const leftLine = view.left
    .map((entry) => `${entry.title} (${leftDaysLabel(entry.days)})`)
    .join(" · ");
  const wasteLine = view.waste.map((entry) => `${entry.day} ${entry.label}`).join(" · ");
  const daysLine = view.days.map((entry) => `${entry.day}: ${entry.headline}`).join(" · ");

  return (
    <section className="wsblock" aria-label="Wochenstart">
      <div className="wsblock__head">
        <p className="wsblock__eyebrow">Wochenstart</p>
        <p className="wsblock__range">{view.rangeLabel}</p>
      </div>
      <p className="wsblock__row">
        <span className="wsblock__label">Aufgaben</span>
        <span className="wsblock__text">{taskLine || "nächste Woche nichts"}</span>
      </p>
      <p className="wsblock__row">
        <span className="wsblock__label">Offen</span>
        <span className="wsblock__text">{leftLine || "nichts liegen geblieben"}</span>
      </p>
      <p className="wsblock__row">
        <span className="wsblock__label">Müll</span>
        <span className="wsblock__text">{wasteLine || "keine Abholung"}</span>
      </p>
      <p className="wsblock__row">
        <span className="wsblock__label">Tage</span>
        <span className="wsblock__text">{daysLine || "keine Tage"}</span>
      </p>
    </section>
  );
}
