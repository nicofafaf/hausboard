"use client";

import { useEffect, useRef, useState } from "react";
import type { PublicMinigameState, PublicRoom } from "@/lib/games/engine";

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}

/**
 * TV-Ansicht einer Minispiel-Runde: Ankündigung mit Countdown, gemeinsames
 * Spielfeld und Ergebnis. Punkte vergibt ausschließlich der Server.
 */
export default function RallyeMinigame({
  minigame,
  reduced,
}: {
  minigame: PublicMinigameState;
  reduced: boolean;
  room: PublicRoom;
}) {
  const now = useNow(true);
  const phase = minigame.phase;

  if (phase === "minispiel_ankuendigung") {
    const seconds = Math.max(1, Math.ceil((minigame.startsAt - now) / 1000));
    return (
      <section className="rallye-mini rallye-mini--announce">
        <p className="rallye-mini__eyebrow">Minispiel</p>
        <h1 className="rallye-mini__title">{minigame.title}</h1>
        <p className="rallye-mini__auftrag">{minigame.auftrag}</p>
        <p className="rallye-mini__countdown" role="status">
          {seconds}
          <span className="rallye-mini__countdown-label">Sekunden</span>
        </p>
      </section>
    );
  }

  if (phase === "minispiel_ergebnis" && minigame.result) {
    return (
      <section className="rallye-mini rallye-mini--result">
        <p className="rallye-mini__eyebrow">Ergebnis · {minigame.title}</p>
        <h1 className="rallye-mini__title">
          {minigame.result.rows[0]?.name ?? "Niemand"} gewinnt
        </h1>
        <ol className="rallye-mini__result">
          {minigame.result.rows.map((row, index) => {
            const place =
              index === 0
                ? minigame.result!.tiedTop && row.score === minigame.result!.rows[0].score
                  ? "Platz 1 (gleichauf)"
                  : "Platz 1"
                : row.score === minigame.result!.rows[0].score
                  ? "Platz 1 (gleichauf)"
                  : index === 1
                    ? "Platz 2"
                    : `Platz ${index + 1}`;
            const points = index === 0 || row.score === minigame.result!.rows[0].score ? 2 : index === 1 ? 1 : 0;
            return (
              <li key={row.playerId} className="rallye-mini__row">
                <span className="rallye-mini__place">{place}</span>
                <span className="rallye-mini__name">{row.name}</span>
                <span className="rallye-mini__score">{row.label}</span>
                <strong className="rallye-mini__points">
                  {points > 0 ? `+${points} ${points === 1 ? "Punkt" : "Punkte"}` : "–"}
                </strong>
              </li>
            );
          })}
        </ol>
        <p className="rallye-mini__hint">Zurück aufs Brett …</p>
      </section>
    );
  }

  const seconds = Math.max(0, Math.ceil((minigame.endsAt - now) / 1000));
  const maxScore = Math.max(1, ...minigame.players.map((row) => row.score));

  return (
    <section className="rallye-mini rallye-mini--play">
      <header className="rallye-mini__head">
        <div>
          <p className="rallye-mini__eyebrow">Minispiel</p>
          <h1 className="rallye-mini__title">{minigame.title}</h1>
        </div>
        <p className="rallye-mini__countdown" role="status">
          {seconds}
          <span className="rallye-mini__countdown-label">Sekunden</span>
        </p>
      </header>

      {minigame.id === "schnelltippen" ? (
        <ul className="rallye-mini__bars">
          {minigame.players.map((row) => (
            <li key={row.playerId} className="rallye-mini__bar-row">
              <span className="rallye-mini__name">{row.name}</span>
              <span
                className="rallye-mini__bar"
                style={{ width: `${Math.max(4, (row.score / maxScore) * 100)}%` }}
                aria-hidden
              />
              <span className="rallye-mini__score">{row.label}</span>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="rallye-mini__bars">
          {minigame.players.map((row) => (
            <li key={row.playerId} className="rallye-mini__tilt-row">
              <span className="rallye-mini__name">{row.name}</span>
              <WippeTrack
                position={row.position ?? 0}
                velocity={row.velocity ?? 0}
                reduced={reduced}
              />
              <span className="rallye-mini__score">{row.label}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="rallye-mini__hint">Alle spielen gleichzeitig. Tippen am Handy.</p>
    </section>
  );
}

/** Wippe am TV: leichte Trägheit, Mitte markiert, ohne Punkte zu berechnen. */
function WippeTrack({
  position,
  velocity,
  reduced,
}: {
  position: number;
  velocity: number;
  reduced: boolean;
}) {
  const [value, setValue] = useState(position);
  const state = useRef({ p: position, v: velocity, at: Date.now() });

  useEffect(() => {
    state.current = { p: position, v: velocity, at: Date.now() };
    if (reduced) setValue(position);
  }, [position, velocity, reduced]);

  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = state.current;
      s.p += s.v * dt;
      s.v *= Math.exp(-0.55 * dt);
      if (s.p > 1) {
        s.p = 1;
        s.v = -Math.abs(s.v) * 0.7;
      } else if (s.p < -1) {
        s.p = -1;
        s.v = Math.abs(s.v) * 0.7;
      }
      setValue(s.p);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced]);

  const centered = Math.abs(value) <= 0.2;

  return (
    <span className="wippe">
      <span className="wippe__center" aria-hidden />
      <span
        className={centered ? "wippe__marker wippe__marker--center" : "wippe__marker"}
        style={{ left: `${50 + value * 45}%` }}
        aria-hidden
      />
      <span className="sr-only">
        {centered ? "mittig" : "aus der Mitte"} ({Math.round(value * 100)})
      </span>
    </span>
  );
}
