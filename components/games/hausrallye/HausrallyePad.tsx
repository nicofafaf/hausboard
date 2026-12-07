"use client";

import Link from "next/link";
import {
  hausrallyeAnswerAction,
  hausrallyeSkipAction,
  restartGameRoomAction,
} from "@/lib/gameActions";
import type { PublicRoom } from "@/lib/games/engine";
import { useCountdown } from "./useCountdown";

interface Props {
  room: PublicRoom;
  meId: string;
  isHost: boolean;
  code: string;
}

/** Das Handy ist der Controller: eine Aufgabe, eine Eingabe, ein Status. */
export default function HausrallyePad({ room, meId, isHost, code }: Props) {
  const hs = room.hausrallye;
  const seconds = useCountdown(room.nextAt);

  if (!hs) return <p className="gamepad__hint">Die Station wird geladen …</p>;

  if (room.phase === "ergebnis") {
    return (
      <div className="gamepad__body hausrallye-pad">
        <p className="gamepad__meta">Endstand · {room.totalRounds} Stationen</p>
        <h2 className="hausrallye-pad__title">
          {hs.winnerNames.length > 0
            ? `${hs.winnerNames.join(" & ")} ${hs.winnerNames.length === 1 ? "gewinnt" : "gewinnen"}`
            : "Diesmal ohne Sieger"}
        </h2>
        <p className="gamepad__hint" role="status" aria-live="polite">
          {hs.winnerNames.length > 0
            ? "Die Hausrallye ist vorbei. Nochmal? Die Gastgeber-Person startet eine neue Runde."
            : "Keine Punkte – beim nächsten Mal klappt es."}
        </p>
        <ol className="gamepad__ranking">
          {room.ranking.map((row, index) => (
            <li key={row.playerId}>
              <span className="gamepad__rank">{index + 1}.</span>
              <span>{row.name}</span>
              <strong>{row.label}</strong>
            </li>
          ))}
        </ol>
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
          Zurück zur Konsole
        </Link>
      </div>
    );
  }

  const station = hs.station;
  if (!station) return <p className="gamepad__hint">Keine Station gefunden.</p>;
  const submitted = hs.submittedIds.includes(meId);
  const remaining = room.players.filter((player) => !hs.submittedIds.includes(player.id));
  const expired = seconds !== null && seconds <= 0;

  if (room.phase === "aufloesung") {
    const result = hs.lastResult;
    const mine = result?.points[meId] ?? 0;
    return (
      <div className="gamepad__body hausrallye-pad">
        <p className="gamepad__meta">
          Station {station.index} von {station.total} · Auflösung
        </p>
        <h2 className="hausrallye-pad__title">{station.name}</h2>
        <div className="hausrallye-pad__resolution" role="status" aria-live="polite">
          <p className="gamepad__hint">Hausmehrheit</p>
          <p className="hausrallye-pad__answer">
            {result && result.correctLabels.length > 0
              ? result.correctLabels.join(" / ")
              : "Keine Antwort"}
          </p>
          <p className="gamepad__hint">
            {result
              ? `${result.submitted} von ${room.players.length} haben geantwortet · du bekommst ${mine} Punkte.`
              : "Die Station ist vorbei."}
          </p>
        </div>
        <ol className="gamepad__ranking">
          {room.ranking.map((row, index) => (
            <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
              <span className="gamepad__rank">{index + 1}.</span>
              <span>{row.name}</span>
              <strong>{row.label}</strong>
            </li>
          ))}
        </ol>
        {isHost ? (
          <form action={hausrallyeSkipAction}>
            <input type="hidden" name="code" value={code} />
            <button type="submit" className="btn gamepad__primary">
              Nächste Station
            </button>
          </form>
        ) : (
          <p className="gamepad__hint" role="status" aria-live="polite">
            Die nächste Station beginnt gleich.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="gamepad__body hausrallye-pad">
      <p className="gamepad__meta">
        Station {station.index} von {station.total} · {station.name}
      </p>
      <div className="hausrallye-pad__timer" aria-label={`${seconds ?? 0} Sekunden übrig`}>
        <strong>{seconds ?? "–"}</strong>
        <span>Sekunden</span>
      </div>
      <h2 className="hausrallye-pad__title">{station.prompt}</h2>
      <p className="gamepad__hint">{station.example}</p>

      <p className="gamepad__hint" role="status" aria-live="polite">
        {submitted
          ? "Gespeichert. Warte auf die anderen."
          : expired
            ? "Zeit vorbei. Die Auflösung kommt gleich."
            : `Noch unterwegs: ${remaining.map((player) => player.name).join(", ") || "niemand"}.`}
      </p>

      {!submitted && !expired ? (
        station.kind === "choice" ? (
          <div className="hausrallye-pad__choices" role="group" aria-label={station.prompt}>
            {station.options?.map((option) => (
              <form key={option.id} action={hausrallyeAnswerAction}>
                <input type="hidden" name="code" value={code} />
                <input type="hidden" name="answer" value={option.id} />
                <button type="submit" className="hausrallye-pad__choice">
                  {option.label}
                </button>
              </form>
            ))}
          </div>
        ) : station.kind === "number" ? (
          <form action={hausrallyeAnswerAction} className="hausrallye-pad__number">
            <input type="hidden" name="code" value={code} />
            <label htmlFor="hausrallye-number">Deine Zahl</label>
            <input
              id="hausrallye-number"
              name="answer"
              type="number"
              inputMode="numeric"
              min={0}
              max={999}
              required
              autoComplete="off"
            />
            <button type="submit" className="btn gamepad__primary">
              Zahl abgeben
            </button>
          </form>
        ) : (
          <form action={hausrallyeAnswerAction}>
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="answer" value="done" />
            <button type="submit" className="btn gamepad__primary hausrallye-pad__action">
              {station.kind === "action" ? station.actionLabel ?? "Erledigt" : "Abgeben"}
            </button>
          </form>
        )
      ) : null}

      {isHost ? (
        <form action={hausrallyeSkipAction} className="hausrallye-pad__skip">
          <input type="hidden" name="code" value={code} />
          <button type="submit" className="btn btn--quiet">
            Jetzt auflösen
          </button>
        </form>
      ) : null}

      <ol className="gamepad__scores" aria-label="Live-Rangliste">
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
