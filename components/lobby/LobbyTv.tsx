"use client";

/**
 * Die TV-Lobby: ein klarer Weg „Lobby öffnen“ für Activity, Spiel, Bühne,
 * Fernbedienung, Erinnerung und Zug. Ist die Lobby offen, steht der Code groß
 * mit QR-Code da, daneben alle verbundenen Geräte mit Name und Team. Der TV
 * leitet die Runde: Runden, Zugzeit, Start, Ende, Trennen, „Lobby schließen“.
 *
 * Activity: Teams frei verwalten – beliebig viele, umbenennen in der Kachel,
 * löschen mit kurzer Sicherheitsabfrage. Wer im gelöschten Team war, landet
 * automatisch in einem freien Team. Bedienung nur mit Pfeiltasten und OK:
 * der Fokus wandert räumlich durch alle Ziele und leuchtet in Messing.
 * Sobald die Partie läuft, zeigt der TV die Bühne (ActivityTv).
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import ActivityTv from "@/components/activity/ActivityTv";
import { ACTIVITY_TEAM_COLOR } from "@/lib/activity/engine";
import {
  LOBBY_KINDS,
  LOBBY_KIND_LABEL,
  type LobbyKind,
  type LobbyView,
} from "@/lib/lobby/kinds";
import type { ConnectRole } from "@/lib/connect/code";
import { APP_VERSION_LABEL } from "@/lib/version";
import "./lobby-tv.css";

const POLL_MS = 1000;
/** Teams je Seite: zwei Spalten, drei Reihen – passt ohne Scrollen in 1280×720. */
const TEAM_PAGE_SIZE = 6;
/** Geräte je Seite: vier Zeilen mit Name, Team/Recht und Aktionen – passt in 720 px. */
const DEVICE_PAGE_SIZE = 4;

const ROLE_TITLE: Record<ConnectRole, string> = {
  activity: "Spieler",
  spieler: "Spieler",
  zuschauer: "Zuschauer",
  fernbedienung: "Fernbedienung",
};

interface StateResponse {
  lobby?: LobbyView | null;
  version?: string;
}

const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] as const;

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export default function LobbyTv({
  initialLobby,
  initialVersion,
  autoKind,
}: {
  initialLobby: LobbyView | null;
  initialVersion: string;
  autoKind: LobbyKind | null;
}) {
  const [lobby, setLobby] = useState<LobbyView | null>(initialLobby);
  const [version, setVersion] = useState(initialVersion || APP_VERSION_LABEL);
  const [origin, setOrigin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmTeamId, setConfirmTeamId] = useState<string | null>(null);
  const [teamPage, setTeamPage] = useState(0);
  const [devicePage, setDevicePage] = useState(0);
  const [editingDeviceId, setEditingDeviceId] = useState<string | null>(null);
  const [editDeviceName, setEditDeviceName] = useState("");
  const deviceInputRef = useRef<HTMLInputElement | null>(null);
  const autoDone = useRef(false);
  const openingRef = useRef(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const addTeamRef = useRef<HTMLButtonElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(tick);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/lobby/state", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as StateResponse;
      setLobby(data.lobby ?? null);
      if (data.version) setVersion(data.version);
    } catch {
      // Kein Netz: der nächste Takt versucht es erneut.
    }
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  const open = useCallback(async (kind: LobbyKind) => {
    if (openingRef.current) return;
    openingRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/lobby/open", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as { lobby?: LobbyView; error?: string } | null;
      if (res.ok && data?.lobby) {
        setLobby(data.lobby);
      } else {
        setError(data?.error ?? "Die Lobby ließ sich nicht öffnen.");
      }
    } catch {
      setError("Keine Verbindung.");
    } finally {
      openingRef.current = false;
      setBusy(false);
    }
  }, []);

  // /tv/activity & Co.: fehlt die passende Lobby, öffnet der TV sie selbst.
  useEffect(() => {
    if (!autoKind || autoDone.current) return;
    if (lobby && lobby.kind === autoKind) {
      autoDone.current = true;
      return;
    }
    autoDone.current = true;
    void open(autoKind);
  }, [autoKind, lobby, open]);

  const control = useCallback(
    async (action: string, extra: Record<string, unknown> = {}): Promise<boolean> => {
      if (!lobby || busy) return false;
      setBusy(true);
      setError(null);
      try {
        const res = await fetch("/api/lobby/control", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code: lobby.code, action, ...extra }),
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string | null;
          lobby?: LobbyView | null;
        } | null;
        if (!res.ok || !data?.ok) {
          setError(data?.error ?? "Das hat nicht geklappt.");
          return false;
        }
        if (data.lobby !== undefined) {
          setLobby(data.lobby);
        } else {
          await load();
        }
        return true;
      } catch {
        setError("Keine Verbindung.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [busy, load, lobby],
  );

  const code = lobby?.code ?? null;
  const kind = lobby?.kind ?? null;
  const phaseKey = lobby?.activity?.phase ?? lobby?.game?.phase ?? null;

  // Neuer Code oder neue Lage: alte Eingaben loslassen.
  useEffect(() => {
    setEditingTeamId(null);
    setEditName("");
    setConfirmTeamId(null);
    setTeamPage(0);
    setDevicePage(0);
    setEditingDeviceId(null);
    setEditDeviceName("");
    setError(null);
  }, [code, kind]);

  // Fokus startet in der Lobby, nicht im Nichts: TV-Fernbedienung ohne Maus.
  useEffect(() => {
    if (!lobby) return;
    const target = window.setTimeout(() => {
      const active = document.activeElement as HTMLElement | null;
      const root = rootRef.current;
      if (!root) return;
      if (active && root.contains(active)) return;
      if (lobby.kind === "activity" && lobby.activity && lobby.activity.phase !== "lobby") return;
      (addTeamRef.current ?? root.querySelector<HTMLElement>("[data-lobby-focus]"))?.focus({
        preventScroll: true,
      });
    }, 30);
    return () => window.clearTimeout(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, kind, phaseKey]);

  // Pfeiltasten bewegen den Fokus räumlich durch alle sichtbaren Ziele; OK ist Enter.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!document.querySelector("[data-lobby-open-view], [data-lobby-chooser]")) return;
      if (isTypingTarget(event.target)) return;
      const root = rootRef.current;
      if (!root) return;
      // OK auf der Fernbedienung ist Enter: löst das fokussierte Ziel genau einmal aus,
      // auch wenn eine globale TV-Tastenlogik Enter sonst abfangen würde.
      if (event.key === "Enter" || event.key === " " || event.key === "OK") {
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          root.contains(active) &&
          active.hasAttribute("data-lobby-focus") &&
          (active.tagName === "BUTTON" || active.tagName === "A")
        ) {
          event.preventDefault();
          event.stopPropagation();
          active.click();
        }
        return;
      }
      const direction = event.key as (typeof ARROWS)[number];
      if (!ARROWS.includes(direction)) return;
      const items = Array.from(root.querySelectorAll<HTMLElement>("[data-lobby-focus]")).filter(
        (el) =>
          !el.hasAttribute("disabled") &&
          !el.hidden &&
          el.offsetParent !== null &&
          el.getAttribute("aria-hidden") !== "true",
      );
      if (items.length === 0) return;
      event.preventDefault();
      event.stopPropagation();
      const active = document.activeElement as HTMLElement | null;
      if (!active || !root.contains(active) || !items.includes(active)) {
        items[0]!.focus();
        return;
      }
      const from = active.getBoundingClientRect();
      const fx = from.left + from.width / 2;
      const fy = from.top + from.height / 2;
      let best: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const el of items) {
        if (el === active) continue;
        const rect = el.getBoundingClientRect();
        const dx = rect.left + rect.width / 2 - fx;
        const dy = rect.top + rect.height / 2 - fy;
        const forward =
          direction === "ArrowRight"
            ? dx > 6
            : direction === "ArrowLeft"
              ? dx < -6
              : direction === "ArrowDown"
                ? dy > 6
                : dy < -6;
        if (!forward) continue;
        const horizontal = direction === "ArrowLeft" || direction === "ArrowRight";
        const primary = horizontal ? Math.abs(dx) : Math.abs(dy);
        const side = horizontal ? Math.abs(dy) : Math.abs(dx);
        const score = primary + side * 2.5;
        if (score < bestScore) {
          bestScore = score;
          best = el;
        }
      }
      if (best) best.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Eingabe beim Umbenennen: Fokus in das Feld, Auswahl markieren.
  useEffect(() => {
    const input = editingTeamId ? renameInputRef.current : editingDeviceId ? deviceInputRef.current : null;
    if (!input) return;
    input.focus({ preventScroll: true });
    input.select();
  }, [editingTeamId, editingDeviceId]);

  // Spiel startet: der TV geht mit zur Bühne.
  useEffect(() => {
    if (!lobby || lobby.kind !== "spiel" || !lobby.game) return;
    if (lobby.game.phase === "lobby" || lobby.game.phase === "ergebnis") return;
    const target = lobby.game.tvHref;
    const current = `${window.location.pathname}${window.location.search}`;
    if (current === target) return;
    window.location.assign(target);
  }, [lobby]);

  const activity = lobby?.activity ?? null;
  const teams = activity?.teams ?? [];
  const pageCount = Math.max(1, Math.ceil(teams.length / TEAM_PAGE_SIZE));
  const safePage = Math.min(Math.max(0, teamPage), pageCount - 1);
  const pageTeams = teams.slice(safePage * TEAM_PAGE_SIZE, safePage * TEAM_PAGE_SIZE + TEAM_PAGE_SIZE);
  const devices = lobby?.devices ?? [];
  const devicePageCount = Math.max(1, Math.ceil(devices.length / DEVICE_PAGE_SIZE));
  const safeDevicePage = Math.min(Math.max(0, devicePage), devicePageCount - 1);
  const pageDevices = devices.slice(
    safeDevicePage * DEVICE_PAGE_SIZE,
    safeDevicePage * DEVICE_PAGE_SIZE + DEVICE_PAGE_SIZE,
  );
  const lobbyRolesList: ConnectRole[] = lobby?.roles ?? [];

  // Eine Eingabe zu einem verschwundenen Gerät schließen.
  useEffect(() => {
    if (editingDeviceId && !devices.some((device) => device.id === editingDeviceId)) {
      setEditingDeviceId(null);
      setEditDeviceName("");
    }
  }, [devices, editingDeviceId]);

  // Eine Eingabe oder Rückfrage zu einem verschwundenen Team schließen.
  useEffect(() => {
    if (editingTeamId && !teams.some((team) => team.id === editingTeamId)) {
      setEditingTeamId(null);
      setEditName("");
    }
    if (confirmTeamId && !teams.some((team) => team.id === confirmTeamId)) {
      setConfirmTeamId(null);
    }
  }, [teams, editingTeamId, confirmTeamId]);

  const startRename = (teamId: string, name: string) => {
    setConfirmTeamId(null);
    setEditingTeamId(teamId);
    setEditName(name);
  };

  const submitRename = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTeamId) return;
    const name = editName.trim();
    if (!name) {
      setError("Der Teamname fehlt.");
      return;
    }
    const ok = await control("renameTeam", { teamId: editingTeamId, name });
    if (ok) {
      setEditingTeamId(null);
      setEditName("");
    }
  };

  const addTeam = async () => {
    const ok = await control("addTeam");
    if (ok) {
      setTeamPage(999);
      window.setTimeout(() => addTeamRef.current?.focus({ preventScroll: true }), 30);
    }
  };

  const deleteTeam = async (teamId: string) => {
    const ok = await control("deleteTeam", { teamId });
    if (ok) setConfirmTeamId(null);
  };

  const startDeviceRename = (deviceId: string, name: string) => {
    setEditingTeamId(null);
    setEditName("");
    setEditingDeviceId(deviceId);
    setEditDeviceName(name);
  };

  const submitDeviceRename = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingDeviceId) return;
    const name = editDeviceName.replace(/\s+/g, " ").trim();
    if (!name) {
      setError("Der Name fehlt.");
      return;
    }
    const ok = await control("rename", { device: editingDeviceId, name });
    if (ok) {
      setEditingDeviceId(null);
      setEditDeviceName("");
    }
  };

  const nextRoleFor = (role: ConnectRole): ConnectRole | null => {
    if (lobbyRolesList.length < 2) return null;
    const index = lobbyRolesList.indexOf(role);
    return lobbyRolesList[(index + 1) % lobbyRolesList.length] ?? null;
  };

  if (!lobby) {
    return (
      <main
        className="lobbytv lobbytv--choose"
        data-lobby-chooser
        data-app-version={version}
        ref={rootRef}
      >
        <header className="lobbytv__head">
          <p className="lobbytv__brand">
            <span className="lobbytv__mark" aria-hidden="true" />
            HAUSBOARD
          </p>
          <p className="lobbytv__version" data-lobby-version>
            {version}
          </p>
        </header>

        <div className="lobbytv__choosebody">
          <h1 className="lobbytv__title">Lobby öffnen</h1>
          <span className="lobbytv__rule" aria-hidden="true" />
          <div className="lobbytv__kinds" role="group" aria-label="Lobby öffnen">
            {LOBBY_KINDS.map((entry, index) => (
              <button
                key={entry}
                type="button"
                className="lobbytv__kind"
                data-lobby-open={entry}
                data-lobby-focus
                autoFocus={index === 0}
                disabled={busy}
                onClick={() => void open(entry)}
              >
                {LOBBY_KIND_LABEL[entry]}
              </button>
            ))}
          </div>
          {error ? (
            <p className="lobbytv__error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </main>
    );
  }

  const phase = activity?.phase ?? "lobby";
  const playing = lobby.kind === "activity" && activity !== null && phase !== "lobby";
  const qrText = origin ? `${origin}/verbinden?code=${lobby.code}` : "";
  const countdown =
    activity && activity.phase === "lobby" && activity.nextAt !== null
      ? Math.max(0, Math.ceil((activity.nextAt - now) / 1000))
      : null;

  if (playing && activity) {
    return (
      <div
        className="lobbytv lobbytv--stage"
        data-lobby-phase={phase}
        data-lobby-code={lobby.code}
      >
        <ActivityTv code={lobby.code} initial={activity} />
        <div className="lobbytv__stagebar" role="group" aria-label="Partie leiten">
          {activity.phase === "ergebnis" ? (
            <button
              type="button"
              className="lobbytv__btn lobbytv__btn--primary"
              data-lobby-action="newRound"
              data-lobby-focus
              disabled={busy}
              onClick={() => void control("newRound")}
            >
              Neue Runde
            </button>
          ) : (
            <button
              type="button"
              className="lobbytv__btn"
              data-lobby-action="end"
              data-lobby-focus
              disabled={busy}
              onClick={() => void control("end")}
            >
              Ende
            </button>
          )}
          <button
            type="button"
            className="lobbytv__btn"
            data-lobby-action="close"
            data-lobby-focus
            disabled={busy}
            onClick={() => void control("close")}
          >
            Lobby schließen
          </button>
        </div>
        {error ? (
          <p className="lobbytv__stageerror" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <main
      className="lobbytv lobbytv--open"
      data-lobby-open-view
      data-lobby-code={lobby.code}
      data-lobby-kind={lobby.kind}
      data-lobby-phase={phase}
      data-app-version={version}
      ref={rootRef}
    >
      <header className="lobbytv__head">
        <p className="lobbytv__brand">
          <span className="lobbytv__mark" aria-hidden="true" />
          HAUSBOARD · Lobby
        </p>
        <p className="lobbytv__version" data-lobby-version>
          {version}
        </p>
      </header>

      <div className="lobbytv__grid">
        <section className="lobbytv__join" aria-label="Code zum Verbinden">
          <h1 className="lobbytv__title">{lobby.title}</h1>
          <span className="lobbytv__rule" aria-hidden="true" />
          <div className="lobbytv__codewrap">
            {qrText ? (
              <img
                className="lobbytv__qr"
                src={`/api/qr?text=${encodeURIComponent(qrText)}`}
                width={280}
                height={280}
                alt="QR-Code zum Verbinden"
                data-lobby-qr
                data-tv-connect-qr
              />
            ) : (
              <span className="lobbytv__qr lobbytv__qr--empty" aria-hidden="true" />
            )}
            <p
              className="lobbytv__code"
              data-lobby-code-value
              data-tv-connect-code={lobby.code}
              aria-label={`Code ${lobby.code}`}
            >
              {lobby.code}
            </p>
          </div>
          <p className="lobbytv__path">verbinden</p>

          <div className="lobbytv__devices-block">
            <div className="lobbytv__sidehead">
              <h2 className="lobbytv__h2">Verbunden</h2>
              <div className="lobbytv__devnav">
                {devicePageCount > 1 ? (
                  <>
                    <button
                      type="button"
                      className="lobbytv__btn lobbytv__btn--small"
                      data-device-page="prev"
                      data-lobby-focus
                      disabled={busy || safeDevicePage === 0}
                      aria-label="Vorige Geräte"
                      onClick={() => setDevicePage(safeDevicePage - 1)}
                    >
                      Zurück
                    </button>
                    <span className="lobbytv__pageno" data-device-page-no>
                      {safeDevicePage + 1} / {devicePageCount}
                    </span>
                    <button
                      type="button"
                      className="lobbytv__btn lobbytv__btn--small"
                      data-device-page="next"
                      data-lobby-focus
                      disabled={busy || safeDevicePage >= devicePageCount - 1}
                      aria-label="Weitere Geräte"
                      onClick={() => setDevicePage(safeDevicePage + 1)}
                    >
                      Weiter
                    </button>
                  </>
                ) : null}
                <span className="lobbytv__count" data-lobby-count>
                  {devices.length}
                </span>
              </div>
            </div>
            {devices.length === 0 ? (
              <p className="lobbytv__empty" data-lobby-empty>
                Noch niemand
              </p>
            ) : (
              <ul className="lobbytv__devices" data-lobby-devices>
                {pageDevices.map((device) => {
                  const editing = editingDeviceId === device.id;
                  const switchRole = nextRoleFor(device.role);
                  return (
                    <li
                      key={device.id}
                      className={`lobbytv__device${editing ? " is-editing" : ""}`}
                      data-lobby-device={device.id}
                      data-lobby-team={device.teamName ?? undefined}
                      data-lobby-role={device.role}
                    >
                      {editing ? (
                        <form
                          className="lobbytv__deviceform"
                          onSubmit={(event) => void submitDeviceRename(event)}
                        >
                          <label className="lobbytv__sr" htmlFor={`device-name-${device.id}`}>
                            Name
                          </label>
                          <input
                            id={`device-name-${device.id}`}
                            ref={deviceInputRef}
                            className="lobbytv__teaminput"
                            data-device-input={device.id}
                            data-lobby-focus
                            value={editDeviceName}
                            maxLength={20}
                            autoComplete="off"
                            aria-label={`Neuer Name für ${device.name}`}
                            onChange={(event) => setEditDeviceName(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Escape") {
                                event.preventDefault();
                                event.stopPropagation();
                                setEditingDeviceId(null);
                                setEditDeviceName("");
                              }
                            }}
                          />
                          <div className="lobbytv__devactions">
                            <button
                              type="submit"
                              className="lobbytv__btn lobbytv__btn--primary lobbytv__btn--small"
                              data-device-save={device.id}
                              data-lobby-focus
                              disabled={busy}
                            >
                              Speichern
                            </button>
                            <button
                              type="button"
                              className="lobbytv__btn lobbytv__btn--small"
                              data-device-cancel={device.id}
                              data-lobby-focus
                              disabled={busy}
                              onClick={() => {
                                setEditingDeviceId(null);
                                setEditDeviceName("");
                              }}
                            >
                              Abbrechen
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="lobbytv__devtop">
                            <span
                              className="lobbytv__dot"
                              data-online={device.online ? "true" : "false"}
                              aria-hidden="true"
                            />
                            <span className="lobbytv__devname">{device.name}</span>
                            <span className="lobbytv__devmeta">
                              {device.teamName ?? device.roleLabel}
                            </span>
                          </div>
                          <div className="lobbytv__devactions">
                            <button
                              type="button"
                              className="lobbytv__btn lobbytv__btn--small"
                              data-device-rename={device.id}
                              data-lobby-focus
                              disabled={busy}
                              aria-label={`${device.name} umbenennen`}
                              onClick={() => startDeviceRename(device.id, device.name)}
                            >
                              Name
                            </button>
                            {switchRole ? (
                              <button
                                type="button"
                                className="lobbytv__btn lobbytv__btn--small lobbytv__rolebtn"
                                data-device-role={device.id}
                                data-device-role-current={device.role}
                                data-lobby-focus
                                disabled={busy}
                                aria-label={`Recht von ${device.name}: ${ROLE_TITLE[device.role]}. Wechseln zu ${ROLE_TITLE[switchRole]}.`}
                                onClick={() => void control("role", { device: device.id, role: switchRole })}
                              >
                                {ROLE_TITLE[device.role]}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className="lobbytv__btn lobbytv__btn--small lobbytv__kick"
                              data-lobby-kick={device.id}
                              data-lobby-focus
                              disabled={busy}
                              aria-label={`${device.name} trennen`}
                              onClick={() => void control("kick", { device: device.id })}
                            >
                              Trennen
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section className="lobbytv__side" aria-label="Teams und Leitung">
          {lobby.kind === "activity" && activity ? (
            <>
              <div className="lobbytv__sidehead lobbytv__teamhead">
                <h2 className="lobbytv__h2">Teams</h2>
                <div className="lobbytv__teamnav">
                  {pageCount > 1 ? (
                    <>
                      <button
                        type="button"
                        className="lobbytv__btn lobbytv__btn--small"
                        data-team-page="prev"
                        data-lobby-focus
                        disabled={busy || safePage === 0}
                        aria-label="Vorige Teams"
                        onClick={() => setTeamPage(safePage - 1)}
                      >
                        Zurück
                      </button>
                      <span className="lobbytv__pageno" data-team-page-no>
                        {safePage + 1} / {pageCount}
                      </span>
                      <button
                        type="button"
                        className="lobbytv__btn lobbytv__btn--small"
                        data-team-page="next"
                        data-lobby-focus
                        disabled={busy || safePage >= pageCount - 1}
                        aria-label="Weitere Teams"
                        onClick={() => setTeamPage(safePage + 1)}
                      >
                        Weiter
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    className="lobbytv__btn lobbytv__btn--primary lobbytv__btn--small"
                    data-lobby-action="addTeam"
                    data-lobby-focus
                    ref={addTeamRef}
                    disabled={busy}
                    onClick={() => void addTeam()}
                  >
                    + Team
                  </button>
                </div>
              </div>

              <ul className="lobbytv__teams" data-lobby-teams>
                {pageTeams.map((team) => {
                  const members = lobby.devices.filter((device) => device.teamId === team.id);
                  const editing = editingTeamId === team.id;
                  const confirming = confirmTeamId === team.id;
                  const canDelete = teams.length > 2;
                  const color = ACTIVITY_TEAM_COLOR[team.color] ?? ACTIVITY_TEAM_COLOR.messing;
                  return (
                    <li
                      key={team.id}
                      className={`lobbytv__team${editing ? " is-editing" : ""}${confirming ? " is-confirming" : ""}`}
                      data-team-tile={team.id}
                      data-team-name={team.name}
                      data-team-color={team.color}
                      data-team-count={members.length}
                      style={{ ["--team-color" as string]: color }}
                    >
                      <span className="lobbytv__teamstripe" aria-hidden="true" />
                      {editing ? (
                        <form className="lobbytv__teamform" onSubmit={(event) => void submitRename(event)}>
                          <label className="lobbytv__sr" htmlFor={`team-name-${team.id}`}>
                            Teamname
                          </label>
                          <input
                            id={`team-name-${team.id}`}
                            ref={renameInputRef}
                            className="lobbytv__teaminput"
                            data-team-input={team.id}
                            data-lobby-focus
                            value={editName}
                            maxLength={24}
                            autoComplete="off"
                            onChange={(event) => setEditName(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Escape") {
                                event.preventDefault();
                                event.stopPropagation();
                                setEditingTeamId(null);
                                setEditName("");
                                window.setTimeout(() => addTeamRef.current?.focus({ preventScroll: true }), 0);
                              }
                            }}
                          />
                          <div className="lobbytv__teamactions">
                            <button
                              type="submit"
                              className="lobbytv__btn lobbytv__btn--primary lobbytv__btn--small"
                              data-team-save={team.id}
                              data-lobby-focus
                              disabled={busy}
                            >
                              Speichern
                            </button>
                            <button
                              type="button"
                              className="lobbytv__btn lobbytv__btn--small"
                              data-team-cancel={team.id}
                              data-lobby-focus
                              disabled={busy}
                              onClick={() => {
                                setEditingTeamId(null);
                                setEditName("");
                              }}
                            >
                              Abbrechen
                            </button>
                          </div>
                        </form>
                      ) : confirming ? (
                        <div className="lobbytv__teamconfirm" role="group" aria-label="Team löschen">
                          <p className="lobbytv__teamconfirmtext">
                            {team.name} löschen?
                            <span className="lobbytv__teamconfirmmeta">
                              {members.length === 0
                                ? "Keine Person betroffen."
                                : members.length === 1
                                  ? `${members[0]!.name} kommt in ein freies Team.`
                                  : `${members.length} Personen kommen in freie Teams.`}
                            </span>
                          </p>
                          <div className="lobbytv__teamactions">
                            <button
                              type="button"
                              className="lobbytv__btn lobbytv__btn--danger lobbytv__btn--small"
                              data-team-confirm-yes={team.id}
                              data-lobby-focus
                              disabled={busy}
                              onClick={() => void deleteTeam(team.id)}
                            >
                              Ja, löschen
                            </button>
                            <button
                              type="button"
                              className="lobbytv__btn lobbytv__btn--small"
                              data-team-confirm-no={team.id}
                              data-lobby-focus
                              disabled={busy}
                              autoFocus
                              onClick={() => setConfirmTeamId(null)}
                            >
                              Abbrechen
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="lobbytv__teaminfo">
                            <p className="lobbytv__teamname" data-team-title>
                              {team.name}
                            </p>
                            <p className="lobbytv__teamcount" data-team-count-label>
                              {members.length === 1 ? "1 Platz" : `${members.length} Plätze`}
                            </p>
                            <p className="lobbytv__teammembers" data-team-members>
                              {members.length === 0
                                ? "Noch niemand"
                                : members.map((member) => member.name).join(", ")}
                            </p>
                          </div>
                          <div className="lobbytv__teamactions">
                            <button
                              type="button"
                              className="lobbytv__btn lobbytv__btn--small"
                              data-team-rename={team.id}
                              data-lobby-focus
                              disabled={busy}
                              aria-label={`Team ${team.name} umbenennen`}
                              onClick={() => startRename(team.id, team.name)}
                            >
                              Name
                            </button>
                            <button
                              type="button"
                              className="lobbytv__btn lobbytv__btn--small"
                              data-team-delete={team.id}
                              data-lobby-focus
                              disabled={busy || !canDelete}
                              aria-label={`Team ${team.name} löschen`}
                              title={canDelete ? undefined : "Mindestens zwei Teams bleiben."}
                              onClick={() => setConfirmTeamId(team.id)}
                            >
                              Team löschen
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="lobbytv__controls" role="group" aria-label="Partie leiten">
                <div className="lobbytv__controlrow">
                  <div className="lobbytv__setting">
                    <span className="lobbytv__label">Runden</span>
                    <div className="lobbytv__choices">
                      {lobby.rounds.map((rounds) => (
                        <button
                          key={rounds}
                          type="button"
                          className="lobbytv__choice"
                          data-lobby-rounds={rounds}
                          data-lobby-focus
                          aria-pressed={activity.totalRounds === rounds}
                          disabled={busy}
                          onClick={() => void control("rounds", { rounds })}
                        >
                          {rounds}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="lobbytv__setting">
                    <span className="lobbytv__label">Zugzeit</span>
                    <div className="lobbytv__choices">
                      {lobby.turnOptions.map((seconds) => (
                        <button
                          key={seconds}
                          type="button"
                          className="lobbytv__choice"
                          data-lobby-turn={seconds}
                          data-lobby-focus
                          aria-pressed={Math.round(activity.turnMs / 1000) === seconds}
                          disabled={busy}
                          onClick={() => void control("turnMs", { turnMs: seconds })}
                        >
                          {seconds} s
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="lobbytv__controlrow lobbytv__controlrow--end">
                  <p className="lobbytv__status" data-lobby-countdown>
                    {countdown !== null
                      ? `Start in ${countdown} s`
                      : activity.hold && activity.canStart
                        ? "Teams bereit · Start am TV"
                        : "Warte auf zwei Teams"}
                  </p>
                  <div className="lobbytv__actions">
                    <button
                      type="button"
                      className="lobbytv__btn lobbytv__btn--primary"
                      data-lobby-action="start"
                      data-lobby-focus
                      disabled={busy || !activity.canStart}
                      onClick={() => void control("start")}
                    >
                      Start
                    </button>
                    <button
                      type="button"
                      className="lobbytv__btn"
                      data-lobby-action="close"
                      data-lobby-focus
                      disabled={busy}
                      onClick={() => void control("close")}
                    >
                      Lobby schließen
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : null}

          {lobby.kind === "spiel" && lobby.game ? (
            <div className="lobbytv__game">
              <h2 className="lobbytv__h2">Spiel</h2>
              <p className="lobbytv__gametitle">{lobby.title}</p>
              <p className="lobbytv__gamestate" data-lobby-game-state>
                {lobby.game.phase === "lobby" ? "Wartet auf Mitspieler" : "Läuft"}
              </p>
              <p className="lobbytv__gamenote">Startet von selbst, sobald zwei Personen da sind.</p>
              <div className="lobbytv__controls">
                <div className="lobbytv__actions">
                  <button
                    type="button"
                    className="lobbytv__btn lobbytv__btn--primary"
                    data-lobby-action="start"
                    data-lobby-focus
                    disabled={busy}
                    onClick={() => void control("start")}
                  >
                    Start
                  </button>
                  <Link className="lobbytv__btn" href={lobby.game.tvHref} data-lobby-focus>
                    Bühne
                  </Link>
                  <button
                    type="button"
                    className="lobbytv__btn"
                    data-lobby-action="close"
                    data-lobby-focus
                    disabled={busy}
                    onClick={() => void control("close")}
                  >
                    Lobby schließen
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {lobby.kind !== "activity" && lobby.kind !== "spiel" ? (
            <div className="lobbytv__game">
              <h2 className="lobbytv__h2">{LOBBY_KIND_LABEL[lobby.kind]}</h2>
              <p className="lobbytv__gamenote">Verbunden, sobald jemand den Code eingibt.</p>
              <div className="lobbytv__controls">
                <div className="lobbytv__actions">
                  <button
                    type="button"
                    className="lobbytv__btn"
                    data-lobby-action="close"
                    data-lobby-focus
                    disabled={busy}
                    onClick={() => void control("close")}
                  >
                    Lobby schließen
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {error ? (
            <p className="lobbytv__error" role="alert">
              {error}
            </p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
