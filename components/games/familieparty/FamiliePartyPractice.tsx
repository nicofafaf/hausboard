"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhase,
  familyMinigamePhone,
  familyMinigameTv,
  startFamilyMinigameRun,
  type FamilyMinigameInput,
  type FamilyMinigameRun,
} from "@/lib/games/familieparty/minigames/framework";
import type { FamilyMinigameId } from "@/lib/games/familieparty/minigames/types";
import {
  PRACTICE_GAMES,
  PRACTICE_PLAYER_ID,
  PRACTICE_PLAYER_NAME,
  markPracticeSeen,
  practiceGame,
  practiceHref,
} from "@/lib/games/familieparty/practice";

function newPracticeRun(gameId: FamilyMinigameId): FamilyMinigameRun {
  const now = Date.now();
  // Der Übungsraum braucht kein Wettfenster: nur ein kurzer Countdown.
  const base = now - 8_000 + 1_200;
  return startFamilyMinigameRun(
    gameId,
    [{ id: PRACTICE_PLAYER_ID, name: PRACTICE_PLAYER_NAME }],
    base,
    Math.random,
    1,
    { mode: "ffa" },
  ).run;
}

function secondsLeft(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1_000));
}

export default function PracticeRoom({
  gameId,
  initialView,
  playerId,
}: {
  gameId: FamilyMinigameId;
  initialView: "tv" | "pad";
  playerId?: string | null;
}) {
  const game = practiceGame(gameId);
  const [view, setView] = useState(initialView);
  const [run, setRun] = useState<FamilyMinigameRun | null>(null);
  const [now, setNow] = useState(0);
  const [ended, setEnded] = useState(false);
  const [remembered, setRemembered] = useState(false);

  // Erst im Browser starten: kein Date.now() im Server-Render, keine Hydration-Abweichung.
  useEffect(() => {
    setRun(newPracticeRun(gameId));
    setNow(Date.now());
    setEnded(false);
    setRemembered(false);
  }, [gameId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 120);
    return () => window.clearInterval(timer);
  }, []);

  const phase = ended ? "result" : run ? familyMinigamePhase(run, now) : "countdown";
  const evaluation = useMemo(
    () => (run && phase === "result" ? evaluateFamilyMinigame(run, Math.max(now, run.startedAt)) : null),
    [phase, run, now],
  );
  const tv = useMemo(() => (run ? familyMinigameTv(run, now, evaluation) : null), [run, now, evaluation]);
  const task = useMemo(
    () => (run ? familyMinigamePhone(run, PRACTICE_PLAYER_ID, now, evaluation) : null),
    [run, now, evaluation],
  );

  useEffect(() => {
    if (phase !== "result") return;
    markPracticeSeen(window.localStorage, gameId, playerId);
    setRemembered(true);
  }, [phase, gameId, playerId]);

  const send = useCallback((input: FamilyMinigameInput) => {
    setRun((current) => {
      if (!current) return current;
      try {
        return applyFamilyMinigameInput(current, PRACTICE_PLAYER_ID, input, Date.now());
      } catch {
        return current;
      }
    });
    setNow(Date.now());
  }, []);

  const restart = useCallback(() => {
    setRun(newPracticeRun(gameId));
    setEnded(false);
    setRemembered(false);
    setNow(Date.now());
  }, [gameId]);

  const finish = useCallback(() => {
    markPracticeSeen(window.localStorage, gameId, playerId);
    setRemembered(true);
    setEnded(true);
    setNow(Date.now());
  }, [gameId, playerId]);

  const control: FamilyMinigameInput["kind"][] = task?.controls?.length
    ? task.controls
    : task?.mode === "tap"
      ? ["open"]
      : [];

  if (!run || !tv) {
    return (
      <main className="fp-practice">
        <p className="fp-practice__note" role="status">
          Übungsraum wird geöffnet …
        </p>
      </main>
    );
  }

  return (
    <main className={`fp-practice fp-practice--${view}`}>
      <header className="fp-practice__head">
        <div>
          <p className="fp-practice__kicker">FamilieParty · Übungsmodus</p>
          <h1>{game.title}</h1>
          <p>{game.description}</p>
        </div>
        <div className="fp-practice__actions">
          <Link className="btn btn--quiet" href="/familieparty/uebung">
            Alle fünf
          </Link>
          <button type="button" className="btn btn--quiet" onClick={finish}>
            Verstanden
          </button>
        </div>
      </header>

      <nav className="fp-practice__games" aria-label="Übungsspiel wählen">
        {PRACTICE_GAMES.map((entry) => (
          <Link
            key={entry.id}
            href={practiceHref(entry.id, view)}
            aria-current={entry.id === gameId ? "page" : undefined}
            className={entry.id === gameId ? "is-current" : undefined}
          >
            {entry.title}
          </Link>
        ))}
      </nav>

      <div className="fp-practice__switch" role="group" aria-label="Ansicht">
        <button
          type="button"
          className={view === "tv" ? "is-current" : undefined}
          onClick={() => setView("tv")}
          aria-pressed={view === "tv"}
        >
          TV-Ansicht
        </button>
        <button
          type="button"
          className={view === "pad" ? "is-current" : undefined}
          onClick={() => setView("pad")}
          aria-pressed={view === "pad"}
        >
          Handy 390 px
        </button>
      </div>

      <p className="fp-practice__note" role="status" aria-live="polite">
        Übungsraum ohne Einsatz, ohne Taler und ohne Wertung. Alle können gleichzeitig in eigenen
        Räumen üben.
      </p>

      {view === "tv" ? (
        <section className="fp-practice__tv" aria-live="polite" aria-label={`${game.title} TV-Übung`}>
          <div className="fp-practice__screen">
            <p className="fp-practice__kicker">{tv.kicker}</p>
            <h2>{tv.headline}</h2>
            <p className="fp-practice__instruction">{tv.instruction}</p>
            {tv.detail ? <p className="fp-practice__detail">{tv.detail}</p> : null}
            {phase === "countdown" ? (
              <p className="fp-practice__count" aria-live="assertive">
                {secondsLeft(run.countdownEndsAt, now)}
              </p>
            ) : (
              <ol
                className={`fp-game__grid fp-game__grid--${Math.min(12, Math.max(1, tv.columns))}`}
                aria-label="Übungsbühne"
              >
                {tv.cells.map((cell, index) => (
                  <li key={`${cell.label}-${index}`} className={`fp-game__cell is-${cell.tone ?? "idle"}`}>
                    {cell.label}
                  </li>
                ))}
              </ol>
            )}
            <ul className="fp-practice__players" aria-label="Übungsstatus">
              {tv.players.map((row) => (
                <li key={row.playerId}>
                  <strong>{row.name}</strong>
                  <span>{row.status}</span>
                  {row.value ? <b>{row.value}</b> : null}
                </li>
              ))}
            </ul>
            <div className="fp-practice__hand" aria-hidden>
              <span className="fp-practice__handshape">👆</span>
              <small>{task?.hand ?? "Hand am Handy"}</small>
            </div>
          </div>
          {phase === "result" ? (
            <p className="fp-practice__goal" role="status" aria-live="polite">
              {game.goal}
            </p>
          ) : null}
          <p className="fp-practice__hint">
            Am TV wird nur gezeigt, nie eingegeben. Die eigene Eingabe bleibt am Handy.
          </p>
        </section>
      ) : (
        <section className="fp-practice__phone" aria-live="polite" aria-label={`${game.title} Handy-Übung`}>
          <div className="fp-practice__phonebar">
            <span>Übung</span>
            <strong>{game.title}</strong>
            <span>{phase === "task" ? `${secondsLeft(run.endsAt, now)} s` : phase === "result" ? "Auswertung" : "Bereit"}</span>
          </div>
          <p className="fp-practice__task">{task?.instruction ?? tv.instruction}</p>
          {task?.detail ? <p className="fp-practice__detail">{task.detail}</p> : null}
          <p className="fp-practice__status" role="status" aria-live="assertive">
            {ended ? "Übung beendet." : task?.status ?? "Gleich geht es los."}
          </p>

          {phase === "task" && task ? (
            <div className="fp-practice__controls">
              {control.includes("hold") ? (
                <button
                  type="button"
                  className="btn gamepad__primary fp-practice__big"
                  disabled={task.disabled}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    send({ kind: "hold" });
                  }}
                  onPointerUp={() => send({ kind: "release" })}
                  onPointerLeave={() => send({ kind: "release" })}
                  onKeyDown={(event) => {
                    if (event.key === " " || event.key === "Enter") {
                      event.preventDefault();
                      send({ kind: "hold" });
                    }
                  }}
                  onKeyUp={(event) => {
                    if (event.key === " " || event.key === "Enter") send({ kind: "release" });
                  }}
                >
                  HALTEN
                </button>
              ) : null}
              {control.includes("release") ? (
                <button type="button" className="btn" disabled={task.disabled} onClick={() => send({ kind: "release" })}>
                  LOSLASSEN
                </button>
              ) : null}
              {control.includes("open") ? (
                <button
                  type="button"
                  className="btn gamepad__primary fp-practice__big"
                  disabled={task.disabled}
                  onClick={() => send({ kind: task.controls?.includes("open") ? "open" : "tap" })}
                >
                  {task.controls ? "TOR ÖFFNEN" : "JETZT TIPPEN"}
                </button>
              ) : null}
            </div>
          ) : null}

          {phase === "result" && evaluation ? (
            <div className="fp-practice__result">
              <p className="fp-practice__kicker">Geschafft</p>
              <p>{evaluation.rows[0]?.label ?? "Eine volle Runde."}</p>
              <p>{game.goal}</p>
              <p className="fp-practice__remembered">
                {remembered
                  ? "Für dieses Gerät gemerkt. Beim nächsten Auftauchen überspringbar."
                  : "Wird für dieses Gerät gemerkt."}
              </p>
              <button type="button" className="btn" onClick={restart}>
                Nochmal üben
              </button>
            </div>
          ) : null}

          <p className="fp-practice__handtext">
            <span aria-hidden>👆</span> {task?.hand ?? "Deine Hand liegt am Handy."}
          </p>
        </section>
      )}

      <footer className="fp-practice__foot">
        <Link href="/familieparty">Zurück zu FamilieParty</Link>
        <span>Kein Einsatz · keine Taler · keine Wertung · kein Einfluss auf die Partie</span>
      </footer>
    </main>
  );
}
