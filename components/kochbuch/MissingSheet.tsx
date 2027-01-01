"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { addMissingIngredientsAction, type MissingResult } from "@/lib/kochbuch/actions";
import { Icon, PrimaerKnopf, Symbolknopf } from "@/components/ui/hb";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";

/**
 * „Fehlt was“ antippen: genau die fehlenden Zutaten und ein Knopf, der sie in
 * einem Schritt auf die Einkaufsliste setzt.
 */
export default function MissingSheet({
  recipeId,
  name,
  missing,
  onClose,
}: {
  recipeId: string;
  name: string;
  missing: string[];
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState<MissingResult | null, FormData>(
    addMissingIngredientsAction,
    null,
  );
  const [mounted, setMounted] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  // W9 P3: Tabulator bleibt im Blatt.
  useFokusFalle(panelRef, mounted);

  useEffect(() => setMounted(true), []);

  // W8 P4: sichtbarer Startfokus im Blatt.
  useEffect(() => {
    if (!mounted) return;
    const panel = panelRef.current;
    if (!panel) return;
    const ziel =
      panel.querySelector<HTMLElement>("button:not([disabled]), a[href], input:not([disabled])") ?? panel;
    ziel.focus({ preventScroll: true });
  }, [mounted]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div className="kochsheet" role="presentation" onClick={onClose}>
      <div
        ref={panelRef}
        className="kochsheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="kochsheet-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="kochsheet__head">
          <div>
            <p className="kochsheet__kicker">Fehlt was</p>
            <h2 id="kochsheet-title" className="kochsheet__name">
              {name}
            </h2>
          </div>
          <Symbolknopf symbol="close" label="Schließen" onClick={onClose} className="kochsheet__close" />
        </header>

        <ul className="kochsheet__list">
          {missing.map((ingredient) => (
            <li key={ingredient}>{ingredient}</li>
          ))}
        </ul>

        <form action={action} className="kochsheet__form">
          <input type="hidden" name="recipeId" value={recipeId} />
          <PrimaerKnopf type="submit" disabled={pending}>
            <Icon name="list" size={18} />
            {pending ? "Wird eingetragen" : "Fehlende auf die Einkaufsliste"}
          </PrimaerKnopf>
        </form>

        {state ? (
          <p className={`kochsheet__msg${state.ok ? " is-ok" : " is-bad"}`} role="status">
            {state.message}
          </p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
