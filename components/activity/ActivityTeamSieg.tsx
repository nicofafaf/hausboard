"use client";

/**
 * Siegesbild der Team-Partie am TV: Siegerteam mit Farbe und Symbol, großer
 * Punktestand beider Teams, „Nochmal“ (startet direkt die nächste Runde mit
 * denselben Teams) und „Lobby schließen“.
 */
import { useEffect, useRef } from "react";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import TvClock from "@/components/tv/TvClock";
import { ACTIVITY_TEAM_COLOR, type PublicActivityState } from "@/lib/activity/engine";
import { activityFigurSeed } from "@/lib/activity/figuren";

export default function ActivityTeamSieg({
  room,
  onNochmal,
  onZurLobby,
  onClose,
  busy,
  error,
}: {
  room: PublicActivityState;
  onNochmal: () => void;
  onZurLobby?: () => void;
  onClose: () => void;
  busy: boolean;
  error: string | null;
}) {
  const testmodus = room.testmodus === true;
  const rootRef = useRef<HTMLElement | null>(null);
  const nochmalRef = useRef<HTMLButtonElement | null>(null);
  useTvFocus(rootRef);
  // Der TV-Rahmen endet außerhalb dieses Portals: Fokus auf „Nochmal“, Pfeile
  // wechseln, OK/Enter löst aus.
  useEffect(() => {
    const id = window.setTimeout(() => nochmalRef.current?.focus({ preventScroll: true }), 40);
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "OK" && event.key !== "Enter") return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        rootRef.current?.contains(active) &&
        active.tagName === "BUTTON" &&
        !(active as HTMLButtonElement).disabled
      ) {
        event.preventDefault();
        active.click();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("keydown", onKey, true);
    };
  }, []);

  const top = Math.max(0, ...room.teams.map((team) => team.score));
  const winners = room.teams.filter(
    (team) => room.winnerTeamIds.includes(team.id) || (room.winnerTeamIds.length === 0 && team.score === top),
  );
  const winnerNames = winners.map((team) => team.name).join(" · ");

  return (
    <main
      ref={rootRef}
      className={`act-sieg${room.teams.length > 2 ? " act-sieg--mehr" : ""}${room.teams.length > 6 ? " act-sieg--viele" : ""}`}
      data-act-team-sieg
      data-act-tv-phase="ergebnis"
      aria-label="Ergebnis"
    >
      <header className="act-sieg__kopf">
        <p className="act-sieg__marke">
          <span className="act-sieg__raute" aria-hidden="true" />
          HAUSBOARD
        </p>
        <TvClock />
      </header>

      <section className="act-sieg__mitte">
        {testmodus ? (
          <p className="act-sieg__test" data-act-test-badge>
            Testrunde
          </p>
        ) : null}
        <p className="act-sieg__sieger" data-act-team-winner>
          {winnerNames}
        </p>
        {room.schlusszug ? (
          <p className="act-sieg__schlusszug" data-act-team-schlusszug>
            {room.schlusszug.text}
          </p>
        ) : null}
        <ul className="act-sieg__teams" aria-label="Punktestand">
          {room.teams.map((team) => {
            const istSieger = winners.some((entry) => entry.id === team.id);
            const members = room.players.filter((player) => player.teamId === team.id);
            return (
              <li
                key={team.id}
                className={istSieger ? "act-sieg__team is-sieger" : "act-sieg__team"}
                data-act-sieg-team={team.id}
                data-team-tone={team.color}
              >
                <p className="act-sieg__teamname">
                  <span
                    className={`act-sieg__symbol act-sieg__symbol--${team.symbol}`}
                    style={{ background: ACTIVITY_TEAM_COLOR[team.color] ?? ACTIVITY_TEAM_COLOR.messing }}
                    aria-hidden="true"
                  />
                  {team.name}
                </p>
                <p className="act-sieg__punkte" data-act-sieg-score={team.id}>
                  {team.score}
                </p>
                <ul className="act-sieg__members">
                  {members.map((player) => (
                    <li key={player.id}>
                      <AvatarPortrait
                        seed={activityFigurSeed(player.figur)}
                        className="act-sieg__figur"
                      />
                      {player.name}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      </section>

      <footer className="act-sieg__fuss">
        {testmodus ? (
          <button
            ref={nochmalRef}
            type="button"
            className="act-sieg__btn act-sieg__btn--start"
            data-act-sieg-zurlobby
            disabled={busy}
            onClick={() => onZurLobby?.()}
          >
            Zurück zur Lobby
          </button>
        ) : (
          <>
            <button
              ref={nochmalRef}
              type="button"
              className="act-sieg__btn act-sieg__btn--start"
              data-act-sieg-nochmal
              disabled={busy}
              onClick={onNochmal}
            >
              Nochmal
            </button>
            <button
              type="button"
              className="act-sieg__btn"
              data-act-sieg-zurlobby
              disabled={busy}
              onClick={() => onZurLobby?.()}
            >
              Zurück zur Lobby
            </button>
            <button
              type="button"
              className="act-sieg__btn"
              data-act-sieg-close
              disabled={busy}
              onClick={onClose}
            >
              Lobby schließen
            </button>
          </>
        )}
      </footer>

      {error ? (
        <p className="act-sieg__fehler" role="alert">
          {error}
        </p>
      ) : null}
    </main>
  );
}
