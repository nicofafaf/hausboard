"use client";

import { useActionState, useEffect } from "react";
import { setSonntagBudgetAction, type SonntagBudgetResult } from "@/lib/deintag/actions";
import { Fehler, Icon, PrimaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/**
 * Budget-Formular des Sonntagsrituals. Speichert über die Server-Action und
 * führt danach sicher zum klaren Ende (Schritt 4 mit Abschluss-Moment).
 */
export default function SonntagBudgetForm({ defaultValue }: { defaultValue: string }) {
  const s = sFuer(useSprache());
  const [state, action, pending] = useActionState<SonntagBudgetResult | null, FormData>(
    setSonntagBudgetAction,
    null,
  );

  useEffect(() => {
    if (state?.ok) window.location.assign("/woche");
  }, [state]);

  return (
    <>
      {state && !state.ok ? (
        <Fehler title={state.error ?? s("Das Budget wurde nicht gespeichert.")} />
      ) : null}
      <form action={action} className="snt__form">
        <label className="snt__field">
          <span>{s("Wochenbudget in Euro")}</span>
          <input
            className="snt__input"
            name="budget"
            inputMode="decimal"
            autoComplete="off"
            placeholder="150"
            defaultValue={defaultValue}
            required
          />
        </label>
        <PrimaerKnopf type="submit" className="snt__primary--wide" disabled={pending}>
          <Icon name="check" size={18} /> {pending ? s("Wird gespeichert") : s("Budget speichern")}
        </PrimaerKnopf>
      </form>
    </>
  );
}
