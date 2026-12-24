"use client";

import { useActionState } from "react";
import { changePersonCodeAction } from "@/lib/settings/codeChangeAction";
import type { CodeChangeState } from "@/lib/settings/codeChange";
import { Erfolg, Fehler, PrimaerKnopf } from "@/components/ui/hb";
import "./codechange.css";

/**
 * Eigener Code: alter Code (nicht als Admin), neuer Code zweimal. Der Code
 * wird nie angezeigt, nur bestätigt. Ohne JavaScript sendet das Formular
 * trotzdem ab (Server Action).
 */
export default function CodeChangeForm({
  personId,
  personName,
  requireOld,
}: {
  personId: string;
  personName: string;
  requireOld: boolean;
}) {
  const [state, formAction, pending] = useActionState<CodeChangeState, FormData>(
    changePersonCodeAction,
    null,
  );

  return (
    <form action={formAction} className="codechange">
      <input type="hidden" name="personId" value={personId} />

      {requireOld ? (
        <label className="codechange__field">
          <span>Alter Code</span>
          <input
            className="codechange__input"
            type="text"
            name="oldCode"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            autoComplete="current-password"
            required
          />
        </label>
      ) : null}

      <label className="codechange__field">
        <span>Neuer Code</span>
        <input
          className="codechange__input"
          type="text"
          name="newCode"
          inputMode="numeric"
          pattern="[0-9]*"
          minLength={4}
          maxLength={6}
          autoComplete="new-password"
          required
        />
      </label>

      <label className="codechange__field">
        <span>Neuer Code wiederholen</span>
        <input
          className="codechange__input"
          type="text"
          name="repeat"
          inputMode="numeric"
          pattern="[0-9]*"
          minLength={4}
          maxLength={6}
          autoComplete="new-password"
          required
        />
      </label>

      <PrimaerKnopf type="submit" disabled={pending}>
        {pending ? "Wird gespeichert" : "Code speichern"}
      </PrimaerKnopf>

      {state?.ok ? (
        <Erfolg title={`Neuer Code für ${personName} gilt sofort.`} />
      ) : null}
      {state && !state.ok ? (
        <Fehler title="Code nicht geändert." text={state.error} />
      ) : null}
    </form>
  );
}
