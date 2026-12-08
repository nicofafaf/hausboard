"use client";

import Link from "next/link";
import {
  familiepartyLobbyPracticeAction,
  familiepartyLobbyRaceAction,
  familiepartyPracticeAction,
  quizAnswerAction,
  reactionPressAction,
  restartGameRoomAction,
  startGameRoomAction,
  werAnswerAction,
  werAskAction,
  werGuessAction,
  werNextAction,
} from "@/lib/gameActions";
import type { PublicRoom } from "@/lib/games/engine";
import { GAMES } from "@/lib/games/types";
import { useRoom } from "./useRoom";
import RallyePad from "./RallyePad";
import HausrallyePad from "./hausrallye/HausrallyePad";
import FamiliePartyPad from "./familieparty/FamiliePartyPad";
import SpielabendPad from "./spielabend/SpielabendPad";
import WoLiegtWasPad from "./woliegtwas/WoLiegtWasPad";

interface RoomControllerProps {
  code: string;
  initial: PublicRoom;
  meId: string;
  isGuest: boolean;
  tvPath: string;
  joinPath: string;
}

const LETTERS = ["A", "B", "C", "D"];

function fmtMs(ms: number | null): string {
  return ms === null ? "–" : `${ms} ms`;
}

export default function RoomController({
  code,
  initial,
  meId,
  isGuest,
  tvPath,
  joinPath,
}: RoomControllerProps) {
  const room = useRoom(code, "play", initial);
  const me = room.players.find((player) => player.id === meId) ?? null;
  const isHost = room.hostId === meId;

  if (!me) {
    return (
      <section className="gamepad">
        <p className="notice">
          Du bist noch nicht in dieser Runde. Öffne den Raum erneut oder frag nach dem Code.
        </p>
        <Link className="btn" href="/bereich/spiele">
          Zum Spiele-Hub
        </Link>
      </section>
    );
  }

  return (
    <section className="gamepad">
      <header className="gamepad__head">
        <div>
          <p className="eyebrow">{GAMES[room.game].title}</p>
          <h1 className="gamepad__title">
            {room.game === "familieparty"
              ? room.phase === "lobby"
                ? "Lobby"
                : room.phase === "finale"
                  ? "Finale"
                  : room.phase === "ergebnis"
                    ? "Siegerehrung"
                    : `Runde ${room.round}`
              : room.game === "spielabend"
                ? room.phase === "lobby"
                  ? "Lobby"
                  : room.phase === "ergebnis"
                    ? "Podest"
                    : `Disziplin ${room.round}`
                : room.phase === "lobby"
                  ? "Lobby"
                  : room.phase === "ergebnis"
                    ? "Auswertung"
                    : room.game === "woliegtwas"
                      ? "Wo liegt was?"
                      : `Runde ${room.round}`}
          </h1>
        </div>
        <p className="gamepad__room">
          Raum <strong>{room.code}</strong>
        </p>
      </header>

      {room.phase === "lobby" && room.game !== "spielabend" ? (
        <div className="gamepad__lobby">
          <p className="gamepad__hint">
            Am TV öffnen: <code>{tvPath}</code> · Mitspielen: <code>{joinPath}</code>
          </p>
          <ul className="gamepad__players">
            {room.players.map((player) => (
              <li key={player.id}>
                {player.name}
                {player.id === room.hostId ? " · Gastgeber" : ""}
                {player.id === meId ? " · du" : ""}
              </li>
            ))}
          </ul>
          {room.game === "familieparty" && room.familieparty ? (
            <p className="gamepad__hint">
              {room.familieparty.modeLabel} · {room.familieparty.durationMin} Min. ·{" "}
              {room.familieparty.totalRounds} Runden · Plätze {room.players.length} von{" "}
              {room.familieparty.maxPlayers}
              {room.familieparty.lastRoundDouble ? " · letzte Runde doppelt" : ""}
            </p>
          ) : null}
          {isHost ? (
            <form action={startGameRoomAction} className="gamepad__startform">
              <input type="hidden" name="code" value={code} />
              {room.game === "rallye" ? (
                <label className="gamepad__rounds">
                  <span>Runden</span>
                  <select name="rounds" defaultValue="8">
                    {Array.from({ length: 11 }, (_, index) => index + 5).map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {room.game === "hausrallye" ? (
                <>
                  <label className="gamepad__rounds">
                    <span>Zeit pro Station</span>
                    <select name="seconds" defaultValue="45">
                      <option value="20">20 Sekunden</option>
                      <option value="45">45 Sekunden</option>
                      <option value="90">90 Sekunden</option>
                    </select>
                  </label>
                  <label className="gamepad__rounds">
                    <span>Modus</span>
                    <select name="mode" defaultValue="guests">
                      <option value="guests">Mit Gästen</option>
                      <option value="family">Nur zuhause</option>
                    </select>
                  </label>
                  <p className="gamepad__hint">
                    „Nur zuhause“ lässt Gäste draußen. Bei „Mit Gästen“ spielen sie ohne Konto
                    mit; gespeichert wird nichts.
                  </p>
                </>
              ) : null}
              <button
                type="submit"
                className="btn gamepad__primary"
                disabled={
                  (room.game === "familieparty" || room.game === "woliegtwas") &&
                  room.players.length < 2
                }
              >
                Runde starten
              </button>
              {room.game === "familieparty" && room.players.length < 2 ? (
                <p className="gamepad__hint">FamilieParty braucht mindestens zwei Personen.</p>
              ) : null}
              {room.game === "woliegtwas" ? (
                <p className="gamepad__hint">
                  Zwei Orte, je 25 Sekunden. Am TV läuft die Karte, hier setzt du deine Fahne.
                  {room.players.length < 2 ? " Mindestens zwei Personen." : ""}
                </p>
              ) : null}
            </form>
          ) : (
            <p className="gamepad__hint">Warte auf {room.players[0]?.name ?? "die Gastgeber-Person"} …</p>
          )}
          {isHost &&
          room.game === "familieparty" &&
          room.familieparty?.minigame?.status === "uebung" &&
          room.familieparty.minigame.practice?.result ? (
            <form action={familiepartyPracticeAction} className="gamepad__startform">
              <input type="hidden" name="code" value={code} />
              <button type="submit" name="action" value="weiter" className="btn gamepad__primary">
                Übung beenden
              </button>
            </form>
          ) : null}
          {isHost && room.game === "familieparty" && room.players.length >= 2 ? (
            <form action={familiepartyLobbyPracticeAction} className="gamepad__startform">
              <input type="hidden" name="code" value={code} />
              <button type="submit" className="btn btn--quiet">
                Übungskarte ausprobieren
              </button>
              <p className="gamepad__hint">
                Eine Karte aus dem Katalog ohne Taler, Rekord oder Wertung.
              </p>
            </form>
          ) : null}
          {isHost && room.game === "familieparty" && room.players.length >= 2 ? (
            <form action={familiepartyLobbyRaceAction} className="gamepad__startform">
              <input type="hidden" name="code" value={code} />
              <button type="submit" className="btn btn--quiet">
                Rennen üben
              </button>
              <p className="gamepad__hint">
                Hafenlauf zum Steuerung lernen: Pfeiltasten, Leertaste oder Enter. Zählt nicht.
              </p>
            </form>
          ) : null}
          <Link className="btn btn--quiet" href={tvPath} target="_blank">
            TV-Ansicht öffnen
          </Link>
        </div>
      ) : null}

      {room.game === "quiz" && room.phase !== "lobby" && room.quiz ? (
        <QuizPad room={room} meId={meId} isHost={isHost} code={code} />
      ) : null}

      {room.game === "reaktion" && room.phase !== "lobby" && room.reaktion ? (
        <ReactionPad room={room} meId={meId} isHost={isHost} code={code} />
      ) : null}

      {room.game === "werbinich" && room.phase !== "lobby" && room.wer ? (
        <WerPad room={room} meId={meId} isHost={isHost} code={code} />
      ) : null}

      {room.game === "rallye" && room.phase !== "lobby" && room.rallye ? (
        <RallyePad room={room} meId={meId} isHost={isHost} code={code} />
      ) : null}

      {room.game === "hausrallye" && room.phase !== "lobby" && room.hausrallye ? (
        <HausrallyePad room={room} meId={meId} isHost={isHost} code={code} />
      ) : null}

      {room.game === "familieparty" &&
      (room.phase !== "lobby" || room.familieparty?.minigame) &&
      room.familieparty ? (
        <FamiliePartyPad room={room} meId={meId} isHost={isHost} code={code} />
      ) : null}

      {room.game === "woliegtwas" && room.phase !== "lobby" && room.woliegtwas ? (
        <WoLiegtWasPad code={code} initial={room} meId={meId} isHost={isHost} />
      ) : null}

      {room.game === "spielabend" && room.spielabend ? (
        <SpielabendPad room={room} meId={meId} isHost={isHost} code={code} />
      ) : null}

      <footer className="gamepad__foot">
        <span>{isGuest ? "Gastmodus · Spielpunkte bleiben in dieser Runde" : "Spielpunkte zählen nicht für den Haushalt"}</span>
        <Link href="/bereich/spiele">Spiele-Hub</Link>
      </footer>
    </section>
  );
}

function QuizPad({
  room,
  meId,
  isHost,
  code,
}: {
  room: PublicRoom;
  meId: string;
  isHost: boolean;
  code: string;
}) {
  const quiz = room.quiz!;
  const mine = quiz.answeredIds.includes(meId);
  const locked = mine || quiz.revealed;

  if (room.phase === "ergebnis") return <ResultPad room={room} isHost={isHost} code={code} />;

  return (
    <div className="gamepad__body">
      <p className="gamepad__meta">
        Frage {quiz.index + 1} von {quiz.total} · {quiz.category} · {quiz.difficulty}
      </p>
      <p className="gamepad__question">{quiz.question}</p>

      <div className="gamepad__answers">
        {quiz.answers.map((answer, index) => {
          const correct = quiz.revealed && quiz.correct === index;
          const chosen = quiz.revealed && quiz.counts !== null && mine;
          return (
            <form key={answer} action={quizAnswerAction}>
              <input type="hidden" name="code" value={code} />
              <input type="hidden" name="choice" value={index} />
              <button
                type="submit"
                disabled={locked}
                className={[
                  "gamepad__answer",
                  correct ? "gamepad__answer--correct" : "",
                  chosen ? "gamepad__answer--muted" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span aria-hidden>{LETTERS[index]}</span>
                {answer}
              </button>
            </form>
          );
        })}
      </div>

      <p className="gamepad__hint" role="status">
        {quiz.revealed
          ? quiz.explanation ?? ""
          : mine
            ? "Antwort gespeichert. Warte auf die anderen."
            : "Wähle eine Antwort – schnell sein lohnt."}
      </p>

      <ol className="gamepad__scores">
        {room.ranking.map((row) => (
          <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
            <span>{row.name}</span>
            <span>
              {row.label}
              {quiz.lastPoints[row.playerId] ? ` (+${quiz.lastPoints[row.playerId]})` : ""}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ReactionPad({
  room,
  meId,
  isHost,
  code,
}: {
  room: PublicRoom;
  meId: string;
  isHost: boolean;
  code: string;
}) {
  const reaction = room.reaktion!;

  if (room.phase === "ergebnis") return <ResultPad room={room} isHost={isHost} code={code} />;

  const label =
    room.phase === "warten"
      ? "Nicht drücken"
      : room.phase === "go"
        ? "JETZT!"
        : reaction.earlyNames.length > 0
          ? "Zu früh!"
          : reaction.winnerName
            ? `Runde an ${reaction.winnerName}`
            : "Runde vorbei";

  return (
    <div className="gamepad__body gamepad__body--reaction">
      <p className="gamepad__meta">Runde {room.round} von {room.totalRounds}</p>
      <form action={reactionPressAction}>
        <input type="hidden" name="code" value={code} />
        <button
          type="submit"
          disabled={room.phase === "runde"}
          className={[
            "reaction-btn",
            room.phase === "go" ? "reaction-btn--go" : "",
            room.phase === "runde" ? "reaction-btn--done" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {label}
        </button>
      </form>

      <p className="gamepad__hint" role="status">
        {room.phase === "warten"
          ? "Warte auf das Signal. Wer jetzt drückt, verliert die Runde."
          : room.phase === "go"
            ? "Los! Wer zuerst drückt, gewinnt."
            : reaction.earlyNames.length > 0
              ? `${reaction.earlyNames.join(", ")} war zu früh – Runde verloren.`
              : reaction.winnerName
                ? `${reaction.winnerName} gewinnt mit ${fmtMs(reaction.ms)}.`
                : "Niemand war schnell genug."}
      </p>

      <ol className="gamepad__scores">
        {room.ranking.map((row) => (
          <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
            <span>{row.name}</span>
            <span>{row.label}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function WerPad({
  room,
  meId,
  isHost,
  code,
}: {
  room: PublicRoom;
  meId: string;
  isHost: boolean;
  code: string;
}) {
  const wer = room.wer!;
  const guesser = wer.guesserId === meId;

  if (room.phase === "ergebnis") return <ResultPad room={room} isHost={isHost} code={code} />;

  return (
    <div className="gamepad__body">
      <p className="gamepad__meta">
        Begriff {room.round} von {room.totalRounds} · {wer.solvedCount} gelöst
      </p>

      {room.phase === "frage_wer" ? (
        <>
          <p className="gamepad__role">
            {guesser
              ? "Du ratest. Stell Ja/Nein-Fragen oder tippe direkt."
              : `${wer.guesserName ?? "Jemand"} ratet – du antwortest.`}
          </p>

          {guesser ? (
            <>
              {wer.openQuestion ? (
                <p className="gamepad__hint">Warte auf die Antwort …</p>
              ) : (
                <>
                  <form action={werAskAction} className="gamepad__form">
                    <input type="hidden" name="code" value={code} />
                    <input
                      name="text"
                      placeholder="Frage, z. B. Ist es ein Mensch?"
                      maxLength={140}
                      autoComplete="off"
                      required
                    />
                    <button type="submit" className="btn btn--quiet">
                      Fragen
                    </button>
                  </form>
                  <form action={werGuessAction} className="gamepad__form">
                    <input type="hidden" name="code" value={code} />
                    <input
                      name="text"
                      placeholder="Dein Tipp"
                      maxLength={120}
                      autoComplete="off"
                      required
                    />
                    <button type="submit" className="btn">
                      Raten
                    </button>
                  </form>
                </>
              )}
            </>
          ) : wer.openQuestion ? (
            <>
              <p className="gamepad__question">„{wer.openQuestion.text}“</p>
              <div className="gamepad__answers gamepad__answers--two">
                <form action={werAnswerAction}>
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="answer" value="ja" />
                  <button type="submit" className="gamepad__answer">
                    Ja
                  </button>
                </form>
                <form action={werAnswerAction}>
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="answer" value="nein" />
                  <button type="submit" className="gamepad__answer">
                    Nein
                  </button>
                </form>
              </div>
            </>
          ) : (
            <p className="gamepad__hint">Warte auf die nächste Frage …</p>
          )}
        </>
      ) : (
        <div className="gamepad__reveal">
          <p className="gamepad__meta">{wer.solved ? "Gelöst" : "Aufgelöst"}</p>
          <p className="gamepad__question">{wer.term?.term ?? "?"}</p>
          <p className="gamepad__hint">{wer.term?.explanation ?? ""}</p>
          {isHost ? (
            <form action={werNextAction}>
              <input type="hidden" name="code" value={code} />
              <button type="submit" className="btn">
                Nächster Begriff
              </button>
            </form>
          ) : (
            <p className="gamepad__hint">Warte auf die Gastgeber-Person …</p>
          )}
        </div>
      )}

      {wer.questions.length > 0 ? (
        <ul className="gamepad__log">
          {wer.questions.map((entry, index) => (
            <li key={`${entry.text}-${index}`}>
              <span>{entry.text}</span>
              <strong>{entry.answer}</strong>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ResultPad({ room, isHost, code }: { room: PublicRoom; isHost: boolean; code: string }) {
  return (
    <div className="gamepad__body">
      <p className="gamepad__meta">Auswertung · {GAMES[room.game].title}</p>
      {room.game === "werbinich" ? (
        <p className="gamepad__question">
          {room.wer?.solvedCount ?? 0} von {room.totalRounds} Begriffen gelöst
        </p>
      ) : (
        <ol className="gamepad__ranking">
          {room.ranking.map((row, index) => (
            <li key={row.playerId}>
              <span className="gamepad__rank">{index + 1}.</span>
              <span>{row.name}</span>
              <strong>{row.label}</strong>
            </li>
          ))}
        </ol>
      )}
      {isHost ? (
        <form action={restartGameRoomAction}>
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="btn gamepad__primary">
            Nochmal
          </button>
        </form>
      ) : (
        <p className="gamepad__hint">Warte auf „Nochmal“ von der Gastgeber-Person …</p>
      )}
      <Link className="btn btn--quiet" href="/bereich/spiele">
        Anderes Spiel
      </Link>
    </div>
  );
}
