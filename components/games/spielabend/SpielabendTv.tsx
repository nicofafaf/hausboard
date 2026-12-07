"use client";

import { resolveStyles } from "@/lib/characters/assets";
import { useEffect, useState } from "react";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import type { PublicRoom } from "@/lib/games/engine";
import { useRoom } from "../useRoom";
import RallyeMinigame from "../rallye/RallyeMinigame";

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

function useMinutenBis(endsAt: number): number {
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((endsAt - Date.now()) / 60_000)));
  useEffect(() => {
    const update = () => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 60_000)));
    update();
    const timer = window.setInterval(update, 5_000);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  return left;
}

function Standings({
  rows,
  meId,
  compact,
}: {
  rows: PublicRoom["ranking"];
  meId?: string;
  compact?: boolean;
}) {
  return (
    <ol className={compact ? "abend-standings is-compact" : "abend-standings"}>
      {rows.map((row, index) => (
        <li
          key={row.playerId}
          className={row.playerId === meId ? "abend-standings__row is-me" : "abend-standings__row"}
        >
          <span className="abend-standings__place">{index + 1}.</span>
          <span className="abend-standings__name">{row.name}</span>
          <strong className="abend-standings__points">{row.label}</strong>
        </li>
      ))}
    </ol>
  );
}

/** TV-Ansicht des Spielabends: Disziplin, Zwischenstand, Podest. */
export default function SpielabendTv({ code, initial }: { code: string; initial: PublicRoom }) {
  const room = useRoom(code, "tv", initial);
  const reduced = useReducedMotion();
  const ab = room.spielabend;
  const minuten = useMinutenBis(ab?.joinExpiresAt ?? Date.now() + 60_000);

  if (!ab) return null;

  const aktivesMinispiel = ab.minigame ?? ab.rallye?.minigame ?? null;
  const phase = room.phase;

  return (
    <main className="game-tv abend-tv">
      <header className="abend-tv__head">
        <div>
          <p className="game-tv__eyebrow">Spielabend</p>
          <p className="abend-tv__disziplin">
            Disziplin {Math.min(ab.index + 1, ab.total)} von {ab.total} · {ab.disciplineTitle}
          </p>
        </div>
        <div className="abend-tv__join">
          <span className="abend-tv__join-label">Beitreten ohne Gast-Code</span>
          <strong className="abend-tv__join-code">{ab.joinCode}</strong>
          <span className="abend-tv__join-hint">
            /spiele/spielabend/beitritt · noch {minuten} Min.
          </span>
        </div>
      </header>

      {phase === "lobby" ? (
        <section className="game-tv__lobby">
          <h1 className="game-tv__title">Mitspielen</h1>
          <p className="game-tv__code">{ab.joinCode}</p>
          <p className="game-tv__path">/spiele/spielabend/beitritt</p>
          <ul className="game-tv__players">
            {room.players.map((player) => (
              <li key={player.id}>{player.name}</li>
            ))}
          </ul>
          <p className="game-tv__hint">
            Der Code gilt zehn Minuten und nur für diesen Abend. Gestartet wird am Handy der
            Gastgeber-Person.
          </p>
        </section>
      ) : null}

      {phase === "zwischenstand" && ab.lastResult ? (
        <section className="abend-zwischenstand">
          <p className="abend-zwischenstand__eyebrow">Zwischenstand nach {ab.lastResult.title}</p>
          <h1 className="abend-zwischenstand__title">So steht es gerade</h1>
          <ol className="abend-zwischenstand__result">
            {ab.lastResult.rows.map((row) => (
              <li key={row.playerId}>
                <span>{row.name}</span>
                <span>{row.label}</span>
                <strong>
                  {ab.lastResult!.punkte[row.playerId]
                    ? `+${ab.lastResult!.punkte[row.playerId]}`
                    : "–"}
                </strong>
              </li>
            ))}
          </ol>
          <div className="abend-zwischenstand__total">
            <h2>Gesamt</h2>
            <Standings rows={ab.standings} compact />
          </div>
          <p className="game-tv__hint">Gleich geht es weiter.</p>
        </section>
      ) : null}

      {phase.startsWith("minispiel") && aktivesMinispiel ? (
        <RallyeMinigame minigame={aktivesMinispiel} room={room} reduced={reduced} />
      ) : null}

      {ab.rallye && (phase === "brett" || (phase.startsWith("minispiel") && ab.rallye.minigame)) ? (
        <section className="abend-rallye">
          <div className="abend-rallye__head">
            <div>
              <p className="rallye-mini__eyebrow">Hausrallye</p>
              <h1 className="abend-rallye__title">
                Runde {Math.min(ab.rallye.roundsPlayed, ab.rallye.totalRounds)} von{" "}
                {ab.rallye.totalRounds}
              </h1>
            </div>
            <p className="abend-rallye__turn">
              {ab.rallye.turnName ? `${ab.rallye.turnName} ist dran` : "Gleich geht es los"}
            </p>
          </div>
          <ol className="abend-rallye__track">
            {room.players.map((player) => {
              const position = ab.rallye!.positions[player.id] ?? 0;
              return (
                <li
                  key={player.id}
                  className={
                    player.id === ab.rallye!.turnId
                      ? "abend-rallye__row is-turn"
                      : "abend-rallye__row"
                  }
                >
                  <span className="abend-rallye__name">{player.name}</span>
                  <span className="abend-rallye__bar" aria-hidden>
                    <span
                      style={{
                        width: `${Math.max(2, (position / Math.max(1, ab.rallye!.boardSize - 1)) * 100)}%`,
                      }}
                    />
                  </span>
                  <span className="abend-rallye__value">
                    {position}/{ab.rallye!.boardSize - 1} · {ab.rallye!.points[player.id] ?? 0} P.
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="abend-rallye__event">{ab.rallye.lastEvent}</p>
          <p className="rallye-mini__hint">Gewürfelt wird am Handy der Person, die dran ist.</p>
        </section>
      ) : null}

      {phase === "ergebnis" && ab.podium ? (
        <section className="abend-podium">
          <p className="abend-podium__eyebrow">Podest</p>
          <h1 className="abend-podium__title">{ab.podium[0]?.name ?? "Niemand"} gewinnt den Abend</h1>
          <Avatar3dStage
            className="abend-podium__stage"
            layout="podium"
            figures={ab.podium
              .filter((row) => {
                const player = room.players.find((entry) => entry.id === row.playerId);
                return Boolean(player?.avatarSeed);
              })
              .map((row) => {
                const player = room.players.find((entry) => entry.id === row.playerId);
                return {
                  id: row.playerId,
                  seed: player?.avatarSeed ?? "",
                  styles: resolveStyles(player?.avatarStyles, player?.avatarSeed),
                  clip: row.place === 1 ? ("cheer" as const) : ("idle" as const),
                  place: row.place - 1,
                };
              })}
            label="Figuren auf dem Podest"
            fallback={
              <div className="abend-podium__svg">
                {ab.podium.map((row) => {
                  const player = room.players.find((entry) => entry.id === row.playerId);
                  return (
                    <span key={row.playerId} className={`abend-podium__figure is-place-${row.place}`}>
                      <AvatarPortrait seed={player?.avatarSeed} />
                      <span>{row.name}</span>
                    </span>
                  );
                })}
              </div>
            }
          />
          <ol className="abend-podium__list">
            {ab.podium.map((row) => (
              <li key={row.playerId} className={`abend-podium__row is-place-${row.place}`}>
                <span className="abend-podium__place">{row.place}.</span>
                <span className="abend-podium__name">{row.name}</span>
                <strong className="abend-podium__points">{row.points} Punkte</strong>
              </li>
            ))}
          </ol>
          <p className="game-tv__hint">Nochmal am Handy drücken.</p>
        </section>
      ) : null}

      {phase !== "lobby" && phase !== "zwischenstand" && phase !== "ergebnis" ? (
        <aside className="abend-tv__rail" aria-label="Gesamtstand">
          <h2 className="abend-tv__rail-title">Gesamt</h2>
          <Standings rows={ab.standings} compact />
        </aside>
      ) : null}
    </main>
  );
}
