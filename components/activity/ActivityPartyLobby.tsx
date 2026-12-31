"use client";

/**
 * Lobby am TV für die Team-Partie: links großer QR, Raumcode, Team-Anzahl
 * (2, 3 oder 4 Salon-Teams), „Zufällig mischen“ und „Start“; rechts die
 * Live-Spalten der aktiven Teams mit Figur aus „Der Salon“, Mitgliedern und
 * Messing-Live-Punkt. Ruhig, ohne Erklärtexte, bedienbar mit Pfeiltasten + OK.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import TvClock from "@/components/tv/TvClock";
import {
  ACTIVITY_MAX_TEAMS,
  ACTIVITY_SALON,
  ACTIVITY_TEAM_COLOR,
  type PublicActivityPlayer,
} from "@/lib/activity/engine";
import { activityFarbeInfo, activityFigurSeed } from "@/lib/activity/figuren";
import { ACTIVITY_SPIELZEITEN, activityLaengeForSpielzeit } from "@/lib/activity/brett";
import type { LobbyView } from "@/lib/lobby/kinds";

type Team = LobbyView["activity"] extends infer A
  ? A extends { teams: Array<infer T> }
    ? T
    : never
  : never;

const MIX_MS = 1_500;
const TEAM_COUNTS = [2, 3, 4] as const;

function TeamSymbol({ symbol, color }: { symbol: string; color: keyof typeof ACTIVITY_TEAM_COLOR }) {
  return (
    <span
      className={`act-salon__symbol act-salon__symbol--${symbol}`}
      style={{ background: ACTIVITY_TEAM_COLOR[color] ?? ACTIVITY_TEAM_COLOR.messing }}
      aria-hidden="true"
    />
  );
}

function SalonBild({ figur, name }: { figur: string | null; name: string }) {
  const erlaubt = ACTIVITY_SALON.some((entry) => entry.figur === figur);
  if (!figur || !erlaubt) {
    return <span className="act-salon__bild act-salon__bild--leer" aria-hidden="true" />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="act-salon__bild"
      src={`/art/salon/figur-${figur}.webp`}
      alt=""
      width={96}
      height={96}
      data-act-salon-figur={figur}
      aria-hidden="true"
      title={name}
    />
  );
}

function LivePunkt({ player }: { player: PublicActivityPlayer }) {
  const an = player.online === true && player.ohneHandy !== true;
  return (
    <span
      className={an ? "act-salon__punkt is-an" : "act-salon__punkt"}
      data-act-player-online={an ? "true" : "false"}
      data-act-player-ohne-handy={player.ohneHandy ? "true" : "false"}
      aria-label={player.ohneHandy ? "ohne Handy" : an ? "Handy verbunden" : "Handy gerade nicht verbunden"}
      title={player.ohneHandy ? "ohne Handy" : an ? "verbunden" : "nicht verbunden"}
    />
  );
}

export default function ActivityPartyLobby({
  lobby,
  control,
  busy,
  error,
}: {
  lobby: LobbyView;
  control: (action: string, extra?: Record<string, unknown>) => Promise<boolean>;
  busy: boolean;
  error: string | null;
}) {
  const activity = lobby.activity;
  const [origin, setOrigin] = useState("");
  const [reduced, setReduced] = useState(false);
  const [mixing, setMixing] = useState(false);
  const [drawId, setDrawId] = useState<number | null>(null);
  const [montiert, setMontiert] = useState(false);
  const seenDraw = useRef<number>(0);
  const rootRef = useRef<HTMLElement | null>(null);
  const startRef = useRef<HTMLButtonElement | null>(null);
  const zufallRef = useRef<HTMLButtonElement | null>(null);
  const okRef = useRef<HTMLElement | null>(null);
  useTvFocus(rootRef);

  useEffect(() => {
    setMontiert(true);
    setOrigin(window.location.origin);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
  }, []);

  // Start hat den Fokus, sonst „Zufällig mischen“; OK auf der Fernbedienung löst aus.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const ziel =
        startRef.current && !startRef.current.disabled
          ? startRef.current
          : zufallRef.current && !zufallRef.current.disabled
            ? zufallRef.current
            : rootRef.current?.querySelector<HTMLButtonElement>(".act-salon__anzahlbtn:not(:disabled)");
      ziel?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(id);
  }, [lobby.code, activity?.canStart]);

  useEffect(() => {
    if (busy) return;
    const ziel = okRef.current;
    if (!ziel || !rootRef.current?.contains(ziel)) return;
    if (document.activeElement !== document.body) return;
    if ((ziel as HTMLButtonElement).disabled) return;
    ziel.focus({ preventScroll: true });
  }, [busy]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "OK" && event.key !== "Enter") return;
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        rootRef.current?.contains(active) &&
        (active.tagName === "BUTTON" || active.tagName === "A") &&
        !(active as HTMLButtonElement).disabled
      ) {
        event.preventDefault();
        okRef.current = active;
        active.click();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Show-Moment nach dem Mischen: Karten laufen ~1,5 s durch die Spalten und
  // rasten nacheinander mit warmem Messing-Impuls ein (reines CSS).
  const nextDraw = activity?.teamDraw?.id ?? 0;
  useEffect(() => {
    if (nextDraw <= seenDraw.current) return;
    seenDraw.current = nextDraw;
    setDrawId(nextDraw);
    if (reduced) {
      setMixing(false);
      return;
    }
    setMixing(true);
    const id = window.setTimeout(() => setMixing(false), MIX_MS);
    return () => window.clearTimeout(id);
  }, [nextDraw, reduced]);

  if (!activity || !montiert || typeof document === "undefined") return null;

  const qrText = origin ? `${origin}/verbinden?code=${lobby.code}` : "";
  const teams = activity.teams;
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const gesperrt = busy || mixing;
  const besetzteTeams = teams.filter((team) =>
    activity.players.some((player) => player.teamId === team.id),
  ).length;
  const bereitCount = activity.players.filter((player) => player.bereit).length;
  const startStatus = activity.canStart
    ? `Alles bereit${bereitCount > 0 && bereitCount < activity.players.length ? ` · ${bereitCount} von ${activity.players.length} bereit` : ""}`
    : activity.players.length === 0
      ? "Noch niemand da · Handy per QR verbinden"
      : activity.players.length < 2
        ? "Noch ein Spieler fehlt"
        : besetzteTeams < 2
          ? "Noch ein zweites Team besetzen"
          : "Warte auf zwei Spieler in zwei Teams";
  const startAktion = () => void control("start", { party: false });
  const spielzeit = activity.spielzeitMin;
  const felder = activity.brettLaenge;
  const teamAnzahl = teams.length;
  let kartenIndex = 0;

  return createPortal(
    <main
      ref={rootRef}
      className={mixing ? "act-salon act-salon--mischt" : "act-salon"}
      data-act-tv-phase="lobby"
      data-act-lobby-code={lobby.code}
      data-act-shuffle={mixing ? "laeuft" : "ruhe"}
      data-act-shuffle-id={drawId ?? 0}
      aria-label="Activity Lobby am TV"
    >
      <header className="act-salon__kopf">
        <p className="act-salon__marke">
          <span className="act-salon__raute" aria-hidden="true" />
          HAUSBOARD
        </p>
        <p
          className={activity.canStart ? "act-salon__status is-bereit" : "act-salon__status"}
          role="status"
          data-act-lobby-status
          data-act-start-bereit={activity.canStart ? "true" : "false"}
        >
          {startStatus}
        </p>
        <TvClock />
      </header>

      <div className="act-salon__raster">
        <section className="act-salon__beitritt" aria-label={`Code ${lobby.code}`}>
          <div className="act-salon__qrrahmen">
            {qrText ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="act-salon__qr"
                src={`/api/qr?text=${encodeURIComponent(qrText)}`}
                width={480}
                height={480}
                alt={`QR-Code ${qrText}`}
                data-act-lobby-qr
              />
            ) : (
              <span className="act-salon__qr act-salon__qr--leer" aria-hidden="true" />
            )}
          </div>

          <div className="act-salon__steuerung">
            <p
              className="act-salon__code"
              data-act-tv-code={lobby.code}
              data-act-lobby-code-value
              aria-label={`Code ${lobby.code}`}
            >
              {lobby.code}
            </p>

            <div className="act-salon__anzahl" role="group" aria-label="Team-Anzahl">
              {TEAM_COUNTS.map((count) => {
                const aktiv = teamAnzahl === count;
                return (
                  <button
                    key={count}
                    type="button"
                    className={aktiv ? "act-salon__anzahlbtn is-aktiv" : "act-salon__anzahlbtn"}
                    data-act-team-count={count}
                    aria-pressed={aktiv}
                    aria-label={`${count} Teams`}
                    disabled={busy || mixing}
                    onClick={() => {
                      if (!aktiv) void control("teamCount", { teamCount: count });
                    }}
                  >
                    {count}
                  </button>
                );
              })}
              <span className="act-salon__anzahltext" aria-hidden="true">
                Teams
              </span>
            </div>

            <div className="act-salon__zeit" role="group" aria-label="Spielzeit">
              {ACTIVITY_SPIELZEITEN.map((min) => {
                const aktiv = spielzeit === min;
                return (
                  <button
                    key={min}
                    type="button"
                    className={aktiv ? "act-salon__zeitbtn is-aktiv" : "act-salon__zeitbtn"}
                    data-act-spielzeit={min}
                    aria-pressed={aktiv}
                    disabled={busy || mixing}
                    onClick={() => {
                      if (!aktiv) void control("spielzeit", { spielzeit: min });
                    }}
                  >
                    {min} min
                  </button>
                );
              })}
              <span className="act-salon__felder" data-act-spielzeit-felder={felder}>
                {felder} Felder
              </span>
            </div>

            <div className="act-salon__aktionen" data-act-lobby-fuss>
              <button
                ref={zufallRef}
                type="button"
                className="act-salon__btn"
                data-act-team-zufall
                disabled={gesperrt || activity.players.length < 2}
                onClick={() => void control("teamZufall")}
              >
                Zufällig mischen
              </button>
              <button
                ref={startRef}
                type="button"
                className="act-salon__btn act-salon__btn--start"
                data-act-lobby-start
                disabled={gesperrt || !activity.canStart}
                onClick={startAktion}
              >
                Start
              </button>
            </div>
          </div>
        </section>

        <section
          className="act-salon__teams"
          aria-label="Teams"
          data-act-lobby-players
          data-act-teams={teams.length}
        >
          {teams.map((team) => {
            const mitglieder = activity.players.filter((player) => player.teamId === team.id);
            return (
              <article
                key={team.id}
                className="act-salon__team"
                data-act-party-team={team.id}
                data-team-tone={team.color}
                data-act-salon-team={team.figur ?? ""}
              >
                <header className="act-salon__teamkopf">
                  <SalonBild figur={team.figur ?? null} name={team.name} />
                  <h2 className="act-salon__teamname">
                    <TeamSymbol symbol={team.symbol} color={team.color} />
                    {team.name}
                  </h2>
                </header>
                <ul className="act-salon__members" aria-label={`Mitglieder ${team.name}`}>
                  {mitglieder.length === 0 ? (
                    <li className="act-salon__leer">Noch frei</li>
                  ) : (
                    mitglieder.map((player) => {
                      const farbe = activityFarbeInfo(player.farbe);
                      const index = kartenIndex++;
                      return (
                        <li
                          key={player.id}
                          className="act-salon__spieler"
                          data-act-player
                          data-act-player-name={player.name}
                          data-act-player-team={player.teamId ?? ""}
                          data-act-player-bereit={player.bereit ? "true" : "false"}
                          data-act-player-figur={player.figur}
                          data-act-player-farbe={player.farbe}
                          style={{ "--act-karte-index": String(index) } as CSSProperties}
                        >
                          <LivePunkt player={player} />
                          <span className="act-salon__namewrap">
                            <span className="act-salon__name">{player.name}</span>
                            <span
                              className={
                                player.bereit
                                  ? "act-salon__status is-bereit"
                                  : "act-salon__status"
                              }
                              data-act-player-ready-text
                            >
                              {player.bereit ? "Bereit" : "wählt noch"}
                            </span>
                          </span>
                          <span
                            className="act-salon__farbpunkt"
                            style={{ background: farbe.hex }}
                            aria-label={farbe.label}
                            title={farbe.label}
                          />
                        </li>
                      );
                    })
                  )}
                </ul>
              </article>
            );
          })}
        </section>
      </div>

      {error ? (
        <p className="act-salon__fehler" role="alert">
          {error}
        </p>
      ) : null}

      {mixing ? (
        <p className="act-salon__hinweis" role="status" data-act-shuffle-hinweis>
          Die Karten rasten ein …{" "}
          {teams.map((team) => (
            <span key={team.id} className="act-salon__hinweisTeam" data-team-tone={team.color}>
              {team.name}
            </span>
          ))}
        </p>
      ) : null}

      {/* Unsichtbare Zuordnung für Tests und Vorlesen: kein Begriff am TV. */}
      <p className="act-salon__sr" aria-live="polite">
        {drawId
          ? `Neu gemischt: ${teams
              .map(
                (team) =>
                  `${team.name}: ${
                    activity.players
                      .filter((player) => player.teamId === team.id)
                      .map((player) => player.name)
                      .join(", ") || "frei"
                  }`,
              )
              .join(" · ")}`
          : ""}
      </p>
    </main>,
    document.body,
  );
}
