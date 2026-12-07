"use client";

import { SUIT_GLYPH, isRed } from "@/lib/cards/deck";
import type { TableView } from "@/lib/cards/table";

/** Ruhige 2D-Fläche: gleicher Tisch, ohne Flug und ohne Lichtkegel. */
export default function CardTableFlat({ view }: { view: TableView }) {
  return (
    <div className="cardtable-flat" aria-hidden>
      <div className="cardtable-flat__felt">
        <div className="cardtable-flat__center">
          <div className="cardtable-flat__stack">
            {Array.from({ length: Math.min(5, Math.max(1, Math.ceil(view.deckCount / 8))) }, (_, index) => (
              <span key={index} className="cardtable-flat__back" style={{ top: index * -3 }} />
            ))}
            <span className="cardtable-flat__count">{view.deckCount}</span>
          </div>

          <div className="cardtable-flat__open">
            {view.open.slice(-4).map((card) => (
              <span
                key={card.id}
                className={isRed(card) ? "cardtable-flat__card is-red" : "cardtable-flat__card"}
              >
                <span aria-hidden>{SUIT_GLYPH[card.suit]}</span>
              </span>
            ))}
            {view.open.length === 0 ? <span className="cardtable-flat__empty">Noch nichts offen</span> : null}
          </div>

          {view.discardTop ? (
            <div className="cardtable-flat__discard">
              <span className={isRed(view.discardTop) ? "cardtable-flat__card is-red" : "cardtable-flat__card"}>
                <span aria-hidden>{SUIT_GLYPH[view.discardTop.suit]}</span>
              </span>
              <span className="cardtable-flat__count">{view.discardCount}</span>
            </div>
          ) : null}
        </div>

        {view.seats.map((seat) => (
          <span
            key={seat.id}
            className={seat.active ? "cardtable-flat__seat is-active" : "cardtable-flat__seat"}
          >
            {seat.name}
            <em>{seat.handCount} Karten</em>
          </span>
        ))}
      </div>
    </div>
  );
}
