import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { formatClock } from "@/lib/date";
import type { WastePickup } from "@/lib/haushalt/waste";
import {
  markWasteBroughtInAction,
  markWastePutOutAction,
  undoWasteConfirmationAction,
} from "@/lib/haushalt/wasteActions";

function timeLabel(iso: string): string {
  return formatClock(new Date(iso));
}

/**
 * Freiwillige Bestätigung für genau einen Mülltermin. Keine Punkte, keine
 * Rangliste, keine Mahnung – nur „wer hat es wann gemacht“.
 */
export default function WasteConfirm({
  pickup,
  showKind = false,
  readOnly = false,
}: {
  pickup: WastePickup;
  showKind?: boolean;
  /** Gäste und Freunde lesen nur; keine Knöpfe. */
  readOnly?: boolean;
}) {
  const confirmation = pickup.confirmation;
  const putOutAt = confirmation?.putOutAt ?? null;
  const broughtInAt = confirmation?.broughtInAt ?? null;
  const canPutOut = pickup.daysUntil >= 0 && pickup.daysUntil <= 1 && !putOutAt;
  const canBringIn = pickup.daysUntil <= 0 && Boolean(putOutAt) && !broughtInAt;

  if (!putOutAt && !broughtInAt && !canPutOut && !canBringIn) return null;

  return (
    <div className="waste-confirm">
      {showKind ? <p className="waste-confirm__kind">{pickup.label}</p> : null}
      {putOutAt ? (
        <p className="waste-confirm__line">
          Rausgestellt: <strong>{confirmation?.putOutByName ?? "jemand"}</strong> ·{" "}
          {timeLabel(putOutAt)}
        </p>
      ) : null}
      {broughtInAt ? (
        <p className="waste-confirm__line waste-confirm__line--done">
          Wieder reingeholt: <strong>{confirmation?.broughtInByName ?? "jemand"}</strong> ·{" "}
          {timeLabel(broughtInAt)}
        </p>
      ) : null}

      {!readOnly && confirmation && pickup.daysUntil >= -7 ? (
        <form action={undoWasteConfirmationAction} className="waste-confirm__undo">
          <input type="hidden" name="kind" value={pickup.kind} />
          <input type="hidden" name="date" value={pickup.date} />
          <SekundaerKnopf
            type="submit"
            className="waste-remove"
            aria-label={`${pickup.label}: letzte Bestätigung rückgängig machen`}
          >
            <Icon name="refresh" size={16} /> Rückgängig
          </SekundaerKnopf>
        </form>
      ) : null}

      {!readOnly && (canPutOut || canBringIn) ? (
        <div className="waste-confirm__actions">
          {canPutOut ? (
            <form action={markWastePutOutAction}>
              <input type="hidden" name="kind" value={pickup.kind} />
              <input type="hidden" name="date" value={pickup.date} />
              <SekundaerKnopf
                type="submit"
                className="waste-confirm__button"
                aria-label={`${pickup.label} rausgestellt`}
              >
                <Icon name="check" size={18} /> Rausgestellt
              </SekundaerKnopf>
            </form>
          ) : null}
          {canBringIn ? (
            <form action={markWasteBroughtInAction}>
              <input type="hidden" name="kind" value={pickup.kind} />
              <input type="hidden" name="date" value={pickup.date} />
              <PrimaerKnopf
                type="submit"
                className="waste-confirm__button"
                aria-label={`${pickup.label} wieder reingeholt`}
              >
                <Icon name="home" size={18} /> Wieder reingeholt
              </PrimaerKnopf>
            </form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
