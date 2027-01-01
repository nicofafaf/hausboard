import { cookies } from "next/headers";
import { savePushTriggersAction } from "@/lib/push/actions";
import type { PushPrefs } from "@/lib/push/prefs";
import { SekundaerKnopf } from "@/components/ui/hb";
import { TRIGGER_DEFS } from "@/lib/push/triggers";
import { leseSprache, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";

/** Fünf Schalter plus „Erinnerung 18 Uhr": welcher Auslöser dich benachrichtigen darf. */
export default async function PushTriggerForm({ prefs }: { prefs: PushPrefs }) {
  // W7 P2: Sprache aus dem eigenen Cookie; Vorgabe Deutsch.
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  return (
    <form action={savePushTriggersAction} className="pushprefs pushtriggers">
      <p className="push__sub">{t(sprache, "push.frage")}</p>
      <div className="pushprefs__kinds">
        {TRIGGER_DEFS.map((entry) => (
          <label key={entry.key} className="pushprefs__row">
            <input
              type="checkbox"
              name={entry.field}
              defaultChecked={prefs[entry.field]}
            />
            <span>{t(sprache, `push.trigger.${entry.key}`) === `push.trigger.${entry.key}` ? entry.label : t(sprache, `push.trigger.${entry.key}`)}</span>
          </label>
        ))}
        <label className="pushprefs__row" data-push-erinnerung18>
          <input
            type="checkbox"
            name="erinnerung18"
            defaultChecked={prefs.erinnerung18 !== false}
          />
          <span>{t(sprache, "push.erinnerung18")}</span>
        </label>
      </div>
      <SekundaerKnopf type="submit">{t(sprache, "push.speichern")}</SekundaerKnopf>
    </form>
  );
}
