"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";
import TvScroll from "./TvScroll";

/** Ab diesem Weg in Pixeln zählt die Geste als Wisch. */
const MIN_PX = 60;

/**
 * Runde AU: Die Bereiche liegen in der Reihenfolge der unteren Leiste
 * nebeneinander. Ein waagerechter Wisch auf der Seite holt den nächsten
 * Bereich heran. Senkrechte Gesten und die Streifen behalten ihr Scrollen.
 */
export default function AreaSwipe({
  areas,
  children,
}: {
  areas: { href: string; label: string }[];
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const start = useRef<{ x: number; y: number; skip: boolean } | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    start.current = {
      x: event.clientX,
      y: event.clientY,
      // Ein Streifen wischt in sich selbst; dort gehört die Geste nicht der Seite.
      skip: !!target?.closest(".strip__track, .bottomnav, .stage__list"),
    };
  };

  const onPointerUp = (event: React.PointerEvent<HTMLElement>) => {
    const from = start.current;
    start.current = null;
    if (!from || from.skip) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.abs(dx) < MIN_PX || Math.abs(dx) <= Math.abs(dy)) return;
    // „Abend" ist die Abendansicht von Haus und steht nicht in der Leiste.
    const key = pathname === "/abend" ? "/haus" : pathname;
    const index = areas.findIndex((area) => area.href === key);
    if (index < 0) return;
    const next = index + (dx < 0 ? 1 : -1);
    if (next < 0 || next >= areas.length) return;
    router.push(areas[next].href);
  };

  return (
    <div
      className="areaswipe"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onDragStart={(event) => event.preventDefault()}
      onPointerCancel={() => {
        start.current = null;
      }}
    >
      <TvScroll />
      {children}
    </div>
  );
}
