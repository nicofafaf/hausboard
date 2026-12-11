"use client";

import { useEffect, useState } from "react";
import { STAGE_BY_ID } from "@/lib/wochenpack/stages";
import { shortenDishName } from "@/lib/wochenpack/format";
import type { WeekPackCardView } from "@/lib/wochenpack/store";

function timeLabel(minutes: number | null): string {
  return minutes === null ? "Zeit offen" : `${minutes} Min.`;
}

function tagsOf(tags: string): string[] {
  return tags
    .split(/\s+/)
    .filter((tag) => tag.length > 0)
    .slice(0, 4);
}

export default function DishCard({
  card,
  peopleCount,
  variant = "phone",
  glow = false,
}: {
  card: WeekPackCardView;
  peopleCount: number;
  variant?: "phone" | "tv";
  glow?: boolean;
}) {
  const [front, setFront] = useState(false);
  const stage = STAGE_BY_ID[card.stage];

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setFront(true);
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setFront(true));
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <article
      className={`dishcard dishcard--${variant}${front ? " is-front" : ""}${glow ? " is-new" : ""}`}
      style={{ "--stage": stage.color } as React.CSSProperties}
      aria-live="polite"
    >
      <div className="dishcard__inner">
        <div className="dishcard__face dishcard__back" aria-hidden>
          <span className="dishcard__crest">HB</span>
          <span className="dishcard__backline" />
        </div>
        <div className="dishcard__face dishcard__front">
          <div className="dishcard__stage">
            <span className="dishcard__rule" />
            <b>{stage.word}</b>
          </div>
          <h2 className="dishcard__name">
            {variant === "tv" ? shortenDishName(card.recipe.name, 40, 14) : card.recipe.name}
          </h2>
          <p className="dishcard__meta">
            <span>{timeLabel(card.recipe.timeMinutes)}</span>
            <span>
              {card.recipe.costCents === null
                ? "Kosten offen"
                : `${(card.recipe.costCents / 100).toFixed(2).replace(".", ",")} €`}
            </span>
            <span>Für {peopleCount} am Tisch</span>
          </p>
          <div className="dishcard__tags">
            {tagsOf(card.recipe.tags).map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
          <p className={`dishcard__fit${card.fitNote ? " is-limited" : ""}`}>
            {card.fitNote ?? "passt für alle"}
          </p>
          <span className="dishcard__shine" aria-hidden />
          {glow ? (
            <span className="dishcard__new" aria-hidden>
              Neu
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
