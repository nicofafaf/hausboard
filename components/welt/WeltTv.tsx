"use client";

import { useEffect, useState } from "react";
import type { PublicWeltState } from "@/lib/spielewelt/engine";
import { WELT_COLORS, WELT_SHAPES } from "@/lib/spielewelt/engine";
import WeltShape from "./WeltShape";
import { useWeltRoom } from "./useWeltRoom";

function colorOf(id: string) {
  return WELT_COLORS.find((color) => color.id === id) ?? WELT_COLORS[0];
}
function shapeName(id: string) {
  return WELT_SHAPES.find((shape) => shape.id === id)?.name ?? id;
}

/** Serveruhr statt Handyuhr: Uhren können Minuten auseinanderliegen. */
function useServerClock(serverNow: number): number {
  const [offset, setOffset] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setOffset(serverNow - Date.now());
  }, [serverNow]);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 200);
    return () => window.clearInterval(timer);
  }, []);
  void tick;
  return Date.now() + offset;
}

export default function WeltTv({ code, initial }: { code: string; initial: PublicWeltState }) {
  const { room, rtt } = useWeltRoom(code, "tv", initial, null);
  const serverNow = useServerClock(room.now);
  const round = room.players.length;
  const answered = room.answeredIds.length;
  const seconds =
    room.nextAt === null ? null : Math.max(0, Math.ceil((room.nextAt - serverNow) / 1000));
  const countdown =
    room.phase === "countdown" && room.nextAt !== null
      ? Math.max(1, Math.ceil((room.nextAt - serverNow) / 1000))
      : null;

  return (
    <main className={`welt-tv welt-tv--${room.phase}`}>
      <div className="welt-tv__spots" aria-hidden />

      <header className="welt-tv__head">
        <p className="welt-tv__brand">Spielewelt · Blitzduell</p>
        <p className="welt-tv__room">
          Raum <strong>{room.code}</strong>
          {room.phase !== "lobby" ? (
            <span className="welt-tv__round">
              Runde {Math.max(1, room.round)} von {room.totalRounds}
            </span>
          ) : null}
        </p>
        <p className="welt-tv__latency" title="Gemessene Rundlaufzeit dieses Bildschirms">
          {rtt === null ? "Verbindung …" : `Verbindung ${rtt} ms`}
        </p>
      </header>

      {room.phase === "lobby" ? (
        <section className="welt-stage welt-stage--lobby">
          <div className="welt-lobby__left">
            <p className="welt-eyebrow">Heute Abend</p>
            <h1 className="welt-title">Spielewelt</h1>
            <p className="welt-lead">
              Am Handy bereit machen. Gestartet wird, wenn alle bereit sind – von der
              Gastgeber-Person.
            </p>
            <div className="welt-code">
              <p className="welt-code__label">Raumcode</p>
              <p className="welt-code__digits" aria-label={`Raumcode ${room.code}`}>
                {room.code.split("").join(" ")}
              </p>
              <p className="welt-code__path">/spiele/welt/beitreten</p>
            </div>
          </div>

          <div className="welt-lobby__right">
            <h2 className="welt-h2">
              Dabei <span className="welt-muted">({room.players.length} von 8)</span>
            </h2>
            <ul className="welt-roster">
              {room.players.map((player) => (
                <li key={player.id} className={player.ready ? "welt-roster__row is-ready" : "welt-roster__row"}>
                  <span className="welt-roster__name">{player.name}</span>
                  <span className={player.online ? "welt-roster__state" : "welt-roster__state is-offline"}>
                    {player.ready ? "bereit" : "wartet"}
                    <span aria-hidden>{player.ready ? " ✓" : " …"}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="welt-hint" role="status">
              {round < 2
                ? "Mindestens zwei Personen – der Code steht oben."
                : room.canStart
                  ? "Alle bereit. Jetzt am Handy starten."
                  : "Wartet noch auf alle."}{" "}
              Gäste brauchen kein Konto.
            </p>
          </div>
        </section>
      ) : null}

      {room.phase === "countdown" ? (
        <section className="welt-stage welt-stage--center">
          <p className="welt-eyebrow">Runde {room.round} von {room.totalRounds}</p>
          <p className="welt-count" aria-live="assertive" aria-atomic="true">
            {countdown}
          </p>
          <p className="welt-lead">Finger bereit. Gleich erscheint der Reiz.</p>
          <ol className="welt-scores welt-scores--compact">
            {room.ranking.map((row) => (
              <li key={row.playerId}>
                <span>{row.name}</span>
                <strong>{row.score}</strong>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {room.phase === "reiz" && room.reiz ? (
        <section className="welt-stage welt-stage--reiz">
          <div className="welt-reiz__target">
            <p className="welt-eyebrow">Finde diese Kombination</p>
            <div
              className="welt-target"
              style={{ color: colorOf(room.reiz.target.color).hex }}
            >
              <WeltShape
                shape={room.reiz.target.shape}
                size={140}
                className="welt-target__shape"
              />
              <div>
                <p className="welt-target__word">{room.reiz.target.word}</p>
                <p className="welt-target__meta">
                  {shapeName(room.reiz.target.shape)} · {colorOf(room.reiz.target.color).name}
                </p>
              </div>
            </div>
          </div>
          <div className="welt-reiz__side">
            <p className="welt-timer" aria-live="polite">
              {seconds ?? 0} s
            </p>
            <p className="welt-muted">
              {answered} von {room.players.length} haben getippt
            </p>
            <ol className="welt-scores welt-scores--compact">
              {room.ranking.map((row) => (
                <li key={row.playerId}>
                  <span>{row.name}</span>
                  <strong>{row.score}</strong>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {room.phase === "aufloesung" && room.reveal ? (
        <section className="welt-stage welt-stage--result" aria-live="polite">
          <p className="welt-eyebrow">Runde {room.round} · Auflösung</p>
          <h1 className="welt-title">
            {room.reveal.winnerNames.length > 0
              ? room.reveal.winnerNames.join(" & ")
              : "Niemand war richtig"}
          </h1>
          <p className="welt-lead">
            {room.reveal.ms !== null
              ? `${room.reveal.ms} ms ab Reiz – gemessen am Server.`
              : "Keine gültige Antwort in dieser Runde."}
          </p>
          <div className="welt-correct">
            <WeltShape
              shape={room.reveal.correct.shape}
              size={56}
              className="welt-correct__shape"
              style={{ color: colorOf(room.reveal.correct.color).hex }}
            />
            <span>
              {shapeName(room.reveal.correct.shape)} · {colorOf(room.reveal.correct.color).name} ·{" "}
              {room.reveal.correct.word}
            </span>
          </div>
          <ol className="welt-scores">
            {room.ranking.map((row) => (
              <li key={row.playerId}>
                <span>{row.name}</span>
                <strong>{row.score}</strong>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {room.phase === "ergebnis" ? (
        <section className="welt-stage welt-stage--final" aria-live="polite">
          <p className="welt-eyebrow">Nach fünf Runden</p>
          <h1 className="welt-title">
            {room.ranking[0] ? `${room.ranking[0].name} gewinnt` : "Runde vorbei"}
          </h1>
          <ol className="welt-podium">
            {room.ranking.map((row, index) => (
              <li key={row.playerId} className={index === 0 ? "is-first" : undefined}>
                <span className="welt-podium__place">{row.place}.</span>
                <span className="welt-podium__name">{row.name}</span>
                <strong className="welt-podium__score">{row.score}</strong>
              </li>
            ))}
          </ol>
          <p className="welt-lead">Nochmal? Die Gastgeber-Person startet am Handy.</p>
        </section>
      ) : null}
    </main>
  );
}
