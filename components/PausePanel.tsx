import { pausePersonAction, resumePersonAction } from "@/lib/actions";
import { weekKeyOf } from "@/lib/date";
import { assigneeForWeek, isPausedOn, nominalIndexForWeek, rotationCandidates } from "@/lib/rotation";
import type { Snapshot } from "@/lib/types";

/** Personen, Rotation und Pausen (Urlaub/krank) sichtbar machen. */
export default function PausePanel({ snapshot }: { snapshot: Snapshot }) {
  const order = rotationCandidates(snapshot.people);
  const nominal =
    order.length > 0 ? order[nominalIndexForWeek(snapshot.dayKey, order.length)] : null;
  const assignee = assigneeForWeek(snapshot.dayKey, snapshot.people, snapshot.pauses);

  return (
    <section className="panel">
      <h2 className="panel__title">Personen &amp; Rotation</h2>
      <p className="panel__meta">
        {weekKeyOf(snapshot.dayKey)} · nach Kalenderwoche wären dran: {nominal?.name ?? "–"} ·
        zuständig: {assignee?.name ?? "niemand (alle pausiert)"}
      </p>

      <ul className="people">
        {order.map((person) => {
          const paused = isPausedOn(person.id, snapshot.pauses, snapshot.dayKey);
          return (
            <li key={person.id} className="people__row">
              <span>
                {person.name}
                {paused ? " · pausiert" : ""}
              </span>
              {paused ? (
                <form action={resumePersonAction} className="inline">
                  <input type="hidden" name="personId" value={person.id} />
                  <button type="submit" className="btn btn--quiet">
                    Wieder aktiv
                  </button>
                </form>
              ) : (
                <form action={pausePersonAction} className="inline">
                  <input type="hidden" name="personId" value={person.id} />
                  <button type="submit" className="btn btn--quiet">
                    Pausieren
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>

      <p className="panel__hint">
        Eine Pause überspringt nur die Auswahl. Die Rotation bleibt an der Kalenderwoche
        ausgerichtet und verrutscht nicht dauerhaft.
      </p>
    </section>
  );
}
