"use client";

import { useId, type ReactNode } from "react";
import { Symbolknopf } from "./Symbolknopf";

/** Dialog: ruhige Rückfrage oder Bestätigung, inline oder als Overlay. */
export function Dialog({
  title,
  children,
  actions,
  open = true,
  onClose,
  overlay = false,
  className,
}: {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  open?: boolean;
  onClose?: () => void;
  overlay?: boolean;
  className?: string;
}) {
  const titleId = useId();
  if (!open) return null;

  const card = (
    <section
      className={["hb-dialog", className].filter(Boolean).join(" ")}
      role="dialog"
      aria-modal={overlay ? "true" : undefined}
      aria-labelledby={titleId}
    >
      <header className="hb-dialog__head">
        <h2 className="hb-dialog__title" id={titleId}>
          {title}
        </h2>
        {onClose ? <Symbolknopf symbol="close" label="Schließen" onClick={onClose} /> : null}
      </header>
      {children ? <div className="hb-dialog__body">{children}</div> : null}
      {actions ? <footer className="hb-dialog__actions">{actions}</footer> : null}
    </section>
  );

  if (overlay) {
    return <div className="hb-dialog__backdrop">{card}</div>;
  }
  return card;
}
