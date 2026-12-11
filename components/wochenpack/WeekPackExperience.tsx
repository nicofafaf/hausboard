"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { weekdayShort } from "@/lib/date";
import type { WeekPackView } from "@/lib/wochenpack/store";
import { weekDates } from "@/lib/wochenpack/recipes";
import { lockWeekPackAction, openWeekPackAction } from "@/lib/wochenpack/actions";

type Phase = "sealed" | "fan" | "detail";

function timeLabel(minutes: number | null): string {
  return minutes ? `${minutes} Min.` : "Zeit offen";
}

function tagsOf(tags: string): string[] {
  return tags.split(/\s+/).filter(Boolean).slice(0, 4);
}

export default function WeekPackExperience({
  pack,
  locked,
}: {
  pack: WeekPackView;
  locked: boolean;
}) {
  const [phase, setPhase] = useState<Phase>(pack.openedAt ? "fan" : "sealed");
  const [selected, setSelected] = useState(0);
  const [pull, setPull] = useState(0);
  const [tearing, setTearing] = useState(false);
  const [pending, startTransition] = useTransition();
  const startY = useRef<number | null>(null);
  const pullRef = useRef(0);

  useEffect(() => {
    if (pack.openedAt) setPhase((current) => (current === "sealed" ? "fan" : current));
  }, [pack.openedAt]);

  const open = () => {
    if (phase !== "sealed" || pending) return;
    setTearing(true);
    const data = new FormData();
    data.set("weekKey", pack.weekKey);
    startTransition(async () => {
      try {
        await openWeekPackAction(data);
        window.setTimeout(() => {
          setTearing(false);
          setPhase("fan");
        }, 420);
      } catch {
        setTearing(false);
      }
    });
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== "sealed") return;
    // Der Knopf bleibt ein Knopf: kein Pointer-Capture auf Formularelementen.
    if ((event.target as HTMLElement).closest("button, a, form")) return;
    startY.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (startY.current === null) return;
    const next = Math.max(0, Math.min(150, startY.current - event.clientY));
    pullRef.current = next;
    setPull(next);
  };

  const onPointerUp = () => {
    if (startY.current === null) return;
    startY.current = null;
    if (pullRef.current > 78) open();
    else {
      pullRef.current = 0;
      setPull(0);
    }
  };

  const recipe = pack.cards[selected]?.recipe;
  const dates = weekDates(pack.startsOn);
  const days = pack.cards.map((_, index) => weekdayShort(dates[index]));

  return (
    <section
      className={`wpack wpack--${phase}${tearing ? " is-tearing" : ""}`}
      style={
        {
          "--wpack-base": pack.theme,
          "--wpack-accent": pack.accent,
          "--wpack-ink": "#f2efe9",
          "--wpack-seal-ink": pack.theme === "#0b0d10" ? "#f2efe9" : "#0b0d10",
          "--wpack-pull": `${pull}px`,
        } as React.CSSProperties
      }
      aria-label="Wochenpack"
    >
      {phase === "sealed" ? (
        <div
          className="wpack__seal"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="wpack__glow" aria-hidden />
          <div className="wpack__envelope">
            <span className="wpack__eyebrow">Woche {pack.weekKey.split("-W")[1]}</span>
            <strong className="wpack__title">Wochenpack</strong>
            <span className="wpack__sealmark" aria-hidden>
              <span />
              <span />
              <span />
            </span>
            <span className="wpack__hint">Nach oben wischen</span>
          </div>
          <div className="wpack__tear" aria-hidden />
          <div className="wpack__particles" aria-hidden>
            {Array.from({ length: 18 }, (_, index) => (
              <i key={index} style={{ "--p": index } as React.CSSProperties} />
            ))}
          </div>
          <form action={openWeekPackAction} className="wpack__fallback">
            <input type="hidden" name="weekKey" value={pack.weekKey} />
            <button type="submit" className="wpack__open" disabled={pending}>
              {pending ? "Öffnet …" : "Aufreißen"}
            </button>
          </form>
        </div>
      ) : null}

      {phase !== "sealed" ? (
        <>
          <header className="wpack__head">
            <p className="wpack__eyebrow">Woche {pack.weekKey.split("-W")[1]}</p>
            <h1 className="wpack__headline">Sieben Gerichte</h1>
            <p className="wpack__sub">{locked ? "Die Woche steht." : "Tippe eine Karte an."}</p>
          </header>

          <div className="wpack__fan" role="list" aria-label="Sieben Gerichte">
            {pack.cards.map((card, index) => (
              <button
                key={card.recipe.id}
                type="button"
                role="listitem"
                className={`wpack__card${phase === "detail" && selected === index ? " is-selected" : ""}`}
                style={
                  {
                    "--i": index,
                    "--angle": `${(index - 3) * 4.2}deg`,
                    "--y": `${Math.abs(index - 3) * 10}px`,
                    zIndex: 10 - Math.abs(index - 3),
                  } as React.CSSProperties
                }
                onClick={() => {
                  setSelected(index);
                  setPhase("detail");
                }}
              >
                <span className="wpack__day">{days[index]}</span>
                <span className="wpack__cardname">{card.recipe.name}</span>
                <span className="wpack__cardmeta">{timeLabel(card.recipe.timeMinutes)}</span>
              </button>
            ))}
          </div>

          {recipe ? (
            <article className="wpack__detail" aria-live="polite">
              <button type="button" className="wpack__back" onClick={() => setPhase("fan")}>
                ‹ Fächer
              </button>
              <p className="wpack__eyebrow">
                {days[selected]} · {timeLabel(recipe.timeMinutes)}
              </p>
              <h2 className="wpack__dish">{recipe.name}</h2>
              <div className="wpack__tags">
                {tagsOf(recipe.tags).map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
                {recipe.costCents !== null ? (
                  <span>{(recipe.costCents / 100).toFixed(2).replace(".", ",")} €</span>
                ) : null}
              </div>
              <ul className="wpack__ingredients">
                {recipe.ingredients.map((ingredient, index) => (
                  <li key={`${ingredient.name}-${index}`}>
                    <span>{ingredient.name}</span>
                    {ingredient.quantityText && ingredient.quantityText !== ingredient.name ? (
                      <span>{ingredient.quantityText}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
              {locked ? (
                <Link className="wpack__lock wpack__lock--quiet" href="/woche">
                  Zur Woche
                </Link>
              ) : (
                <form action={lockWeekPackAction}>
                  <input type="hidden" name="weekKey" value={pack.weekKey} />
                  <button type="submit" className="wpack__lock">
                    Woche festlegen
                  </button>
                </form>
              )}
            </article>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
