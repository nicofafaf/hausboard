"use client";

/**
 * TV-Seite von Activity (/tv/activity): dieselbe Keyart-Hülle wie der neue
 * TV-Start (TvKeyart, klassisch). Der Fernseher ist Bühne und Anzeigetafel:
 * großer Timer, Kategorie, Runde, aktives Team und die Punkte beider Teams.
 * Den Begriff bekommt der TV nie – der steht nur auf dem Handy der
 * darstellenden Person. Am Ende steht das Siegesbild im Keyart-Stil.
 */
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import TvKeyart from "@/components/tv/TvKeyart";
import AvatarFigure from "@/components/avatar/AvatarFigure";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import type { PublicActivityState } from "@/lib/activity/engine";
import { activityFigurSeed } from "@/lib/activity/figuren";
import { ACTIVITY_CATEGORY_LABEL } from "@/lib/activity/pool";
import { useLatestActivityRoom } from "./useActivityRoom";
import ActivityBrettSpiel from "./brett/ActivityBrettSpiel";
import "./tv-activity.css";

const BG = "/art/keyart/start/activity-detail.jpg";
const DEFAULT_TURN_SECONDS = 60;

// Vor dem ersten Bild im Browser gilt die Serverzeit aus dem Raum, damit die
// Anzeige bei der Hydration nicht um eine Sekunde springt; danach tickt die Uhr.
// Der Versatz wird im Render mit dem neuen Serverstand gebildet (nicht erst in
// einem Effekt), damit ein später Effekt den Lauf nicht hinter der Serverzeit
// zurücklässt. Im ersten Bild bleibt der Wert null (gleicher Stand wie SSR).
function useServerClock(serverNow: number, intervalMs = 200): number | null {
  const [bereit, setBereit] = useState(false);
  const [, setTick] = useState(0);
  useEffect(() => {
    setBereit(true);
  }, []);
  const offset = useMemo(
    () => (bereit && serverNow > 0 ? serverNow - Date.now() : null),
    [bereit, serverNow],
  );
  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return offset === null ? null : Date.now() + offset;
}

function teamName(room: PublicActivityState, id: string | null): string {
  return room.teams.find((team) => team.id === id)?.name ?? "Team";
}

export default function ActivityTv({
  code,
  initial,
  onEnd,
  onClose,
  onWertung,
  busy = false,
  error = null,
}: {
  code: string | null;
  initial: PublicActivityState | null;
  onEnd?: () => void;
  onClose?: () => void;
  onWertung?: (outcome: "richtig" | "weiter") => void;
  busy?: boolean;
  error?: string | null;
}) {
  const { room } = useLatestActivityRoom(initial ? code : null, initial);
  const [newRoundBusy, setNewRoundBusy] = useState(false);
  const [montiert, setMontiert] = useState(false);
  const laeuft = room?.phase === "spiel" && room.step === "laufen";
  const live = useServerClock(room?.now ?? 0, laeuft ? 70 : 220);
  useEffect(() => {
    setMontiert(true);
  }, []);
  const now = live ?? room?.now ?? Date.now();
  const teams = room?.teams ?? [];
  const TURN_SECONDS =
    room && typeof room.turnMs === "number" && room.turnMs > 0
      ? Math.max(1, Math.round(room.turnMs / 1000))
      : DEFAULT_TURN_SECONDS;
  const currentTeam = room ? room.teams.find((team) => team.id === room.teamId) ?? null : null;
  const nextTeam = room ? room.teams.find((team) => team.id === room.nextTeamId) ?? null : null;
  const secondsLeft =
    room && room.phase === "spiel"
      ? room.endsAt !== null
        ? Math.max(0, Math.min(TURN_SECONDS, Math.ceil((room.endsAt - now) / 1000)))
        : TURN_SECONDS
      : null;
  const breakSeconds =
    room && room.phase === "zug_ende" && room.nextAt !== null
      ? Math.max(0, Math.ceil((room.nextAt - now) / 1000))
      : null;
  const lobbySeconds =
    room && room.phase === "lobby" && room.nextAt !== null
      ? Math.max(0, Math.ceil((room.nextAt - now) / 1000))
      : null;
  const timerPercent =
    secondsLeft === null ? 0 : Math.max(0, Math.min(100, (secondsLeft / TURN_SECONDS) * 100));

  // Der TV wird während der Partie nicht bedient (alles läuft am Handy).
  // Jede Änderung im Raum weckt deshalb den Ruhebildschirm wie eine Taste,
  // damit Timer und Punkte nicht nach zwei Minuten von der Uhr verdeckt werden.
  const wakeKey = room
    ? [
        room.code,
        room.phase,
        room.round,
        room.turnIndex,
        room.teamId,
        room.endsAt,
        room.winnerTeamIds.join(","),
        ...room.teams.map((team) => `${team.id}:${team.score}`),
        room.players.length,
        room.totalRounds,
        room.step,
        room.die,
        room.turnPlayerId,
        room.move?.endsAt,
        room.termPunkte,
        room.event?.text,
        ...room.players.map((player) => `${player.id}:${player.feld}:${player.punkte}`),
      ].join("|")
    : "";
  useEffect(() => {
    if (wakeKey) window.dispatchEvent(new Event("tv-activity"));
  }, [wakeKey]);

  const status = !room
    ? "Gleich geht es los."
    : room.phase === "lobby"
      ? lobbySeconds !== null
        ? `Gleich geht es los · in ${lobbySeconds} s.`
        : "Code am Handy eingeben und mitspielen."
      : room.phase === "spiel"
        ? `${currentTeam?.name ?? "Team"} ist dran.`
        : room.phase === "zug_ende"
          ? "Zug vorbei. Zwischenstand."
          : room.winnerTeamIds.length === 1
            ? `${teamName(room, room.winnerTeamIds[0] ?? null)} gewinnt.`
            : "Partie beendet.";

  const feld = !room
    ? "Keine Partie"
    : room.phase === "lobby"
      ? "Lobby"
      : room.phase === "spiel" || room.phase === "zug_ende"
        ? `Runde ${room.round} von ${room.totalRounds}`
        : "Endstand";

  // Brettrunde: volle Bühne mit Spielbrett, Würfel und Zugtafel. Der TV-Ort
  // bleibt derselbe; das Overlay liegt wie beim Vorschau-Brett über der Leiste.
  if (room && room.phase === "spiel" && room.step && (!montiert || typeof document === "undefined")) {
    return null;
  }
  if (room && room.phase === "spiel" && room.step && montiert && typeof document !== "undefined") {
    const spielNow = live ?? room.now;
    return createPortal(
      <ActivityBrettSpiel
        room={room}
        now={spielNow}
        onEnd={() => onEnd?.()}
        onClose={() => onClose?.()}
        onWertung={(outcome) => onWertung?.(outcome)}
        busy={busy}
        error={error}
      />,
      document.body,
    );
  }

  const siegerFiguren =
    room && room.phase === "ergebnis"
      ? room.players
          .filter((player) => player.teamId && room.winnerTeamIds.includes(player.teamId))
          .map((player) => ({
            id: player.id,
            name: player.name,
            seed: activityFigurSeed(player.figur),
          }))
      : [];

  return (
    <TvKeyart
      page="activity"
      klassisch
      bg={BG}
      titel="Activity"
      status={status}
      feld={feld}
      aktiv={room?.phase ?? "leer"}
      ariaLabel="Activity am TV"
      stageLabel="Activity"
    >
      {!room ? (
        <div className="act-tv act-tv--leer" data-act-tv-phase="leer">
          <p className="act-tv__leer-text">Code am Handy eingeben und mitspielen.</p>
          <p className="act-tv__leer-teams">Team Messing · Team Licht</p>
        </div>
      ) : null}

      {room && room.phase === "lobby" ? (
        <div className="act-tv act-tv--lobby" data-act-tv-phase="lobby">
          <div className="act-tv__lobby-teams">
            <p className="act-tv__kicker" data-act-tv-lobby-status>
              {lobbySeconds !== null
                ? `Gleich geht es los · in ${lobbySeconds} s`
                : `${room.players.length} ${
                    room.players.length === 1 ? "Person" : "Personen"
                  } · ${room.totalRounds} ${
                    room.totalRounds === 1 ? "Runde" : "Runden"
                  }`}
            </p>
            <ul className="act-tv__lobby-list">
              {teams.map((team) => {
                const members = room.players.filter((player) => player.teamId === team.id);
                return (
                  <li key={team.id} className="act-tv__lobby-row">
                    <span className="act-tv__lobby-name">{team.name}</span>
                    <span className="act-tv__lobby-members">
                      {members.length === 0
                        ? "Noch niemand"
                        : members.map((player) => player.name).join(", ")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}

      {room && room.phase === "spiel" ? (
        <div className="act-tv act-tv--spiel" data-act-tv-phase="spiel">
          <div className="act-tv__timerbox">
            <p className="act-tv__kicker">Zeit</p>
            <p className="act-tv__timer" data-act-tv-timer aria-live="off">
              {String(secondsLeft ?? TURN_SECONDS).padStart(2, "0")}
            </p>
            <div className="act-tv__bar" aria-hidden="true">
              <span className="act-tv__barfill" style={{ width: `${timerPercent}%` }} />
            </div>
            <p className="act-tv__category" data-act-tv-category>
              {room.category ? ACTIVITY_CATEGORY_LABEL[room.category] : "Bereit"}
            </p>
          </div>

          <div className="act-tv__scorebox">
            <p className="act-tv__turn" data-act-tv-team>
              {currentTeam?.name ?? "Team"} ist dran
            </p>
            <ul className="act-tv__scores" aria-label="Punkte">
              {teams.map((team) => {
                const aktiv = team.id === room.teamId;
                return (
                  <li
                    key={team.id}
                    className={aktiv ? "act-tv__score is-active" : "act-tv__score"}
                    data-act-tv-score={team.id}
                    data-active={aktiv ? "true" : "false"}
                  >
                    <span className="act-tv__score-name">{team.name}</span>
                    <strong className="act-tv__score-value">{team.score}</strong>
                  </li>
                );
              })}
            </ul>
            <p className="act-tv__meta" data-act-tv-round>
              Runde {room.round} von {room.totalRounds} · Zug {room.turnIndex + 1} von{" "}
              {room.totalTurns}
            </p>
          </div>
        </div>
      ) : null}

      {room && room.phase === "zug_ende" ? (
        <div className="act-tv act-tv--ende" data-act-tv-phase="zug_ende">
          <div className="act-tv__endebox">
            <p className="act-tv__kicker">Zwischenstand</p>
            <p className="act-tv__turnsatz" data-act-tv-lastturn>
              {room.lastTurn
                ? `${room.lastTurn.teamName}: ${room.lastTurn.points} ${
                    room.lastTurn.points === 1 ? "Punkt" : "Punkte"
                  } in diesem Zug`
                : "Zug vorbei"}
            </p>
            <ul className="act-tv__scores act-tv__scores--ende" aria-label="Punkte">
              {teams.map((team) => (
                <li
                  key={team.id}
                  className={
                    team.id === room.lastTurn?.teamId
                      ? "act-tv__score is-active"
                      : "act-tv__score"
                  }
                  data-act-tv-score={team.id}
                >
                  <span className="act-tv__score-name">{team.name}</span>
                  <strong className="act-tv__score-value">{team.score}</strong>
                </li>
              ))}
            </ul>
          </div>
          <div className="act-tv__nextbox">
            {nextTeam ? (
              <>
                <p className="act-tv__kicker">Gleich dran</p>
                <p className="act-tv__nextteam" data-act-tv-nextteam>
                  {nextTeam.name}
                </p>
                <p className="act-tv__meta" data-act-tv-break>
                  {breakSeconds !== null ? `in ${breakSeconds} s` : "gleich"}
                </p>
              </>
            ) : null}
            <p className="act-tv__meta" data-act-tv-round>
              Runde {room.round} von {room.totalRounds}
            </p>
          </div>
        </div>
      ) : null}

      {room && room.phase === "ergebnis" ? (
        <div className="act-tv act-tv--sieg" data-act-tv-phase="ergebnis" aria-live="polite">
          <div className="act-tv__siegbild">
            <p className="act-tv__kicker">Endstand · {room.totalRounds} {room.totalRounds === 1 ? "Runde" : "Runden"}</p>
            {siegerFiguren.length > 0 ? (
              <Avatar3dStage
                className="act-tv__siegerfiguren"
                figures={siegerFiguren.slice(0, 4).map((figur) => ({
                  id: figur.id,
                  seed: figur.seed,
                  clip: "cheer" as const,
                }))}
                layout="row"
                label={`Siegerfiguren: ${siegerFiguren.map((figur) => figur.name).join(", ")}`}
                fallback={
                  <span className="act-tv__siegerfallback" aria-hidden="true">
                    {siegerFiguren.slice(0, 4).map((figur) => (
                      <AvatarFigure key={figur.id} seed={figur.seed} className="act-tv__siegerfig" />
                    ))}
                  </span>
                }
              />
            ) : null}
            <p className="act-tv__sieger" data-act-tv-winner>
              {room.winnerTeamIds.length === 1
                ? `${teamName(room, room.winnerTeamIds[0] ?? null)} gewinnt`
                : "Gleichstand"}
            </p>
            <span className="act-tv__siegregel" aria-hidden="true" />
            <ul className="act-tv__scores act-tv__scores--sieg" aria-label="Endstand">
              {[...teams]
                .sort((a, b) => b.score - a.score)
                .map((team) => (
                  <li
                    key={team.id}
                    className={
                      room.winnerTeamIds.includes(team.id)
                        ? "act-tv__score is-active"
                        : "act-tv__score"
                    }
                    data-act-tv-score={team.id}
                  >
                    <span className="act-tv__score-name">{team.name}</span>
                    <strong className="act-tv__score-value">{team.score}</strong>
                  </li>
                ))}
            </ul>
            <button
              type="button"
              className="act-tv__newround"
              data-act-tv-newround
              disabled={newRoundBusy}
              onClick={() => {
                if (newRoundBusy) return;
                setNewRoundBusy(true);
                void fetch("/api/activity/new", { method: "POST", cache: "no-store" })
                  .then((res) => {
                    if (res.ok) window.location.reload();
                    else setNewRoundBusy(false);
                  })
                  .catch(() => setNewRoundBusy(false));
              }}
            >
              {newRoundBusy ? "Öffne …" : "Neue Runde"}
            </button>
          </div>
        </div>
      ) : null}
    </TvKeyart>
  );
}
