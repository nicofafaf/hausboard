"use client";

import { useState } from "react";
import MomentOverlay from "./MomentOverlay";
import type { MomentData } from "@/lib/moments/moments";

/**
 * Sonntags-Momente: Auszahlung nach dem Wochenabschluss und das klare Ende
 * nach dem Budget. Schließt mit einem Weg weiter und räumt die URL auf.
 */
export default function SonntagOverlay({
  moment,
  sound = false,
  closeHref,
}: {
  moment: MomentData;
  sound?: boolean;
  closeHref: string;
}) {
  const [open, setOpen] = useState(true);

  const close = () => {
    setOpen(false);
    if (closeHref.startsWith("/sonntag")) {
      // Query aufräumen, damit der Moment beim Neuladen nicht wieder erscheint.
      window.history.replaceState(null, "", closeHref);
    } else {
      // Klares Ende: wirklich zur nächsten Seite wechseln.
      window.location.assign(closeHref);
    }
  };

  return (
    <MomentOverlay
      moment={moment}
      open={open}
      onClose={close}
      sound={sound}
      variant="auto"
    />
  );
}
