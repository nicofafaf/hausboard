import { savePushPrefsAction } from "@/lib/push/actions";
import { SekundaerKnopf } from "@/components/ui/hb";
import { PUSH_KINDS, formatMinute, type PushPrefs } from "@/lib/push/prefs";

/** Vier Schalter, eine Uhrzeit, ein Speichern. Keine Erklärtexte. */
export default function PushPrefsForm({ prefs }: { prefs: PushPrefs }) {
  return (
    <form action={savePushPrefsAction} className="pushprefs">
      <label className="pushprefs__time">
        <span>Uhrzeit</span>
        <input type="time" name="time" defaultValue={formatMinute(prefs.minute)} required />
      </label>

      <div className="pushprefs__kinds">
        {PUSH_KINDS.map((entry) => (
          <label key={entry.key} className="pushprefs__row">
            <input type="checkbox" name={entry.field} defaultChecked={prefs[entry.field]} />
            <span>{entry.label}</span>
          </label>
        ))}
      </div>

      <SekundaerKnopf type="submit">Speichern</SekundaerKnopf>
    </form>
  );
}
