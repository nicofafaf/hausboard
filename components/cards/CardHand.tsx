"use client";

import { useEffect, useRef, useState } from "react";
import { SUIT_GLYPH, cardLabel, isRed } from "@/lib/cards/deck";
import type { HandView } from "@/lib/cards/table";
import {
  clearOpenAction,
  drawCardAction,
  playCardAction,
  revealCardAction,
} from "@/lib/cards/actions";

function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Kein Vibrationsmotor – kein Grund zur Aufregung.
  }
}

/**
 * Die Hand am Handy: nur die eigenen Karten, groß genug für den Daumen.
 * Nachgeladen wird ausschließlich die eigene Sicht der Sitzung.
 */
export default function CardHand({ code, initial }: { code: string; initial: HandView }) {
  const [hand, setHand] = useState<HandView>(initial);
  const count = useRef(initial.cards.length);

  useEffect(() => {
    let closed = false;

    const load = async () => {
      try {
        const response = await fetch(`/api/karten/${code}/state?view=hand`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as HandView;
        if (closed || !data?.cards) return;
        setHand(data);
        if (data.cards.length > count.current) buzz(14);
        count.current = data.cards.length;
      } catch {
        // Netz weg – der nächste Takt versucht es wieder.
      }
    };

    const poll = window.setInterval(load, 3000);
    void load();
    return () => {
      closed = true;
      window.clearInterval(poll);
    };
  }, [code]);

  return (
    <section className="hand" aria-label="Deine Karten">
      <header className="hand__head">
        <div>
          <p className="hand__eyebrow">Kartentisch {code}</p>
          <h1 className="hand__title">{hand.name}</h1>
        </div>
        <p className={hand.myTurn ? "hand__turn is-active" : "hand__turn"}>
          {hand.dealt ? (hand.myTurn ? "Du bist dran" : "Warte auf die anderen") : "Noch nicht gegeben"}
        </p>
      </header>

      {hand.dealt ? (
        <ul className="hand__cards">
          {hand.cards.map((card) => (
            <li key={card.id}>
              <form action={playCardAction}>
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="card" value={card.id} />
                <button
                  type="submit"
                  className={isRed(card) ? "hand__card is-red" : "hand__card"}
                  aria-label={`${cardLabel(card)} ausspielen`}
                  disabled={!hand.myTurn}
                  onClick={() => buzz(10)}
                >
                  <span className="hand__card-rank" aria-hidden>
                    {card.rank === "ass"
                      ? "A"
                      : card.rank === "koenig"
                        ? "K"
                        : card.rank === "dame"
                          ? "D"
                          : card.rank === "bube"
                            ? "B"
                            : card.rank === "zehn"
                              ? "10"
                              : card.rank === "neun"
                                ? "9"
                                : card.rank === "acht"
                                  ? "8"
                                  : card.rank === "sieben"
                                    ? "7"
                                    : card.rank === "sechs"
                                      ? "6"
                                      : card.rank === "fuenf"
                                        ? "5"
                                        : card.rank === "vier"
                                          ? "4"
                                          : card.rank === "drei"
                                            ? "3"
                                            : "2"}
                  </span>
                  <span className="hand__card-glyph" aria-hidden>
                    {SUIT_GLYPH[card.suit]}
                  </span>
                  <span className="hand__card-name">{cardLabel(card)}</span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hand__empty">Sobald gegeben ist, liegen deine Karten hier.</p>
      )}

      <div className="hand__actions">
        <form action={drawCardAction}>
          <input type="hidden" name="code" value={code} />
          <button
            type="submit"
            className="btn"
            disabled={!hand.dealt || !hand.myTurn || hand.deckCount === 0}
            onClick={() => buzz(18)}
          >
            Karte ziehen
          </button>
        </form>
        <form action={revealCardAction}>
          <input type="hidden" name="code" value={code} />
          <button
            type="submit"
            className="btn btn--quiet"
            disabled={!hand.dealt || !hand.myTurn || hand.deckCount === 0}
            onClick={() => buzz(18)}
          >
            Aufdecken
          </button>
        </form>
        <form action={clearOpenAction}>
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="btn btn--quiet" disabled={!hand.dealt || !hand.myTurn}>
            Abräumen
          </button>
        </form>
      </div>

      <p className="hand__hint">
        Nur du siehst diese Karten. Am TV stehen ausschließlich Stapel, offene Karten und wer dran ist.
      </p>
    </section>
  );
}
