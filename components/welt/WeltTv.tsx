"use client";

import { useEffect, useState } from "react";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import type { PublicWeltState } from "@/lib/spielewelt/engine";
import { WELT_COLORS, WELT_SHAPES } from "@/lib/spielewelt/engine";
import { weltStartAction } from "@/lib/weltActions";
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

function SeriesTable({ room }: { room: PublicWeltState }) {
  const top = room.series.rows[0]?.score ?? 0;
  const leaders = room.series.rows.filter((row) => row.score === top).length;
  const highlight = top > 0 && leaders === 1;
  return (
    <ol className="welt-series" aria-label="Serientabelle">
      <li className="welt-series__head" aria-hidden>
        <span>Platz</span>
        <span>Name</span>
        <span>Punkte</span>
        <span>Letzte Runde</span>
      </li>
      {room.series.rows.map((row) => (
                  <li
            key={row.playerId}
            className={highlight && row.place === 1 ? "is-first" : undefined}
          >
          <span className="welt-series__place">{row.place}.</span>
          <span className="welt-series__name">{row.name}</span>
          <strong className="welt-series__score">{row.score}</strong>
          <span
            className="welt-series__last"
            aria-label={
              row.lastPoints === null
                ? "Noch keine Runde gespielt"
                : `Letzte Runde ${row.lastPoints} Punkte`
            }
          >
            {row.lastPoints === null ? "–" : `+${row.lastPoints}`}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function WeltTv({
  code,
  initial,
  canForceStart,
}: {
  code: string;
  initial: PublicWeltState;
  canForceStart: boolean;
}) {
  const { room, rtt } = useWeltRoom(code, "tv", initial, null);
  const serverNow = useServerClock(room.now);
  const answered = room.answeredIds.length;
  const seconds =
    room.nextAt === null ? null : Math.max(0, Math.ceil((room.nextAt - serverNow) / 1000));
  const countdown =
    room.phase === "countdown" && room.nextAt !== null
      ? Math.max(1, Math.ceil((room.nextAt - serverNow) / 1000))
      : null;
  const freeSeats = Math.max(0, room.seats - room.players.length);

  return (
    <main className={`welt-tv welt-tv--${room.phase}`}>
      <div className="welt-tv__spots" aria-hidden />

      <header className="welt-tv__head">
        <p className="welt-tv__brand">Spielewelt · Blitzduell</p>
        <p className="welt-tv__room">
          Raum <strong>{room.code}</strong>
          {room.match > 0 ? (
            <span className="welt-tv__round">
              Runde {room.match}
              {room.phase === "countdown" || room.phase === "reiz" || room.phase === "aufloesung"
                ? ` · Reiz ${Math.max(1, room.round)} von ${room.totalRounds}`
                : ""}
            </span>
          ) : null}
        </p>
        <p className="welt-tv__latency" title="Gemessene Rundlaufzeit dieses Bildschirms">
          {rtt === null ? "Verbindung …" : `Verbindung ${rtt} ms`}
        </p>
      </header>

      <p className="welt-notice-line" role="status" aria-live="polite">
        {room.notice ? `${room.notice.name} ist zurück` : ""}
      </p>

      {room.phase === "lobby" ? (
        <section className="welt-stage welt-stage--lobby">
          <div className="welt-lobby__left">
            <p className="welt-eyebrow">Heute Abend · Serie</p>
            <h1 className="welt-title">Spielewelt</h1>
            <p className="welt-lead">
              {room.allReady && room.players.length >= 2
                ? "Alle bereit. Jetzt am Handy starten."
                : "Am Handy bereit machen. Start, sobald alle bereit sind – oder bewusst mit „Trotzdem starten“."}
            </p>
            <div className="welt-code">
              <p className="welt-code__label">Raumcode</p>
              <p className="welt-code__digits" aria-label={`Raumcode ${room.code}`}>
                {room.code.split("").join(" ")}
              </p>
              <p className="welt-code__path">/spiele/welt/beitreten</p>
            </div>

            {canForceStart && !room.allReady && room.players.length >= 2 ? (
              <form action={weltStartAction} className="welt-force">
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="force" value="1" />
                <button type="submit" className="welt-btn welt-btn--quiet">
                  Trotzdem starten
                </button>
                <span className="welt-force__hint">
                  Nicht alle sind bereit – die Runde startet ohne sie.
                </span>
              </form>
            ) : null}
          </div>

          <div className="welt-lobby__right">
            <h2 className="welt-h2">
              Dabei <span className="welt-muted">({room.players.length} von {room.seats})</span>
            </h2>
            <ul className="welt-seats">
              {room.players.map((player) => (
                <li
                  key={player.id}
                  className={[
                    "welt-seat",
                    player.ready ? "is-ready" : "",
                    player.presence === "weg" ? "is-away" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <AvatarPortrait seed={player.avatarSeed} className="welt-seat__figure" />
                  <span className="welt-seat__name">{player.name}</span>
                  <span className="welt-seat__state">
                    {player.presence === "weg"
                      ? "weg"
                      : player.ready
                        ? "bereit"
                        : "wartet"}
                    <span aria-hidden>
                      {player.presence === "weg" ? " ⏸" : player.ready ? " ✓" : " …"}
                    </span>
                  </span>
                </li>
              ))}
              {Array.from({ length: freeSeats }, (_, index) => (
                <li key={`frei-${index}`} className="welt-seat is-free">
                  <span className="welt-seat__figure welt-seat__figure--free" aria-hidden>
                    +
                  </span>
                  <span className="welt-seat__name">frei</span>
                  <span className="welt-seat__state">Platz {room.players.length + index + 1}</span>
                </li>
              ))}
            </ul>
            <p className="welt-hint">
              {room.players.length < 2
                ? "Mindestens zwei Personen – der Code steht oben."
                : room.allReady
                  ? "Alle bereit. Gestartet wird am Handy."
                  : "Bereit drücken am Handy; am TV kann die Gastgeber-Person auch trotzdem starten."}
            </p>
            {room.match > 0 ? <SeriesTable room={room} /> : null}
          </div>
        </section>
      ) : null}

      {room.phase === "countdown" ? (
        <section className="welt-stage welt-stage--center">
          <p className="welt-eyebrow">
            Runde {room.match} · Reiz {room.round} von {room.totalRounds}
          </p>
          <p className="welt-count" aria-live="assertive" aria-atomic="true">
            {countdown}
          </p>
          <p className="welt-lead">Finger bereit. Gleich erscheint der Reiz.</p>
          <SeriesTable room={room} />
        </section>
      ) : null}

      {room.phase === "reiz" && room.reiz ? (
        <section className="welt-stage welt-stage--reiz">
          <div className="welt-reiz__target">
            <p className="welt-eyebrow">Finde diese Kombination</p>
            <div className="welt-target" style={{ color: colorOf(room.reiz.target.color).hex }}>
              <WeltShape shape={room.reiz.target.shape} size={140} className="welt-target__shape" />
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
            <SeriesTable room={room} />
          </div>
        </section>
      ) : null}

      {room.phase === "aufloesung" && room.reveal ? (
        <section className="welt-stage welt-stage--result" aria-live="polite">
          <p className="welt-eyebrow">
            Runde {room.match} · Reiz {room.round}
          </p>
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
          <SeriesTable room={room} />
        </section>
      ) : null}

      {room.phase === "ergebnis" ? (
        <section className="welt-stage welt-stage--final" aria-live="polite">
          <p className="welt-eyebrow">Runde {room.match} vorbei</p>
          <h1 className="welt-title">
            {room.series.matchWinners.length > 0
              ? `${room.series.matchWinners[0]} gewinnt die Runde`
              : room.series.matchTied
                ? "Gleichstand"
                : "Runde ohne Sieger"}
          </h1>
          <p className="welt-lead">Serie läuft weiter – entschieden wird am Handy.</p>
          <SeriesTable room={room} />
          <p className="welt-hint">
            „Nächste Runde“ behält die Punkte. „Siegerehrung“ beendet die Serie.
          </p>
        </section>
      ) : null}

      {room.phase === "siegerehrung" ? (
        <section className="welt-stage welt-stage--final" aria-live="polite">
          <p className="welt-eyebrow">Siegerehrung · {room.match} Runden</p>
          <h1 className="welt-title">
            {room.series.leading.length > 0
              ? `${room.series.leading[0]} gewinnt die Serie`
              : room.series.leadingTied
                ? "Gleichstand"
                : "Serie beendet"}
          </h1>
          <SeriesTable room={room} />
          <p className="welt-hint">
            „Nochmal“ beginnt eine neue Serie bei null. „Neue Runde“ spielt mit den alten
            Punkten weiter.
          </p>
        </section>
      ) : null}
    </main>
  );
}
