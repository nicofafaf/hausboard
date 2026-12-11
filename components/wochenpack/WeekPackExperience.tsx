"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { weekdayShort } from "@/lib/date";
import type { WeekPackView } from "@/lib/wochenpack/store";
import { weekDates } from "@/lib/wochenpack/recipes";
import { lockWeekPackAction, openWeekPackAction } from "@/lib/wochenpack/actions";
import { tearProgress, tearRelease, tearShift, tearTravel } from "@/lib/wochenpack/gesture";

type Phase = "sealed" | "fan" | "detail";

const TEAR_EDGE: [number, number][] = [
  [50, 0],
  [48.2, 4],
  [51.6, 8.5],
  [49, 13],
  [52.4, 17.5],
  [48.8, 22],
  [51.2, 26.5],
  [49.4, 31],
  [52, 35.5],
  [48.5, 40],
  [51.7, 44.5],
  [49.1, 49],
  [52.3, 53.5],
  [48.9, 58],
  [51.4, 62.5],
  [49.6, 67],
  [52.1, 71.5],
  [48.7, 76],
  [51.5, 80.5],
  [49.2, 85],
  [52.2, 89.5],
  [48.6, 94],
  [50, 100],
];

const EDGE = TEAR_EDGE.map(([x, y]) => `${x}% ${y}%`).join(", ");
const EDGE_RIGHT = TEAR_EDGE.map(([x, y]) => `${(x - 0.65).toFixed(2)}% ${y}%`).join(", ");
const CLIP_LEFT = `polygon(0% 0%, ${EDGE}, 0% 100%)`;
const CLIP_RIGHT = `polygon(100% 0%, ${EDGE_RIGHT}, 100% 100%)`;
const SEAM_PATH = [
  "M 150 420",
  ...TEAR_EDGE.slice().reverse().map(([x, y]) => `L ${(150 + (x - 50) * 3).toFixed(1)} ${(y * 4.2).toFixed(1)}`),
].join(" ");

const DUST = Array.from({ length: 34 }, (_, index) => {
  const angle = (index / 34) * Math.PI * 2;
  const reach = 20 + (index % 8) * 8;
  return {
    dx: Math.round(Math.cos(angle) * reach),
    dy: Math.round(-18 - (index % 6) * 17),
    size: 2 + (index % 4),
    delay: (index % 9) * 15,
    duration: 430 + (index % 5) * 80,
    color: index % 3 === 0 ? "var(--wpack-accent)" : "#f2efe9",
  };
});

function timeLabel(minutes: number | null): string {
  return minutes ? `${minutes} Min.` : "Zeit offen";
}

function tagsOf(tags: string): string[] {
  return tags.split(/\s+/).filter(Boolean).slice(0, 4);
}

function PackFace({ week }: { week: string }) {
  return (
    <div className="wpack__face">
      <span className="wpack__paperline" aria-hidden />
      <span className="wpack__eyebrow">Woche {week}</span>
      <strong className="wpack__title">Wochenpack</strong>
      <span className="wpack__crest" aria-hidden>
        <b>7</b>
        <small>Gerichte</small>
      </span>
    </div>
  );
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
  const [tearing, setTearing] = useState(false);
  const [opening, setOpening] = useState(false);
  const [pending, startTransition] = useTransition();
  const sealRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    progress: number;
    shift: number;
    step: number;
  } | null>(null);
  const closeTimer = useRef<number | null>(null);
  const openTimer = useRef<number | null>(null);

  useEffect(() => {
    if (pack.openedAt && !opening) {
      setPhase((current) => (current === "sealed" ? "fan" : current));
    }
  }, [pack.openedAt, opening]);

  useEffect(() => {
    return () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
      if (openTimer.current !== null) window.clearTimeout(openTimer.current);
    };
  }, []);

  const paintTear = (progress: number, shift: number) => {
    const seal = sealRef.current;
    if (!seal) return;
    seal.style.setProperty("--tear", progress.toFixed(3));
    seal.style.setProperty("--tear-shift", `${shift}px`);
    seal.style.setProperty("--tear-y", `${(progress * 100).toFixed(2)}%`);
  };

  const open = () => {
    if (phase !== "sealed" || opening) return;
    const seal = sealRef.current;
    const distance = dragRef.current?.progress ?? 0;
    const shift = dragRef.current?.shift ?? 0;
    seal?.classList.remove("is-dragging", "is-snapping");
    paintTear(1, shift);
    setTearing(true);
    setOpening(true);
    dragRef.current = null;

    const data = new FormData();
    data.set("weekKey", pack.weekKey);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduced ? 180 : 1150;
    const started = performance.now();

    startTransition(async () => {
      try {
        await openWeekPackAction(data);
        const wait = Math.max(0, duration - (performance.now() - started));
        openTimer.current = window.setTimeout(() => {
          setTearing(false);
          setOpening(false);
          setPhase("fan");
        }, wait);
      } catch {
        paintTear(distance > 0 ? distance : 0, shift);
        setTearing(false);
        setOpening(false);
      }
    });
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== "sealed" || opening) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button, a, form")) return;
    const seal = event.currentTarget;
    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      progress: 0,
      shift: 0,
      step: 0,
    };
    try {
      seal.setPointerCapture(event.pointerId);
    } catch {
      // Der Browser darf die Geste trotzdem als normale Zeigerfolge liefern.
    }
    seal.classList.remove("is-snapping");
    seal.classList.add("is-dragging");
    paintTear(0, 0);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const packHeight = stageRef.current?.getBoundingClientRect().height ?? 0;
    const progress = tearProgress(drag.startY - event.clientY, tearTravel(packHeight));
    const shift = tearShift(event.clientX - drag.startX);
    drag.progress = progress;
    drag.shift = shift;
    paintTear(progress, shift);
    const step = Math.floor(progress * 4);
    if (step > drag.step) {
      drag.step = step;
      if (step > 0 && "vibrate" in navigator) {
        try {
          navigator.vibrate(6);
        } catch {
          // Haptik ist eine Zugabe, kein Pflichtteil.
        }
      }
    }
  };

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const seal = event.currentTarget;
    dragRef.current = null;
    try {
      if (seal.hasPointerCapture(event.pointerId)) seal.releasePointerCapture(event.pointerId);
    } catch {
      // Nichts zu lösen.
    }
    seal.classList.remove("is-dragging");
    if (!cancelled && tearRelease(drag.progress) === "open") {
      open();
      return;
    }
    paintTear(0, 0);
    seal.classList.add("is-snapping");
    closeTimer.current = window.setTimeout(() => seal.classList.remove("is-snapping"), 260);
  };

  const recipe = pack.cards[selected]?.recipe;
  const dates = weekDates(pack.startsOn);
  const days = pack.cards.map((_, index) => weekdayShort(dates[index]));
  const week = pack.weekKey.split("-W")[1];

  return (
    <section
      className={`wpack wpack--${phase}${tearing ? " is-tearing" : ""}`}
      style={
        {
          "--wpack-base": pack.theme,
          "--wpack-accent": pack.accent,
          "--wpack-ink": "#f2efe9",
          "--wpack-seal-ink": "#0b0d10",
        } as React.CSSProperties
      }
      aria-label="Wochenpack"
    >
      {phase === "sealed" ? (
        <div
          ref={sealRef}
          className={`wpack__seal${opening ? " is-opening" : ""}`}
          style={{ "--tear": 0, "--tear-shift": "0px", "--tear-y": "0%" } as React.CSSProperties}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => finishDrag(event)}
          onPointerCancel={(event) => finishDrag(event, true)}
        >
          <div className="wpack__glow" aria-hidden />
          <div className="wpack__stage" ref={stageRef}>
            <div className="wpack__pack">
              <div className="wpack__inside" aria-hidden>
                <div className="wpack__innerlight" />
                <div className="wpack__stack">
                  {Array.from({ length: 7 }, (_, index) => (
                    <span
                      key={index}
                      style={{ "--s": index - 3, "--abs": Math.abs(index - 3) } as React.CSSProperties}
                    />
                  ))}
                </div>
              </div>

              <div className="wpack__half wpack__half--left" aria-hidden>
                <div className="wpack__sheet" style={{ clipPath: CLIP_LEFT }}>
                  <PackFace week={week} />
                </div>
              </div>
              <div className="wpack__half wpack__half--right" aria-hidden>
                <div className="wpack__sheet" style={{ clipPath: CLIP_RIGHT }}>
                  <PackFace week={week} />
                </div>
              </div>

              <svg className="wpack__seam" viewBox="0 0 300 420" preserveAspectRatio="none" aria-hidden>
                <path className="wpack__seam-glow" pathLength={1} d={SEAM_PATH} />
                <path className="wpack__seam-line" pathLength={1} d={SEAM_PATH} />
              </svg>
              <span className="wpack__tip" aria-hidden />

              <div className="wpack__dust" aria-hidden>
                {DUST.map((particle, index) => (
                  <i
                    key={index}
                    style={
                      {
                        "--dx": `${particle.dx}px`,
                        "--dy": `${particle.dy}px`,
                        "--size": `${particle.size}px`,
                        "--delay": `${particle.delay}ms`,
                        "--dur": `${particle.duration}ms`,
                        "--color": particle.color,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>

              <span className="wpack__pulltab" aria-hidden>
                <span />
              </span>
            </div>
          </div>

          <p className="wpack__hint">
            <span className="wpack__hintline" aria-hidden>
              <i />
            </span>
            Von unten nach oben reißen
          </p>
          <p className="wpack__sr">
            Das Wochenpack ist versiegelt. Ziehe mit dem Finger von unten nach oben, um es aufzureißen.
          </p>

          <form
            action={openWeekPackAction}
            className="wpack__fallback"
            onSubmit={(event) => {
              event.preventDefault();
              open();
            }}
          >
            <input type="hidden" name="weekKey" value={pack.weekKey} />
            <button type="submit" className="wpack__open" disabled={pending || opening}>
              {opening ? "Öffnet …" : "Aufreißen"}
            </button>
          </form>
        </div>
      ) : null}

      {phase !== "sealed" ? (
        <>
          <header className="wpack__head">
            <p className="wpack__eyebrow">Woche {week}</p>
            <h1 className="wpack__headline">Sieben Gerichte</h1>
            <p className="wpack__sub">{locked ? "Die Woche steht." : "Tippe eine Karte an."}</p>
          </header>

          <div className="wpack__fan" role="group" aria-label="Sieben Gerichte">
            {pack.cards.map((card, index) => (
              <button
                key={card.recipe.id}
                type="button"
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
