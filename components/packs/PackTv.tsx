"use client";

import { useEffect, useState } from "react";
import type { PackSessionState } from "@/lib/packs/session";

/** Der TV zeigt dasselbe Pack; der Riss kommt live vom Handy. */
export default function PackTv({ code }: { code: string }) {
  const [state, setState] = useState<PackSessionState | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let alive = true;

    const apply = (payload: PackSessionState) => {
      if (!alive) return;
      setState(payload);
      setGone(false);
    };

    try {
      source = new EventSource(`/api/packs/session/${code}?stream=1`);
      source.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as PackSessionState & { type?: string };
          if (payload.type === "ping") return;
          apply(payload);
        } catch {
          // Ein kaputter Rahmen darf den nächsten nicht blockieren.
        }
      };
      source.onerror = () => {
        source?.close();
        source = null;
      };
    } catch {
      source = null;
    }

    timer = setInterval(() => {
      if (source) return;
      fetch(`/api/packs/session/${code}`, { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((payload) => {
          if (!payload) {
            if (alive && !state) setGone(true);
            return;
          }
          apply(payload as PackSessionState);
        })
        .catch(() => undefined);
    }, 600);

    return () => {
      alive = false;
      source?.close();
      if (timer) clearInterval(timer);
    };
  }, [code]);

  if (!state) {
    return (
      <main className="packtv">
        <p className="packtv__wait">{gone ? "Dieser TV-Code ist nicht mehr offen." : "Warte auf das Handy …"}</p>
      </main>
    );
  }

  const progress = state.progress ?? 0;
  const percent = Math.round(progress * 100);
  const cards = state.cards ?? [];
  const notches = state.notches ?? 0;
  // Wie am Handy: die Lasche bleibt mit ihrer Unterkante an der Risslinie.
  const flapShift = Math.max(0, progress * 100 - 34) * (100 / 30);

  return (
    <main className="packtv" data-tier={state.tier} data-phase={state.phase}>
      <header className="packtv__head">
        <p className="packtv__kicker">Rezept-Kisten</p>
        <h1 className="packtv__title">
          {state.phase === "offen" ? "Das Pack ist offen" : "Ziehen am Handy"}
        </h1>
      </header>

      <section className="packtv__stage" aria-label="Pack am TV">
        <div className={`packtv__pack packtv__pack--${state.tier}`} style={{ "--p": state.progress } as React.CSSProperties}>
          <span className="packtv__brand">HausBoard Küche</span>
          <span className="packtv__serial">{state.serial}</span>
          <strong className="packtv__name">{state.tier} Pack</strong>
          <span className="packtv__line">Sieben Karten · kein Einsatz</span>
          <div className="packtv__flap" style={{ transform: `translateY(${flapShift}%)` }} aria-hidden />
          <div className="packtv__rip" aria-hidden>
            <span style={{ height: `${percent}%` }} />
          </div>
          <p className="packtv__percent" aria-live="polite">
            {percent} Prozent
          </p>
          <div className="packtv__notches" aria-hidden>
            {Array.from({ length: 7 }, (_, notch) => (
              <i key={notch} className={notch < notches ? "is-open" : ""} />
            ))}
          </div>
        </div>
      </section>

      {cards.length > 0 ? (
        <section className="packtv__cards" aria-label="Gezogene Karten">
          {cards.map((card, index) => (
            <article key={`${card.recipeId}-${index}`} className="packtv__card">
              <span className="packtv__tier">{card.tier}</span>
              <strong>{card.name}</strong>
              <span>{card.isNew ? "Neu" : "Duplikat"}</span>
            </article>
          ))}
        </section>
      ) : null}
    </main>
  );
}
