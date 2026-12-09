"use client";

import { useEffect, useState } from "react";

const PAIRS = [
  { key: "korb", icon: "🧺", label: "Wäschekorb" },
  { key: "schwamm", icon: "🧽", label: "Schwamm" },
  { key: "eimer", icon: "🪣", label: "Eimer" },
  { key: "besen", icon: "🧹", label: "Besen" },
  { key: "seife", icon: "🧴", label: "Seife" },
  { key: "fenster", icon: "🪟", label: "Fenster" },
];

interface Card {
  id: number;
  pair: string;
  icon: string;
  label: string;
}

function buildDeck(): Card[] {
  const cards = PAIRS.flatMap((pair, index) => [
    { id: index * 2, pair: pair.key, icon: pair.icon, label: pair.label },
    { id: index * 2 + 1, pair: pair.key, icon: pair.icon, label: pair.label },
  ]);
  for (let index = cards.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[swap]] = [cards[swap], cards[index]];
  }
  return cards;
}

/**
 * Kleines Memory ohne Punkte, ohne Speicherung, ohne Familien-Daten.
 * Läuft rein im Browser – Gäste verändern damit nichts.
 */
export default function MemoryGame() {
  const [deck, setDeck] = useState<Card[] | null>(null);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [message, setMessage] = useState("Alle Paare finden.");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDeck(buildDeck());
  }, []);

  const reset = () => {
    setDeck(buildDeck());
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setMessage("Alle Paare finden.");
    setBusy(false);
  };

  const reveal = (card: Card) => {
    if (!deck || busy || matched.includes(card.pair) || flipped.includes(card.id)) return;
    const next = [...flipped, card.id];
    setFlipped(next);
    if (next.length < 2) {
      setMessage("Zweite Karte wählen.");
      return;
    }

    setBusy(true);
    const [firstId, secondId] = next;
    const first = deck.find((entry) => entry.id === firstId) ?? card;
    const second = deck.find((entry) => entry.id === secondId) ?? card;

    window.setTimeout(() => {
      if (first.pair === second.pair) {
        setMatched((current) => [...current, first.pair]);
        setMessage(`Paar: ${first.label}`);
      } else {
        setMessage("Kein Paar – noch einmal.");
      }
      setFlipped([]);
      setMoves((value) => value + 1);
      setBusy(false);
    }, 650);
  };

  const done = matched.length === PAIRS.length;

  return (
    <section className="memory" aria-label="Memory">
      <div className="memory__head">
        <p className="memory__status" role="status">
          {done ? `Alle Paare gefunden – in ${moves} Zügen.` : message}
        </p>
        <div className="memory__meta">
          <span>{matched.length} / {PAIRS.length} Paare</span>
          <span>{moves} Züge</span>
          <button type="button" className="btn btn--quiet" onClick={reset}>
            Neu mischen
          </button>
        </div>
      </div>

      {deck === null ? (
        <p className="empty">Karten werden gemischt …</p>
      ) : (
        <div className={done ? "memory__grid memory__grid--done" : "memory__grid"}>
          {deck.map((card) => {
            const open = flipped.includes(card.id) || matched.includes(card.pair);
            return (
              <button
                key={card.id}
                type="button"
                className={
                  matched.includes(card.pair)
                    ? "memory__card memory__card--matched"
                    : open
                      ? "memory__card memory__card--open"
                      : "memory__card"
                }
                onClick={() => reveal(card)}
                aria-label={open ? card.label : "Verdeckte Karte"}
                aria-pressed={open}
              >
                <span aria-hidden>{open ? card.icon : "◆"}</span>
              </button>
            );
          })}
        </div>
      )}

      <p className="panel__hint">
        Memory für zwischendurch: keine Punkte, kein Eintrag im Verlauf, nichts wird gespeichert.
      </p>
    </section>
  );
}
