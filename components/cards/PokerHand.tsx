"use client";

import { useEffect, useRef, useState } from "react";
import { SUIT_GLYPH, cardLabel, isRed } from "@/lib/cards/deck";
import { MAX_DISCARD, evaluateFive } from "@/lib/cards/poker";
import type { PokerHandView } from "@/lib/cards/poker";
import {
  callPokerAction,
  discardPokerAction,
  foldPokerAction,
  rebuyAction,
  showPokerAction,
} from "@/lib/cards/pokerActions";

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

/** Die eigene Hand: Karten antippen, dann tauschen, setzen, passen oder zeigen. */
export default function PokerHand({ code, initial }: { code: string; initial: PokerHandView }) {
  const [hand, setHand] = useState<PokerHandView>(initial);
  const [chosen, setChosen] = useState<string[]>([]);
  const previousCards = useRef(initial.cards.map((card) => card.id).join(","));

  useEffect(() => {
    let closed = false;
    const load = async () => {
      try {
        const response = await fetch(`/api/poker/${code}/state?view=hand`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as PokerHandView;
        if (closed || !data?.cards) return;
        setHand(data);
        const signature = data.cards.map((card) => card.id).join(",");
        if (signature !== previousCards.current) {
          previousCards.current = signature;
          setChosen([]);
          buzz(12);
        }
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

  const selected = new Set(chosen);
  const value = hand.cards.length === 5 ? evaluateFive(hand.cards) : null;
  const canSelect = hand.canDraw;
  const canExchange = hand.canDraw && chosen.length <= MAX_DISCARD;

  const announcement = hand.sittingOut
    ? "Du hast keine Chips mehr. Du kannst 500 nachkaufen, ohne Wert."
    : hand.folded
      ? "Du hast gepasst."
      : hand.phase === "tauschen"
        ? hand.myTurn
          ? "Tippe bis zu drei Karten an und drücke Tauschen."
          : "Warte auf die anderen."
        : hand.phase === "setzen"
          ? hand.myTurn
            ? `Du bist dran. ${hand.toCall > 0 ? `${hand.toCall} Chips zum Mitgehen.` : "Niemand hat gesetzt."}`
            : "Setzrunde läuft."
          : hand.phase === "zeigen" || hand.phase === "showdown"
            ? "Zeig deine Karten."
            : `Topf ${hand.pot}.`;

  const toggle = (id: string) => {
    if (!canSelect) return;
    setChosen((current) => {
      if (current.includes(id)) return current.filter((entry) => entry !== id);
      if (current.length >= MAX_DISCARD) return current;
      return [...current, id];
    });
    buzz(8);
  };

  return (
    <section className="hand" aria-label="Deine Karten">
      <header className="hand__head">
        <div>
          <p className="hand__eyebrow">Poker · Tisch {code}</p>
          <h1 className="hand__title">{hand.name}</h1>
        </div>
        <p className={hand.myTurn ? "hand__turn is-active" : "hand__turn"}>
          {hand.sittingOut
            ? "Setzt aus"
            : hand.folded
              ? "Gepasst"
              : hand.myTurn
                ? "Du bist dran"
                : "Warte"}
        </p>
      </header>

      <p className="hand__meta">
        <span>{hand.stack} Chips</span>
        <span>Topf {hand.pot}</span>
        <span>
          {hand.toCall > 0 ? `${hand.toCall} zum Mitgehen` : "kein Einsatz offen"}
        </span>
      </p>

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>

      <ul className={canSelect ? "hand__cards hand__cards--select" : "hand__cards hand__cards--poker"}>
        {hand.cards.map((card) => {
          const isChosen = selected.has(card.id);
          return (
            <li key={card.id}>
              <button
                type="button"
                className={[
                  "hand__card",
                  isRed(card) ? "is-red" : "",
                  isChosen ? "is-chosen" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-pressed={canSelect ? isChosen : undefined}
                aria-label={
                  canSelect
                    ? `${cardLabel(card)} ${isChosen ? "abwählen" : "zum Tauschen wählen"}`
                    : cardLabel(card)
                }
                disabled={!canSelect}
                onClick={() => toggle(card.id)}
              >
                <span className="hand__card-rank" aria-hidden>
                  {RANK_SHORT[card.rank] ?? "?"}
                </span>
                <span className="hand__card-glyph" aria-hidden>
                  {SUIT_GLYPH[card.suit]}
                </span>
                <span className="hand__card-name">{cardLabel(card)}</span>
                {isChosen ? <span className="hand__card-mark">Tausch</span> : null}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="hand__score">
        {value ? `${value.label}${chosen.length ? ` · ${chosen.length} zum Tauschen` : ""}` : "Noch keine Karten."}
      </p>

      <div className="pokerbtns">
        <form action={discardPokerAction} className="pokerbtns__form">
          <input type="hidden" name="code" value={code} />
          {chosen.map((id) => (
            <input key={id} type="hidden" name="card" value={id} />
          ))}
          <button
            type="submit"
            className="pokerbtn"
            disabled={!canExchange}
            onClick={() => buzz(14)}
          >
            Tauschen
            <small>{chosen.length === 0 ? "keine Karte" : `${chosen.length} Karte(n)`}</small>
          </button>
        </form>

        <form action={callPokerAction} className="pokerbtns__form">
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="pokerbtn" disabled={!hand.canBet} onClick={() => buzz(14)}>
            Setzen
            <small>{hand.toCall > 0 ? `${hand.toCall} Chips` : "mitgehen"}</small>
          </button>
        </form>

        <form action={foldPokerAction} className="pokerbtns__form">
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="pokerbtn pokerbtn--quiet" disabled={!hand.canBet} onClick={() => buzz(20)}>
            Passen
            <small>aussteigen</small>
          </button>
        </form>

        <form action={showPokerAction} className="pokerbtns__form">
          <input type="hidden" name="code" value={code} />
          <button
            type="submit"
            className="pokerbtn pokerbtn--show"
            disabled={!hand.canShow}
            onClick={() => buzz([10, 40, 10])}
          >
            Zeigen
            <small>aufdecken</small>
          </button>
        </form>
      </div>

      {hand.canRebuy ? (
        <form action={rebuyAction}>
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="btn">
            Nochmal 500, ohne Wert
          </button>
        </form>
      ) : null}

      <p className="hand__hint">
        Chips sind Punkte, kein Geld. Fünf Karten, einmal bis zu drei tauschen, dann eine Setzrunde.
        Wer passt, steigt aus – der Rest zeigt und vergleicht.
      </p>
    </section>
  );
}
