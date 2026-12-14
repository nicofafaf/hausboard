"use client";

import { useEffect, useRef, useState } from "react";
import { TV_STAGES, TV_STAGE_LABEL, type TvStage } from "@/lib/tv/buehne";
import { TV_KACHELN, TV_KACHEL_LABEL, type TvKachel } from "@/lib/tv/uebersicht";

/**
 * Die Fernseher-Steuerung. Am Handy steht der Streifen wie bisher im Fluss.
 * Auf dem Rechner bleibt nur ein kleiner Knopf im Kopf; er öffnet ein eigenes
 * Fenster mit denselben Zielen. Ein Tippen schreibt den Zustand in die
 * Datenbank, der TV liest ihn alle 250 ms.
 */
export default function TvStageButtons() {
  const [sent, setSent] = useState<TvStage | null>(null);
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement | null>(null);

  const open = () => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  };

  const close = () => {
    const el = dialog.current;
    if (el?.open) el.close();
  };

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    // Ein Klick auf den dunklen Rand schließt das Fenster; Escape tut es selbst.
    const onClick = (event: MouseEvent) => {
      if (event.target !== el) return;
      const r = el.getBoundingClientRect();
      const inside =
        event.clientX >= r.left &&
        event.clientX <= r.right &&
        event.clientY >= r.top &&
        event.clientY <= r.bottom;
      if (!inside) el.close();
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, []);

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

  const sendKachel = async (kachel: TvKachel | null) => {
    setBusy(true);
    try {
      await fetch("/api/tv/uebersicht", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kachel }),
      });
      await send("uebersicht");
    } catch {
      // Kein Netz: der Knopf bleibt, wie er war.
    } finally {
      setBusy(false);
    }
  };

  const stageRow = (className: string) => (
    <div className={className}>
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
  );

  const kachelRow = (className: string) => (
    <div className={className}>
      {TV_KACHELN.map((kachel) => (
        <button
          key={kachel}
          type="button"
          className="start__tvbtn"
          onClick={() => void sendKachel(kachel)}
          disabled={busy}
        >
          {TV_KACHEL_LABEL[kachel]}
        </button>
      ))}
      <button
        type="button"
        className="start__tvbtn"
        onClick={() => void sendKachel(null)}
        disabled={busy}
      >
        Ganze Übersicht
      </button>
    </div>
  );

  return (
    <>
      <button
        type="button"
        className="start__tvopen"
        onClick={open}
        aria-haspopup="dialog"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <rect x="2.5" y="4.5" width="19" height="12.5" rx="2.5" />
          <path d="M8 21h8M12 17v4" />
        </svg>
        <span>Am TV zeigen</span>
      </button>

      {/* Handy: der Streifen bleibt an seinem Platz. */}
      <section className="start__tv" aria-label="Am TV zeigen">
        <span className="start__tvlabel">Am TV zeigen</span>
        {stageRow("start__tvrow")}
        <span className="start__tvlabel">Kachel groß</span>
        {kachelRow("start__tvrow")}
      </section>

      <dialog ref={dialog} className="tvpanel" aria-labelledby="tvpanel-title">
        <div className="tvpanel__inner">
          <header className="tvpanel__head">
            <div>
              <h2 className="tvpanel__title" id="tvpanel-title">
                Fernseher steuern
              </h2>
              <p className="tvpanel__hint">Was der Fernseher jetzt zeigt.</p>
            </div>
            <button
              type="button"
              className="tvpanel__close"
              aria-label="Fenster schließen"
              onClick={close}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>

          <section className="tvpanel__group" aria-labelledby="tvpanel-bild">
            <h3 className="tvpanel__label" id="tvpanel-bild">
              Bildschirm
            </h3>
            {stageRow("tvpanel__grid")}
          </section>

          <section className="tvpanel__group" aria-labelledby="tvpanel-kachel">
            <h3 className="tvpanel__label" id="tvpanel-kachel">
              Große Kachel
            </h3>
            {kachelRow("tvpanel__grid tvpanel__grid--kachel")}
          </section>

          <p className="tvpanel__status" role="status">
            {sent ? `Am Fernseher: ${TV_STAGE_LABEL[sent]}.` : "Noch nicht gesendet."}
          </p>
        </div>
      </dialog>
    </>
  );
}
