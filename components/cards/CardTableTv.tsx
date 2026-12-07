"use client";

import { useEffect, useState } from "react";
import { SUIT_GLYPH, cardLabel, isRed } from "@/lib/cards/deck";
import type { TableView } from "@/lib/cards/table";
import CardTableStage from "./CardTableStage";

/**
 * Der Fernseher ist der Tisch: hier stehen nur öffentliche Dinge – Stapel,
 * offene Karten, wer dran ist. Handinhalte kommen in dieser Ansicht nie an.
 */
export default function CardTableTv({ code, initial }: { code: string; initial: TableView }) {
  const [view, setView] = useState<TableView>(initial);

  useEffect(() => {
    let closed = false;
    const source = new EventSource(`/api/karten/${code}/events`);

    source.onmessage = (event) => {
      if (closed) return;
      try {
        const data = JSON.parse(event.data) as TableView;
        if (data && data.seats) setView(data);
      } catch {
        // Heartbeat.
      }
    };

    const poll = window.setInterval(async () => {
      try {
        const response = await fetch(`/api/karten/${code}/state?view=tv`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as TableView;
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

  const active = view.seats.find((seat) => seat.active) ?? null;

  return (
    <main className="cardtv">
      <header className="cardtv__head">
        <div>
          <p className="cardtv__eyebrow">Kartentisch</p>
          <h1 className="cardtv__title">
            {view.dealt ? (active ? `${active.name} ist am Zug` : "Tisch bereit") : "Es wird gegeben"}
          </h1>
        </div>
        <p className="cardtv__code">
          Tisch <strong>{code}</strong>
          <span>Handy: /karten/{code}</span>
        </p>
      </header>

      <div className="cardtv__stage">
        <CardTableStage view={view} />
      </div>

      <footer className="cardtv__foot">
        <ul className="cardtv__seats">
          {view.seats.map((seat) => (
            <li key={seat.id} className={seat.active ? "cardtv__seat is-active" : "cardtv__seat"}>
              <span className="cardtv__seat-name">{seat.name}</span>
              <span className="cardtv__seat-count">
                {seat.handCount} {seat.handCount === 1 ? "Karte" : "Karten"}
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

      <ul className="cardtv__open" aria-label="Offene Karten">
        {view.open.slice(-4).map((card) => (
          <li key={card.id} className={isRed(card) ? "cardtv__open-card is-red" : "cardtv__open-card"}>
            <span aria-hidden className="cardtv__open-glyph">
              {SUIT_GLYPH[card.suit]}
            </span>
            {cardLabel(card)}
          </li>
        ))}
      </ul>
    </main>
  );
}
