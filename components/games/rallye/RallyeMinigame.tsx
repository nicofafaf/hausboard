"use client";

import { useEffect, useRef, useState } from "react";
import type { MinigameResultRow } from "@/lib/games/rallye/minigames/framework";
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

/** Punkte und Platz aus der serverseitigen Reihenfolge – nie aus Client-Zählung. */
function platzUndPunkte(rows: MinigameResultRow[], index: number): { place: string; points: number } {
  const valids = rows.filter((row) => row.valid !== false);
  const top = valids[0]?.score;
  const second = valids.find((row) => row.score !== top)?.score;
  const row = rows[index];
  if (!row || row.valid === false) return { place: "ohne Eingabe", points: 0 };
  if (row.score === top) return { place: "Platz 1", points: 2 };
  if (second !== undefined && row.score === second) return { place: "Platz 2", points: 1 };
  return { place: `Platz ${index + 1}`, points: 0 };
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
        {minigame.detail ? <p className="rallye-mini__frage">{minigame.detail}</p> : null}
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
          {minigame.result.rows[0]?.valid === false
            ? "Niemand hat mitgemacht"
            : `${minigame.result.rows[0]?.name ?? "Niemand"} gewinnt`}
        </h1>
        {minigame.result.loesung ? (
          <p className="rallye-mini__loesung">
            Antwort: <strong>{minigame.result.loesung}</strong>
          </p>
        ) : null}
        <ol className="rallye-mini__result">
          {minigame.result.rows.map((row, index) => {
            const { place, points } = platzUndPunkte(minigame.result!.rows, index);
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
        <p className="rallye-mini__hint">Weiter geht es gleich …</p>
      </section>
    );
  }

  const seconds = Math.max(0, Math.ceil((minigame.endsAt - now) / 1000));

  if (minigame.id === "schaetzung") {
    const getippt = minigame.players.filter((row) => row.done).length;
    return (
      <section className="rallye-mini rallye-mini--schaetzung">
        <header className="rallye-mini__head">
          <div>
            <p className="rallye-mini__eyebrow">Schätzfrage</p>
            <h1 className="rallye-mini__frage">{minigame.detail ?? ""}</h1>
          </div>
          <p className="rallye-mini__countdown" role="status">
            {seconds}
            <span className="rallye-mini__countdown-label">Sekunden</span>
          </p>
        </header>
        <ul className="schaetzung__list">
          {minigame.players.map((row) => (
            <li key={row.playerId} className={row.done ? "is-done" : undefined}>
              <span className="schaetzung__name">{row.name}</span>
              <span className="schaetzung__state">{row.done ? "hat getippt" : "denkt noch"}</span>
            </li>
          ))}
        </ul>
        <p className="rallye-mini__hint">
          {getippt} von {minigame.players.length} haben eine Zahl abgegeben.
        </p>
      </section>
    );
  }

  if (minigame.id === "farbfolge") {
    const reihe = minigame.reihe ?? [];
    return (
      <section className="rallye-mini rallye-mini--farbfolge">
        <header className="rallye-mini__head">
          <div>
            <p className="rallye-mini__eyebrow">Farbfolge</p>
            <h1 className="rallye-mini__title">Tippe nach, was du siehst</h1>
          </div>
          <p className="rallye-mini__countdown" role="status">
            {seconds}
            <span className="rallye-mini__countdown-label">Sekunden</span>
          </p>
        </header>
        <ol className="farbfolge__reihe" aria-label="Sichtbare Farben">
          {reihe.map((farbe, index) => (
            <li
              key={index}
              className={`farbfolge__chip farbfolge__chip--${farbe}`}
              aria-label={`Farbe ${index + 1}`}
            />
          ))}
        </ol>
        <ul className="farbfolge__rows">
          {minigame.players.map((row) => (
            <li key={row.playerId} className="farbfolge__row">
              <span className="farbfolge__name">{row.name}</span>
              <span className="farbfolge__bar" aria-hidden>
                <span style={{ width: `${Math.min(100, (row.score / 8) * 100)}%` }} />
              </span>
              <span className="farbfolge__score">{row.label}</span>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (minigame.id === "zeiger") {
    return (
      <section className="rallye-mini rallye-mini--zeiger">
        <header className="rallye-mini__head">
          <div>
            <p className="rallye-mini__eyebrow">Zeiger stoppen</p>
            <h1 className="rallye-mini__title">Wer trifft die Mitte?</h1>
          </div>
          <p className="rallye-mini__countdown" role="status">
            {seconds}
            <span className="rallye-mini__countdown-label">Sekunden</span>
          </p>
        </header>
        <ul className="zeiger__rows">
          {minigame.players.map((row) => (
            <li key={row.playerId} className="zeiger__row">
              <span className="zeiger__name">{row.name}</span>
              <ZeigerTrack
                position={row.position ?? 0}
                velocity={row.velocity ?? 0}
                stopped={row.stopped === true}
                reduced={reduced}
              />
              <span className={row.stopped ? "zeiger__value is-stopped" : "zeiger__value"}>
                {row.stopped ? row.label : "läuft"}
              </span>
            </li>
          ))}
        </ul>
        <p className="rallye-mini__hint">Einmal tippen – der Zeitpunkt zählt am Server.</p>
      </section>
    );
  }

  const maxScore = Math.max(1, ...minigame.players.map((row) => row.score));

  if (minigame.id === "wippe") {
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
        <p className="rallye-mini__hint">Alle spielen gleichzeitig. Tippen am Handy.</p>
      </section>
    );
  }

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
      <p className="rallye-mini__hint">Alle spielen gleichzeitig. Tippen am Handy.</p>
    </section>
  );
}

/**
 * Zeiger am TV: Der Ausschlag und die Richtung kommen vom Server, die Bewegung
 * dazwischen rechnet der Bildschirm weiter. Gestoppte Zeiger bleiben stehen.
 */
function ZeigerTrack({
  position,
  velocity,
  stopped,
  reduced,
}: {
  position: number;
  velocity: number;
  stopped: boolean;
  reduced: boolean;
}) {
  const [value, setValue] = useState(position);
  const state = useRef({ p: position, v: velocity });

  useEffect(() => {
    state.current = { p: position, v: velocity };
    if (reduced || stopped) setValue(position);
  }, [position, velocity, reduced, stopped]);

  useEffect(() => {
    if (reduced || stopped) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = state.current;
      s.p += s.v * dt * 1000;
      if (s.p > 1) {
        s.p = 1;
        s.v = -Math.abs(s.v);
      } else if (s.p < -1) {
        s.p = -1;
        s.v = Math.abs(s.v);
      }
      setValue(s.p);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced, stopped]);

  const near = Math.abs(value) <= 0.08;

  return (
    <span className="zeiger" aria-hidden>
      <span className="zeiger__middle" />
      <span
        className={near ? "zeiger__marker zeiger__marker--near" : "zeiger__marker"}
        style={{ left: `${50 + value * 46}%` }}
      />
    </span>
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
