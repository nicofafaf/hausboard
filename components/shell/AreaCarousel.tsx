"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AREAS, areaAnnouncement, nextArea, type AreaId } from "@/lib/shell/areas";
import {
  AREA_EASE,
  AREA_SLIDE_MS,
  PARALLAX,
  canChange,
  keyCommand,
  slideDuration,
  swipeStep,
} from "@/lib/shell/carousel";
import { playSnap, setSoundEnabled, soundEnabled } from "@/lib/shell/tone";
import { buildRail } from "@/lib/shell/rail";

const COUNT = AREAS.length;

/** Ab diesem Weg in Pixeln wird aus dem Klick ein Wisch. */
const DRAG_START_PX = 8;

/** Die Konsole: ein Bereich pro Bildschirm, Schiene unten, ein Öffnen-Knopf. */
export default function AreaCarousel({
  facts = {},
}: {
  facts?: Partial<Record<AreaId, string | null>>;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [sound, setSound] = useState(true);
  const lastChange = useRef(0);
  const startX = useRef(0);
  const startY = useRef(0);
  /** Nach den ersten Pixeln steht fest, ob die Geste waagerecht blättert oder senkrecht scrollt. */
  const axisRef = useRef<"x" | "y" | null>(null);
  const viewport = useRef<HTMLDivElement | null>(null);
  const indexRef = useRef(0);
  const dragRef = useRef(0);
  const draggingRef = useRef(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    setSound(soundEnabled());
  }, []);

  const snap = useCallback(() => {
    playSnap(sound);
  }, [sound]);

  const go = useCallback(
    (direction: number) => {
      if (!canChange(lastChange.current, Date.now())) return;
      lastChange.current = Date.now();
      snap();
      setIndex((current) => nextArea(current, direction, COUNT));
    },
    [snap],
  );

  const jump = useCallback(
    (target: number) => {
      if (!canChange(lastChange.current, Date.now())) return;
      lastChange.current = Date.now();
      snap();
      setIndex(((target % COUNT) + COUNT) % COUNT);
    },
    [snap],
  );

  // Tastatur gilt auf der ganzen Fläche, nicht erst nach einem Klick.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      const command = keyCommand(event.key);
      if (command === "next") {
        event.preventDefault();
        go(1);
      } else if (command === "prev") {
        event.preventDefault();
        go(-1);
      } else if (command === "open") {
        event.preventDefault();
        router.push(AREAS[indexRef.current].href);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, router]);

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    startX.current = event.clientX;
    startY.current = event.clientY;
    dragRef.current = 0;
    axisRef.current = null;
    pendingRef.current = true;
  };

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!pendingRef.current && !draggingRef.current) return;
    const width = viewport.current?.clientWidth ?? window.innerWidth ?? 1;
    const rawX = event.clientX - startX.current;
    const rawY = event.clientY - startY.current;
    if (!draggingRef.current) {
      if (axisRef.current === null) {
        if (Math.abs(rawX) < DRAG_START_PX && Math.abs(rawY) < DRAG_START_PX) return;
        // Senkrechte Gesten gehören dem Scrollen, nicht dem Bereichswechsel.
        if (Math.abs(rawY) >= Math.abs(rawX)) {
          axisRef.current = "y";
          pendingRef.current = false;
          return;
        }
        axisRef.current = "x";
      }
      if (axisRef.current !== "x") return;
      draggingRef.current = true;
      setDragging(true);
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        // Ohne aktiven Zeiger (z. B. bei Testereignissen) läuft der Wisch trotzdem.
      }
    }
    dragRef.current = Math.max(-width, Math.min(width, rawX));
    setDragX(dragRef.current);
  };

  const finishDrag = () => {
    pendingRef.current = false;
    axisRef.current = null;
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const width = viewport.current?.clientWidth ?? window.innerWidth ?? 1;
    const step = swipeStep(dragRef.current, width);
    setDragging(false);
    setDragX(0);
    dragRef.current = 0;
    if (step === 0) return;
    if (!canChange(lastChange.current, Date.now())) return;
    lastChange.current = Date.now();
    snap();
    setIndex((current) => nextArea(current, step, COUNT));
  };

  indexRef.current = index;
  const duration = slideDuration(reduced, AREA_SLIDE_MS);
  const rail = buildRail(index);
  const fact = facts[AREAS[index].id] ?? null;

  return (
    <main
      className="console"
      onKeyDown={(event) => event.key === "Escape" && event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onPointerLeave={() => {
        if (draggingRef.current) finishDrag();
      }}
      data-area={AREAS[index].id}
      tabIndex={-1}
    >
      <div className="console__viewport" ref={viewport}>
        <div
          className={dragging ? "console__track is-dragging" : "console__track"}
          style={{
            width: `${COUNT * 100}%`,
            transform: `translate3d(calc(${(-index * 100) / COUNT}% + ${dragX}px), 0, 0)`,
            transitionDuration: `${dragging ? 0 : duration}ms`,
            transitionTimingFunction: AREA_EASE,
          }}
        >
          {AREAS.map((area, position) => {
            const active = position === index;
            return (
              <article
                key={area.id}
                className={active ? "console__slide is-active" : "console__slide"}
                style={{ width: `${100 / COUNT}%` }}
                aria-hidden={active ? undefined : true}
                data-testid={`area-${area.id}`}
              >
                <div
                  className="console__media"
                  style={{ transform: `translate3d(${(index - position) * PARALLAX * 6}%, 0, 0)` }}
                >
                  <Image
                    src={area.image}
                    alt=""
                    fill
                    sizes="100vw"
                    priority={position === 0}
                    draggable={false}
                    className="console__image"
                  />
                </div>

                <div className="console__card">
                  {facts[area.id] ? (
                    <p className="console__fact">{facts[area.id]}</p>
                  ) : null}
                  <h2 className="console__title">{area.title}</h2>
                  <p className="console__sentence">{area.sentence}</p>

                  {area.links ? (
                    <ul className="console__modes" aria-label={`${area.title}: Modi`}>
                      {area.links.map((link) => (
                        <li key={link.label} className="console__mode">
                          <span>{link.label}</span>
                          {link.note ? <small>{link.note}</small> : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <Link
                    href={area.href}
                    className="console__open"
                    draggable={false}
                    tabIndex={active ? 0 : -1}
                  >
                    Öffnen
                    <span aria-hidden>→</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        className="console__edge console__edge--prev"
        aria-label="Vorheriger Bereich"
        onClick={() => go(-1)}
      >
        <span aria-hidden>‹</span>
      </button>
      <button
        type="button"
        className="console__edge console__edge--next"
        aria-label="Nächster Bereich"
        onClick={() => go(1)}
      >
        <span aria-hidden>›</span>
      </button>

      <nav className="console__rail" aria-label="Bereiche">
        {rail.map((item, position) => (
          <button
            key={item.id}
            type="button"
            className={item.active ? "console__railitem is-active" : "console__railitem"}
            aria-current={item.active ? "true" : undefined}
            aria-label={item.title}
            onClick={() => jump(position)}
          >
            <span className="console__segment" aria-hidden />
            <span className="console__railname">{item.title}</span>
          </button>
        ))}
        <button
          type="button"
          className="console__sound"
          aria-pressed={sound}
          aria-label={sound ? "Ton ausschalten" : "Ton einschalten"}
          onClick={() => {
            const next = !sound;
            setSound(next);
            setSoundEnabled(next);
            if (next) playSnap(true);
          }}
        >
          <span aria-hidden>{sound ? "♪" : "×"}</span>
          <span className="console__soundlabel">Ton</span>
        </button>
      </nav>

      <p className="visually-hidden" aria-live="polite">
        {areaAnnouncement(index)}
      </p>
    </main>
  );
}
