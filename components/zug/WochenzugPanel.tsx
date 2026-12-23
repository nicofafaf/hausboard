import { Aufgabenzeile, Icon, Karte, SekundaerKnopf } from "@/components/ui/hb";
import type { ZugView } from "@/lib/zug/view";
import "./zug-panel.css";

/**
 * Kurze, feste Anzeige des gespeicherten Wochenzugs für /woche und /haus.
 * Zeigt genau die Verteilung, die am TV gezogen wurde: pro Person Aufgaben,
 * Punkte und die Gerätedienste aus der unveränderten Rotation.
 */
export default function WochenzugPanel({ view }: { view: ZugView }) {
  return (
    <Karte as="section" className="zugpanel" aria-labelledby="zugpanel-title">
      <header className="zugpanel__head">
        <div>
          <h2 className="zugpanel__title" id="zugpanel-title">
            <Icon name="week" size={20} /> Wochenzug
          </h2>
          <p className="zugpanel__meta">
            KW {view.weekNumber}
            {view.drawId
              ? ` · Lauf ${view.run} · ${view.people
                  .map((person) => `${person.name} ${person.points}`)
                  .join(" · ")} Punkte`
              : " · noch nicht gezogen"}
          </p>
        </div>
        <SekundaerKnopf href="/woche/zug">
          <Icon name="chevron-right" size={18} /> Zug öffnen
        </SekundaerKnopf>
      </header>

      {view.drawId ? (
        <div className="zugpanel__people">
          {view.people.map((person) => (
            <div key={person.personId} className="zugpanel__person">
              <div className="zugpanel__personhead">
                <span className="zugpanel__name">{person.name}</span>
                <span className="zugpanel__points">
                  {person.points} {person.points === 1 ? "Punkt" : "Punkte"}
                </span>
              </div>
              <ul className="zugpanel__tasks">
                {person.tasks.map((task) => (
                  <li key={task.taskId}>
                    <Aufgabenzeile
                      title={task.title}
                      meta={`${task.points} Pkt.${task.scope === "PRIVATE" ? " · privat" : ""}`}
                      status={task.scope === "PRIVATE" ? "offen" : "erledigt"}
                    />
                  </li>
                ))}
              </ul>
              <p className={person.hasDuty ? "zugpanel__duty" : "zugpanel__duty is-free"}>
                {person.hasDuty ? "Gerät" : "Diese Woche"}: {person.duty}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="zugpanel__empty">
          Noch kein Zug für diese Woche. Öffne den Zug, um die Aufgaben fair zu ziehen.
        </p>
      )}
    </Karte>
  );
}
