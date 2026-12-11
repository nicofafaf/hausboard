"use client";

import { useState } from "react";
import { RESET_CONFIRM_WORD, type ResetScopeDefinition } from "@/lib/reset/scopes";

/** Eine Karte, ein Bereich. Der Knopf wird erst nach dem Wort aktiv. */
export default function ResetCard({
  scope,
  counts,
  action,
}: {
  scope: ResetScopeDefinition;
  counts: string;
  action: (formData: FormData) => void | Promise<void>;
}) {
  const [word, setWord] = useState("");
  const ready = word.trim() === RESET_CONFIRM_WORD;

  return (
    <section className="panel resetcard" aria-labelledby={`reset-${scope.id}`}>
      <h2 className="panel__title" id={`reset-${scope.id}`}>
        {scope.title}
      </h2>
      <p className="resetcard__deletes">{scope.deletes}</p>
      <p className="resetcard__counts">{counts}</p>

      <form action={action} className="resetcard__form">
        <input type="hidden" name="scope" value={scope.id} />
        <label className="resetcard__field">
          <span>
            Bestätigen mit <strong>{RESET_CONFIRM_WORD}</strong>
          </span>
          <input
            type="text"
            name="confirm"
            value={word}
            onChange={(event) => setWord(event.target.value)}
            placeholder={RESET_CONFIRM_WORD}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            required
          />
        </label>
        <button type="submit" className="btn resetcard__button" disabled={!ready}>
          {scope.button}
        </button>
      </form>
    </section>
  );
}
