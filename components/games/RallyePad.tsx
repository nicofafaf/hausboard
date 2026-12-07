"use client";

import Link from "next/link";
import { rallyeRollAction, restartGameRoomAction } from "@/lib/gameActions";
import type { PublicRoom } from "@/lib/games/engine";
import { RALLYE_TILES } from "@/lib/games/rallye/board";
import RallyeMinigamePad from "./rallye/RallyeMinigamePad";

/** Handy-Controller: ein großer Würfelknopf, klare Ansage, was gerade gilt. */
export default function RallyePad({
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
  const rallye = room.rallye;
  const me = room.players.find((player) => player.id === meId);
  const myTurn = rallye?.turnId === meId && room.phase === "brett";
  const turnName = rallye?.turnName ?? "die nächste Person";

  return (
    <div className="rallyepad">
      <p className="rallyepad__round">
        Runde {rallye?.roundsPlayed ?? 1} von {rallye?.totalRounds ?? 8}
      </p>

      <p className="rallyepad__status" role="status">
        {room.phase === "ergebnis"
          ? "Die Rallye ist zu Ende."
          : room.phase.startsWith("minispiel")
            ? "Minispiel – alle gleichzeitig."
            : myTurn
              ? "Du bist dran."
              : `Warte auf ${turnName}.`}
      </p>

      {room.phase.startsWith("minispiel") && rallye?.minigame ? (
        <RallyeMinigamePad code={code} minigame={rallye.minigame} meId={meId} />
      ) : null}

      {room.phase === "brett" ? (
        <form action={rallyeRollAction}>
          <input type="hidden" name="code" value={code} />
          <button
            type="submit"
            className="rallyepad__die"
            disabled={!myTurn}
            aria-label={myTurn ? "Würfeln und Figur ziehen" : "Warten, bis du dran bist"}
          >
            <span className="rallyepad__die-number">{rallye?.lastRoll?.die ?? "🎲"}</span>
            <span className="rallyepad__die-label">{myTurn ? "Würfeln" : "Warten"}</span>
          </button>
        </form>
      ) : null}

      <p className="rallyepad__event">{rallye?.lastEvent ?? ""}</p>

      <ol className="rallyepad__list">
        {room.players.map((player) => (
          <li
            key={player.id}
            className={player.id === meId ? "rallyepad__row is-me" : "rallyepad__row"}
          >
            <span className="rallyepad__name">
              {player.name}
              {player.id === meId ? " · du" : ""}
            </span>
            <span className="rallyepad__value">
              Kachel {rallye?.positions[player.id] ?? 0} von {RALLYE_TILES.length - 1} ·{" "}
              {rallye?.points[player.id] ?? 0} P.
            </span>
          </li>
        ))}
      </ol>

      {room.phase === "ergebnis" ? (
        <div className="rallyepad__result">
          <p className="rallyepad__status">
            {room.ranking[0] ? `${room.ranking[0].name} gewinnt.` : "Rallye vorbei."}
          </p>
          {isHost ? (
            <form action={restartGameRoomAction} className="gamepad__startform">
              <input type="hidden" name="code" value={code} />
              <label className="gamepad__rounds">
                <span>Runden</span>
                <select name="rounds" defaultValue={String(rallye?.totalRounds ?? 8)}>
                  {Array.from({ length: 11 }, (_, index) => index + 5).map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="btn gamepad__primary">
                Nochmal spielen
              </button>
            </form>
          ) : (
            <p className="rallyepad__event">
              Warte auf „Nochmal spielen“ von der Gastgeber-Person.
            </p>
          )}
          <Link className="btn btn--quiet" href="/bereich/spiele">
            Anderes Spiel
          </Link>
        </div>
      ) : null}

      {me ? null : <p className="rallyepad__event">Du bist nicht in dieser Runde.</p>}
    </div>
  );
}
