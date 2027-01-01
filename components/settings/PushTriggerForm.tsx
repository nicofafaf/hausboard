import { savePushTriggersAction } from "@/lib/push/actions";
import type { PushPrefs } from "@/lib/push/prefs";
import { SekundaerKnopf } from "@/components/ui/hb";
import { TRIGGER_DEFS } from "@/lib/push/triggers";

/** Fünf Schalter plus „Erinnerung 18 Uhr": welcher Auslöser dich benachrichtigen darf. */
export default function PushTriggerForm({ prefs }: { prefs: PushPrefs }) {
  return (
    <form action={savePushTriggersAction} className="pushprefs pushtriggers">
      <p className="push__sub">Was soll dich benachrichtigen?</p>
      <div className="pushprefs__kinds">
        {TRIGGER_DEFS.map((entry) => (
          <label key={entry.key} className="pushprefs__row">
            <input
              type="checkbox"
              name={entry.field}
              defaultChecked={prefs[entry.field]}
            />
            <span>{entry.label}</span>
          </label>
        ))}
        <label className="pushprefs__row" data-push-erinnerung18>
          <input
            type="checkbox"
            name="erinnerung18"
            defaultChecked={prefs.erinnerung18 !== false}
          />
          <span>Erinnerung 18 Uhr</span>
        </label>
      </div>
      <SekundaerKnopf type="submit">Auswahl speichern</SekundaerKnopf>
    </form>
  );
}
