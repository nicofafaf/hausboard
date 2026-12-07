"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PublicWeltState, WeltOption } from "@/lib/spielewelt/engine";
import { WELT_COLORS, WELT_SHAPES } from "@/lib/spielewelt/engine";
import { weltReadyAction, weltRestartAction, weltStartAction } from "@/lib/weltActions";
import WeltShape from "./WeltShape";
import { useWeltRoom } from "./useWeltRoom";

function colorOf(id: string) {
  return WELT_COLORS.find((color) => color.id === id) ?? WELT_COLORS[0];
}
function shapeName(id: string) {
  return WELT_SHAPES.find((shape) => shape.id === id)?.name ?? id;
}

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

export default function WeltPad({
  code,
  initial,
  meId,
  isGuest,
}: {
  code: string;
  initial: PublicWeltState;
  meId: string;
  isGuest: boolean;
}) {
  const { room, rtt, setRoom } = useWeltRoom(code, "play", initial, meId);
  const [pending, setPending] = useState<string | null>(null);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const shownAtRef = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const serverNow = useServerClock(room.now);
  const me = room.me;
  const isHost = room.hostId === meId;
  const answered = me?.answeredOptionId ?? pending;
  const countdown =
    room.phase === "countdown" && room.nextAt !== null
      ? Math.max(1, Math.ceil((room.nextAt - serverNow) / 1000))
      : null;

  useEffect(() => {
    setLastMs(null);
    setPending(null);
    setError(null);
    if (room.phase === "reiz") shownAtRef.current = performance.now();
  }, [room.round, room.phase]);

  const answer = async (option: WeltOption) => {
    if (room.phase !== "reiz" || answered) return;
    setPending(option.id);
    setError(null);
    const sentAt = performance.now();
    const clientMs = Math.max(0, Math.round(sentAt - (shownAtRef.current || sentAt)));
    try {
      const response = await fetch(`/api/welt/${code}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          optionId: option.id,
          clientMs,
        }),
      });
      const data = (await response.json()) as {
        state?: PublicWeltState;
        ms?: number | null;
        error?: string;
      };
      if (!response.ok || !data.state) {
        setError(data.error ?? "Antwort kam nicht an.");
        setPending(null);
        return;
      }
      setRoom(data.state);
      setLastMs(typeof data.ms === "number" ? data.ms : null);
    } catch {
      setError("Verbindung weg – versuch es noch einmal.");
      setPending(null);
    }
  };

  return (
    <section className="welt-pad">
      <header className="welt-pad__head">
        <div>
          <p className="welt-eyebrow">Spielewelt</p>
          <h1 className="welt-pad__title">
            {room.phase === "lobby"
              ? "Bereit?"
              : room.phase === "countdown"
                ? "Gleich"
                : room.phase === "reiz"
                  ? `Runde ${room.round}`
                  : room.phase === "aufloesung"
                    ? "Auflösung"
                    : "Ergebnis"}
          </h1>
        </div>
        <p className="welt-pad__room">
          Raum <strong>{code}</strong>
        </p>
      </header>

      {room.phase !== "lobby" && room.phase !== "ergebnis" ? (
        <p className="welt-pad__progress">
          Runde {room.round} von {room.totalRounds} · {room.players.length} dabei
        </p>
      ) : null}

      {room.phase === "lobby" ? (
        <div className="welt-pad__body">
          <p className="welt-muted">
            {room.players.length < 2
              ? "Allein geht es nicht – hol mindestens eine Person dazu."
              : "Sobald alle bereit sind, startet die Gastgeber-Person."}
          </p>
          <ul className="welt-roster welt-roster--pad">
            {room.players.map((player) => (
              <li key={player.id} className={player.ready ? "welt-roster__row is-ready" : "welt-roster__row"}>
                <span className="welt-roster__name">
                  {player.name}
                  {player.id === meId ? " · du" : ""}
                  {player.id === room.hostId ? " · Gastgeber" : ""}
                </span>
                <span className={player.online ? "welt-roster__state" : "welt-roster__state is-offline"}>
                  {player.ready ? "bereit" : "wartet"}
                  <span aria-hidden>{player.ready ? " ✓" : " …"}</span>
                </span>
              </li>
            ))}
          </ul>

          <form action={weltReadyAction}>
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="ready" value={me?.ready ? "0" : "1"} />
            <button type="submit" className={me?.ready ? "welt-btn welt-btn--quiet" : "welt-btn"}>
              {me?.ready ? "Doch nicht bereit" : "Ich bin bereit"}
            </button>
          </form>

          {isHost ? (
            <form action={weltStartAction}>
              <input type="hidden" name="code" value={code} />
              <button type="submit" className="welt-btn welt-btn--go" disabled={!room.canStart}>
                {room.canStart ? "Blitzduell starten" : "Warten, bis alle bereit sind"}
              </button>
            </form>
          ) : (
            <p className="welt-hint">Gastgeber-Person startet, wenn alle bereit sind.</p>
          )}

          <Link className="welt-link" href="/spiele">
            Zurück zum Spiele-Hub
          </Link>
        </div>
      ) : null}

      {room.phase === "countdown" ? (
        <div className="welt-pad__body welt-pad__body--center">
          <p className="welt-count welt-count--pad" aria-live="assertive" aria-atomic="true">
            {countdown}
          </p>
          <p className="welt-muted">Finger aufs Feld. Nicht aufs Handy schauen – der Reiz steht am TV.</p>
          <p className="welt-pad__score">
            Dein Punktestand: <strong>{me?.score ?? 0}</strong>
          </p>
        </div>
      ) : null}

      {room.phase === "reiz" && room.reiz ? (
        <div className="welt-pad__body">
          <p className="welt-pad__task" aria-live="polite">
            Tippe: <strong>{shapeName(room.reiz.target.shape)}</strong> ·{" "}
            <strong>{colorOf(room.reiz.target.color).name}</strong> ·{" "}
            <strong>{room.reiz.target.word}</strong>
          </p>
          <div
            className={
              answered ? "welt-options welt-options--locked" : "welt-options"
            }
          >
            {room.reiz.options.map((option) => {
              const isCorrect = room.reveal?.correctOptionId === option.id;
              const mine = answered === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={[
                    "welt-option",
                    mine ? "is-mine" : "",
                    isCorrect ? "is-correct" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  style={{ color: colorOf(option.color).hex }}
                  disabled={Boolean(answered)}
                  onClick={() => void answer(option)}
                  aria-label={`${shapeName(option.shape)}, ${colorOf(option.color).name}, ${option.word}`}
                >
                  <WeltShape shape={option.shape} size={40} className="welt-option__shape" />
                  <span className="welt-option__word">{option.word}</span>
                  <span className="welt-option__meta">
                    {shapeName(option.shape)} · {colorOf(option.color).name}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="welt-pad__status" role="status">
            {answered
              ? lastMs !== null
                ? `Getippt in ${lastMs} ms. Warte auf die anderen.`
                : "Getippt. Warte auf die anderen."
              : "Ein Tipp zählt – danach ist die Runde für dich zu."}
          </p>
          {error ? (
            <p className="welt-notice" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      {room.phase === "aufloesung" && room.reveal ? (
        <div className="welt-pad__body welt-pad__body--center" aria-live="polite">
          <p className="welt-eyebrow">Runde {room.round}</p>
          <h2 className="welt-pad__verdict">
            {me?.answeredOptionId === room.reveal.correctOptionId
              ? "Richtig!"
              : me?.answeredOptionId
                ? "Knapp daneben"
                : "Nicht getippt"}
          </h2>
          <p className="welt-muted">
            {room.reveal.winnerNames.length > 0
              ? `${room.reveal.winnerNames.join(" & ")} holt den Punkt${
                  room.reveal.ms !== null ? ` (${room.reveal.ms} ms)` : ""
                }.`
              : "Diesmal war niemand richtig."}
          </p>
          <div className="welt-correct">
            <WeltShape
              shape={room.reveal.correct.shape}
              size={40}
              className="welt-correct__shape"
              style={{ color: colorOf(room.reveal.correct.color).hex }}
            />
            <span>
              {shapeName(room.reveal.correct.shape)} ·{" "}
              {colorOf(room.reveal.correct.color).name} · {room.reveal.correct.word}
            </span>
          </div>
          <p className="welt-pad__score">
            Dein Punktestand: <strong>{me?.score ?? 0}</strong>
          </p>
        </div>
      ) : null}

      {room.phase === "ergebnis" ? (
        <div className="welt-pad__body" aria-live="polite">
          <p className="welt-eyebrow">Nach fünf Runden</p>
          <h2 className="welt-pad__verdict">
            {room.ranking[0]?.name === meId ? "Du gewinnst" : `${room.ranking[0]?.name ?? "Niemand"} gewinnt`}
          </h2>
          <ol className="welt-scores">
            {room.ranking.map((row) => (
              <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
                <span>
                  {row.place}. {row.name}
                </span>
                <strong>{row.score}</strong>
              </li>
            ))}
          </ol>
          {isHost ? (
            <form action={weltRestartAction}>
              <input type="hidden" name="code" value={code} />
              <button type="submit" className="welt-btn">
                Noch einmal
              </button>
            </form>
          ) : (
            <p className="welt-hint">Gastgeber-Person entscheidet über „noch einmal“.</p>
          )}
          <Link className="welt-link" href="/spiele">
            Anderes Spiel
          </Link>
        </div>
      ) : null}

      <footer className="welt-pad__foot">
        <span>{isGuest ? "Gastmodus · nichts wird gespeichert" : "Punkte bleiben in dieser Runde"}</span>
        <span>{rtt === null ? "Messung …" : `${rtt} ms`}</span>
      </footer>
    </section>
  );
}
