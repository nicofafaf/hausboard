"use client";

import { SekundaerKnopf } from "@/components/ui/hb";
import { requestHandoverAction } from "@/lib/haushalt/actions";

/** „Kannst du übernehmen?“ – eine kurze Anfrage an eine andere Person. */
export default function TradeForm({
  taskId,
  people,
}: {
  taskId: string;
  people: { id: string; name: string }[];
}) {
  if (people.length === 0) return null;
  return (
    <form action={requestHandoverAction} className="trade">
      <label className="trade__label">
        <span className="visually-hidden">An wen?</span>
        <select name="personId" className="trade__select" defaultValue={people[0].id}>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <input type="hidden" name="taskId" value={taskId} />
      <SekundaerKnopf type="submit" >
        Anfragen
      </SekundaerKnopf>
    </form>
  );
}
