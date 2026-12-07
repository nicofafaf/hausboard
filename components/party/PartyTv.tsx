"use client";

import { useEffect, useState } from "react";
import PartyBoard from "./PartyBoard";
import type { PartyView } from "@/lib/party/game";

function secondsLeft(deadlineAt: number, now: number): number {
  if (!deadlineAt) return 0;
  return Math.max(0, Math.ceil((deadlineAt - now) / 1000));
}

/** Der TV zeigt das Brett, wer dran ist und was gerade passiert. */
export default function PartyTv({ code, initial }: { code: string; initial: PartyView }) {
  const [view, setView] = useState<PartyView>(initial);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let closed = false;
    const load = async () => {
      try {
        const response = await fetch(`/party/api/${code}/state`, { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as PartyView;
        if (!closed && data?.seats) setView(data);
      } catch {
        // Netz weg – der nächste Takt versucht es wieder.
      }
    };
    const poll = window.setInterval(load, 2000);
    const tick = window.setInterval(() => setNow(Date.now()), 500);
    void load();
    return () => {
      closed = true;
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, [code]);

  const left = secondsLeft(view.deadlineAt, now);
  const running = view.phase === "spiel" && view.deadlineAt > 0;

  return (
    <main className="partytv" data-testid="party-tv">
      <header className="partytv__head">
        <div>
          <p className="partytv__eyebrow">
            Partymodus · Runde {view.round} von {view.rounds}
            {view.teamMode ? " · zwei Teams" : ""}
          </p>
          <h1 className="partytv__title">
            {view.phase === "lobby"
              ? "Alle an den Start"
              : view.phase === "abend"
                ? "Der Abend ist gespielt"
                : `${view.turnName} ist dran`}
          </h1>
          {view.dice ? (
            <p className="partydice">
              <strong>{view.dice.roll}</strong>
              <span>
                Feld {view.dice.from + 1} → {view.dice.to + 1}
              </span>
            </p>
          ) : null}
        </div>
        <p className="partytv__code">
          Partie <strong>{code}</strong>
          <span>Handy: /party/{code}</span>
        </p>
      </header>

      <div className="partytv__body">
        <div className="partytv__stage">
          <PartyBoard view={view} />
          {view.lastEvent ? (
            <p className="partyevent">
              <span className="partyevent__tag">Ereignis</span>
              {view.lastEvent.card.text}
            </p>
          ) : null}
        </div>

        <aside className="party-panel">
          <p className="party-panel__title">Wer wann</p>
          <ul className="partyseats">
            {view.seats.map((seat) => (
              <li key={seat.id} className={seat.active ? "partyseat is-active" : "partyseat"}>
                <span className="partyseat__name">
                  {seat.name}
                  {seat.star ? " ★" : ""}
                  {seat.skipTurns > 0 ? " · setzt aus" : ""}
                </span>
                <span className="partyseat__meta">
                  {seat.coins} Münzen · Feld {seat.position + 1}
                  {seat.items.length ? ` · ${seat.items.length} Gegenstände` : ""}
                </span>
              </li>
            ))}
          </ul>

          {running ? (
            <p className="partyclock">
              <span>{left}s</span>
              <span className="partyclock__bar">
                <span className="partyclock__fill" style={{ width: `${(left / 45) * 100}%` }} />
              </span>
            </p>
          ) : null}

          <p className="party-panel__title">Zuletzt</p>
          <ol className="partylog">
            {view.log
              .slice()
              .reverse()
              .map((entry) => (
                <li key={entry.id}>{entry.text}</li>
              ))}
          </ol>
        </aside>
      </div>

      <footer className="partytv__code">
        {view.phase === "lobby" ? "Warten auf Mitspieler – Start am Handy der gastgebenden Person." : null}
        {view.phase === "spiel" ? "Nach 45 Sekunden würfelt der Server selbst." : null}
        {view.phase === "abend" ? "Acht Runden sind gespielt. Guter Abend." : null}
      </footer>
    </main>
  );
}
