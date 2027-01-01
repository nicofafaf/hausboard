"use client";

import { useActionState, useEffect } from "react";
import {
  finishWeekAction,
  type SonntagAbschlussResult,
} from "@/lib/deintag/actions";
import { Fehler, Icon, PrimaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/**
 * Schritt (a) des Sonntagsrituals: schließt die Woche ab und führt danach
 * sicher zum Rückblick mit dem Auszahlungs-Moment. Kein Verlass auf einen
 * Redirect der Server-Action.
 */
export default function SonntagAbschlussForm() {
  const s = sFuer(useSprache());
  const [state, action, pending] = useActionState<SonntagAbschlussResult | null, FormData>(
    finishWeekAction,
    null,
  );

  useEffect(() => {
    if (state?.ok && state.href) window.location.assign(state.href);
  }, [state]);

  return (
    <>
      {state && !state.ok ? (
        <Fehler title={state.error ?? s("Die Woche wurde nicht abgeschlossen.")} />
      ) : null}
      <form action={action} className="snt__form">
        <PrimaerKnopf type="submit" className="snt__primary--wide" disabled={pending}>
          <Icon name="check" size={18} />{" "}
          {pending ? s("Wird abgeschlossen") : s("Woche abschließen")}
        </PrimaerKnopf>
      </form>
    </>
  );
}
