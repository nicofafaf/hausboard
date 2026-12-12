"use client";

import { useState } from "react";
import { TV_STAGES, TV_STAGE_LABEL, type TvStage } from "@/lib/tv/buehne";

/**
 * Der kleine Streifen „Am TV zeigen“ auf „Heute“: fünf Knöpfe, ein Tippen
 * schreibt den Zustand in die Datenbank, der TV liest ihn alle 250 ms.
 */
export default function TvStageButtons() {
  const [sent, setSent] = useState<TvStage | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (stage: TvStage) => {
    setBusy(true);
    try {
      const res = await fetch("/api/tv/buehne", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stage }),
      });
      if (res.ok) setSent(stage);
    } catch {
      // Kein Netz: der Knopf bleibt, wie er war.
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="start__tv" aria-label="Am TV zeigen">
      <span className="start__tvlabel">Am TV zeigen</span>
      <div className="start__tvrow">
        {TV_STAGES.map((stage) => (
          <button
            key={stage}
            type="button"
            className={`start__tvbtn${sent === stage ? " is-on" : ""}`}
            onClick={() => void send(stage)}
            disabled={busy}
          >
            {TV_STAGE_LABEL[stage]}
          </button>
        ))}
      </div>
    </section>
  );
}
