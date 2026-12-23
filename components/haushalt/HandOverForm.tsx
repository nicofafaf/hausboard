import { PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { handOverTaskAction } from "@/lib/haushalt/actions";

/**
 * Weiterreichen fragt zuerst, wer die Aufgabe übernimmt. Erst der zweite
 * Schritt („Übernehmen“) bucht die Erledigung auf diese Person.
 */
export default function HandOverForm({
  taskId,
  assigneeId,
  people,
}: {
  taskId: string;
  assigneeId: string | null;
  people: { id: string; name: string }[];
}) {
  const others = people.filter((person) => person.id !== assigneeId);
  if (others.length === 0) return null;

  return (
    <details className="handover">
      <summary className="hb-btn hb-btn--secondary">Weiterreichen</summary>
      <form action={handOverTaskAction} className="handover__form">
        <input type="hidden" name="taskId" value={taskId} />
        <label className="handover__label">
          Wer übernimmt?
          <select name="personId" required defaultValue="">
            <option value="" disabled>
              Person wählen
            </option>
            {others.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <PrimaerKnopf type="submit" >
          Übernehmen
        </PrimaerKnopf>
      </form>
    </details>
  );
}
