"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PublicWeltState, WeltOption } from "@/lib/spielewelt/engine";
import { WELT_COLORS, WELT_SHAPES } from "@/lib/spielewelt/engine";
import {
  weltEndSeriesAction,
  weltNextAction,
  weltReadyAction,
  weltResetAction,
  weltStartAction,
} from "@/lib/weltActions";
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

function PadSeries({ room, meId }: { room: PublicWeltState; meId: string }) {
  return (
    <ol className="welt-series welt-series--pad" aria-label="Serientabelle">
      {room.series.rows.map((row) => (
        <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
          <span className="welt-series__place">{row.place}.</span>
          <span className="welt-series__name">{row.name}</span>
          <strong className="welt-series__score">{row.score}</strong>
          <span className="welt-series__last">
            {row.lastPoints === null ? "–" : `+${row.lastPoints}`}
          </span>
        </li>
      ))}
    </ol>
  );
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
  const [error, setError] = useState<string | null>(null);
  const shownAtRef = useRef(0);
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
  }, [room.round, room.phase, room.match]);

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
        body: JSON.stringify({ optionId: option.id, clientMs, round: room.reiz?.round }),
      });
      const data = (await response.json()) as {
        state?: PublicWeltState;
        ms?: number | null;
        error?: string;
      };
      if (!response.ok || !data.state) {
        if (data.state) setRoom(data.state);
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

  const title =
    room.phase === "lobby"
      ? "Bereit?"
      : room.phase === "countdown"
        ? "Gleich"
        : room.phase === "reiz"
          ? `Reiz ${room.round}`
          : room.phase === "aufloesung"
            ? "Auflösung"
            : room.phase === "ergebnis"
              ? "Runde vorbei"
              : "Siegerehrung";

  return (
    <section className="welt-pad">
      <header className="welt-pad__head">
        <div>
          <p className="welt-eyebrow">Spielewelt · Serie</p>
          <h1 className="welt-pad__title">{title}</h1>
        </div>
        <p className="welt-pad__room">
          Raum <strong>{code}</strong>
        </p>
      </header>

      {room.match > 0 ? (
        <p className="welt-pad__progress">
          Runde {room.match}
          {room.phase === "countdown" || room.phase === "reiz" || room.phase === "aufloesung"
            ? ` · Reiz ${Math.max(1, room.round)} von ${room.totalRounds}`
            : ""}{" "}
          · {room.players.length} dabei
        </p>
      ) : (
        <p className="welt-pad__progress">{room.players.length} von {room.seats} Plätzen belegt</p>
      )}

      {room.phase === "lobby" ? (
        <div className="welt-pad__body">
          <p className="welt-muted">
            {room.players.length < 2
              ? "Allein geht es nicht – hol mindestens eine Person dazu."
              : room.allReady
                ? "Alle bereit. Die Gastgeber-Person startet."
                : "Sobald alle bereit sind, kann gestartet werden."}
          </p>

          <ul className="welt-roster welt-roster--pad">
            {room.players.map((player) => (
              <li
                key={player.id}
                className={[
                  "welt-roster__row",
                  player.ready ? "is-ready" : "",
                  player.presence === "weg" ? "is-away" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span className="welt-roster__name">
                  {player.name}
                  {player.id === meId ? " · du" : ""}
                </span>
                <span className="welt-roster__state">
                  {player.presence === "weg" ? "weg" : player.ready ? "bereit" : "wartet"}
                  <span aria-hidden>
                    {player.presence === "weg" ? " ⏸" : player.ready ? " ✓" : " …"}
                  </span>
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
                {room.canStart ? "Runde starten" : "Warten, bis alle bereit sind"}
              </button>
            </form>
          ) : (
            <p className="welt-hint">Gastgeber-Person startet, wenn alle bereit sind.</p>
          )}

          {isHost && !room.allReady && room.players.length >= 2 ? (
            <p className="welt-hint">
              Am TV steht „Trotzdem starten“, falls jemand nicht bereit wird.
            </p>
          ) : null}

          <Link className="welt-link" href="/bereich/spiele">
            Zurück zum Spiele-Hub
          </Link>
        </div>
      ) : null}

      {room.phase === "countdown" ? (
        <div className="welt-pad__body welt-pad__body--center">
          <p className="welt-count welt-count--pad" aria-live="assertive" aria-atomic="true">
            {countdown}
          </p>
          <p className="welt-muted">Finger aufs Feld. Der Reiz steht am TV.</p>
          <p className="welt-pad__score">
            Deine Serie: <strong>{me?.score ?? 0}</strong>
            {me?.lastPoints !== null && me?.lastPoints !== undefined
              ? ` · letzte Runde +${me.lastPoints}`
              : ""}
          </p>
          <PadSeries room={room} meId={meId} />
        </div>
      ) : null}

      {room.phase === "reiz" && room.reiz ? (
        <div className="welt-pad__body">
          <p className="welt-pad__task" aria-live="polite">
            Tippe: <strong>{shapeName(room.reiz.target.shape)}</strong> ·{" "}
            <strong>{colorOf(room.reiz.target.color).name}</strong> ·{" "}
            <strong>{room.reiz.target.word}</strong>
          </p>
          <div className={answered ? "welt-options welt-options--locked" : "welt-options"}>
            {room.reiz.options.map((option) => {
              const isCorrect = room.reveal?.correctOptionId === option.id;
              const mine = answered === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={["welt-option", mine ? "is-mine" : "", isCorrect ? "is-correct" : ""]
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
              : "Ein Tipp zählt – danach ist der Reiz für dich zu."}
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
          <p className="welt-eyebrow">Reiz {room.round}</p>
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
            Deine Serie: <strong>{me?.score ?? 0}</strong>
          </p>
        </div>
      ) : null}

      {room.phase === "ergebnis" ? (
        <div className="welt-pad__body" aria-live="polite">
          <p className="welt-eyebrow">Runde {room.match} vorbei</p>
          <h2 className="welt-pad__verdict">
            {room.series.matchWinners.length > 0
              ? `${room.series.matchWinners[0]} gewinnt die Runde`
              : room.series.matchTied
                ? "Gleichstand"
                : "Runde ohne Sieger"}
          </h2>
          <PadSeries room={room} meId={meId} />
          {isHost ? (
            <div className="welt-actions">
              <form action={weltNextAction}>
                <input type="hidden" name="code" value={code} />
                <button type="submit" className="welt-btn welt-btn--go">
                  Nächste Runde (Punkte behalten)
                </button>
              </form>
              <form action={weltEndSeriesAction}>
                <input type="hidden" name="code" value={code} />
                <button type="submit" className="welt-btn welt-btn--quiet">
                  Siegerehrung
                </button>
              </form>
            </div>
          ) : (
            <p className="welt-hint">Gastgeber-Person entscheidet: nächste Runde oder Siegerehrung.</p>
          )}
          <Link className="welt-link" href="/bereich/spiele">
            Anderes Spiel
          </Link>
        </div>
      ) : null}

      {room.phase === "siegerehrung" ? (
        <div className="welt-pad__body" aria-live="polite">
          <p className="welt-eyebrow">Siegerehrung · {room.match} Runden</p>
          <h2 className="welt-pad__verdict">
            {room.series.leading.length > 0
              ? `${room.series.leading[0]} gewinnt`
              : room.series.leadingTied
                ? "Gleichstand"
                : "Serie beendet"}
          </h2>
          <PadSeries room={room} meId={meId} />
          {isHost ? (
            <div className="welt-actions">
              <form action={weltResetAction}>
                <input type="hidden" name="code" value={code} />
                <button type="submit" className="welt-btn">
                  Nochmal (neue Serie)
                </button>
              </form>
              <form action={weltNextAction}>
                <input type="hidden" name="code" value={code} />
                <button type="submit" className="welt-btn welt-btn--quiet">
                  Neue Runde (Punkte behalten)
                </button>
              </form>
            </div>
          ) : (
            <p className="welt-hint">Gastgeber-Person entscheidet über „nochmal“ oder weiter.</p>
          )}
          <Link className="welt-link" href="/bereich/spiele">
            Anderes Spiel
          </Link>
        </div>
      ) : null}

      <footer className="welt-pad__foot">
        <span>{isGuest ? "Gastmodus · nichts wird gespeichert" : "Punkte bleiben in dieser Serie"}</span>
        <span>{rtt === null ? "Messung …" : `${rtt} ms`}</span>
      </footer>
    </section>
  );
}
