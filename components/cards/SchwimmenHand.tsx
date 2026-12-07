"use client";

import { useEffect, useRef, useState } from "react";
import { SUIT_GLYPH, cardLabel, isRed } from "@/lib/cards/deck";
import { MAX_STROKES, scoreOf } from "@/lib/cards/schwimmen";
import type { SchwimmenHandView } from "@/lib/cards/schwimmen";
import {
  discardAction,
  drawCardAction,
  knockAction,
  takeDiscardAction,
} from "@/lib/cards/schwimmenActions";

function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Kein Vibrationsmotor – kein Grund zur Aufregung.
  }
}

const RANK_SHORT: Record<string, string> = {
  ass: "A",
  koenig: "K",
  dame: "D",
  bube: "B",
  zehn: "10",
  neun: "9",
  acht: "8",
  sieben: "7",
  sechs: "6",
  fuenf: "5",
  vier: "4",
  drei: "3",
  zwei: "2",
};

/** Die eigene Hand: tippen zum Tauschen oder Ablegen, klopfen als großer Knopf. */
export default function SchwimmenHand({ code, initial }: { code: string; initial: SchwimmenHandView }) {
  const [hand, setHand] = useState<SchwimmenHandView>(initial);
  const previous = useRef(initial.cards.length);

  useEffect(() => {
    let closed = false;

    const load = async () => {
      try {
        const response = await fetch(`/api/karten/${code}/state?view=hand`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as SchwimmenHandView;
        if (closed || !data?.cards) return;
        setHand(data);
        if (data.cards.length > previous.current) buzz(14);
        previous.current = data.cards.length;
      } catch {
        // Netz weg – der nächste Takt versucht es wieder.
      }
    };

    const poll = window.setInterval(load, 2500);
    void load();
    return () => {
      closed = true;
      window.clearInterval(poll);
    };
  }, [code]);

  const choosing = hand.phase === "ziehen" && hand.drawn !== null;
  const canPlay = hand.myTurn && (hand.phase === "spiel" || hand.phase === "klopfen");
  const active = hand.cards.slice(0, 3);
  const score = choosing
    ? null
    : scoreOf(hand.cards.length === 3 ? hand.cards : hand.cards.slice(0, 3));

  const knockerName = hand.knockerName;
  const announcement = !hand.myTurn
    ? "Warte auf die anderen."
    : choosing
      ? "Tippe die Karte an, die du ablegen willst."
      : "Du bist dran: Karte antippen zum Tauschen, verdeckt ziehen oder klopfen.";

  return (
    <section className="hand" aria-label="Deine Karten">
      <header className="hand__head">
        <div>
          <p className="hand__eyebrow">Schwimmen · Tisch {code}</p>
          <h1 className="hand__title">{hand.name}</h1>
        </div>
        <p className={hand.myTurn ? "hand__turn is-active" : "hand__turn"}>
          {hand.phase === "aufdecken" || hand.phase === "runde"
            ? "Aufgedeckt"
            : hand.myTurn
              ? "Du bist dran"
              : "Warte"}
        </p>
      </header>

      <p className="hand__strokes">
        {Array.from({ length: MAX_STROKES }, (_, index) => (
          <span key={index} className={index < hand.strokes ? "sticke__dot is-set" : "sticke__dot"} aria-hidden />
        ))}
        <span>
          {hand.strokes} von {MAX_STROKES} Strichen
        </span>
      </p>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
        {hand.phase === "klopfen" && knockerName ? ` ${knockerName} hat geklopft.` : ""}
      </p>

      <ul className={choosing ? "hand__cards hand__cards--choose" : "hand__cards"}>
        {(choosing ? hand.cards : active).map((card) => (
          <li key={card.id}>
            <form action={choosing ? discardAction : takeDiscardAction}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="card" value={card.id} />
              <button
                type="submit"
                className={isRed(card) ? "hand__card is-red" : "hand__card"}
                aria-label={
                  choosing ? `${cardLabel(card)} ablegen` : `${cardLabel(card)} gegen die offene Karte tauschen`
                }
                disabled={!canPlay && !choosing}
                onClick={() => buzz(10)}
              >
                <span className="hand__card-rank" aria-hidden>
                  {RANK_SHORT[card.rank] ?? "?"}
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

      <p className="hand__score">
        {score ? `Dein Blatt: ${score.score.toString().replace(".", ",")} · ${score.label}` : "Wähle eine Karte zum Ablegen."}
      </p>

      <div className="hand__actions hand__actions--stack">
        <form action={drawCardAction}>
          <input type="hidden" name="code" value={code} />
          <button
            type="submit"
            className="btn"
            disabled={!canPlay || choosing || hand.deckCount === 0}
            onClick={() => buzz(18)}
          >
            Verdeckt ziehen
          </button>
        </form>
        <form action={knockAction}>
          <input type="hidden" name="code" value={code} />
          <button
            type="submit"
            className="btn btn--knock"
            disabled={!canPlay || choosing}
            onClick={() => buzz([12, 60, 12])}
          >
            Klopfen
          </button>
        </form>
      </div>

      <p className="hand__hint">
        Tippen tauscht mit der offenen Karte. Klopfen heißt: noch eine Runde, dann wird gedeckt. Fünf
        Striche und du bist raus.
      </p>
    </section>
  );
}
