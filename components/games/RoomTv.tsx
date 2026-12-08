"use client";

import { useEffect, useState } from "react";
import type { PublicRoom } from "@/lib/games/engine";
import { GAMES } from "@/lib/games/types";
import { useRoom } from "./useRoom";
import RallyeTv from "./RallyeTv";
import HausrallyeTv from "./hausrallye/HausrallyeTv";
import FamiliePartyTv from "./familieparty/FamiliePartyTv";
import SpielabendTv from "./spielabend/SpielabendTv";
import WoLiegtWasTv from "./woliegtwas/WoLiegtWasTv";
import PinJoinQr from "./woliegtwas/PinJoinQr";

const LETTERS = ["A", "B", "C", "D"];

function useSecondsLeft(nextAt: number | null): number | null {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (nextAt === null) {
      setLeft(null);
      return;
    }
    const update = () => setLeft(Math.max(0, Math.ceil((nextAt - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 500);
    return () => window.clearInterval(timer);
  }, [nextAt]);
  return left;
}

export default function RoomTv({ code, initial }: { code: string; initial: PublicRoom }) {
  if (initial.game === "rallye") return <RallyeTv code={code} initial={initial} />;
  if (initial.game === "hausrallye") return <HausrallyeTv code={code} initial={initial} />;
  if (initial.game === "familieparty") return <FamiliePartyTv code={code} initial={initial} />;
  if (initial.game === "spielabend") return <SpielabendTv code={code} initial={initial} />;

  return <RoomTvContent code={code} initial={initial} />;
}

function RoomTvContent({ code, initial }: { code: string; initial: PublicRoom }) {
  const room = useRoom(code, "tv", initial);
  const seconds = useSecondsLeft(room.phase === "ergebnis" ? null : room.nextAt);

  return (
    <main className="game-tv">
      <header className="game-tv__head">
        <p className="game-tv__eyebrow">{GAMES[room.game].title}</p>
        <p className="game-tv__room">
          Raum <strong>{room.code}</strong>
          {seconds !== null ? <span className="game-tv__timer"> · {seconds}s</span> : null}
        </p>
      </header>

      {room.game === "woliegtwas" && room.phase !== "lobby" && room.woliegtwas ? (
        <WoLiegtWasTv code={code} initial={room} />
      ) : null}

      {room.phase === "lobby" ? (
        <section className="game-tv__lobby">
          <h1 className="game-tv__title">Mitspielen</h1>
          <p className="game-tv__code">{room.code}</p>
          <p className="game-tv__path">/spiele/{room.game}/{room.code}</p>
          {room.game === "woliegtwas" ? <PinJoinQr code={room.code} /> : null}
          <ul className="game-tv__players">
            {room.players.map((player) => (
              <li key={player.id}>{player.name}</li>
            ))}
          </ul>
          <p className="game-tv__hint">Am Handy den Raum öffnen – gestartet wird am Handy.</p>
        </section>
      ) : null}

      {room.game === "quiz" && room.quiz && room.phase !== "lobby" ? (
        <section className="game-tv__quiz">
          <p className="game-tv__meta">
            Frage {room.quiz.index + 1} von {room.quiz.total} · {room.quiz.category}
          </p>
          <h1 className="game-tv__question">{room.quiz.question}</h1>
          <div className="game-tv__answers">
            {room.quiz.answers.map((answer, index) => {
              const correct = room.quiz!.revealed && room.quiz!.correct === index;
              const count = room.quiz!.counts?.[index] ?? null;
              return (
                <div
                  key={answer}
                  className={correct ? "game-tv__answer game-tv__answer--correct" : "game-tv__answer"}
                >
                  <span className="game-tv__letter">{LETTERS[index]}</span>
                  <span>{answer}</span>
                  {count !== null ? <span className="game-tv__count">{count}</span> : null}
                </div>
              );
            })}
          </div>
          {room.quiz.revealed ? (
            <p className="game-tv__explain">{room.quiz.explanation}</p>
          ) : (
            <p className="game-tv__hint">
              {room.quiz.answeredIds.length} von {room.players.length} haben geantwortet.
            </p>
          )}
          <ul className="game-tv__scores">
            {room.ranking.map((row) => (
              <li key={row.playerId}>
                <span>{row.name}</span>
                <strong>{row.label}</strong>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {room.game === "reaktion" && room.reaktion && room.phase !== "lobby" ? (
        <section className={`game-tv__reaction game-tv__reaction--${room.phase}`}>
          {room.phase !== "ergebnis" ? (
            <p className="game-tv__round">
              Runde {room.round} von {room.totalRounds}
            </p>
          ) : null}

          {room.phase === "warten" ? (
            <>
              <p className="game-tv__pulse" aria-hidden />
              <h1 className="game-tv__wait">Warte auf das Signal</h1>
              <p className="game-tv__hint">Nicht drücken. Wer zu früh drückt, verliert die Runde.</p>
            </>
          ) : null}

          {room.phase === "go" ? <h1 className="game-tv__go">JETZT!</h1> : null}

          {room.phase === "runde" ? (
            room.reaktion.earlyNames.length > 0 ? (
              <>
                <h1 className="game-tv__wait">Zu früh</h1>
                <p className="game-tv__meta">{room.reaktion.earlyNames.join(", ")} – Runde verloren.</p>
              </>
            ) : room.reaktion.winnerName ? (
              <>
                <h1 className="game-tv__winner">{room.reaktion.winnerName}</h1>
                <p className="game-tv__meta">gewinnt Runde {room.round} · {room.reaktion.ms} ms</p>
              </>
            ) : (
              <h1 className="game-tv__wait">Niemand war schnell genug</h1>
            )
          ) : null}

          {room.phase === "ergebnis" ? (
            <ResultTv room={room} />
          ) : null}

          {room.phase !== "ergebnis" ? (
            <ol className="game-tv__wins">
              {room.ranking.map((row) => (
                <li key={row.playerId}>
                  <span>{row.name}</span>
                  <strong>{row.label}</strong>
                </li>
              ))}
            </ol>
          ) : null}
        </section>
      ) : null}

      {room.game === "werbinich" && room.wer && room.phase !== "lobby" ? (
        room.phase === "ergebnis" ? (
          <ResultTv room={room} />
        ) : (
          <section className="game-tv__wer">
            <p className="game-tv__meta">
              Begriff {room.round} von {room.totalRounds} · {room.wer.solvedCount} gelöst
            </p>
            <div className="game-tv__term">
              <p className="game-tv__category">{room.wer.term?.category ?? ""}</p>
              <h1>{room.wer.term?.term ?? "?"}</h1>
              <p className="game-tv__hint">{room.wer.term?.hint ?? ""}</p>
            </div>
            <p className="game-tv__meta">{room.wer.guesserName ?? "Jemand"} ratet am Handy.</p>

            {room.wer.openQuestion ? (
              <p className="game-tv__open-q">„{room.wer.openQuestion.text}“</p>
            ) : null}

            <ul className="game-tv__qa">
              {room.wer.questions.slice(-5).map((entry, index) => (
                <li key={`${entry.text}-${index}`}>
                  <span>{entry.text}</span>
                  <strong>{entry.answer}</strong>
                </li>
              ))}
            </ul>

            {room.phase === "geloest" || room.phase === "auswertung" ? (
              <p className="game-tv__explain">
                {room.wer.solved ? "Richtig! " : "Aufgelöst. "}
                {room.wer.term?.explanation ?? ""}
              </p>
            ) : null}
          </section>
        )
      ) : null}
    </main>
  );
}

function ResultTv({ room }: { room: PublicRoom }) {
  const winner = room.ranking[0];
  if (room.game === "werbinich") {
    return (
      <section className="game-tv__result">
        <p className="game-tv__meta">Auswertung</p>
        <h1 className="game-tv__winner">
          {room.wer?.solvedCount ?? 0} von {room.totalRounds} gelöst
        </h1>
        <p className="game-tv__hint">
          Gemeinsam gespielt – keine Punkte, kein Eintrag im Haushalt.
        </p>
      </section>
    );
  }
  return (
    <section className="game-tv__result">
      <p className="game-tv__meta">Auswertung</p>
      <h1 className="game-tv__winner">
        {winner ? `${winner.name} gewinnt` : "Runde vorbei"}
      </h1>
      <ol className="game-tv__ranking">
        {room.ranking.map((row, index) => (
          <li key={row.playerId}>
            <span>{index + 1}.</span>
            <span>{row.name}</span>
            <strong>{row.label}</strong>
          </li>
        ))}
      </ol>
      <p className="game-tv__hint">Nochmal am Handy drücken.</p>
    </section>
  );
}
