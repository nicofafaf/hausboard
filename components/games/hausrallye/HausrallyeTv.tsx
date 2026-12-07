"use client";

import Link from "next/link";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import { resolveStyles } from "@/lib/characters/assets";
import type { PublicRoom } from "@/lib/games/engine";
import { useRoom } from "../useRoom";
import { useCountdown } from "./useCountdown";

/** Die Bühne: Station, Countdown, Wer noch unterwegs ist, Live-Stand. */
export default function HausrallyeTv({ code, initial }: { code: string; initial: PublicRoom }) {
  const room = useRoom(code, "tv", initial);
  const hs = room.hausrallye;
  const seconds = useCountdown(room.phase === "ergebnis" ? null : room.nextAt);

  if (!hs) {
    return (
      <main className="game-tv hausrallye-tv">
        <p className="game-tv__hint">Die Hausrallye wird geladen …</p>
      </main>
    );
  }

  if (room.phase === "lobby") {
    return (
      <main className="game-tv hausrallye-tv hausrallye-tv--lobby">
        <header className="game-tv__head">
          <p className="game-tv__eyebrow">Hausrallye · Lobby</p>
          <p className="game-tv__room">Raum {room.code}</p>
        </header>
        <section className="hausrallye-lobby">
          <p className="hausrallye-lobby__kicker">Heute im ganzen Haus</p>
          <h1 className="hausrallye-lobby__title">Mitspielen</h1>
          <p className="hausrallye-lobby__code">{room.code}</p>
          <p className="hausrallye-lobby__path">/spiele/hausrallye/{room.code}</p>
          <p className="hausrallye-lobby__mode">
            {hs.mode === "family" ? "Nur zuhause" : "Mit Gästen"} · {hs.durationMs / 1000} s pro
            Station
          </p>
          <ul className="hausrallye-lobby__players" aria-label="Spieler in der Lobby">
            {room.players.map((player) => (
              <li key={player.id}>
                <span className="hausrallye-lobby__dot" aria-hidden />
                {player.name}
                {player.id === room.hostId ? " · Gastgeber" : ""}
              </li>
            ))}
          </ul>
          <p className="game-tv__hint">Am Handy den Raum öffnen – gestartet wird von der Verwaltung.</p>
        </section>
      </main>
    );
  }

  if (room.phase === "ergebnis") {
    const finalists = room.ranking.slice(0, 3).flatMap((row) => {
      const player = room.players.find((entry) => entry.id === row.playerId);
      return player ? [player] : [];
    });
    const portraits = (
      <div className="hausrallye-final__fallback">
        {finalists.map((player, index) => (
          <div
            key={player.id}
            className={`hausrallye-final__person${index === 0 ? " is-top" : ""}`}
          >
            <AvatarPortrait seed={player.avatarSeed ?? player.id} />
            <span>{player.name}</span>
          </div>
        ))}
      </div>
    );
    return (
      <main className="game-tv hausrallye-tv hausrallye-final">
        <section className="hausrallye-final__stage" aria-label="Siegerehrung">
          <p className="hausrallye-final__kicker">Endstand · {room.totalRounds} Stationen</p>
          <h1 className="hausrallye-final__title">
            {hs.winnerNames.length > 0
              ? hs.winnerNames.join(" & ")
              : "Diesmal ohne Sieger"}
          </h1>
          <p className="hausrallye-final__sub">
            {hs.winnerNames.length > 1
              ? "teilen sich den Sieg"
              : hs.winnerNames.length === 1
                ? "gewinnt die Hausrallye"
                : "Die Rallye ist vorbei"}
          </p>

          {finalists.some((player) => player.avatarSeed) ? (
            <Avatar3dStage
              className="hausrallye-final__figures"
              layout={finalists.length >= 3 ? "podium" : "row"}
              figures={finalists.map((player, index) => ({
                id: player.id,
                seed: player.avatarSeed ?? player.id,
                styles: resolveStyles(player.avatarStyles, player.avatarSeed ?? player.id),
                clip: hs.winnerIds.includes(player.id) ? ("cheer" as const) : ("idle" as const),
                place: index,
              }))}
              label="Figuren der Siegerehrung"
              fallback={portraits}
            />
          ) : (
            portraits
          )}

          <ol className="hausrallye-final__ranking">
            {room.ranking.map((row, index) => (
              <li key={row.playerId} className={row.value === Math.max(...room.ranking.map((entry) => entry.value)) ? "is-top" : undefined}>
                <span>{index + 1}.</span>
                <span>{row.name}</span>
                <strong>{row.label}</strong>
              </li>
            ))}
          </ol>
          <p className="hausrallye-final__actions">
            <span>Nochmal am Handy der Gastgeber-Person</span>
            <Link href="/bereich/spiele">Zurück zur Konsole</Link>
          </p>
        </section>
      </main>
    );
  }

  const station = hs.station;
  if (!station) return <main className="game-tv hausrallye-tv">Keine Station.</main>;
  const remaining = room.players.filter((player) => !hs.submittedIds.includes(player.id));
  const result = hs.lastResult;

  return (
    <main className="game-tv hausrallye-tv">
      <header className="hausrallye-tv__head">
        <p className="game-tv__eyebrow">Hausrallye · Station {station.index} von {station.total}</p>
        <p className="hausrallye-tv__room">{station.name}</p>
        <p className="hausrallye-tv__code">Raum {room.code}</p>
      </header>

      <section className="hausrallye-tv__main">
        <div className="hausrallye-tv__task">
          <p className="hausrallye-tv__count">
            {room.phase === "aufloesung" ? "Auflösung" : "Jetzt im Haus"}
          </p>
          <h1 className="hausrallye-tv__prompt">{station.prompt}</h1>
          <p className="hausrallye-tv__example">{station.example}</p>

          {room.phase === "station" ? (
            <div className="hausrallye-tv__timer" aria-label={`${seconds ?? 0} Sekunden übrig`}>
              <strong>{seconds ?? "–"}</strong>
              <span>Sekunden</span>
            </div>
          ) : (
            <div className="hausrallye-tv__reveal" key={result?.stationId ?? station.id}>
              <p className="hausrallye-tv__reveal-label">Hausmehrheit</p>
              <p className="hausrallye-tv__reveal-answer">
                {result && result.correctLabels.length > 0
                  ? result.correctLabels.join(" / ")
                  : "Keine Antwort"}
              </p>
              {result ? (
                <p className="hausrallye-tv__reveal-meta">
                  {result.submitted} von {room.players.length} haben geantwortet
                  {result.fastestName ? ` · schnellste richtige Antwort: ${result.fastestName}` : ""}
                </p>
              ) : null}
            </div>
          )}

          <p className="hausrallye-tv__underway" aria-live="polite">
            {room.phase === "station"
              ? remaining.length > 0
                ? `Noch unterwegs: ${remaining.map((player) => player.name).join(", ")}`
                : "Alle sind da – die Auflösung kommt sofort."
              : "Die nächste Station startet gleich."}
          </p>
        </div>

        <aside className="hausrallye-tv__rail" aria-label="Live-Rangliste">
          <h2>Live-Stand</h2>
          <ol>
            {room.ranking.map((row, index) => (
              <li key={row.playerId} className={row.value === Math.max(...room.ranking.map((entry) => entry.value)) ? "is-top" : undefined}>
                <span className="hausrallye-tv__place">{index + 1}.</span>
                <span>{row.name}</span>
                <strong>{row.label}</strong>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <footer className="hausrallye-tv__foot">
        <span>{hs.mode === "family" ? "Nur zuhause" : "Mit Gästen"}</span>
        <span>{room.totalRounds} Stationen · ohne Wiederholung</span>
      </footer>
    </main>
  );
}
