"use client";

import { useEffect, useRef, useState } from "react";
import { SUIT_GLYPH, cardLabel, isRed } from "@/lib/cards/deck";
import { MAX_STROKES } from "@/lib/cards/schwimmen";
import type { SchwimmenView } from "@/lib/cards/schwimmen";
import SchwimmenStage from "./SchwimmenStage";

/** Ein einzelner Ton beim Klopfen – keine Musik, kein Konfetti. */
function playKnockTone() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 196;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
    window.setTimeout(() => void ctx.close(), 900);
  } catch {
    // Ohne Ton geht es auch weiter.
  }
}

function StrokeDots({ strokes }: { strokes: number }) {
  return (
    <span className="sticke" aria-label={`${strokes} von ${MAX_STROKES} Strichen`}>
      {Array.from({ length: MAX_STROKES }, (_, index) => (
        <span key={index} className={index < strokes ? "sticke__dot is-set" : "sticke__dot"} aria-hidden />
      ))}
    </span>
  );
}

/**
 * Der Fernseher zeigt den Tisch, das Klopfen und die Auflösung. Handkarten
 * kommen erst beim Decken an – vorher steht hier nur, wer wie viele hat.
 */
export default function SchwimmenTv({ code, initial }: { code: string; initial: SchwimmenView }) {
  const [view, setView] = useState<SchwimmenView>(initial);
  const [drama, setDrama] = useState(false);
  const [revealReady, setRevealReady] = useState(false);
  const toned = useRef<string | null>(null);

  useEffect(() => {
    let closed = false;
    const source = new EventSource(`/api/karten/${code}/events`);

    source.onmessage = (event) => {
      if (closed) return;
      try {
        const data = JSON.parse(event.data) as SchwimmenView;
        if (data && data.seats) setView(data);
      } catch {
        // Heartbeat.
      }
    };

    const poll = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/karten/${code}/state?view=tv`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as SchwimmenView;
        if (!closed && data?.seats) setView(data);
      } catch {
        // Netz weg – SSE versucht es weiter.
      }
    }, 4000);

    return () => {
      closed = true;
      source.close();
      window.clearInterval(poll);
    };
  }, [code]);

  // Klopf-Moment: Tisch dunkler, ein Ton, drei Sekunden Stille.
  useEffect(() => {
    if (view.phase !== "klopfen" || !view.knockerId) return;
    const marker = `${view.round}:${view.knockerId}`;
    if (toned.current === marker) return;
    toned.current = marker;
    setDrama(true);
    playKnockTone();
    const timer = window.setTimeout(() => setDrama(false), 3400);
    return () => window.clearTimeout(timer);
  }, [view.phase, view.knockerId, view.round]);

  // Beim Decken liegen die Karten erst nach drei Sekunden Stille offen.
  useEffect(() => {
    if (view.phase !== "aufdecken" && view.phase !== "runde") {
      setRevealReady(false);
      return;
    }
    setRevealReady(false);
    const timer = window.setTimeout(() => setRevealReady(true), 3000);
    return () => window.clearTimeout(timer);
  }, [view.phase, view.round]);

  const knocker = view.seats.find((seat) => seat.id === view.knockerId) ?? null;
  const active = view.seats.find((seat) => seat.active) ?? null;
  const cover = view.phase === "aufdecken" || view.phase === "runde";
  const showReveal = cover && view.reveal !== null && revealReady;
  const dim = drama || (cover && !revealReady);

  const title = drama && knocker
    ? `${knocker.name} klopft`
    : showReveal
      ? "Aufgedeckt"
      : view.phase === "geben"
        ? "Es wird gegeben"
        : active
          ? `${active.name} ist am Zug`
          : "Tisch bereit";

  return (
    <main className={dim ? "cardtv is-dim" : "cardtv"} data-testid="schwimmen-tv">
      <header className="cardtv__head">
        <div>
          <p className="cardtv__eyebrow">Schwimmen · Runde {view.round}</p>
          <h1 className="cardtv__title">{title}</h1>
        </div>
        <p className="cardtv__code">
          Tisch <strong>{code}</strong>
          <span>Handy: /karten/{code}</span>
        </p>
      </header>

      <div className="cardtv__stage">
        <SchwimmenStage view={view} dim={dim} />
        {dim ? <div className="schwimmen-scrim" aria-hidden /> : null}
        {drama && knocker ? (
          <div className="schwimmen-drama" role="status">
            <p className="schwimmen-drama__name">{knocker.name}</p>
            <p className="schwimmen-drama__word">klopft</p>
          </div>
        ) : null}
      </div>

      {showReveal ? (
        <section className="schwimmen-reveal" aria-label="Aufgedeckte Karten">
          {view.reveal?.map((row) => {
            const seat = view.seats.find((entry) => entry.id === row.playerId);
            const loser = view.result?.loserIds.includes(row.playerId) ?? false;
            return (
              <article key={row.playerId} className={loser ? "schwimmen-reveal__row is-loser" : "schwimmen-reveal__row"}>
                <header className="schwimmen-reveal__head">
                  <span className="schwimmen-reveal__name">{row.name}</span>
                  <span className="schwimmen-reveal__score">{row.score.toString().replace(".", ",")}</span>
                </header>
                <div className="schwimmen-reveal__cards">
                  {row.cards.map((card) => (
                    <span
                      key={card.id}
                      className={isRed(card) ? "schwimmen-card is-red" : "schwimmen-card"}
                      aria-label={cardLabel(card)}
                    >
                      <span aria-hidden className="schwimmen-card__glyph">
                        {SUIT_GLYPH[card.suit]}
                      </span>
                      <span className="schwimmen-card__name">{cardLabel(card)}</span>
                    </span>
                  ))}
                </div>
                <footer className="schwimmen-reveal__foot">
                  <StrokeDots strokes={seat?.strokes ?? 0} />
                  {loser ? <span className="schwimmen-reveal__stroke">Strich</span> : null}
                  {seat?.out ? <span className="schwimmen-reveal__out">raus</span> : null}
                </footer>
              </article>
            );
          })}
        </section>
      ) : null}

      <footer className="cardtv__foot">
        <ul className="cardtv__seats">
          {view.seats.map((seat) => (
            <li key={seat.id} className={seat.active ? "cardtv__seat is-active" : "cardtv__seat"}>
              <span className="cardtv__seat-name">
                {seat.name}
                {seat.out ? " · raus" : ""}
              </span>
              <span className="cardtv__seat-count">
                {cover ? "offen" : `${seat.cards} Karten`} · <StrokeDots strokes={seat.strokes} />
              </span>
            </li>
          ))}
        </ul>

        <div className="cardtv__piles">
          <p className="cardtv__pile">
            <span>Stapel</span>
            <strong>{view.deckCount}</strong>
          </p>
          <p className="cardtv__pile">
            <span>Ablage</span>
            <strong>{view.discardTop ? cardLabel(view.discardTop) : "–"}</strong>
          </p>
          <p className="cardtv__pile">
            <span>Im Spiel</span>
            <strong>{view.total} Karten</strong>
          </p>
        </div>
      </footer>
    </main>
  );
}
