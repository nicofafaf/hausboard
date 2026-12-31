"use client";

/**
 * Lobby am TV für die Team-Partie: Marke, Uhr, großer QR, riesiger Code,
 * Spielerliste mit Figur und Farbe, Team A/B mit Farbe und Symbol, Zufallsrad
 * und Start. Keine Erklärtexte; bedient wird am Handy und mit zwei Knöpfen.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import TvClock from "@/components/tv/TvClock";
import { ACTIVITY_TEAM_COLOR, type PublicActivityPlayer } from "@/lib/activity/engine";
import { activityFarbeInfo, activityFigurSeed } from "@/lib/activity/figuren";
import type { LobbyView } from "@/lib/lobby/kinds";

type Team = LobbyView["activity"] extends infer A
  ? A extends { teams: Array<infer T> }
    ? T
    : never
  : never;

const SPIN_MS = 4_800;
const RESULT_MS = 1_500;
const TEAM_PRO_SEITE = 3;
const LEUTE_PRO_SEITE = 4;

function TeamSymbol({ symbol, color }: { symbol: string; color: keyof typeof ACTIVITY_TEAM_COLOR }) {
  return (
    <span
      className={`act-party__symbol act-party__symbol--${symbol}`}
      style={{ background: ACTIVITY_TEAM_COLOR[color] ?? ACTIVITY_TEAM_COLOR.messing }}
      aria-hidden="true"
    />
  );
}

function Rad({
  drawId,
  players,
  teams,
  assignment,
  reduced,
  onDone,
}: {
  drawId: number;
  players: PublicActivityPlayer[];
  teams: Team[];
  assignment: Record<string, string>;
  reduced: boolean;
  onDone: () => void;
}) {
  const [phase, setPhase] = useState<"spin" | "result">("spin");
  const spinMs = reduced ? 300 : SPIN_MS;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const toResult = window.setTimeout(() => setPhase("result"), spinMs);
    const toDone = window.setTimeout(() => doneRef.current(), spinMs + RESULT_MS);
    return () => {
      window.clearTimeout(toResult);
      window.clearTimeout(toDone);
    };
  }, [spinMs]);

  const n = Math.max(1, players.length);
  const step = 360 / n;
  const pointerIndex = drawId % n;
  const target = 1440 + (360 - pointerIndex * step) % 360;
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const members = (teamId: string) =>
    players.filter((player) => (assignment[player.id] ?? player.teamId) === teamId);

  const sector = (index: number) => {
    const r = 188;
    const c = 200;
    const a0 = ((index * step - 90 - step / 2) * Math.PI) / 180;
    const a1 = ((index * step - 90 + step / 2) * Math.PI) / 180;
    return `M ${c} ${c} L ${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)} A ${r} ${r} 0 0 1 ${
      c + r * Math.cos(a1)
    } ${c + r * Math.sin(a1)} Z`;
  };

  return (
    <div className="act-rad" data-act-rad data-act-rad-phase={phase} data-act-rad-draw={drawId}>
      <div className="act-rad__buehne">
        <div className="act-rad__zeiger" aria-hidden="true" />
        <svg
          className={reduced ? "act-rad__svg act-rad__svg--ruhig" : "act-rad__svg"}
          viewBox="0 0 400 400"
          role="img"
          aria-label="Glücksrad"
          style={{ "--act-rad-ziel": `${target}deg` } as CSSProperties}
        >
          {players.map((player, index) => {
            const teamId = assignment[player.id] ?? player.teamId ?? "";
            const team = teamById.get(teamId);
            const color = ACTIVITY_TEAM_COLOR[team?.color ?? "messing"];
            const mid = (index * step * Math.PI) / 180 - Math.PI / 2;
            const lx = 200 + 128 * Math.cos(mid);
            const ly = 200 + 128 * Math.sin(mid);
            const netto = ((index * step + target) % 360 + 360) % 360;
            const aufrecht = netto > 90 && netto < 270 ? 180 : 0;
            const labelDreh = (((-target + index * step + aufrecht) % 360) + 360) % 360;
            return (
              <g key={player.id}>
                <path d={sector(index)} fill={color} stroke="#0b0d10" strokeWidth="3" />
                <text
                  x={lx}
                  y={ly}
                  className="act-rad__label"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${labelDreh} ${lx} ${ly})`}
                >
                  {player.name.slice(0, 9)}
                </text>
              </g>
            );
          })}
          <circle cx="200" cy="200" r="38" fill="#0b0d10" stroke="#c9a227" strokeWidth="4" />
        </svg>
        {phase === "result" ? (
          <div className="act-rad__ergebnis" data-act-rad-result>
            {teams.map((team) => (
              <div
                key={team.id}
                className="act-rad__team"
                data-act-rad-team={team.id}
                data-team-tone={team.color}
              >
                <p className="act-rad__teamname">
                  <TeamSymbol symbol={team.symbol} color={team.color} />
                  {team.name}
                </p>
                <ul className="act-rad__members">
                  {members(team.id).map((player) => (
                    <li key={player.id}>{player.name}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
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
  const [drawId, setDrawId] = useState<number | null>(null);
  const [montiert, setMontiert] = useState(false);
  const seenDraw = useRef<number>(0);
  const rootRef = useRef<HTMLElement | null>(null);
  const startRef = useRef<HTMLButtonElement | null>(null);
  const pauseRef = useRef<HTMLButtonElement | null>(null);
  const okRef = useRef<HTMLElement | null>(null);
  const teamsRef = useRef<HTMLButtonElement | null>(null);
  const addRef = useRef<HTMLButtonElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const [teamPanel, setTeamPanel] = useState(false);
  const [teamSeite, setTeamSeite] = useState(0);
  const [playerSeite, setPlayerSeite] = useState(0);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [panelBusy, setPanelBusy] = useState(false);
  useTvFocus(rootRef);

  const schliessePanel = () => {
    setTeamPanel(false);
    setRenameId(null);
    setDeleteId(null);
    window.setTimeout(() => teamsRef.current?.focus({ preventScroll: true }), 40);
  };

  useEffect(() => {
    setMontiert(true);
    setOrigin(window.location.origin);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
  }, []);

  // Start hat den Fokus (sonst der erste bedienbare Knopf); die Fernbedienung
  // wechselt mit Pfeilen und löst mit OK aus.
  useEffect(() => {
    const id = window.setTimeout(() => {
      const ziel = startRef.current && !startRef.current.disabled ? startRef.current : pauseRef.current;
      ziel?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(id);
  }, [lobby.code]);

  // Wird ein Knopf während der Anfrage deaktiviert, verliert der Browser den
  // Fokus. Danach kehrt er zum selben Knopf zurück, damit OK mehrfach geht.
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

  useEffect(() => {
    const next = activity?.teamDraw?.id ?? 0;
    if (next > seenDraw.current) {
      seenDraw.current = next;
      setDrawId(next);
    }
  }, [activity?.teamDraw?.id]);

  // Team-Verwaltung: Fokus bleibt im Panel, Escape/Backspace führt zurück.
  useEffect(() => {
    if (!teamPanel) return;
    const id = window.setTimeout(() => {
      if (renameId) renameInputRef.current?.focus({ preventScroll: true });
      else addRef.current?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(id);
  }, [teamPanel, renameId, deleteId, teamSeite, playerSeite]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Auch nach useTvFocus (Escape gibt dort den Fokus frei) soll Escape
      // hier das Panel schließen, deshalb kein defaultPrevented-Abbruch.
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (!teamPanel) return;
      const ziel = event.target instanceof HTMLElement ? event.target : null;
      const imFeld = Boolean(ziel && /^(INPUT|SELECT|TEXTAREA)$/.test(ziel.tagName));
      const zurueck = event.key === "Escape" || event.key === "GoBack" || (event.key === "Backspace" && !imFeld);
      if (!zurueck) return;
      event.preventDefault();
      event.stopPropagation();
      if (renameId) {
        setRenameId(null);
        return;
      }
      if (deleteId) {
        setDeleteId(null);
        return;
      }
      schliessePanel();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [teamPanel, renameId, deleteId]);

  if (!activity || !montiert || typeof document === "undefined") return null;
  const qrText = origin ? `${origin}/verbinden?code=${lobby.code}` : "";
  const teams = activity.teams;
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const draw = activity.teamDraw;
  const gesperrt = busy || panelBusy;
  const teamSeiten = Math.max(1, Math.ceil(teams.length / TEAM_PRO_SEITE));
  const sTeam = Math.min(teamSeite, teamSeiten - 1);
  const sichtbareTeams = teams.slice(sTeam * TEAM_PRO_SEITE, (sTeam + 1) * TEAM_PRO_SEITE);
  const playerSeiten = Math.max(1, Math.ceil(activity.players.length / LEUTE_PRO_SEITE));
  const sPlayer = Math.min(playerSeite, playerSeiten - 1);
  const sichtbareSpieler = activity.players.slice(sPlayer * LEUTE_PRO_SEITE, (sPlayer + 1) * LEUTE_PRO_SEITE);
  const panelControl = async (action: string, extra?: Record<string, unknown>): Promise<boolean> => {
    setPanelBusy(true);
    try {
      return await control(action, extra);
    } finally {
      setPanelBusy(false);
    }
  };

  return createPortal(
    <main
      ref={rootRef}
      className="act-party"
      data-act-tv-phase="lobby"
      data-act-lobby-code={lobby.code}
      aria-label="Activity Lobby am TV"
    >
      <header className="act-party__kopf">
        <p className="act-party__marke">
          <span className="act-party__raute" aria-hidden="true" />
          HAUSBOARD
        </p>
        <TvClock />
      </header>

      {teamPanel ? (
        <section className="act-party__panel" data-act-team-panel aria-label="Teams verwalten">
          <header className="act-party__panelkopf">
            <h2 className="act-party__paneltitel">Teams</h2>
            <button
              type="button"
              className="act-party__panelbtn"
              data-act-team-panel-close
              onClick={schliessePanel}
            >
              Fertig
            </button>
          </header>
          <div className="act-party__panelraster">
            <section className="act-party__panelspalte" aria-label="Teams">
              <div className="act-party__panelzeile">
                <p className="act-party__paneltext">Teams · {teams.length}</p>
                <div className="act-party__panelpager">
                  {teamSeiten > 1 ? (
                    <>
                      <button
                        type="button"
                        className="act-party__panelbtn act-party__panelbtn--pfeil"
                        data-act-team-prev
                        aria-label="Vorige Teams"
                        disabled={sTeam <= 0}
                        onClick={() => setTeamSeite(Math.max(0, sTeam - 1))}
                      >
                        ‹
                      </button>
                      <span className="act-party__panelseite" data-act-team-page>
                        {sTeam + 1} / {teamSeiten}
                      </span>
                      <button
                        type="button"
                        className="act-party__panelbtn act-party__panelbtn--pfeil"
                        data-act-team-next
                        aria-label="Nächste Teams"
                        disabled={sTeam >= teamSeiten - 1}
                        onClick={() => setTeamSeite(Math.min(teamSeiten - 1, sTeam + 1))}
                      >
                        ›
                      </button>
                    </>
                  ) : null}
                  <button
                    ref={addRef}
                    type="button"
                    className="act-party__panelbtn act-party__panelbtn--gold"
                    data-act-team-add
                    disabled={gesperrt}
                    onClick={async () => {
                      const ok = await panelControl("addTeam");
                      if (ok) setTeamSeite(Math.max(0, Math.ceil((teams.length + 1) / TEAM_PRO_SEITE) - 1));
                    }}
                  >
                    + Team
                  </button>
                </div>
              </div>
              <ul className="act-party__teamliste" data-act-team-tiles>
                {sichtbareTeams.map((team) => {
                  const anzahl = activity.players.filter((player) => player.teamId === team.id).length;
                  return (
                    <li
                      key={team.id}
                      className="act-party__teamkarte"
                      data-act-team-tile={team.id}
                      data-team-tone={team.color}
                    >
                      {renameId === team.id ? (
                        <form
                          className="act-party__rename"
                          onSubmit={async (event) => {
                            event.preventDefault();
                            const name = renameText.trim();
                            if (!name) return;
                            const ok = await panelControl("renameTeam", { teamId: team.id, name });
                            if (ok) setRenameId(null);
                          }}
                        >
                          <input
                            ref={renameInputRef}
                            className="act-party__eingabe"
                            data-act-team-rename-input
                            value={renameText}
                            maxLength={20}
                            aria-label={`Neuer Name für ${team.name}`}
                            onChange={(event) => setRenameText(event.target.value)}
                          />
                          <button
                            type="submit"
                            className="act-party__panelbtn act-party__panelbtn--gold"
                            data-act-team-rename-save
                            disabled={gesperrt || !renameText.trim()}
                          >
                            Speichern
                          </button>
                          <button
                            type="button"
                            className="act-party__panelbtn"
                            data-act-team-rename-cancel
                            disabled={gesperrt}
                            onClick={() => setRenameId(null)}
                          >
                            Abbrechen
                          </button>
                        </form>
                      ) : deleteId === team.id ? (
                        <div className="act-party__bestaetigen" data-act-team-delete-confirm={team.id}>
                          <p className="act-party__paneltext">
                            {team.name} löschen?
                            {anzahl > 0
                              ? ` ${anzahl} ${anzahl === 1 ? "Person geht" : "Personen gehen"} ins kleinste Team.`
                              : ""}
                          </p>
                          <div className="act-party__teamaktionen">
                            <button
                              type="button"
                              className="act-party__panelbtn act-party__panelbtn--rot"
                              data-act-team-delete-yes
                              disabled={gesperrt}
                              onClick={async () => {
                                const ok = await panelControl("deleteTeam", { teamId: team.id });
                                if (ok) {
                                  setDeleteId(null);
                                  setTeamSeite(Math.max(0, Math.ceil((teams.length - 1) / TEAM_PRO_SEITE) - 1));
                                }
                              }}
                            >
                              Ja, löschen
                            </button>
                            <button
                              type="button"
                              className="act-party__panelbtn"
                              data-act-team-delete-no
                              disabled={gesperrt}
                              onClick={() => setDeleteId(null)}
                            >
                              Abbrechen
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="act-party__teamkopf">
                            <p className="act-party__teamname">
                              <TeamSymbol symbol={team.symbol} color={team.color} />
                              {team.name}
                            </p>
                            <span className="act-party__teamzahl">
                              {anzahl} {anzahl === 1 ? "Person" : "Personen"}
                            </span>
                          </div>
                          <div className="act-party__teamaktionen">
                            <button
                              type="button"
                              className="act-party__panelbtn"
                              data-act-team-rename={team.id}
                              disabled={gesperrt}
                              onClick={() => {
                                setRenameId(team.id);
                                setRenameText(team.name);
                                setDeleteId(null);
                              }}
                            >
                              Umbenennen
                            </button>
                            <button
                              type="button"
                              className="act-party__panelbtn"
                              data-act-team-delete={team.id}
                              disabled={gesperrt || teams.length <= 2}
                              onClick={() => setDeleteId(team.id)}
                            >
                              Löschen
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
            <section className="act-party__panelspalte" aria-label="Personen">
              <div className="act-party__panelzeile">
                <p className="act-party__paneltext">Personen</p>
                {playerSeiten > 1 ? (
                  <div className="act-party__panelpager">
                    <button
                      type="button"
                      className="act-party__panelbtn act-party__panelbtn--pfeil"
                      data-act-player-prev
                      aria-label="Vorige Personen"
                      disabled={sPlayer <= 0}
                      onClick={() => setPlayerSeite(Math.max(0, sPlayer - 1))}
                    >
                      ‹
                    </button>
                    <span className="act-party__panelseite" data-act-player-page>
                      {sPlayer + 1} / {playerSeiten}
                    </span>
                    <button
                      type="button"
                      className="act-party__panelbtn act-party__panelbtn--pfeil"
                      data-act-player-next
                      aria-label="Nächste Personen"
                      disabled={sPlayer >= playerSeiten - 1}
                      onClick={() => setPlayerSeite(Math.min(playerSeiten - 1, sPlayer + 1))}
                    >
                      ›
                    </button>
                  </div>
                ) : null}
              </div>
              {activity.players.length === 0 ? (
                <p className="act-party__paneltext act-party__paneltext--leer">Noch niemand da.</p>
              ) : (
                <ul className="act-party__spielliste">
                  {sichtbareSpieler.map((player) => {
                    const idx = teams.findIndex((team) => team.id === player.teamId);
                    const aktuell = idx >= 0 ? teams[idx]! : null;
                    const naechstes = teams.length > 0 ? teams[(idx + 1 + teams.length) % teams.length]! : null;
                    return (
                      <li key={player.id} className="act-party__spielkarte" data-act-assign-row={player.id}>
                        <span className="act-party__spielname">{player.name}</span>
                        <span className="act-party__spielteam" data-act-assign-team={player.id}>
                          {aktuell ? aktuell.name : "kein Team"}
                        </span>
                        <button
                          type="button"
                          className="act-party__panelbtn"
                          data-act-assign={player.id}
                          data-ziel={naechstes?.id ?? ""}
                          aria-label={`${player.name} zu ${naechstes?.name ?? "keinem Team"} verschieben`}
                          disabled={gesperrt || !naechstes}
                          onClick={() => naechstes && void panelControl("assignTeam", { player: player.id, teamId: naechstes.id })}
                        >
                          {naechstes ? `→ ${naechstes.name}` : "Weiter"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </section>
      ) : (
        <>
      <div className="act-party__raster">
        <section className="act-party__beitritt" aria-label={`Code ${lobby.code}`}>
          <div className="act-party__qrrahmen">
            {qrText ? (
              <img
                className="act-party__qr"
                src={`/api/qr?text=${encodeURIComponent(qrText)}`}
                width={400}
                height={400}
                alt={`QR-Code ${qrText}`}
                data-act-lobby-qr
              />
            ) : (
              <span className="act-party__qr act-party__qr--leer" aria-hidden="true" />
            )}
          </div>
          <div className="act-party__codebox" data-act-lobby-codebox>
            <p
              className="act-party__code"
              data-act-tv-code={lobby.code}
              data-act-lobby-code-value
              aria-label={`Code ${lobby.code}`}
            >
              {lobby.code}
            </p>
          </div>
        </section>

        <section className="act-party__leute" aria-label="Spieler">
          <div className="act-party__teams">
            {teams.map((team) => (
              <div
                key={team.id}
                className="act-party__team"
                data-act-party-team={team.id}
                data-team-tone={team.color}
              >
                <p className="act-party__teamname">
                  <TeamSymbol symbol={team.symbol} color={team.color} />
                  {team.name}
                </p>
              </div>
            ))}
          </div>
          <ul
            className={`act-party__liste${activity.players.length <= 2 ? " act-party__liste--zwei" : ""}`}
            data-act-lobby-players
          >
            {activity.players.map((player) => {
              const team = player.teamId ? teamById.get(player.teamId) : undefined;
              const farbe = activityFarbeInfo(player.farbe);
              return (
                <li
                  key={player.id}
                  className="act-party__spieler"
                  data-act-player
                  data-act-player-ready={player.bereit ? "true" : "false"}
                  data-act-player-farbe={player.farbe}
                  data-act-player-figur={player.figur}
                  data-act-player-team={player.teamId ?? ""}
                >
                  <AvatarPortrait seed={activityFigurSeed(player.figur)} className="act-party__figur" />
                  <span className="act-party__name">{player.name}</span>
                  <span className="act-party__farbe" aria-label={farbe.label}>
                    <span
                      className="act-party__farbpunkt"
                      style={{ background: farbe.hex }}
                      aria-hidden="true"
                    />
                    {farbe.label}
                  </span>
                  {team ? (
                    <span className="act-party__teambadge" data-team-tone={team.color}>
                      <TeamSymbol symbol={team.symbol} color={team.color} />
                      {team.name}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <p className="act-party__vorschau" data-act-party-vorschau>
        {activity.vorschau.text}
      </p>

      <footer className="act-party__fuss" data-act-lobby-fuss>
        <button
          ref={pauseRef}
          type="button"
          className="act-party__btn act-party__btn--schalter"
          data-act-pause-aufloesung
          aria-pressed={activity.pauseAufloesung}
          aria-label={`Begriff in der Pause auflösen: ${activity.pauseAufloesung ? "An" : "Aus"}`}
          disabled={busy}
          onClick={() =>
            void control("pauseAufloesung", { pauseAufloesung: !activity.pauseAufloesung })
          }
        >
          {activity.pauseAufloesung ? "Begriff in Pause: An" : "Begriff in Pause: Aus"}
        </button>
        <button
          ref={teamsRef}
          type="button"
          className="act-party__btn"
          data-act-teams-open
          disabled={busy || drawId !== null}
          onClick={() => {
            setTeamPanel(true);
            setTeamSeite(0);
            setPlayerSeite(0);
            setRenameId(null);
            setDeleteId(null);
          }}
        >
          Teams
        </button>
        <button
          type="button"
          className="act-party__btn"
          data-act-team-zufall
          disabled={busy || activity.players.length < 2 || drawId !== null}
          onClick={() => void control("teamZufall")}
        >
          Zufall
        </button>
        <button
          type="button"
          className="act-party__btn act-party__btn--test"
          data-act-lobby-test
          aria-label="Testrunde starten (Testmodus, nur eine Person)"
          disabled={busy || drawId !== null || activity.players.length > 1}
          onClick={() => void control("testrunde")}
        >
          Testrunde
        </button>
        <button
          ref={startRef}
          type="button"
          className="act-party__btn act-party__btn--start"
          data-act-lobby-start
          disabled={busy || !activity.canStart || drawId !== null}
          onClick={() => void control("start", { party: true })}
        >
          Start
        </button>
      </footer>
        </>
      )}

      {error ? (
        <p className="act-party__fehler" role="alert">
          {error}
        </p>
      ) : null}

      {!teamPanel && drawId !== null && draw ? (
        <Rad
          key={drawId}
          drawId={drawId}
          players={activity.players}
          teams={teams}
          assignment={draw.assignment}
          reduced={reduced}
          onDone={() => setDrawId(null)}
        />
      ) : null}
    </main>,
    document.body,
  );
}
