"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { isTvMirrorFrame } from "@/lib/tv/mirrorFrame";
import "./tv-idle-rest.css";

/** Zwei Minuten ohne Bedienung: der TV wird ruhig. */
export const TV_IDLE_REST_MS = 2 * 60 * 1000;

function berlinTime(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/**
 * Ruhebildschirm: Nach zwei Minuten ohne Bedienung zeigt der TV nur Uhr und
 * Haus. Jede Berührung, jede Taste und jeder Befehl vom Handy weckt ihn.
 * Auf dem Kopplungsbildschirm bleibt er aus.
 */
export default function TvIdleRest() {
  const pathname = usePathname() ?? "/tv";
  const [resting, setResting] = useState(false);
  const [time, setTime] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const pathRef = useRef(pathname);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const arm = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const pairing = pathRef.current === "/tv/koppeln" || Boolean(document.querySelector(".tvpair"));
      if (pairing) {
        arm();
        return;
      }
      setTime(berlinTime());
      setResting(true);
    }, TV_IDLE_REST_MS);
  }, []);

  const wake = useCallback(() => {
    setResting(false);
    arm();
  }, [arm]);

  useEffect(() => {
    if (isTvMirrorFrame()) return;
    arm();
    const localEvents: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart", "wheel"];
    for (const event of localEvents) window.addEventListener(event, wake, { passive: true });
    window.addEventListener("tv-activity", wake);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      for (const event of localEvents) window.removeEventListener(event, wake);
      window.removeEventListener("tv-activity", wake);
    };
  }, [arm, wake]);

  useEffect(() => {
    if (!resting) return;
    const tick = () => setTime(berlinTime());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [resting]);

  if (!resting) return null;

  return (
    <div
      className="tvidle"
      role="status"
      aria-label="Ruhebildschirm"
      data-tv-idle
      onPointerDown={(event) => {
        event.preventDefault();
        wake();
      }}
    >
      <p className="tvidle__clock" data-tv-idle-clock>
        {time ?? "\u00a0"}
      </p>
      <svg
        className="tvidle__house"
        viewBox="0 0 220 180"
        fill="none"
        stroke="#c9a227"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M24 92 110 26l86 66" />
        <path d="M44 82v74h132V82" />
        <rect x="96" y="112" width="28" height="44" stroke="#9aa3ad" />
        <rect x="62" y="100" width="22" height="22" stroke="#9aa3ad" />
        <rect x="136" y="100" width="22" height="22" stroke="#9aa3ad" />
      </svg>
    </div>
  );
}
