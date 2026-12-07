"use client";

import { resolveStyles } from "@/lib/characters/assets";
import { useEffect, useRef, useState } from "react";
import type { PublicRoom } from "@/lib/games/engine";
import {
  RALLYE_COLORS,
  RALLYE_TILES,
  cellCenter,
  ringCells,
  type RallyeTileType,
} from "@/lib/games/rallye/board";
import AvatarFigure from "@/components/avatar/AvatarFigure";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import { useRoom } from "./useRoom";
import { useDiceRoll } from "./rallye/useDiceRoll";
import RallyeMinigame from "./rallye/RallyeMinigame";

const CELLS = ringCells(RALLYE_TILES.length);

const TYPE_GLYPH: Record<RallyeTileType, string> = {
  start: "◆",
  aufgabe: "▲",
  ereignis: "✦",
  tausch: "⇄",
  bonus: "＋",
  minispiel: "▶",
  ziel: "◉",
};

const TYPE_LABEL: Record<RallyeTileType, string> = {
  start: "Start",
  aufgabe: "Aufgabenkachel",
  ereignis: "Ereigniskachel",
  tausch: "Tauschkachel",
  bonus: "Bonuskachel",
  minispiel: "Minispielkachel",
  ziel: "Zielkachel",
};

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Figuren ziehen Kachel für Kachel; reduzierte Bewegung springt sofort. */
function useWalk(room: PublicRoom, reduced: boolean) {
  const [shown, setShown] = useState<Record<string, number>>({});
  const lastSeen = useRef<string>("");

  useEffect(() => {
    const positions = room.rallye?.positions ?? {};
    const move = room.rallye?.lastMove ?? null;
    const key = move ? `${move.playerId}:${move.from}:${move.to}:${room.phaseAt}` : "";
    if (!move || key === lastSeen.current) {
      setShown(positions);
      return;
    }
    lastSeen.current = key;

    if (reduced || move.steps <= 0) {
      setShown(positions);
      return;
    }

    const perTile = Math.max(90, Math.round(600 / Math.max(1, move.steps)));
    let step = 0;
    setShown((current) => ({ ...current, [move.playerId]: move.from }));
    const timer = window.setInterval(() => {
      step += 1;
      setShown((current) => ({ ...current, [move.playerId]: Math.min(move.to, move.from + step) }));
      if (step >= move.steps) window.clearInterval(timer);
    }, perTile);
    return () => window.clearInterval(timer);
  }, [room.rallye?.positions, room.rallye?.lastMove, room.phaseAt, reduced]);

  return Object.keys(shown).length > 0 ? shown : (room.rallye?.positions ?? {});
}

export default function RallyeTv({ code, initial }: { code: string; initial: PublicRoom }) {
  const room = useRoom(code, "tv", initial);
  const reduced = useReducedMotion();
  const shown = useWalk(room, reduced);
  const rollKey = room.rallye?.lastRoll
    ? `${room.rallye.lastRoll.playerId}:${room.rallye.lastRoll.die}:${room.phaseAt}`
    : null;
  const dice = useDiceRoll(rollKey, room.rallye?.lastRoll?.die ?? null, { reduced });
  const rallye = room.rallye;
  const winner = room.ranking[0];

  return (
    <main className="game-tv rallye-tv">
      <header className="rallye-tv__head">
        <p className="game-tv__eyebrow">Hausrallye</p>
        <p className="rallye-tv__round">
          Runde <strong>{Math.min(rallye?.roundsPlayed ?? 1, rallye?.totalRounds ?? 8)}</strong> von{" "}
          {rallye?.totalRounds ?? 8}
        </p>
        <p className="rallye-tv__room">Raum {room.code}</p>
      </header>

      {room.phase === "lobby" ? (
        <section className="game-tv__lobby">
          <h1 className="game-tv__title">Mitspielen</h1>
          <p className="game-tv__code">{room.code}</p>
          <p className="game-tv__path">/spiele/rallye/{room.code}</p>
          <ul className="game-tv__players">
            {room.players.map((player) => (
              <li key={player.id}>{player.name}</li>
            ))}
          </ul>
          <p className="game-tv__hint">
            Zwei bis vier Personen. Gestartet wird am Handy der Gastgeber-Person.
          </p>
        </section>
      ) : null}

      {room.phase === "ergebnis" ? (
        <section className="game-tv__result rallye-result">
          <p className="game-tv__meta">Auswertung</p>
          <h1 className="game-tv__winner">
            {winner ? `${winner.name} gewinnt die Rallye` : "Rallye vorbei"}
          </h1>
          <ol className="game-tv__ranking">
            {room.ranking.map((row, index) => (
              <li key={row.playerId}>
                <span>{index + 1}.</span>
                <span>
                  {row.name}
                  {row.playerId === rallye?.winnerId ? " · Ziel" : ""}
                </span>
                <strong>{row.label}</strong>
              </li>
            ))}
          </ol>
          <p className="game-tv__hint">Nochmal am Handy drücken.</p>
        </section>
      ) : null}

      {room.phase.startsWith("minispiel") && rallye?.minigame ? (
        <RallyeMinigame minigame={rallye.minigame} room={room} reduced={reduced} />
      ) : null}

      {room.phase === "brett" ? (
        <div className="rallye-layout">
          <div className="rallye-board" role="img" aria-label="Spielbrett der Hausrallye">
            {RALLYE_TILES.map((tile) => {
              const cell = CELLS[tile.index];
              return (
                <div
                  key={tile.index}
                  className={`rallye-tile rallye-tile--${tile.type}`}
                  style={{ gridRow: cell.row + 1, gridColumn: cell.col + 1 }}
                  aria-label={`${tile.name}, ${TYPE_LABEL[tile.type]}`}
                >
                  <span className="rallye-tile__glyph" aria-hidden>
                    {TYPE_GLYPH[tile.type]}
                  </span>
                  <span className="rallye-tile__name">{tile.name}</span>
                </div>
              );
            })}

            {/* 3D-Figuren laufen über dem Brett; ohne WebGL steht hier das SVG. */}
            <Avatar3dStage
              className="rallye-pieces rallye-pieces--3d"
              layout="board"
              figures={room.players
                .filter((player) => Boolean(player.avatarSeed))
                .map((player, index) => {
                  const position = shown[player.id] ?? 0;
                  const center = cellCenter(CELLS[Math.min(position, CELLS.length - 1)]);
                  return {
                    id: player.id,
                    seed: player.avatarSeed ?? "",
                    styles: resolveStyles(player.avatarStyles, player.avatarSeed),
                    at: { x: center.left / 100, y: (center.top + 3) / 100 },
                    clip:
                      rallye?.lastMove?.playerId === player.id && !reduced
                        ? ("walk" as const)
                        : ("idle" as const),
                    place: index,
                  };
                })}
              label="Figuren auf dem Spielbrett"
              fallback={
                <div className="rallye-pieces" aria-hidden>
                  {room.players.map((player, index) => {
                    const position = shown[player.id] ?? 0;
                    const center = cellCenter(CELLS[Math.min(position, CELLS.length - 1)]);
                    const color = RALLYE_COLORS[index % RALLYE_COLORS.length];
                    return (
                      <span
                        key={player.id}
                        className="rallye-piece"
                        style={{
                          left: `${center.left + 2.2}%`,
                          top: `${center.top + 3.2}%`,
                          color: color.hex,
                          borderColor: color.hex,
                        }}
                      >
                        {player.avatarSeed ? (
                          <AvatarFigure seed={player.avatarSeed} className="rallye-piece__figure" />
                        ) : (
                          <span className="rallye-piece__initial">
                            {player.name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              }
            />

            <div className="rallye-center">
              <p className="rallye-center__turn">
                {rallye?.turnName ? `${rallye.turnName} ist dran` : "Gleich geht es los"}
              </p>
              <p
                className={[
                  "rallye-center__die",
                  dice.rolling ? "is-rolling" : "",
                  dice.landed ? "is-landed" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                aria-live="polite"
              >
                {dice.value ?? "–"}
                <span className="rallye-center__die-label">gewürfelt</span>
              </p>
              <p className="rallye-center__event">{rallye?.lastEvent ?? ""}</p>
            </div>
          </div>

          <aside className="rallye-rail" aria-label="Punkte und letztes Ereignis">
            <h2 className="rallye-rail__title">Punkte</h2>
            <ol className="rallye-rail__list">
              {room.players.map((player, index) => (
                <li
                  key={player.id}
                  className={
                    player.id === rallye?.turnId ? "rallye-rail__row is-turn" : "rallye-rail__row"
                  }
                >
                  <span
                    className="rallye-rail__dot"
                    style={{ backgroundColor: RALLYE_COLORS[index % RALLYE_COLORS.length].hex }}
                    aria-hidden
                  >
                    {player.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="rallye-rail__name">{player.name}</span>
                  <span className="rallye-rail__value">
                    {rallye?.positions[player.id] ?? 0}/{RALLYE_TILES.length - 1}
                  </span>
                  <strong className="rallye-rail__points">
                    {rallye?.points[player.id] ?? 0} P.
                  </strong>
                </li>
              ))}
            </ol>
            <p className="rallye-rail__event">{rallye?.lastEvent ?? ""}</p>
          </aside>
        </div>
      ) : null}
    </main>
  );
}
