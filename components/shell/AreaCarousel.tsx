"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AREAS, areaAnnouncement, nextArea } from "@/lib/shell/areas";
import {
  PARALLAX,
  canChange,
  keyDirection,
  slideDuration,
  swipeStep,
} from "@/lib/shell/carousel";

const COUNT = AREAS.length;

/** Ab diesem Weg in Pixeln wird aus dem Klick ein Wisch. */
const DRAG_START_PX = 8;

/** Die Konsole: ein Bereich pro Bildschirm, wischbar, mit Rastsprung. */
export default function AreaCarousel() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [reduced, setReduced] = useState(false);
  const lastChange = useRef(0);
  const startX = useRef(0);
  const draggingRef = useRef(false);
  const pendingRef = useRef(false);
  const viewport = useRef<HTMLDivElement | null>(null);
  const indexRef = useRef(0);
  const dragRef = useRef(0);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  const go = useCallback((direction: number) => {
    if (!canChange(lastChange.current, Date.now())) return;
    lastChange.current = Date.now();
    setIndex((current) => nextArea(current, direction, COUNT));
  }, []);

  const jump = useCallback((target: number) => {
    if (!canChange(lastChange.current, Date.now())) return;
    lastChange.current = Date.now();
    setIndex(((target % COUNT) + COUNT) % COUNT);
  }, []);

  // Tastatur gilt auf der ganzen Fläche, nicht erst nach einem Klick.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      const direction = keyDirection(event.key);
      if (direction !== 0) {
        event.preventDefault();
        go(direction);
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        router.push(AREAS[indexRef.current].href);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go, router]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    const direction = keyDirection(event.key);
    if (direction !== 0) {
      event.preventDefault();
      go(direction);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      router.push(AREAS[index].href);
    }
  };

  // Erst ein echter Zug wird zum Wisch – ein Klick bleibt ein Klick.
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    startX.current = event.clientX;
    dragRef.current = 0;
    pendingRef.current = true;
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pendingRef.current && !draggingRef.current) return;
    const width = viewport.current?.clientWidth ?? window.innerWidth ?? 1;
    const delta = Math.max(-width, Math.min(width, event.clientX - startX.current));
    if (!draggingRef.current) {
      if (Math.abs(delta) < DRAG_START_PX) return;
      draggingRef.current = true;
      setDragging(true);
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        // Ohne aktiven Zeiger (z. B. bei Testereignissen) läuft der Wisch trotzdem.
      }
    }
    dragRef.current = delta;
    setDragX(delta);
  };

  const finishDrag = () => {
    pendingRef.current = false;
    if (!draggingRef.current) return;
    draggingRef.current = false;
    const width = viewport.current?.clientWidth ?? window.innerWidth ?? 1;
    const step = swipeStep(dragRef.current, width);
    setDragging(false);
    setDragX(0);
    dragRef.current = 0;
    if (step !== 0) {
      if (!canChange(lastChange.current, Date.now())) return;
      lastChange.current = Date.now();
      setIndex((current) => nextArea(current, step, COUNT));
    }
  };

  indexRef.current = index;
  const duration = slideDuration(reduced);

  return (
    <main
      className="console"
      onKeyDown={onKeyDown}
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
                  <p className="console__eyebrow">
                    Bereich {position + 1} von {COUNT}
                  </p>
                  <h2 className="console__title">{area.title}</h2>
                  <p className="console__sentence">{area.sentence}</p>

                  {area.links ? (
                    <ul className="console__links">
                      {area.links.map((link) => (
                        <li key={link.label} className="console__link-row">
                          {link.href ? (
                            <Link
                              href={link.href}
                              draggable={false}
                              className="console__link"
                              tabIndex={active ? 0 : -1}
                            >
                              <span>{link.label}</span>
                              {link.note ? <small>{link.note}</small> : null}
                            </Link>
                          ) : (
                            <span className="console__link console__link--soon">
                              <span>{link.label}</span>
                              {link.note ? <small>{link.note}</small> : null}
                            </span>
                          )}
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
                    Raum öffnen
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

      <nav className="console__dots" aria-label="Bereiche">
        {AREAS.map((area, position) => (
          <button
            key={area.id}
            type="button"
            className={position === index ? "console__dot is-active" : "console__dot"}
            aria-label={area.title}
            aria-current={position === index ? "true" : undefined}
            onClick={() => jump(position)}
          >
            <span aria-hidden />
          </button>
        ))}
      </nav>

      <p className="visually-hidden" aria-live="polite">
        {areaAnnouncement(index)}
      </p>
    </main>
  );
}
