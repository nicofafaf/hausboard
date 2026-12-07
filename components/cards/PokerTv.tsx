"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SUIT_GLYPH, cardLabel, isRed } from "@/lib/cards/deck";
import { BIG_BLIND, SMALL_BLIND } from "@/lib/cards/poker";
import type { PokerView } from "@/lib/cards/poker";
import PokerStage from "./PokerStage";

/** Kurzer, tiefer Ton beim Aufdecken – einmal pro Runde. */
function playWinTone() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(128, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(82, ctx.currentTime + 0.8);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.2);
    window.setTimeout(() => void ctx.close(), 1600);
  } catch {
    // Ohne Ton geht es weiter.
  }
}

const PHASE_TITLE: Record<PokerView["phase"], string> = {
  geben: "Es wird gegeben",
  tauschen: "Tauschen",
  setzen: "Setzrunde",
  zeigen: "Aufdecken",
  showdown: "Showdown",
  abend: "Guter Abend",
};

export default function PokerTv({ code, initial }: { code: string; initial: PokerView }) {
  const [view, setView] = useState<PokerView>(initial);
  const toned = useRef<string | null>(null);

  useEffect(() => {
    let closed = false;
    const source = new EventSource(`/api/poker/${code}/events`);

    source.onmessage = (event) => {
      if (closed) return;
      try {
        const data = JSON.parse(event.data) as PokerView;
        if (data && data.seats) setView(data);
      } catch {
        // Heartbeat.
      }
    };

    const poll = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/poker/${code}/state`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as PokerView;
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

  useEffect(() => {
    if (!view.winners || view.winners.length === 0) return;
    const marker = `${view.round}:${view.winners.join(",")}`;
    if (toned.current === marker) return;
    toned.current = marker;
    playWinTone();
  }, [view.winners, view.round]);

  const active = view.seats.find((seat) => seat.active) ?? null;
  const title = active ? `${active.name} ist dran` : PHASE_TITLE[view.phase];
  const showdown = view.showdown ?? [];
  const winnerNames = view.winners
    ?.map((id) => view.seats.find((seat) => seat.id === id)?.name ?? "")
    .filter(Boolean)
    .join(" und ");

  const standings = useMemo(
    () => [...view.seats].sort((a, b) => b.stack - a.stack),
    [view.seats],
  );

  return (
    <main className="pokertv" data-testid="poker-tv">
      <header className="pokertv__head">
        <div>
          <p className="cardtv__eyebrow">
            Poker · Runde {view.round} · Blinds {SMALL_BLIND}/{BIG_BLIND}
          </p>
          <h1 className="cardtv__title">{title}</h1>
          <p className="pokertv__pot">
            Topf <strong>{view.pot}</strong> · Einsatz <strong>{view.currentBet}</strong>
          </p>
        </div>
        <p className="cardtv__code">
          Tisch <strong>{code}</strong>
          <span>Handy: /poker/{code}</span>
        </p>
      </header>

      <div className="pokertv__body">
        <div className="cardtv__stage pokertv__stage">
          {view.phase === "geben" ? (
            <div className="kulisse kulisse--spot">
              <p className="kulisse__text">Warten auf die Karten</p>
              <p className="kulisse__hint">Code {code} am Handy eingeben, dann wird gegeben.</p>
            </div>
          ) : (
            <PokerStage view={view} />
          )}
        </div>

        <aside className="pokerticker" aria-label="Was am Tisch passiert">
          <p className="pokerticker__title">Am Tisch</p>
          <ol className="pokerticker__list">
            {view.history
              .slice()
              .reverse()
              .map((entry) => (
                <li key={entry.id} className={entry.action === "win" ? "pokerticker__item is-win" : "pokerticker__item"}>
                  <span>{entry.text}</span>
                  {entry.amount > 0 && entry.action !== "draw" && entry.action !== "deal" ? (
                    <em>{entry.amount}</em>
                  ) : null}
                </li>
              ))}
          </ol>

          <p className="pokerticker__title">Chips</p>
          <table className="chips">
            <caption className="chips__caption">Stand des Abends</caption>
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Chips</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((seat) => (
                <tr key={seat.id} className={seat.sittingOut ? "chips__row is-out" : "chips__row"}>
                  <th scope="row">
                    {seat.name}
                    {seat.sittingOut ? " · aus" : ""}
                  </th>
                  <td>{seat.stack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </aside>
      </div>

      {showdown.length > 0 ? (
        <section className={winnerNames ? "poker-reveal is-done" : "poker-reveal"} aria-label="Aufgedeckte Hände">
          <p className="poker-reveal__banner">
            {winnerNames ? `${winnerNames} gewinnt` : "Karten werden gezeigt"}
          </p>
          <div className="poker-reveal__rows">
            {showdown.map((row, index) => (
              <article
                key={row.playerId}
                className={row.winner ? "poker-reveal__row is-winner" : "poker-reveal__row"}
                style={{ animationDelay: `${index * 260}ms` }}
              >
                <header className="poker-reveal__head">
                  <span className="poker-reveal__name">{row.name}</span>
                  <span className="poker-reveal__label">{row.label}</span>
                </header>
                <div className="poker-reveal__cards">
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
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <footer className="pokertv__foot">
        <ul className="cardtv__seats">
          {view.seats.map((seat) => (
            <li key={seat.id} className={seat.active ? "cardtv__seat is-active" : "cardtv__seat"}>
              <span className="cardtv__seat-name">
                {seat.name}
                {seat.dealer ? " · D" : ""}
                {seat.smallBlind ? " · SB" : ""}
                {seat.bigBlind ? " · BB" : ""}
              </span>
              <span className="cardtv__seat-count">
                {seat.stack} Chips · Einsatz {seat.bet}
                {seat.folded ? " · gepasst" : ""}
                {seat.sittingOut ? " · setzt aus" : ""}
              </span>
            </li>
          ))}
        </ul>
      </footer>
    </main>
  );
}
