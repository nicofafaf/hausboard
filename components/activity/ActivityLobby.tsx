"use client";

/**
 * Activity-Lobby am TV: Code und QR groß, Hinweis für das Handy, rechts die
 * Spalte „Wer ist dabei“ und die Leitung (Runden, Zeit, Start, schließen).
 * Bedienung nur mit Pfeiltasten und OK. Nach dem Start übernimmt ActivityTv.
 */
import { useEffect, useRef, useState } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import type { PublicActivityState } from "@/lib/activity/engine";
import {
  activityFarbeInfo,
  activityFigurSeed,
} from "@/lib/activity/figuren";
import type { LobbyView } from "@/lib/lobby/kinds";
import "./activity-menu.css";

const BG = "/art/keyart/start/activity-detail.jpg";
const PLAYER_PAGE_SIZE = 5;

export default function ActivityLobby({
  lobby,
  control,
  busy,
  error,
}: {
  lobby: LobbyView;
  control: (action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  busy: boolean;
  error: string | null;
}) {
  const activity: PublicActivityState | null = lobby.activity;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<HTMLButtonElement | null>(null);
  const [origin, setOrigin] = useState("");
  const [page, setPage] = useState(0);
  useTvFocus(rootRef);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    setPage(0);
  }, [lobby.code]);

  useEffect(() => {
    const id = window.setTimeout(() => startRef.current?.focus({ preventScroll: true }), 40);
    return () => window.clearTimeout(id);
  }, [lobby.code]);

  // OK auf der Fernbedienung ist Enter.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "OK") return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        rootRef.current?.contains(active) &&
        (active.tagName === "BUTTON" || active.tagName === "A")
      ) {
        event.preventDefault();
        active.click();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  if (!activity) return null;

  const players = activity.players;
  const pageCount = Math.max(1, Math.ceil(players.length / PLAYER_PAGE_SIZE));
  const safePage = Math.min(Math.max(0, page), pageCount - 1);
  const pagePlayers = players.slice(safePage * PLAYER_PAGE_SIZE, safePage * PLAYER_PAGE_SIZE + PLAYER_PAGE_SIZE);
  const host = origin ? new URL(origin).host : "hausnsu.de";
  const qrText = origin ? `${origin}/verbinden?code=${lobby.code}` : "";
  const readyCount = players.filter((player) => player.bereit).length;
  const status = activity.canStart
    ? "Alles bereit"
    : players.length === 0
      ? "Noch niemand da"
      : readyCount === 0
        ? "Warte auf zwei fertige Personen"
        : `Warte auf zwei fertige Personen · ${readyCount} bereit`;

  return (
    <TvKeyart
      page="activity"
      klassisch
      bg={BG}
      titel="Neue Partie"
      status="Am Handy beitreten und mitspielen."
      feld={`Code ${lobby.code}`}
      aktiv="lobby"
      ariaLabel="Activity Lobby am TV"
      stageLabel="Lobby"
    >
      <div
        className="act-lobby"
        ref={rootRef}
        data-act-tv-phase="lobby"
        data-act-lobby-code={lobby.code}
      >
        <section className="act-lobby__join" aria-label="Code zum Verbinden">
          <div className="act-lobby__codebox">
            <p
              className="act-lobby__code"
              data-act-tv-code={lobby.code}
              data-act-lobby-code-value
              aria-label={`Code ${lobby.code}`}
            >
              {lobby.code}
            </p>
            {qrText ? (
              <img
                className="act-lobby__qr"
                src={`/api/qr?text=${encodeURIComponent(qrText)}`}
                width={180}
                height={180}
                alt="QR-Code zum Verbinden"
                data-act-lobby-qr
                data-lobby-qr
              />
            ) : (
              <span className="act-lobby__qr act-lobby__qr--empty" aria-hidden="true" />
            )}
          </div>
          <p className="act-lobby__hint">
            Am Handy: <strong>{host}/verbinden</strong>
          </p>
          <p className="act-lobby__hint act-lobby__hint--sub">
            QR scannen oder den Code eingeben.
          </p>
        </section>

        <section className="act-lobby__leute" aria-label="Wer ist dabei">
          <div className="act-lobby__head">
            <h2 className="act-lobby__h2">Wer ist dabei</h2>
            {pageCount > 1 ? (
              <div className="act-lobby__pager" role="group" aria-label="Weitere Personen">
                <button
                  type="button"
                  className="act-lobby__pagebtn"
                  data-act-player-page="prev"
                  aria-label="Vorige Personen"
                  disabled={busy || safePage === 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  Zurück
                </button>
                <span className="act-lobby__pageno" data-act-player-page-no>
                  {safePage + 1} / {pageCount}
                </span>
                <button
                  type="button"
                  className="act-lobby__pagebtn"
                  data-act-player-page="next"
                  aria-label="Weitere Personen"
                  disabled={busy || safePage >= pageCount - 1}
                  onClick={() => setPage(safePage + 1)}
                >
                  Weiter
                </button>
              </div>
            ) : (
              <span className="act-lobby__count" data-act-lobby-count>
                {players.length}
              </span>
            )}
          </div>

          {players.length === 0 ? (
            <p className="act-lobby__empty" data-act-lobby-empty>
              Noch niemand. Der Code steht links.
            </p>
          ) : (
            <ul className="act-lobby__list" data-act-lobby-players>
              {pagePlayers.map((player) => {
                const farbe = activityFarbeInfo(player.farbe);
                return (
                  <li
                    key={player.id}
                    className="act-lobby__row"
                    data-act-player={player.id}
                    data-act-player-ready={player.bereit ? "true" : "false"}
                    data-act-player-farbe={player.farbe}
                    data-act-player-figur={player.figur}
                  >
                    <AvatarPortrait
                      seed={activityFigurSeed(player.figur)}
                      className="act-lobby__avatar"
                    />
                    <span className="act-lobby__who">
                      <span className="act-lobby__name">{player.name}</span>
                      <span className="act-lobby__meta">
                        <span
                          className="act-lobby__dot"
                          style={{ background: farbe.hex }}
                          aria-hidden="true"
                        />
                        {farbe.label}
                      </span>
                    </span>
                    <span
                      className={
                        player.bereit
                          ? "act-lobby__state act-lobby__state--ready"
                          : "act-lobby__state"
                      }
                      data-act-player-state
                    >
                      {player.bereit ? "Bereit" : "wählt noch"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="act-lobby__steuer" aria-label="Partie leiten">
          <div className="act-lobby__sets">
            <div className="act-lobby__setrow">
              <span className="act-lobby__label">Runden</span>
              <div className="act-lobby__choices" role="group" aria-label="Runden">
                {lobby.rounds.map((rounds) => (
                  <button
                    key={rounds}
                    type="button"
                    className="act-lobby__choice"
                    data-act-rounds={rounds}
                    aria-pressed={activity.totalRounds === rounds}
                    disabled={busy}
                    onClick={() => void control("rounds", { rounds })}
                  >
                    {rounds}
                  </button>
                ))}
              </div>
            </div>
            <div className="act-lobby__setrow">
              <span className="act-lobby__label">Zeit</span>
              <div className="act-lobby__choices" role="group" aria-label="Zugzeit">
                {lobby.turnOptions.map((seconds) => (
                  <button
                    key={seconds}
                    type="button"
                    className="act-lobby__choice"
                    data-act-turn={seconds}
                    aria-label={`${seconds} Sekunden`}
                    aria-pressed={Math.round(activity.turnMs / 1000) === seconds}
                    disabled={busy}
                    onClick={() => void control("turnMs", { turnMs: seconds })}
                  >
                    {seconds}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="act-lobby__status" data-act-lobby-status>
            {status}
          </p>

          <div className="act-lobby__actions">
            <button
              ref={startRef}
              type="button"
              className="tvka-btn tvka-btn--primary act-lobby__start"
              data-act-lobby-start
              disabled={busy || !activity.canStart}
              onClick={() => void control("start")}
            >
              Start
            </button>
            <button
              type="button"
              className="tvka-btn act-lobby__close"
              data-act-lobby-close
              disabled={busy}
              onClick={() => void control("close")}
            >
              Lobby schließen
            </button>
          </div>

          {error ? (
            <p className="act-lobby__error" role="alert">
              {error}
            </p>
          ) : null}
        </section>
      </div>
    </TvKeyart>
  );
}
