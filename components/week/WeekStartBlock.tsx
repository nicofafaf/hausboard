import { leftDaysLabel, type WeekStartScreen } from "@/lib/haushalt/weekStartScreen";

/**
 * Der Sonntagscheck am Handy: vier ruhige Zeilen, absichtlich kompakt.
 * Die ausführliche Wochenansicht beginnt darunter.
 */
export default function WeekStartBlock({ view }: { view: WeekStartScreen }) {
  const tasks = view.people
    .filter((person) => person.tasks.length > 0)
    .map((person) => ({
      title: person.tasks[0].title,
      personName: person.name,
    }));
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
        {tasks.length > 0 ? (
          <span className="wsblock__list">
            {tasks.map((task, index) => (
              <span className="wsblock__item" key={`${task.personName}-${task.title}-${index}`}>
                <span className="wsblock__task">{task.title}</span>
                <span className="wsblock__person">{task.personName}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="wsblock__text">nichts</span>
        )}
      </p>
      <p className="wsblock__row">
        <span className="wsblock__label">Offen</span>
        <span className="wsblock__text">{leftLine || "nichts"}</span>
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
