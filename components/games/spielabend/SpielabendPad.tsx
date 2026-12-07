"use client";

import Link from "next/link";
import { restartGameRoomAction, spielabendRollAction, startGameRoomAction } from "@/lib/gameActions";
import type { PublicRoom } from "@/lib/games/engine";
import RallyeMinigamePad from "../rallye/RallyeMinigamePad";

/** Handy-Controller des Spielabends: starten, mitspielen, Zwischenstand sehen. */
export default function SpielabendPad({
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
  const ab = room.spielabend;
  if (!ab) return null;

  const me = room.players.find((player) => player.id === meId) ?? null;
  const meinePunkte = ab.scores[meId] ?? 0;
  const aktivesMinispiel = ab.minigame ?? ab.rallye?.minigame ?? null;
  const myTurn = ab.rallye?.turnId === meId && room.phase === "brett";

  return (
    <div className="abend-pad">
      <header className="abend-pad__head">
        <p className="abend-pad__meta">
          Disziplin {Math.min(ab.index + 1, ab.total)} von {ab.total} · {ab.disciplineTitle}
        </p>
        <p className="abend-pad__points">{meinePunkte} P.</p>
      </header>

      {room.phase === "lobby" ? (
        <div className="abend-pad__lobby">
          <p className="abend-pad__hint">
            Am TV steht der Beitritts-Code <strong>{ab.joinCode}</strong> – Gäste kommen damit in
            diesen Abend, ohne einen Gast-Code zu brauchen.
          </p>
          {isHost ? (
            <form action={startGameRoomAction} className="gamepad__startform">
              <input type="hidden" name="code" value={code} />
              <button type="submit" className="btn gamepad__primary">
                Spielabend starten
              </button>
            </form>
          ) : (
            <p className="abend-pad__hint">Warte auf die Gastgeber-Person …</p>
          )}
          <ul className="gamepad__players">
            {room.players.map((player) => (
              <li key={player.id}>
                {player.name}
                {player.id === room.hostId ? " · Gastgeber" : ""}
                {player.id === meId ? " · du" : ""}
              </li>
            ))}
          </ul>
          {room.players.length < 2 ? (
            <p className="abend-pad__hint">
              Mindestens zwei Personen – sag am TV den Beitritts-Code weiter.
            </p>
          ) : null}
          <Link className="btn btn--quiet" href={`/spiele/spielabend/${code}/tv`} target="_blank">
            TV-Ansicht öffnen
          </Link>
        </div>
      ) : null}

      {aktivesMinispiel && room.phase.startsWith("minispiel") ? (
        <RallyeMinigamePad code={code} minigame={aktivesMinispiel} meId={meId} />
      ) : null}

      {room.phase === "brett" && ab.rallye ? (
        <div className="abend-pad__rallye">
          <p className="abend-pad__status" role="status">
            {myTurn ? "Du bist dran – würfeln." : `Warte auf ${ab.rallye.turnName ?? "die anderen"}.`}
          </p>
          <form action={spielabendRollAction}>
            <input type="hidden" name="code" value={code} />
            <button
              type="submit"
              className="rallyepad__die"
              disabled={!myTurn}
              aria-label={myTurn ? "Würfeln und Figur ziehen" : "Warten, bis du dran bist"}
            >
              <span className="rallyepad__die-number">{ab.rallye.lastRoll?.die ?? "🎲"}</span>
              <span className="rallyepad__die-label">{myTurn ? "Würfeln" : "Warten"}</span>
            </button>
          </form>
          <p className="abend-pad__event">{ab.rallye.lastEvent}</p>
          <ul className="abend-pad__list">
            {room.players.map((player) => (
              <li key={player.id} className={player.id === meId ? "is-me" : undefined}>
                <span>{player.name}</span>
                <span>
                  Kachel {ab.rallye!.positions[player.id] ?? 0} von {ab.rallye!.boardSize - 1} ·{" "}
                  {ab.rallye!.points[player.id] ?? 0} P.
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {room.phase === "zwischenstand" && ab.lastResult ? (
        <div className="abend-pad__zwischenstand">
          <p className="abend-pad__status">
            {ab.lastResult.title}: {ab.lastResult.rows[0]?.name ?? "niemand"} vorn
          </p>
          <ol className="abend-pad__list">
            {ab.standings.map((row, index) => (
              <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
                <span>
                  {index + 1}. {row.name}
                </span>
                <strong>{row.label}</strong>
              </li>
            ))}
          </ol>
          <p className="abend-pad__hint">Gleich geht es weiter.</p>
        </div>
      ) : null}

      {room.phase === "ergebnis" && ab.podium ? (
        <div className="abend-pad__podium">
          <p className="abend-pad__status">
            {ab.podium[0]?.place === 1 ? `${ab.podium[0].name} gewinnt.` : "Abend vorbei."}
          </p>
          <ol className="abend-pad__list">
            {ab.podium.map((row) => (
              <li key={row.playerId} className={row.playerId === meId ? "is-me" : undefined}>
                <span>
                  {row.place}. {row.name}
                </span>
                <strong>{row.points} P.</strong>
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
            <p className="abend-pad__hint">Warte auf „Nochmal“ von der Gastgeber-Person …</p>
          )}
          <Link className="btn btn--quiet" href="/bereich/spiele">
            Anderes Spiel
          </Link>
        </div>
      ) : null}

      {me ? null : <p className="abend-pad__hint">Du bist nicht in dieser Runde.</p>}
    </div>
  );
}
