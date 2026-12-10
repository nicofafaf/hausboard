import { formatClock } from "@/lib/date";
import type { WastePickup } from "@/lib/haushalt/waste";

/**
 * Was unter dem Termin steht: der Hinweis am Vorabend oder die Bestätigung.
 * Am Termintag selbst steht der Hinweis schon im Satz darüber.
 */
export default function WasteStageBody({
  pickups,
  days,
}: {
  pickups: WastePickup[];
  days: number;
}) {
  const done = pickups.filter((pickup) => pickup.confirmation?.putOutAt);
  if (done.length === 0) {
    if (days <= 0) return null;
    return <span className="stage-waste__hint">Am Vorabend an die Straße stellen.</span>;
  }
  const confirmation = done[0].confirmation!;
  return (
    <span className="stage-waste__done">
      Rausgestellt: {confirmation.putOutByName ?? "jemand"} ·{" "}
      {formatClock(new Date(confirmation.putOutAt!))}
    </span>
  );
}
