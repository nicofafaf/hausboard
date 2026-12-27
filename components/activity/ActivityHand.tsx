"use client";

/**
 * Handy-Seite von Activity: Beitritt mit Teamwahl, Lobby (Teamnamen, Runden,
 * Start), Begriff nur für die darstellende Person mit Richtig/Weiter,
 * Zwischenstand und Ergebnis. Der TV zeigt daneben nur Timer, Kategorie,
 * Runde und Punkte.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicActivityState } from "@/lib/activity/engine";
import { ACTIVITY_CATEGORY_HINT, ACTIVITY_CATEGORY_LABEL } from "@/lib/activity/pool";
import { useActivityRoom } from "./useActivityRoom";

function punktText(points: number): string {
  return `${points} ${points === 1 ? "Punkt" : "Punkte"}`;
}

// Vor dem ersten Bild im Browser gilt die Serverzeit aus dem Raum, damit die
// Anzeige bei der Hydration nicht springt; danach tickt die Uhr.
function useServerClock(serverNow: number): number | null {
  const [offset, setOffset] = useState<number | null>(null);
  const [, setTick] = useState(0);
  useEffect(() => {
    setOffset(serverNow - Date.now());
  }, [serverNow]);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 250);
    return () => window.clearInterval(timer);
  }, []);
  return offset === null ? null : Date.now() + offset;
}

export default function ActivityHand({
  code,
  initial,
  meId,
}: {
  code: string;
  initial: PublicActivityState;
  meId: string;
}) {
  const { room, setRoom } = useActivityRoom(code, "play", initial);
  const current = room ?? initial;
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const claimedTurn = useRef<string | null>(null);
  const serverNow = useServerClock(current.now) ?? current.now;

  const call = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      setPending(true);
      setError(null);
      try {
        const response = await fetch(`/api/activity/${code}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await response.json().catch(() => ({}))) as {
          state?: PublicActivityState;
          error?: string | null;
        };
        if (data.state) setRoom(data.state);
        if (!response.ok) {
          setError(data.error ?? "Das hat nicht geklappt.");
          return false;
        }
        return true;
      } catch {
        setError("Verbindung weg – versuch es noch einmal.");
        return false;
      } finally {
        setPending(false);
      }
    },
    [code, setRoom],
  );

  const me = current.me;
  const inCurrentTeam = me?.inCurrentTeam ?? false;
  const turnKey = `${current.phase}-${current.turnIndex}`;

  // Ist das eigene Team dran und noch niemand hat den Begriff, holt ihn das
  // erste Handy dieses Teams automatisch.
  useEffect(() => {
    if (current.phase !== "spiel") {
      claimedTurn.current = null;
      return;
    }
    if (!inCurrentTeam || current.presenter || current.term || pending) return;
    if (claimedTurn.current === turnKey) return;
    claimedTurn.current = turnKey;
    void call({ action: "claim" });
  }, [call, current.phase, current.presenter, current.term, inCurrentTeam, pending, turnKey]);

  const currentTeam = current.teams.find((team) => team.id === current.teamId) ?? null;
  const nextTeam = current.teams.find((team) => team.id === current.nextTeamId) ?? null;
  const myTeam = current.teams.find((team) => team.id === me?.teamId) ?? null;
  const isHost = current.hostId === meId;
  const breakSeconds =
    current.phase === "zug_ende" && current.nextAt !== null
      ? Math.max(0, Math.ceil((current.nextAt - serverNow) / 1000))
      : null;

  const title =
    current.phase === "lobby"
      ? "Team wählen"
      : current.phase === "spiel"
        ? current.term && me?.isPresenter
          ? "Dein Begriff"
          : currentTeam
            ? `${currentTeam.name} ist dran`
            : "Zug läuft"
        : current.phase === "zug_ende"
          ? "Zug vorbei"
          : "Ergebnis";

  return (
    <main className="act-hand" data-act-phase={current.phase}>
      <header className="act-hand__head">
        <div>
          <p className="act-hand__eyebrow">Activity</p>
          <p className="act-hand__who">
            {me ? `${me.name}${myTeam ? ` · ${myTeam.name}` : " · noch kein Team"}` : "Dabei"}
          </p>
        </div>
        <p className="act-hand__code" aria-label={`Raumcode ${current.code}`}>
          <span>Raum</span> <strong>{current.code}</strong>
        </p>
      </header>

      <h1 className="act-hand__title">{title}</h1>

      {current.phase === "lobby" ? (
        <>
          <section className="act-hand__block" aria-labelledby="act-team-title">
            <h2 className="act-hand__h2" id="act-team-title">
              Dein Team
            </h2>
            <div className="act-hand__teams" role="group" aria-label="Team wählen">
              {current.teams.map((team) => {
                const members = current.players.filter((player) => player.teamId === team.id);
                const mine = me?.teamId === team.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    className={mine ? "act-hand__team is-mine" : "act-hand__team"}
                    aria-pressed={mine}
                    disabled={pending}
                    onClick={() => void call({ action: "team", teamId: team.id })}
                  >
                    <span className="act-hand__teamname">{team.name}</span>
                    <span className="act-hand__members">
                      {members.length === 0
                        ? "Noch niemand"
                        : members.map((player) => player.name).join(", ")}
                    </span>
                    {mine ? <span className="act-hand__badge">Dein Team</span> : null}
                  </button>
                );
              })}
            </div>
            {isHost && current.teams.length < 4 ? (
              <button
                type="button"
                className="act-hand__ghost"
                disabled={pending}
                onClick={() => void call({ action: "addTeam" })}
              >
                Team dazu
              </button>
            ) : null}
          </section>

          <section className="act-hand__block" aria-labelledby="act-rounds-title">
            <h2 className="act-hand__h2" id="act-rounds-title">
              Runden
            </h2>
            <p className="act-hand__hint">
              Jede Runde: ein Zug pro Team, 60 Sekunden je Zug.
            </p>
            {isHost ? (
              <div className="act-hand__rounds" role="group" aria-label="Runden wählen">
                {[1, 2, 3].map((rounds) => {
                  const active = current.totalRounds === rounds;
                  return (
                    <button
                      key={rounds}
                      type="button"
                      className={active ? "act-hand__round is-active" : "act-hand__round"}
                      aria-pressed={active}
                      disabled={pending}
                      onClick={() => void call({ action: "rounds", rounds })}
                    >
                      {rounds}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="act-hand__value">
                {current.totalRounds} {current.totalRounds === 1 ? "Runde" : "Runden"}
              </p>
            )}
          </section>

          {isHost ? (
            <section className="act-hand__block" aria-labelledby="act-names-title">
              <h2 className="act-hand__h2" id="act-names-title">
                Teamnamen
              </h2>
              <ul className="act-hand__names">
                {current.teams.map((team) => (
                  <li key={team.id}>
                    <form
                      className="act-hand__rename"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const value = String(
                          new FormData(event.currentTarget).get("name") ?? "",
                        );
                        void call({ action: "rename", teamId: team.id, name: value });
                      }}
                    >
                      <label className="act-hand__label" htmlFor={`act-name-${team.id}`}>
                        {team.name}
                      </label>
                      <div className="act-hand__rename-row">
                        <input
                          id={`act-name-${team.id}`}
                          name="name"
                          key={`${team.id}-${team.name}`}
                          defaultValue={team.name}
                          maxLength={24}
                          autoComplete="off"
                          className="act-hand__input"
                        />
                        <button type="submit" className="act-hand__ghost" disabled={pending}>
                          Speichern
                        </button>
                      </div>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="act-hand__block">
            {isHost ? (
              <>
                <button
                  type="button"
                  className="act-hand__primary"
                  disabled={pending || !current.canStart}
                  onClick={() => void call({ action: "start" })}
                >
                  Partie starten
                </button>
                {!current.canStart ? (
                  <p className="act-hand__hint">
                    Beide Teams brauchen mindestens eine Person. Wähle oben dein Team, die
                    anderen machen es am eigenen Handy.
                  </p>
                ) : (
                  <p className="act-hand__hint">
                    Der Fernseher zeigt dann Timer, Kategorie und Punkte.
                  </p>
                )}
              </>
            ) : (
              <p className="act-hand__hint">
                {current.canStart
                  ? "Alle sind bereit. Die Gastgeber-Person startet die Partie."
                  : "Sobald beide Teams besetzt sind, kann die Gastgeber-Person starten."}
              </p>
            )}
            <p className="act-hand__hint">
              Am Fernseher <strong>/tv/activity</strong> öffnen. Der Raumcode steht dort groß.
            </p>
          </section>
        </>
      ) : null}

      {current.phase === "spiel" ? (
        <>
          {me?.isPresenter && current.term ? (
            <section className="act-hand__termcard" aria-live="polite">
              <p className="act-hand__category">
                {ACTIVITY_CATEGORY_LABEL[current.term.category]}
              </p>
              <p className="act-hand__term" data-act-term>
                {current.term.term}
              </p>
              <p className="act-hand__rule">{ACTIVITY_CATEGORY_HINT[current.term.category]}</p>
              <p className="act-hand__turnpoints">
                {currentTeam?.name ?? "Team"} · {punktText(current.currentTurn?.points ?? 0)} in
                diesem Zug
              </p>
              <div className="act-hand__answers">
                <button
                  type="button"
                  className="act-hand__primary act-hand__answer"
                  disabled={pending}
                  onClick={() =>
                    void call({ action: "answer", outcome: "richtig", termId: current.term?.id })
                  }
                >
                  Richtig <span className="act-hand__plus">+1</span>
                </button>
                <button
                  type="button"
                  className="act-hand__secondary act-hand__answer"
                  disabled={pending}
                  onClick={() =>
                    void call({ action: "answer", outcome: "weiter", termId: current.term?.id })
                  }
                >
                  Weiter
                </button>
              </div>
              <p className="act-hand__hint">Weiter bringt den nächsten Begriff, ohne Punkt.</p>
            </section>
          ) : inCurrentTeam ? (
            <section className="act-hand__block">
              <p className="act-hand__value">
                {current.presenter
                  ? `${current.presenter.name} zeigt gerade. Der Begriff bleibt auf dem Handy von ${current.presenter.name}.`
                  : "Der Begriff wird geholt …"}
              </p>
              {current.presenter && current.presenter.id !== meId ? (
                <button
                  type="button"
                  className="act-hand__secondary"
                  disabled={pending}
                  onClick={() => void call({ action: "claim", force: true })}
                >
                  Ich übernehme
                </button>
              ) : null}
            </section>
          ) : (
            <section className="act-hand__block">
              <p className="act-hand__value">
                {currentTeam ? `${currentTeam.name} spielt gerade.` : "Ein anderes Team spielt."}{" "}
                Der Begriff steht nur auf dem Handy der darstellenden Person.
              </p>
              {current.category ? (
                <p className="act-hand__categoryline">
                  Kategorie: <strong>{ACTIVITY_CATEGORY_LABEL[current.category]}</strong>
                </p>
              ) : null}
              <p className="act-hand__scoreline">
                Dein Team: <strong>{myTeam?.name ?? "kein Team"}</strong> ·{" "}
                {punktText(myTeam?.score ?? 0)}
              </p>
            </section>
          )}
          <p className="act-hand__progress" data-act-turn>
            Runde {current.round} von {current.totalRounds} · Zug {current.turnIndex + 1} von{" "}
            {current.totalTurns}
          </p>
        </>
      ) : null}

      {current.phase === "zug_ende" ? (
        <section className="act-hand__block" aria-live="polite">
          <p className="act-hand__value">
            {current.lastTurn
              ? `${current.lastTurn.teamName}: ${punktText(current.lastTurn.points)} in diesem Zug.`
              : "Der Zug ist vorbei."}
          </p>
          <ul className="act-hand__scores">
            {current.teams.map((team) => (
              <li key={team.id} className={team.id === current.lastTurn?.teamId ? "is-last" : undefined}>
                <span>{team.name}</span>
                <strong>{team.score}</strong>
              </li>
            ))}
          </ul>
          {nextTeam ? (
            <p className="act-hand__next">
              Gleich dran: <strong>{nextTeam.name}</strong>
              {breakSeconds !== null ? ` · in ${breakSeconds} s` : ""}
            </p>
          ) : null}
          {isHost ? (
            <button
              type="button"
              className="act-hand__primary"
              disabled={pending}
              onClick={() => void call({ action: "next" })}
            >
              Weiter
            </button>
          ) : null}
        </section>
      ) : null}

      {current.phase === "ergebnis" ? (
        <section className="act-hand__block" aria-live="polite">
          <p className="act-hand__winner">
            {current.winnerTeamIds.length === 1
              ? `${current.teams.find((team) => team.id === current.winnerTeamIds[0])?.name ?? "Team"} gewinnt`
              : "Gleichstand"}
          </p>
          <ul className="act-hand__scores">
            {[...current.teams]
              .sort((a, b) => b.score - a.score)
              .map((team) => (
                <li
                  key={team.id}
                  className={current.winnerTeamIds.includes(team.id) ? "is-winner" : undefined}
                >
                  <span>{team.name}</span>
                  <strong>{team.score}</strong>
                </li>
              ))}
          </ul>
          {isHost ? (
            <button
              type="button"
              className="act-hand__primary"
              disabled={pending}
              onClick={() => void call({ action: "reset" })}
            >
              Neue Partie
            </button>
          ) : (
            <p className="act-hand__hint">
              Die Gastgeber-Person startet eine neue Partie. Team und Punkte bleiben bis dahin
              stehen.
            </p>
          )}
        </section>
      ) : null}

      {error ? (
        <p className="act-hand__error" role="alert">
          {error}
        </p>
      ) : null}

      <footer className="act-hand__foot">
        <Link href="/verbinden" className="act-hand__link">
          Verbinden
        </Link>
        <Link href="/bereich/spiele" className="act-hand__link">
          Spiele-Hub
        </Link>
        <Link href="/activity" className="act-hand__link">
          Activity
        </Link>
      </footer>
    </main>
  );
}
