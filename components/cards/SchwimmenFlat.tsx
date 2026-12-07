"use client";

import { SUIT_GLYPH, cardLabel, isRed } from "@/lib/cards/deck";
import type { SchwimmenView } from "@/lib/cards/schwimmen";

/** Ruhige 2D-Fläche als Rückfallebene: derselbe Tisch, ohne 3D. */
export default function SchwimmenFlat({ view }: { view: SchwimmenView }) {
  return (
    <div className="cardtable-flat" aria-hidden>
      <div className="cardtable-flat__felt">
        <div className="cardtable-flat__center">
          <div className="cardtable-flat__stack">
            <span className="cardtable-flat__back" />
            <span className="cardtable-flat__count">{view.deckCount}</span>
          </div>
          {view.discardTop ? (
            <span className={isRed(view.discardTop) ? "cardtable-flat__card is-red" : "cardtable-flat__card"}>
              {SUIT_GLYPH[view.discardTop.suit]}
            </span>
          ) : (
            <span className="cardtable-flat__empty">Keine Ablage</span>
          )}
        </div>

        {view.seats.map((seat) => {
          const row = view.reveal?.find((entry) => entry.playerId === seat.id);
          return (
            <span
              key={seat.id}
              className={seat.active ? "cardtable-flat__seat is-active" : "cardtable-flat__seat"}
            >
              {seat.name}
              <em>
                {row ? ` ${row.score}` : ` ${seat.cards} Karten`} · {seat.strokes}/
                {5} Striche{seat.out ? " · raus" : ""}
              </em>
            </span>
          );
        })}

        {view.reveal ? (
          <div className="cardtable-flat__reveal">
            {view.reveal.map((row) => (
              <span key={row.playerId} className="cardtable-flat__row">
                <span className="cardtable-flat__row-name">{row.name}</span>
                {row.cards.map((card) => (
                  <span
                    key={card.id}
                    className={isRed(card) ? "cardtable-flat__card is-red" : "cardtable-flat__card"}
                    title={cardLabel(card)}
                  >
                    {SUIT_GLYPH[card.suit]}
                  </span>
                ))}
                <strong>{row.score}</strong>
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
