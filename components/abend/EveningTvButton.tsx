"use client";

import { useState } from "react";

/** „Am TV zeigen“: setzt die Bühne aus Runde X auf Haushalt. */
export default function EveningTvButton() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const show = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/tv/buehne", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stage: "haushalt" }),
      });
      if (res.ok) setSent(true);
    } catch {
      // Kein Netz: der Knopf bleibt, wie er war.
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className="btn abend__tv" onClick={() => void show()} disabled={busy}>
      {sent ? "Steht am TV" : "Am TV zeigen"}
    </button>
  );
}
