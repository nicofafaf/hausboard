"use client";

import { useRef, type ReactNode } from "react";

/**
 * Speichert beim Ändern eines Schalters sofort; Textfelder beim Verlassen.
 * Kein Speichern-Knopf, kein zusätzlicher Zustand.
 */
export default function AutoSaveForm({
  action,
  className,
  children,
  label,
}: {
  action: (formData: FormData) => void | Promise<void>;
  className?: string;
  children: ReactNode;
  label?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);

  const submit = () => {
    ref.current?.requestSubmit();
  };

  return (
    <form
      ref={ref}
      action={action}
      className={className}
      aria-label={label}
      onChange={(event) => {
        const target = event.target;
        if (target instanceof HTMLSelectElement) {
          submit();
          return;
        }
        if (
          target instanceof HTMLInputElement &&
          ["checkbox", "radio", "range", "date", "time", "color"].includes(target.type)
        ) {
          submit();
        }
      }}
      onBlur={(event) => {
        const target = event.target;
        if (
          target instanceof HTMLInputElement &&
          ["text", "number"].includes(target.type) &&
          target.dataset.autosave !== "off"
        ) {
          submit();
        }
      }}
    >
      {children}
    </form>
  );
}
