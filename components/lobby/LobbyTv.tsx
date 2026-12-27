"use client";

/**
 * Die TV-Lobby: ein klarer Weg „Lobby öffnen“ für Activity, Spiel, Bühne,
 * Fernbedienung, Erinnerung und Zug. Ist die Lobby offen, steht der Code groß
 * mit QR-Code da, daneben alle verbundenen Geräte mit Name und Team. Der TV
 * leitet die Runde: Runden, Zugzeit, Start, Ende, Trennen, „Lobby schließen“.
 * Sobald die Partie läuft, zeigt der TV die Bühne (ActivityTv).
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import ActivityTv from "@/components/activity/ActivityTv";
import {
  LOBBY_KINDS,
  LOBBY_KIND_LABEL,
  type LobbyKind,
  type LobbyView,
} from "@/lib/lobby/kinds";
import { APP_VERSION_LABEL } from "@/lib/version";
import "./lobby-tv.css";

const POLL_MS = 1000;

interface StateResponse {
  lobby?: LobbyView | null;
  version?: string;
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
  const autoDone = useRef(false);
  const openingRef = useRef(false);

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
    async (action: string, extra: Record<string, unknown> = {}) => {
      if (!lobby || busy) return;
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
        } else if (data.lobby !== undefined) {
          setLobby(data.lobby);
        } else {
          await load();
        }
      } catch {
        setError("Keine Verbindung.");
      } finally {
        setBusy(false);
      }
    },
    [busy, load, lobby],
  );

  if (!lobby) {
    return (
      <main className="lobbytv lobbytv--choose" data-lobby-chooser data-app-version={version}>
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
            {LOBBY_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                className="lobbytv__kind"
                data-lobby-open={kind}
                disabled={busy}
                onClick={() => void open(kind)}
              >
                {LOBBY_KIND_LABEL[kind]}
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

  const activity = lobby.activity;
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
        data-lobby-kind={lobby.kind}
      >
        <ActivityTv code={lobby.code} initial={activity} />
        <div className="lobbytv__stagebar" role="group" aria-label="Lobby leiten">
          {phase === "ergebnis" ? (
            <button
              type="button"
              className="lobbytv__btn lobbytv__btn--primary"
              data-lobby-action="newRound"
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
        </section>

        <section className="lobbytv__side" aria-label="Verbunden">
          <div className="lobbytv__sidehead">
            <h2 className="lobbytv__h2">Verbunden</h2>
            <span className="lobbytv__count" data-lobby-count>
              {lobby.devices.length}
            </span>
          </div>
          {lobby.devices.length === 0 ? (
            <p className="lobbytv__empty" data-lobby-empty>
              Noch niemand
            </p>
          ) : (
            <ul className="lobbytv__devices" data-lobby-devices>
              {lobby.devices.map((device) => (
                <li
                  key={device.id}
                  className="lobbytv__device"
                  data-lobby-device={device.id}
                  data-lobby-team={device.teamName ?? undefined}
                >
                  <span className="lobbytv__dot" data-online={device.online ? "true" : "false"} aria-hidden="true" />
                  <span className="lobbytv__devname">{device.name}</span>
                  <span className="lobbytv__devmeta">
                    {device.teamName ?? device.roleLabel}
                  </span>
                  <button
                    type="button"
                    className="lobbytv__kick"
                    data-lobby-kick={device.id}
                    disabled={busy}
                    aria-label={`${device.name} trennen`}
                    onClick={() => void control("kick", { device: device.id })}
                  >
                    Trennen
                  </button>
                </li>
              ))}
            </ul>
          )}

          {lobby.kind === "activity" && activity ? (
            <div className="lobbytv__controls" role="group" aria-label="Partie leiten">
              {activity.phase === "lobby" ? (
                <>
                  <div className="lobbytv__setting">
                    <span className="lobbytv__label">Runden</span>
                    <div className="lobbytv__choices">
                      {lobby.rounds.map((rounds) => (
                        <button
                          key={rounds}
                          type="button"
                          className="lobbytv__choice"
                          data-lobby-rounds={rounds}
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
                          aria-pressed={Math.round(activity.turnMs / 1000) === seconds}
                          disabled={busy}
                          onClick={() => void control("turnMs", { turnMs: seconds })}
                        >
                          {seconds} s
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="lobbytv__status" data-lobby-countdown>
                    {countdown !== null ? `Start in ${countdown} s` : "Warte auf Teams"}
                  </p>
                  <div className="lobbytv__actions">
                    <button
                      type="button"
                      className="lobbytv__btn lobbytv__btn--primary"
                      data-lobby-action="start"
                      disabled={busy || !activity.canStart}
                      onClick={() => void control("start")}
                    >
                      Start
                    </button>
                    <button
                      type="button"
                      className="lobbytv__btn"
                      data-lobby-action="close"
                      disabled={busy}
                      onClick={() => void control("close")}
                    >
                      Lobby schließen
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          ) : null}

          {lobby.kind === "spiel" && lobby.game ? (
            <div className="lobbytv__controls">
              <div className="lobbytv__actions">
                <button
                  type="button"
                  className="lobbytv__btn lobbytv__btn--primary"
                  data-lobby-action="start"
                  disabled={busy}
                  onClick={() => void control("start")}
                >
                  Start
                </button>
                <Link className="lobbytv__btn" href={lobby.game.tvHref}>
                  Bühne
                </Link>
                <button
                  type="button"
                  className="lobbytv__btn"
                  data-lobby-action="close"
                  disabled={busy}
                  onClick={() => void control("close")}
                >
                  Lobby schließen
                </button>
              </div>
            </div>
          ) : null}

          {lobby.kind !== "activity" && lobby.kind !== "spiel" ? (
            <div className="lobbytv__controls">
              <div className="lobbytv__actions">
                <button
                  type="button"
                  className="lobbytv__btn"
                  data-lobby-action="close"
                  disabled={busy}
                  onClick={() => void control("close")}
                >
                  Lobby schließen
                </button>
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
