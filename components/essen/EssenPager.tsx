"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Ab diesem Weg in Pixeln zählt die Geste als Wisch. */
const MIN_PX = 60;

/**
 * Zwei Wischseiten für /essen am Handy: Wochenplan und Kisten vorn, Duell und
 * Summen hinten. Ab 700 px stehen beide Seiten einfach untereinander.
 */
export default function EssenPager({
  first,
  second,
  firstLabel = "Woche",
  secondLabel = "Duell",
}: {
  first: ReactNode;
  second: ReactNode;
  firstLabel?: string;
  secondLabel?: string;
}) {
  const [index, setIndex] = useState(0);
  const [narrow, setNarrow] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 700px)");
    const apply = () => setNarrow(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // Die Seite selbst darf nicht scrollen: die Fläche nimmt genau den Rest
  // zwischen Kopf, Hauptknopf und Leiste.
  useEffect(() => {
    if (!narrow) {
      if (box.current) box.current.style.height = "";
      return;
    }
    const fit = () => {
      const el = box.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const rest = window.innerHeight - top - 128;
      el.style.height = `${Math.max(320, Math.round(rest))}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    const timer = window.setTimeout(fit, 120);
    return () => {
      window.removeEventListener("resize", fit);
      window.clearTimeout(timer);
    };
  }, [narrow]);

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    // Das Tagesband zieht selbst Karten; dort gehört die Geste nicht der Seite.
    if (target?.closest(".essband")) return;
    start.current = { x: event.clientX, y: event.clientY };
  };

  const onPointerUp = (event: React.PointerEvent<HTMLElement>) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.abs(dx) < MIN_PX || Math.abs(dx) <= Math.abs(dy)) return;
    setIndex(dx < 0 ? 1 : 0);
  };

  if (!narrow) {
    return (
      <div className="esspager esspager--wide" style={{ display: "contents" }}>
        {first}
        {second}
      </div>
    );
  }

  return (
    <div
      ref={box}
      className="esspager"
      style={{ display: "grid", gridTemplateRows: "minmax(0, 1fr) auto", minHeight: 0 }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        start.current = null;
      }}
      onDragStart={(event) => event.preventDefault()}
    >
      <div style={{ overflow: "hidden", minHeight: 0 }}>
        <div
          style={{
            display: "flex",
            width: "200%",
            height: "100%",
            transform: `translateX(${index * -50}%)`,
            transition: "transform 320ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div style={{ width: "50%", minWidth: 0, height: "100%", overflowY: "auto" }}>{first}</div>
          <div style={{ width: "50%", minWidth: 0, height: "100%", overflowY: "auto" }}>{second}</div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>
        {[firstLabel, secondLabel].map((label, position) => (
          <button
            key={label}
            type="button"
            onClick={() => setIndex(position)}
            aria-label={label}
            aria-current={position === index ? "true" : undefined}
            style={{
              display: "grid",
              placeItems: "center",
              minWidth: 44,
              minHeight: 44,
              padding: 0,
              border: 0,
              background: "none",
              color: position === index ? "#c9a227" : "rgba(242, 239, 233, 0.45)",
              fontSize: 16,
              cursor: "pointer",
            }}
          >
            <span
              aria-hidden
              style={{
                display: "block",
                width: position === index ? 30 : 14,
                height: 4,
                borderRadius: 999,
                background: "currentColor",
              }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
