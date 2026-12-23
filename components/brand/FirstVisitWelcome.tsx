"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BrandLockup } from "./BrandMark";

export const WELCOME_KEY = "hausboard.welcome.seen.v1";

/**
 * Begrüßung beim ersten Öffnen: ein ruhiger Moment, ein Satz, ein Weg weiter.
 * Erscheint nur auf `/` ohne Zustandsprobe und danach nie wieder von allein.
 */
export default function FirstVisitWelcome() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (pathname !== "/" || pathname.startsWith("/tv")) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has("zustand")) return;
    let seen = false;
    try {
      seen = window.localStorage.getItem(WELCOME_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) return;
    setOpen(true);
    document.documentElement.dataset.welcome = "open";
    return () => {
      delete document.documentElement.dataset.welcome;
    };
  }, [pathname]);

  const dismiss = () => {
    try {
      window.localStorage.setItem(WELCOME_KEY, "1");
    } catch {
      // Ohne Speicher bleibt die Begrüßung lokal geschlossen.
    }
    delete document.documentElement.dataset.welcome;
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      className="firstvisit"
      role="dialog"
      aria-modal="true"
      aria-labelledby="firstvisit-title"
      data-firstvisit="open"
    >
      <span className="firstvisit__halo" aria-hidden="true" />
      <div className="firstvisit__inner">
        <BrandLockup markSize={44} />
        <h1 className="firstvisit__title" id="firstvisit-title">
          Willkommen zu Hause.
        </h1>
        <p className="firstvisit__text">
          Ab jetzt findest du hier, was heute ansteht, wer dran ist und was die Woche gebracht hat.
        </p>
        <button type="button" className="firstvisit__action" onClick={dismiss} autoFocus>
          Los geht’s
        </button>
      </div>
    </div>
  );
}
