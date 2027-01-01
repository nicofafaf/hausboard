"use client";

import { SekundaerKnopf } from "@/components/ui/hb";
import { tauschAnfragenAction } from "@/lib/haushalt/tauschActions";

/** W5 P7: Tausch anfragen – beide Personen bestätigen danach am Handy. */
export default function TradeForm({
  taskId,
  people,
}: {
  taskId: string;
  people: { id: string; name: string }[];
}) {
  if (people.length === 0) return null;
  return (
    <form action={tauschAnfragenAction} className="trade">
      <label className="trade__label">
        <span className="visually-hidden">Mit wem tauschen?</span>
        <select name="personId" className="trade__select" defaultValue={people[0].id}>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <input type="hidden" name="taskId" value={taskId} />
      <SekundaerKnopf type="submit">Tauschen</SekundaerKnopf>
    </form>
  );
}
