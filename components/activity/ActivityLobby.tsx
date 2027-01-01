"use client";

/**
 * Activity-Lobby am TV: Code und QR groß, Hinweis für das Handy, rechts die
 * Spalte „Wer ist dabei“ und die Leitung (Zeit, Start, schließen).
 * Bedienung nur mit Pfeiltasten und OK. Nach dem Start übernimmt ActivityTv.
 */
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import TvKeyart from "@/components/tv/TvKeyart";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { useTvFocus } from "@/components/familieparty/useTvFocus";
import type { PublicActivityState } from "@/lib/activity/engine";
import {
  activityFarbeInfo,
  activityFigurSeed,
} from "@/lib/activity/figuren";
import type { LobbyView } from "@/lib/lobby/kinds";
import ActivityPartyLobby from "./ActivityPartyLobby";
import "./activity-menu.css";
import "./brett/activity-brett.css";
import "./activity-party.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const BG = "/art/keyart/start/activity-detail.jpg";
const PLAYER_PAGE_SIZE = 5;

// Nur das Brett lädt Three.js nach; Menü, Lobby und Handy bleiben leicht.
const ActivityBrettLive = dynamic(() => import("./brett/ActivityBrettLive"), {
  ssr: false,
  loading: () => <p className="act-brett__leer">Brett wird geladen …</p>,
});

export default function ActivityLobby({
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
  const s = sFuer(useSprache());
  const activity: PublicActivityState | null = lobby.activity;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<HTMLButtonElement | null>(null);
  const brettCloseRef = useRef<HTMLButtonElement | null>(null);
  const brettWarOffenRef = useRef(false);
  const [origin, setOrigin] = useState("");
  const [page, setPage] = useState(0);
  const [brettOffen, setBrettOffen] = useState(false);
  const [brettModus, setBrettModus] = useState(false);
  useTvFocus(rootRef);

  useEffect(() => {
    setOrigin(window.location.origin);
    setBrettModus(new URLSearchParams(window.location.search).get("brett") === "1");
  }, []);

  useEffect(() => {
    setPage(0);
  }, [lobby.code]);

  useEffect(() => {
    const id = window.setTimeout(() => startRef.current?.focus({ preventScroll: true }), 40);
    return () => window.clearTimeout(id);
  }, [lobby.code]);

  useEffect(() => {
    setBrettOffen(false);
  }, [lobby.code]);

  // Fokus beim Öffnen auf „Zurück zur Lobby“, beim Schließen zurück auf „Brett“.
  // Beim ersten Einblenden der Lobby bleibt der Fokus auf „Start“.
  useEffect(() => {
    if (brettOffen) {
      brettWarOffenRef.current = true;
      const id = window.setTimeout(() => brettCloseRef.current?.focus({ preventScroll: true }), 30);
      return () => window.clearTimeout(id);
    }
    if (!brettWarOffenRef.current) return;
    const id = window.setTimeout(() => {
      rootRef.current
        ?.querySelector<HTMLButtonElement>("[data-act-brett-open]")
        ?.focus({ preventScroll: true });
    }, 30);
    return () => window.clearTimeout(id);
  }, [brettOffen]);

  // Zurück/Escape schließt nur das Brett und verlässt nicht die Activity-Lobby.
  useEffect(() => {
    if (!brettOffen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" && event.key !== "Backspace") return;
      event.preventDefault();
      event.stopPropagation();
      setBrettOffen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [brettOffen]);

  // OK auf der Fernbedienung ist Enter.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "OK") return;
      const active = document.activeElement as HTMLElement | null;
      const imBrett = !!active?.closest("[data-act-brett]");
      if (
        active &&
        (rootRef.current?.contains(active) || imBrett) &&
        (active.tagName === "BUTTON" || active.tagName === "A")
      ) {
        event.preventDefault();
        active.click();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  if (!activity) return null;

  const players = activity.players;
  const pageCount = Math.max(1, Math.ceil(players.length / PLAYER_PAGE_SIZE));
  const safePage = Math.min(Math.max(0, page), pageCount - 1);
  const pagePlayers = players.slice(safePage * PLAYER_PAGE_SIZE, safePage * PLAYER_PAGE_SIZE + PLAYER_PAGE_SIZE);
  const host = origin ? new URL(origin).host : "hausnsu.de";
  const qrText = origin ? `${origin}/verbinden?code=${lobby.code}` : "";
  const readyCount = players.filter((player) => player.bereit).length;
  const besetzteTeams = activity.teams.filter((team) =>
    players.some((player) => player.teamId === team.id),
  ).length;
  const brettSpieler = players.map((player) => ({
    id: player.id,
    name: player.name,
    farbe: player.farbe,
    figur: player.figur,
    bereit: player.bereit,
  }));
  const status = activity.canStart
    ? `Alles bereit${readyCount > 0 && readyCount < players.length ? ` · ${readyCount} von ${players.length} bereit` : ""}`
    : players.length === 0
      ? "Noch niemand da · Handy per QR verbinden"
      : players.length < 2
        ? "Noch ein Spieler fehlt"
        : besetzteTeams < 2
          ? "Noch ein zweites Team besetzen"
          : "Warte auf zwei Spieler in zwei Teams";

  if (!brettModus) {
    return <ActivityPartyLobby lobby={lobby} control={control} busy={busy} error={error} />;
  }

  return (
    <TvKeyart
      page="activity"
      klassisch
      bg={BG}
      titel={s("Neue Partie")}
      status="Am Handy beitreten und mitspielen."
      feld={`Code ${lobby.code}`}
      aktiv="lobby"
      ariaLabel="Activity Lobby am TV"
      stageLabel="Lobby"
    >
      <div
        className={brettOffen ? "act-lobby act-lobby--brett" : "act-lobby"}
        ref={rootRef}
        data-act-tv-phase="lobby"
        data-act-lobby-code={lobby.code}
      >
        {brettOffen ? null : (
        <>
        <section className="act-lobby__join" aria-label="Code zum Verbinden">
          <div className="act-lobby__codebox">
            <p
              className="act-lobby__code"
              data-act-tv-code={lobby.code}
              data-act-lobby-code-value
              aria-label={`Code ${lobby.code}`}
            >
              {lobby.code}
            </p>
            {qrText ? (
              <img
                className="act-lobby__qr"
                src={`/api/qr?text=${encodeURIComponent(qrText)}`}
                width={180}
                height={180}
                alt="QR-Code zum Verbinden"
                data-act-lobby-qr
                data-lobby-qr
              />
            ) : (
              <span className="act-lobby__qr act-lobby__qr--empty" aria-hidden="true" />
            )}
          </div>
          <p className="act-lobby__hint">
            Am Handy:{" "}
            <strong className="act-lobby__adresse">
              <span className="act-lobby__host">{host}/</span>
              <wbr />
              <span className="act-lobby__pfad">verbinden</span>
            </strong>
          </p>
          <p className="act-lobby__hint act-lobby__hint--sub">
            QR scannen oder den Code eingeben.
          </p>
          <p className="act-lobby__vorschau" data-act-lobby-vorschau>
            {activity.vorschau.text}
          </p>
        </section>

        <section className="act-lobby__leute" aria-label="Wer ist dabei">
          <div className="act-lobby__head">
            <h2 className="act-lobby__h2">Wer ist dabei</h2>
            <button
              type="button"
              className="act-lobby__brettbtn"
              data-act-brett-open
              aria-label="Spielbrett ansehen"
              onClick={() => setBrettOffen(true)}
            >
              Brett
            </button>
            {pageCount > 1 ? (
              <div className="act-lobby__pager" role="group" aria-label="Weitere Personen">
                <button
                  type="button"
                  className="act-lobby__pagebtn"
                  data-act-player-page="prev"
                  aria-label="Vorige Personen"
                  disabled={busy || safePage === 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  Zurück
                </button>
                <span className="act-lobby__pageno" data-act-player-page-no>
                  {safePage + 1} / {pageCount}
                </span>
                <button
                  type="button"
                  className="act-lobby__pagebtn"
                  data-act-player-page="next"
                  aria-label="Weitere Personen"
                  disabled={busy || safePage >= pageCount - 1}
                  onClick={() => setPage(safePage + 1)}
                >
                  Weiter
                </button>
              </div>
            ) : (
              <span className="act-lobby__count" data-act-lobby-count>
                {players.length}
              </span>
            )}
          </div>

          {players.length === 0 ? (
            <p className="act-lobby__empty" data-act-lobby-empty>
              Noch niemand. Der Code steht links.
            </p>
          ) : (
            <ul className="act-lobby__list" data-act-lobby-players>
              {pagePlayers.map((player) => {
                const farbe = activityFarbeInfo(player.farbe);
                return (
                  <li
                    key={player.id}
                    className="act-lobby__row"
                    data-act-player={player.id}
                    data-act-player-ready={player.bereit ? "true" : "false"}
                    data-act-player-farbe={player.farbe}
                    data-act-player-figur={player.figur}
                  >
                    <AvatarPortrait
                      seed={activityFigurSeed(player.figur)}
                      className="act-lobby__avatar"
                    />
                    <span className="act-lobby__who">
                      <span className="act-lobby__name">{player.name}</span>
                      <span className="act-lobby__meta">
                        <span
                          className="act-lobby__dot"
                          style={{ background: farbe.hex }}
                          aria-hidden="true"
                        />
                        {farbe.label}
                      </span>
                    </span>
                    <span
                      className={
                        player.bereit
                          ? "act-lobby__state act-lobby__state--ready"
                          : "act-lobby__state"
                      }
                      data-act-player-state
                    >
                      {player.bereit ? "Bereit" : "wählt noch"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="act-lobby__steuer" aria-label="Partie leiten">
          <div className="act-lobby__sets">
            <div className="act-lobby__setrow">
              <span className="act-lobby__label">Modus</span>
              <div className="act-lobby__choices" role="group" aria-label="Modus">
                {([
                  ["klassik", "Klassik"],
                  ["solo", "Solo"],
                  ["blitz", "Blitz"],
                ] as const).map(([modus, label]) => (
                  <button
                    key={modus}
                    type="button"
                    className="act-lobby__choice act-lobby__choice--text"
                    data-act-mode={modus}
                    aria-label={label}
                    aria-pressed={activity.modus === modus}
                    disabled={busy}
                    onClick={() => void control("modus", { modus })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="act-lobby__modusinfo" data-act-mode-anzeige={activity.modus}>
              {activity.modus === "klassik"
                ? "Risiko 3/4/5 · Offenes Feld auf Rot"
                : activity.modus === "blitz"
                  ? "30 s · Doppel & Offenes Feld · Ziel Feld 16"
                  : "Würfeln · Figur läuft · TV ist Jury"}
            </p>
            {activity.modus === "klassik" ? (
              <div className="act-lobby__setrow">
                <span className="act-lobby__label">Zählung</span>
                <div className="act-lobby__choices" role="group" aria-label="Zähl-Regel">
                  <button
                    type="button"
                    className="act-lobby__choice act-lobby__choice--text"
                    data-act-zaehlung="felder"
                    aria-pressed={activity.zaehlung === "felder"}
                    disabled={busy}
                    onClick={() => void control("zaehlung", { zaehlung: "felder" })}
                  >
                    Felder
                  </button>
                  <button
                    type="button"
                    className="act-lobby__choice act-lobby__choice--text"
                    data-act-zaehlung="punkte"
                    aria-pressed={activity.zaehlung === "punkte"}
                    disabled={busy}
                    onClick={() => void control("zaehlung", { zaehlung: "punkte" })}
                  >
                    Punkte
                  </button>
                </div>
              </div>
            ) : null}
            <div className="act-lobby__setrow">
              <span className="act-lobby__label">Offene Felder</span>
              <button
                type="button"
                className="act-lobby__choice act-lobby__choice--text"
                data-act-offen
                aria-pressed={activity.offeneRunden}
                disabled={busy}
                onClick={() => void control("offenRunden", { offenRunden: !activity.offeneRunden })}
              >
                {activity.offeneRunden ? "An" : "Aus"}
              </button>
            </div>
            <div className="act-lobby__setrow">
              <span className="act-lobby__label">Zeit</span>
              <div className="act-lobby__choices" role="group" aria-label="Zugzeit">
                {lobby.turnOptions.map((seconds) => (
                  <button
                    key={seconds}
                    type="button"
                    className="act-lobby__choice"
                    data-act-turn={seconds}
                    aria-label={`${seconds} Sekunden`}
                    aria-pressed={Math.round(activity.turnMs / 1000) === seconds}
                    disabled={busy || activity.modus === "blitz"}
                    onClick={() => void control("turnMs", { turnMs: seconds })}
                  >
                    {seconds}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <p className="act-lobby__status" data-act-lobby-status>
            {status}
          </p>

          <div className="act-lobby__actions">
            <button
              ref={startRef}
              type="button"
              className="tvka-btn tvka-btn--primary act-lobby__start"
              data-act-lobby-start
              disabled={busy || !activity.canStart}
              onClick={() => void control("start")}
            >
              Start
            </button>
            <button
              type="button"
              className="tvka-btn act-lobby__close"
              data-act-lobby-close
              disabled={busy}
              onClick={() => void control("close")}
            >
              Lobby schließen
            </button>
          </div>

          {error ? (
            <p className="act-lobby__error" role="alert">
              {error}
            </p>
          ) : null}
        </section>
        </>
        )}
      </div>
      {brettOffen && typeof document !== "undefined"
        ? createPortal(
            <div className="act-brett" data-act-brett>
              <header className="act-brett__kopf">
                <div className="act-brett__kopftext">
                  <h2>Spielbrett</h2>
                  <p>Neue Partie · 32 Felder</p>
                </div>
                <button
                  ref={brettCloseRef}
                  type="button"
                  className="act-brett__close"
                  data-act-brett-close
                  onClick={() => setBrettOffen(false)}
                >
                  Zurück zur Lobby
                </button>
              </header>
              <div className="act-brett__rahmen">
                <ActivityBrettLive spieler={brettSpieler} />
              </div>
            </div>,
            document.body,
          )
        : null}
    </TvKeyart>
  );
}
