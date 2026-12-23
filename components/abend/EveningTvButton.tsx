"use client";

import { Icon, SekundaerKnopf } from "@/components/ui/hb";

import { useState } from "react";

/** „Am TV zeigen“: setzt die Bühne aus Runde X auf Haushalt und schickt die Zählung mit. */
export default function EveningTvButton({
  counts,
}: {
  counts: { open: number; mustToday: number };
}) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const show = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/tv/buehne", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stage: "haushalt", counts }),
      });
      if (res.ok) setSent(true);
    } catch {
      // Kein Netz: der Knopf bleibt, wie er war.
    } finally {
      setBusy(false);
    }
  };

  return (
    <SekundaerKnopf type="button" className="abend__tv" onClick={() => void show()} disabled={busy}>
      <Icon name="tv" size={18} /> {sent ? "Steht am TV" : "Am TV zeigen"}
    </SekundaerKnopf>
  );
}
