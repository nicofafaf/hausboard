"use client";

/**
 * TV-Seite von Activity (/tv/activity): dieselbe Keyart-Hülle wie der neue
 * TV-Start (TvKeyart, klassisch). Der Fernseher ist Bühne und Anzeigetafel:
 * Timer, Kategorie, aktive Person und Punkte. Den Begriff bekommt der TV nie –
 * der steht nur auf dem Handy der darstellenden Person. Am Ende steht das
 * Siegesbild mit Siegerfigur, Name und Punktestand aller Figuren.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import TvKeyart from "@/components/tv/TvKeyart";
import type { PublicActivityState } from "@/lib/activity/engine";
import { ACTIVITY_CATEGORY_LABEL } from "@/lib/activity/pool";
import { useLatestActivityRoom } from "./useActivityRoom";
import {
  activityTonStumm,
  playActivityTon,
  setActivityTonStumm,
} from "@/lib/activity/audio";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { ACTIVITY_TEAM_COLOR } from "@/lib/activity/engine";
import { activityFigurSeed } from "@/lib/activity/figuren";
import ActivityBrettSpiel from "./brett/ActivityBrettSpiel";
import ActivityBrettSieg from "./brett/ActivityBrettSieg";
import ActivityTeamSieg from "./ActivityTeamSieg";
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
  onNochmal,
  onZurLobby,
  onWertung,
  onVerstoss,
  busy = false,
  error = null,
}: {
  code: string | null;
  initial: PublicActivityState | null;
  onEnd?: () => void;
  onClose?: () => void;
  onNochmal?: () => void;
  onZurLobby?: () => void;
  onWertung?: (outcome: "richtig" | "weiter") => void;
  onVerstoss?: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const { room, setRoom } = useLatestActivityRoom(initial ? code : null, initial);
  const [montiert, setMontiert] = useState(false);
  const [tonStumm, setTonStumm] = useState(false);
  const [kontrollansicht, setKontrollansicht] = useState(false);
  const tonPrev = useRef<{
    phase: string | null;
    step: string | null;
    punkte: number;
    verstoesse: number;
    endsAt: number | null;
  }>({ phase: null, step: null, punkte: 0, verstoesse: 0, endsAt: null });

  useEffect(() => {
    setTonStumm(activityTonStumm());
  }, []);

  // Die stille Kontrollansicht gilt nur für eine laufende Solo-Runde.
  useEffect(() => {
    if (!room || room.phase !== "spiel" || room.modus !== "solo") {
      setKontrollansicht(false);
    }
  }, [room?.phase, room?.modus]);

  const toggleTon = () => {
    setTonStumm((vorher) => {
      const naechster = !vorher;
      setActivityTonStumm(naechster);
      return naechster;
    });
  };

  // Nach „Nochmal“ oder „Zur Lobby“ liefert die Lobby einen frischen Stand;
  // der übernimmt sofort, auch wenn die SSE-Verbindung kurz hinterherhinkt.
  useEffect(() => {
    if (initial) setRoom(initial);
  }, [initial, setRoom]);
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
  const presenterPlayer = room?.presenter
    ? room.players.find((player) => player.id === room.presenter?.id) ?? null
    : null;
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
  const siegerName = room?.winnerPlayerId
    ? (room.players.find((player) => player.id === room.winnerPlayerId)?.name ?? null)
    : null;

  // Der TV wird während der Partie nicht bedient (alles läuft am Handy).
  // Jede Änderung im Raum weckt deshalb den Ruhebildschirm wie eine Taste,
  // damit Timer und Punkte nicht nach zwei Minuten von der Uhr verdeckt werden.
  const wakeKey = room
    ? [
        room.code,
        room.phase,
        room.turnIndex,
        room.teamId,
        room.endsAt,
        room.winnerPlayerId,
        room.winnerTeamIds.join(","),
        ...room.teams.map((team) => `${team.id}:${team.score}`),
        room.players.length,
        room.step,
        room.die,
        room.turnPlayerId,
        room.move?.endsAt,
        room.termPunkte,
        room.jury?.termId,
        room.jury?.voters.filter((voter) => voter.hasVoted).length,
        room.event?.text,
        ...room.players.map((player) => `${player.id}:${player.feld}:${player.punkte}`),
      ].join("|")
    : "";
  useEffect(() => {
    if (wakeKey) window.dispatchEvent(new Event("tv-activity"));
  }, [wakeKey]);

  // Phase C: dezente Signale für Wurf, Richtig, Verstoß, Ablauf und Sieg.
  useEffect(() => {
    if (!room) return;
    const prev = tonPrev.current;
    const punkteSumme = room.players.reduce((sum, player) => sum + (player.punkte ?? 0), 0);
    if (!tonStumm && !kontrollansicht) {
      if (room.phase === "ergebnis" && prev.phase !== "ergebnis") {
        playActivityTon("sieg");
      } else if (room.step === "laufen" && room.die !== null && prev.step === "wurf") {
        playActivityTon("wurf");
      }
      if (room.verstoesse.length > prev.verstoesse) playActivityTon("verstoss");
      if (
        room.phase === "spiel" &&
        room.step !== "wertung" &&
        punkteSumme > prev.punkte
      ) {
        playActivityTon("richtig");
      }
      if (
        prev.step === "karte" &&
        room.step === "wertung" &&
        prev.endsAt !== null &&
        room.now >= prev.endsAt
      ) {
        playActivityTon("gong");
      }
    }
    tonPrev.current = {
      phase: room.phase,
      step: room.step,
      punkte: punkteSumme,
      verstoesse: room.verstoesse.length,
      endsAt: room.endsAt,
    };
  }, [wakeKey, room, tonStumm, kontrollansicht]);

  useEffect(() => {
    if (!room || tonStumm || kontrollansicht || room.step !== "karte" || secondsLeft === null) return;
    if (secondsLeft > 0 && secondsLeft <= 10) playActivityTon("ticken");
  }, [room, secondsLeft, tonStumm, kontrollansicht]);

  const statusAlt = !room
    ? "Gleich geht es los."
    : room.phase === "lobby"
      ? lobbySeconds !== null
        ? `Gleich geht es los · in ${lobbySeconds} s.`
        : "Code am Handy eingeben und mitspielen."
      : room.phase === "spiel"
        ? `${currentTeam?.name ?? "Team"} ist dran.`
        : room.phase === "zug_ende"
          ? "Zug vorbei. Zwischenstand."
          : siegerName
            ? `${siegerName} gewinnt.`
            : room.winnerTeamIds.length === 1
              ? `${teamName(room, room.winnerTeamIds[0] ?? null)} gewinnt.`
              : "Partie beendet.";

  const status = room?.party ? "" : statusAlt;

  const feldAlt = !room
    ? "Keine Partie"
    : room.phase === "lobby"
      ? "Lobby"
      : room.phase === "spiel" || room.phase === "zug_ende"
        ? "Spielbrett"
        : "Endstand";
  const feld = room?.party ? "" : feldAlt;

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
        onVerstoss={() => onVerstoss?.()}
        tonStumm={tonStumm}
        onTonStumm={toggleTon}
        kontrollansicht={kontrollansicht}
        onKontrollansicht={() => setKontrollansicht((vorher) => !vorher)}
        busy={busy}
        error={error}
      />,
      document.body,
    );
  }

  // Sieg oder vorzeitiges Ende: das ruhige Siegesbild mit Siegerfigur, Name,
  // Punktestand aller Figuren und Nochmal / Zur Lobby / Lobby schließen.
  if (room && room.phase === "ergebnis") {
    if (!montiert || typeof document === "undefined") return null;
    if (room.party) {
      return createPortal(
        <ActivityTeamSieg
          room={room}
          onNochmal={() => onNochmal?.()}
          onZurLobby={() => onZurLobby?.()}
          onClose={() => onClose?.()}
          busy={busy}
          error={error}
        />,
        document.body,
      );
    }
    return createPortal(
      <ActivityBrettSieg
        room={room}
        onNochmal={() => onNochmal?.()}
        onZurLobby={() => onZurLobby?.()}
        onClose={() => onClose?.()}
        busy={busy}
        error={error}
      />,
      document.body,
    );
  }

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
                  } · Ziel erreicht gewinnt`}
            </p>
            <p className="act-tv__vorschau" data-act-tv-vorschau>
              {room.vorschau.text}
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
        <div className="act-tv act-tv--spiel act-tv--party" data-act-tv-phase="spiel">
          <div className="act-tv__timerbox">
            <p className="act-tv__timer" data-act-tv-timer aria-live="off">
              {String(secondsLeft ?? TURN_SECONDS).padStart(2, "0")}
            </p>
            <div className="act-tv__bar" aria-hidden="true">
              <span className="act-tv__barfill" style={{ transform: `scaleX(${timerPercent / 100})` }} />
            </div>
            <p className="act-tv__category" data-act-tv-category>
              {room.category ? ACTIVITY_CATEGORY_LABEL[room.category] : ""}
            </p>
            {room.testmodus ? (
              <p className="act-tv__testbadge" data-act-test-badge>
                Testrunde
              </p>
            ) : null}
            {room.testmodus && room.term ? (
              <p className="act-tv__testterm" data-act-tv-testterm>
                „{room.term.term}“
              </p>
            ) : null}
          </div>

          <div className="act-tv__scorebox">
            <p className="act-tv__turn act-tv__turn--party" data-act-tv-team>
              {currentTeam ? (
                <span
                  className={`act-tv__teamsymbol act-tv__teamsymbol--${currentTeam.symbol}`}
                  style={{ background: ACTIVITY_TEAM_COLOR[currentTeam.color] ?? ACTIVITY_TEAM_COLOR.messing }}
                  aria-hidden="true"
                />
              ) : null}
              {presenterPlayer ? (
                <AvatarPortrait
                  seed={activityFigurSeed(presenterPlayer.figur)}
                  className="act-tv__turnfigur"
                />
              ) : null}
              {presenterPlayer ? presenterPlayer.name : (currentTeam?.name ?? "Team")}
            </p>
            <ul
              className={
                teams.length > 2
                  ? "act-tv__scores act-tv__scores--party act-tv__scores--mehr"
                  : "act-tv__scores act-tv__scores--party"
              }
              aria-label="Punkte"
            >
              {teams.map((team) => {
                const aktiv = team.id === room.teamId;
                return (
                  <li
                    key={team.id}
                    className={aktiv ? "act-tv__score is-active" : "act-tv__score"}
                    data-act-tv-score={team.id}
                    data-team-tone={team.color}
                    data-active={aktiv ? "true" : "false"}
                  >
                    <span
                      className={`act-tv__teamsymbol act-tv__teamsymbol--${team.symbol}`}
                      style={{ background: ACTIVITY_TEAM_COLOR[team.color] ?? ACTIVITY_TEAM_COLOR.messing }}
                      aria-hidden="true"
                    />
                    <span className="act-tv__score-name">{team.name}</span>
                    <strong className="act-tv__score-value">{team.score}</strong>
                  </li>
                );
              })}
            </ul>
            <p className="act-tv__ziel">bis {room.zielPunkte}</p>
          </div>
          {room.jury ? (
            <section
              className="act-tv__jury"
              data-act-tv-jury
              data-act-tv-jury-art={room.jury.art}
            >
              <p className="act-tv__jurykicker">Jury · Begriff prüfen</p>
              {room.testmodus ? (
                <p className="act-tv__testbadge" data-act-test-badge>
                  Testrunde
                </p>
              ) : null}
              <p className="act-tv__juryterm" data-act-tv-jury-term>
                {room.jury.term}
              </p>
              <p className="act-tv__jurycat">
                {ACTIVITY_CATEGORY_LABEL[room.jury.category]}
              </p>
              <ul className="act-tv__juryvoters" aria-label="Abgestimmt">
                {room.jury.voters.map((voter) => (
                  <li
                    key={voter.id}
                    className={
                      voter.hasVoted ? "act-tv__juryvoter is-voted" : "act-tv__juryvoter"
                    }
                    data-act-tv-jury-voter={voter.name}
                    data-voted={voter.hasVoted ? "true" : "false"}
                  >
                    <span className="act-tv__jurydot" aria-hidden="true" />
                    {voter.name}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : null}

      {room && room.phase === "zug_ende" ? (
        <div
          className={
            room.aufloesung
              ? "act-tv act-tv--ende act-tv--party act-tv--ende--aufloesung"
              : "act-tv act-tv--ende act-tv--party"
          }
          data-act-tv-phase="zug_ende"
        >
          <div className="act-tv__endebox">
            {room.testmodus ? (
              <p className="act-tv__testbadge" data-act-test-badge>
                Testrunde
              </p>
            ) : null}
            <p className="act-tv__turnsatz" data-act-tv-lastturn>
              {room.lastTurn
                ? `${room.lastTurn.teamName} +${room.lastTurn.points}`
                : ""}
            </p>
            <ul
              className={`act-tv__scores act-tv__scores--ende act-tv__scores--party${teams.length > 2 ? " act-tv__scores--mehr" : ""}`}
              aria-label="Punkte"
            >
              {teams.map((team) => (
                <li
                  key={team.id}
                  className={
                    team.id === room.lastTurn?.teamId
                      ? "act-tv__score is-active"
                      : "act-tv__score"
                  }
                  data-act-tv-score={team.id}
                  data-team-tone={team.color}
                >
                  <span
                    className={`act-tv__teamsymbol act-tv__teamsymbol--${team.symbol}`}
                    style={{ background: ACTIVITY_TEAM_COLOR[team.color] ?? ACTIVITY_TEAM_COLOR.messing }}
                    aria-hidden="true"
                  />
                  <span className="act-tv__score-name">{team.name}</span>
                  <strong className="act-tv__score-value">{team.score}</strong>
                </li>
              ))}
            </ul>
          </div>
          {room.aufloesung ? (
            <div className="act-tv__aufloesung" data-act-tv-aufloesung>
              <p className="act-tv__aufloesung-wort" data-act-tv-aufloesung-wort>
                „{room.aufloesung.term}“
              </p>
              <p className="act-tv__aufloesung-text" data-act-tv-aufloesung-text>
                {room.aufloesung.text}
              </p>
            </div>
          ) : null}
          <div className="act-tv__nextbox">
            {nextTeam ? (
              <>
                <p className="act-tv__nextteam" data-act-tv-nextteam>
                  {nextTeam.name}
                </p>
                <p className="act-tv__meta" data-act-tv-break>
                  {breakSeconds !== null ? `${breakSeconds}` : ""}
                </p>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </TvKeyart>
  );
}
