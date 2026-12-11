"use client";

import { useEffect, useState, useTransition } from "react";
import { weekdayShort } from "@/lib/date";
import type { WeekPackView } from "@/lib/wochenpack/store";
import { weekDates } from "@/lib/wochenpack/recipes";
import { openWeekPackTvAction } from "@/lib/wochenpack/actions";

function timeLabel(minutes: number | null): string {
  return minutes ? `${minutes} Min.` : "Zeit offen";
}

export default function WeekPackTv({ pack, locked }: { pack: WeekPackView; locked: boolean }) {
  const [open, setOpen] = useState(Boolean(pack.openedAt));
  const [selected, setSelected] = useState(0);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (pack.openedAt) setOpen(true);
  }, [pack.openedAt]);

  const tear = () => {
    if (open || pending) return;
    const data = new FormData();
    data.set("weekKey", pack.weekKey);
    startTransition(async () => {
      await openWeekPackTvAction(data);
      setOpen(true);
    });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!open && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        tear();
        return;
      }
      if (!open) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setSelected((value) => Math.min(pack.cards.length - 1, value + 1));
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setSelected((value) => Math.max(0, value - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const recipe = pack.cards[selected]?.recipe;
  const dates = weekDates(pack.startsOn);

  return (
    <main
      className={`wtv${open ? " is-open" : ""}`}
      style={
        {
          "--wpack-base": pack.theme,
          "--wpack-accent": pack.accent,
          "--wpack-ink": pack.theme === "#0b0d10" ? "#f2efe9" : "#0b0d10",
        } as React.CSSProperties
      }
    >
      {!open ? (
        <section className="wtv__seal">
          <p className="wtv__eyebrow">Woche {pack.weekKey.split("-W")[1]}</p>
          <h1 className="wtv__title">Wochenpack</h1>
          <p className="wtv__hint">OK zum Aufreißen</p>
          <form action={openWeekPackTvAction}>
            <input type="hidden" name="weekKey" value={pack.weekKey} />
            <button type="submit" className="wtv__button" autoFocus>
              {pending ? "Öffnet …" : "Aufreißen"}
            </button>
          </form>
        </section>
      ) : (
        <>
          <header className="wtv__head">
            <p className="wtv__eyebrow">Woche {pack.weekKey.split("-W")[1]}</p>
            <h1 className="wtv__title">Sieben Gerichte</h1>
            <p className="wtv__hint">{locked ? "Die Woche steht." : "Mit ‹ › durchschalten."}</p>
          </header>
          <div className="wtv__cards">
            {pack.cards.map((card, index) => (
              <button
                key={card.recipe.id}
                type="button"
                className={`wtv__card${selected === index ? " is-selected" : ""}`}
                onClick={() => setSelected(index)}
              >
                <span>{weekdayShort(dates[index])}</span>
                <strong>{card.recipe.name}</strong>
                <em>{timeLabel(card.recipe.timeMinutes)}</em>
              </button>
            ))}
          </div>
          {recipe ? (
            <section className="wtv__detail">
              <p className="wtv__eyebrow">
                {weekdayShort(dates[selected])} · {timeLabel(recipe.timeMinutes)}
              </p>
              <h2>{recipe.name}</h2>
              <p className="wtv__tags">{recipe.tags || "Ohne Schlagwörter"}</p>
              <ul>
                {recipe.ingredients.slice(0, 8).map((ingredient, index) => (
                  <li key={`${ingredient.name}-${index}`}>
                    {ingredient.name}
                    {ingredient.quantityText && ingredient.quantityText !== ingredient.name
                      ? ` · ${ingredient.quantityText}`
                      : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
