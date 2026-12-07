"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  cardIndexFromDrag,
  cardIndexFromKey,
  cardLabel,
  type AreaCard,
} from "@/lib/shell/page";

/**
 * Die Kartenreihe: waagerecht wischbar, mit Pfeiltasten bedienbar.
 * Ein Wisch oder Tastendruck führt genau eine Karte weiter.
 */
export default function CardRow({ cards, label }: { cards: AreaCard[]; label: string }) {
  const track = useRef<HTMLOListElement | null>(null);
  const [index, setIndex] = useState(0);
  const dragStart = useRef<{ x: number; left: number } | null>(null);

  const show = (target: number) => {
    const list = track.current;
    if (!list) return;
    const card = list.children[target] as HTMLElement | undefined;
    if (card) {
      list.scrollTo({ left: card.offsetLeft - list.offsetLeft, behavior: "smooth" });
    }
    setIndex(target);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLOListElement>) => {
    const direction =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (direction === 0) return;
    event.preventDefault();
    const target = cardIndexFromKey(index, event.key, cards.length);
    if (target !== index) show(target);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLOListElement>) => {
    const list = track.current;
    if (!list) return;
    dragStart.current = { x: event.clientX, left: list.scrollLeft };
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Ohne aktiven Zeiger läuft der Wisch trotzdem.
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLOListElement>) => {
    const list = track.current;
    const start = dragStart.current;
    if (!list || !start) return;
    list.scrollLeft = start.left - (event.clientX - start.x);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLOListElement>) => {
    const list = track.current;
    const start = dragStart.current;
    dragStart.current = null;
    if (!list || !start) return;
    const target = cardIndexFromDrag(index, event.clientX - start.x, list.clientWidth, cards.length);
    if (target !== index) show(target);
    else list.scrollTo({ left: start.left, behavior: "smooth" });
  };

  return (
    <div className="cardrow">
      <ol
        className="cardrow__track"
        ref={track}
        tabIndex={0}
        aria-label={label}
        onKeyDown={onKeyDown}
        onDragStart={(event) => event.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {cards.map((card, position) => (
          <li
            key={card.id}
            className={position === index ? "cardrow__item is-active" : "cardrow__item"}
            aria-current={position === index ? "true" : undefined}
          >
            <Link href={card.href} className="cardrow__card" draggable={false}>
              <span className="cardrow__title">{card.title}</span>
              <span className="cardrow__value">
                {card.value}
                <span className="cardrow__unit">{card.unit}</span>
              </span>
              {card.hint ? <span className="cardrow__hint">{card.hint}</span> : null}
            </Link>
          </li>
        ))}
      </ol>
      <p className="cardrow__count" aria-hidden>
        {index + 1} / {cards.length}
      </p>
      <p className="visually-hidden" aria-live="polite">
        Karte {index + 1} von {cards.length}: {cards[index].title}, {cardLabel(cards[index])}
      </p>
    </div>
  );
}
