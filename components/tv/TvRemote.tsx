"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  TV_REMOTE_AREAS,
  TV_REMOTE_PAGES,
  applyRemoteCommand,
  areaLabel,
  isRemoteArea,
  normalizePairCode,
  type DpadDirection,
  type RemotePoll,
  type RemoteStateView,
  type TvRemoteCommand,
} from "@/lib/tv/remote";
import {
  classifySwipe,
  classifyTwoFinger,
  gestureCommand,
  isDuplicateGesture,
  type RemoteGesture,
} from "@/lib/tv/remoteGesture";
import { TV_AUTO_OPEN_KEY, readAutoOpen, writeAutoOpenValue } from "@/lib/tv/presence";
import { armAudio, playTone } from "@/lib/sound/tones";
import type { ZugView } from "@/lib/zug/view";
import TvMirror from "@/components/tv/TvMirror";

const POLL_MS = 400;
const ZUG_POLL_MS = 1500;

export interface TvRemoteInitial {
  name: string;
  isAdmin: boolean;
  poll: RemotePoll;
}

/** Leiser Klick am Handy und kurzes Vibrieren, wo das Gerät es kann. */
function feedback(): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(8);
    }
  } catch {
    // Kein Vibrationsmotor: egal.
  }
  playTone("sheetOpen", true, 0.5);
}

/** Pfeil als Strichbild: kommt ohne Sonderzeichen aus und bleibt überall gleich. */
function Arrow({ dir }: { dir: "up" | "down" | "left" | "right" }) {
  const rotate = dir === "right" ? 90 : dir === "down" ? 180 : dir === "left" ? 270 : 0;
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  );
}

type Flash = DpadDirection | "ok" | "back" | null;

/** Wo der TV gerade steht: Bereich, Pause, Aufgabe oder aus. */
function whereText(stage: string | undefined, focus: string): string {
  if (stage === "aus") return "TV aus";
  if (stage === "pause") return "Pause";
  if (stage === "aufgabe") return "Aufgabe";
  if (stage && isRemoteArea(stage)) return areaLabel(stage);
  return isRemoteArea(focus) ? areaLabel(focus) : focus;
}

function statusText(
  connection: "ok" | "lost",
  preview: RemotePoll["preview"],
  allowed: boolean,
  paired: boolean,
): string {
  if (connection === "lost") return "Keine Verbindung – neuer Versuch läuft";
  if (!allowed) return "Gäste gesperrt";
  if (!paired) return "Nicht gekoppelt";
  if (!preview) return "Warte auf den TV";
  if (!preview.online) return "TV antwortet nicht – neuer Versuch läuft";
  return "Verbunden";
}

/**
 * Die Fernbedienung am Handy: Vorschau dessen, was der TV meldet, großes
 * Steuerkreuz mit OK, Zurück und Home, Bereichstasten, Aufgaben, Pause,
 * Lautstärke und Bildschirm. Jeder Tipp antwortet sofort; der Server prüft
 * Rechte und Kopplung bei jedem Befehl neu.
 */
export default function TvRemote({ initial }: { initial: TvRemoteInitial }) {
  const [poll, setPoll] = useState<RemotePoll>(initial.poll);
  const [state, setState] = useState<RemoteStateView | null>(initial.poll.state);
  const [connection, setConnection] = useState<"ok" | "lost">("ok");
  const [commandError, setCommandError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [codeInput, setCodeInput] = useState("");
  const [pairBusy, setPairBusy] = useState(false);
  const [pairError, setPairError] = useState<string | null>(null);
  const [guestBusy, setGuestBusy] = useState(false);
  const [zug, setZug] = useState<ZugView | null>(null);
  const [zugConfirm, setZugConfirm] = useState<"start" | "restart" | null>(null);
  const [zugBusy, setZugBusy] = useState(false);
  const [zugError, setZugError] = useState<string | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);
  const [flash, setFlash] = useState<Flash>(null);
  const flashTimer = useRef<number | null>(null);
  const pending = useRef(0);
  const lastGesture = useRef<{ key: string; at: number } | null>(null);
  const track = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    start: { x: number; y: number } | null;
    primaryId: number | null;
    end: { x: number; y: number } | null;
    startedAt: number;
    maxPointers: number;
  }>({
    pointers: new Map(),
    start: null,
    primaryId: null,
    end: null,
    startedAt: 0,
    maxPointers: 0,
  });

  useEffect(() => {
    armAudio();
    try {
      setAutoOpen(readAutoOpen(window.localStorage.getItem(TV_AUTO_OPEN_KEY)));
    } catch {
      setAutoOpen(false);
    }
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      window.clearInterval(id);
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
    };
  }, []);

  const toggleAutoOpen = () => {
    setAutoOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(TV_AUTO_OPEN_KEY, writeAutoOpenValue(next));
      } catch {
        // Kein Speicher: gilt für diese Sitzung.
      }
      return next;
    });
  };

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/tv/remote", { cache: "no-store" });
      if (!res.ok) throw new Error("status");
      const data = (await res.json()) as RemotePoll;
      setPoll(data);
      setConnection("ok");
      if (pending.current === 0) setState(data.state);
    } catch {
      setConnection("lost");
    }
  }, []);

  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => void refresh(), POLL_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  // Wochenzug-Stand für das Handy: Ergebnis, Lauf und ob Neuziehen noch geht.
  useEffect(() => {
    if (!poll.allowed || !poll.paired) return;
    let alive = true;
    const loadZug = async () => {
      try {
        const res = await fetch("/api/tv/zug", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { view?: ZugView };
        if (alive && data.view) setZug(data.view);
      } catch {
        // Kein Netz: nächster Versuch.
      }
    };
    void loadZug();
    const id = window.setInterval(() => void loadZug(), ZUG_POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [poll.allowed, poll.paired]);

  const startZug = async () => {
    if (zugBusy || !zugConfirm) return;
    setZugBusy(true);
    setZugError(null);
    try {
      const res = await fetch("/api/tv/zug", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: true }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as
        | { view?: ZugView; error?: string }
        | null;
      if (!res.ok || !data?.view) {
        setZugError(data?.error ?? "Das hat nicht geklappt. Bitte noch einmal.");
        return;
      }
      setZug(data.view);
      setZugConfirm(null);
      void refresh();
    } catch {
      setZugError("Keine Verbindung. Neuer Versuch läuft automatisch.");
    } finally {
      setZugBusy(false);
    }
  };

  const send = useCallback(
    async (command: TvRemoteCommand) => {
      feedback();
      // Sofort am Handy: die Auswahl springt, bevor der Server antwortet.
      setState((prev) => (prev ? applyRemoteCommand(prev, command).state : prev));
      pending.current += 1;
      try {
        const res = await fetch("/api/tv/remote", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ command }),
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          state?: RemoteStateView;
          error?: string;
        } | null;
        if (!res.ok || !data?.state) {
          setCommandError(data?.error ?? "Das hat nicht geklappt. Bitte noch einmal.");
          return;
        }
        setCommandError(null);
        setConnection("ok");
        setState((prev) =>
          prev && prev.seq > (data.state as RemoteStateView).seq ? prev : data.state as RemoteStateView,
        );
      } catch {
        setConnection("lost");
        setCommandError("Keine Verbindung. Neuer Versuch läuft automatisch.");
      } finally {
        pending.current = Math.max(0, pending.current - 1);
      }
    },
    [],
  );

  const pair = async (event: React.FormEvent) => {
    event.preventDefault();
    const code = normalizePairCode(codeInput);
    if (code.length !== 6) {
      setPairError("Bitte alle sechs Ziffern eintippen.");
      return;
    }
    setPairBusy(true);
    setPairError(null);
    try {
      const res = await fetch("/api/tv/remote/pair", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setPairError(data?.error ?? "Der Code passt nicht. Bitte noch einmal.");
        return;
      }
      setCodeInput("");
      await refresh();
    } catch {
      setPairError("Keine Verbindung. Bitte gleich noch einmal.");
    } finally {
      setPairBusy(false);
    }
  };

  const toggleGuest = async () => {
    setGuestBusy(true);
    const allow = !poll.guestControl;
    try {
      const res = await fetch("/api/tv/remote/guest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ allow }),
        cache: "no-store",
      });
      if (res.ok) {
        setPoll((prev) => ({ ...prev, guestControl: allow }));
      }
    } catch {
      setCommandError("Keine Verbindung. Neuer Versuch läuft automatisch.");
    } finally {
      setGuestBusy(false);
    }
  };

  const showFlash = useCallback((next: Flash) => {
    setFlash(next);
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 180);
  }, []);

  const fireGesture = useCallback(
    (gesture: RemoteGesture) => {
      if (!poll.paired || !poll.allowed) return;
      const command = gestureCommand(gesture);
      const key = gesture.kind === "dpad" ? `dpad:${gesture.dir}` : gesture.kind;
      const at = Date.now();
      if (isDuplicateGesture(lastGesture.current, key, at)) return;
      lastGesture.current = { key, at };
      showFlash(gesture.kind === "dpad" ? gesture.dir : gesture.kind);
      void send(command);
    },
    [poll.paired, poll.allowed, send, showFlash],
  );

  const onTrackDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    const el = event.currentTarget;
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      // Manche Browser kennen kein Capture: Gesten laufen trotzdem.
    }
    const state = track.current;
    const point = { x: event.clientX, y: event.clientY };
    if (state.pointers.size === 0) {
      state.start = point;
      state.primaryId = event.pointerId;
      state.end = point;
      state.startedAt = performance.now();
      state.maxPointers = 1;
    } else {
      state.maxPointers = Math.max(state.maxPointers, state.pointers.size + 1);
    }
    state.pointers.set(event.pointerId, point);
  };

  const onTrackMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = track.current;
    if (!state.pointers.has(event.pointerId)) return;
    const point = { x: event.clientX, y: event.clientY };
    state.pointers.set(event.pointerId, point);
    if (event.pointerId === state.primaryId) state.end = point;
  };

  const onTrackUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = track.current;
    if (!state.pointers.has(event.pointerId)) return;
    const point = { x: event.clientX, y: event.clientY };
    if (event.pointerId === state.primaryId) state.end = point;
    state.pointers.delete(event.pointerId);
    if (state.pointers.size > 0) return;

    const start = state.start;
    const end = state.end ?? point;
    const duration = performance.now() - state.startedAt;
    const maxPointers = state.maxPointers;
    state.start = null;
    state.primaryId = null;
    state.end = null;
    state.maxPointers = 0;
    if (!start) return;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const gesture =
      maxPointers >= 2 ? classifyTwoFinger(dx, dy) : classifySwipe(dx, dy, duration);
    if (gesture) fireGesture(gesture);
  };

  const onTrackCancel = () => {
    track.current.pointers.clear();
    track.current.start = null;
    track.current.primaryId = null;
    track.current.end = null;
    track.current.maxPointers = 0;
  };

  const onTrackKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const dir = event.key.slice(5).toLowerCase() as DpadDirection;
      fireGesture({ kind: "dpad", dir });
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fireGesture({ kind: "ok" });
    } else if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      fireGesture({ kind: "back" });
    }
  };

  const preview = poll.preview;
  const status = statusText(connection, preview, poll.allowed, poll.paired);
  const online = connection === "ok" && Boolean(preview?.online);
  const focus = state?.focus ?? "heute";
  const previewArea = preview?.stage && isRemoteArea(preview.stage) ? preview.stage : null;
  const activeArea = previewArea ?? focus;
  const where = whereText(preview?.stage, focus);
  const paused = state?.paused ?? preview?.paused ?? false;
  const screenOn = state?.screenOn ?? preview?.screenOn ?? true;
  const volume = state?.volume ?? preview?.volume ?? 6;
  const controllerName =
    poll.controllerName && now > 0 ? poll.controllerName : null;
  const clock = new Date(now).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });

  return (
    <main className="tvr">
      <header className="tvr__head">
        <Link href="/" className="tvr__back">
          Start
        </Link>
        <h1 className="tvr__title">TV</h1>
        <p
          className={online ? "tvr__status is-on" : "tvr__status"}
          role="status"
          aria-live="polite"
        >
          <span className="tvr__dot" aria-hidden />
          {status}
        </p>
      </header>

      {!poll.allowed ? (
        <section className="tvr__card" aria-labelledby="tvr-locked">
          <h2 className="tvr__cardtitle" id="tvr-locked">
            Gäste gesperrt
          </h2>
          <p className="tvr__text">
            Gäste dürfen den TV gerade nicht steuern. Ein Bewohner kann die Steuerung für Gäste
            in dieser Fernbedienung erlauben.
          </p>
          {connection === "lost" ? (
            <p className="tvr__warn" role="alert">
              Keine Verbindung. Neuer Versuch läuft automatisch.
            </p>
          ) : null}
        </section>
      ) : !poll.paired ? (
        <section className="tvr__card" aria-labelledby="tvr-pairtitle">
          <h2 className="tvr__cardtitle" id="tvr-pairtitle">
            Mit dem TV koppeln
          </h2>
          <p className="tvr__text">
            Der TV zeigt einen sechsstelligen Code. Tippe ihn hier ein. Danach bleibt dieses Handy
            gekoppelt und du brauchst keinen Code mehr.
          </p>
          <form className="tvr__pairform" onSubmit={(event) => void pair(event)}>
            <label className="tvr__label" htmlFor="tvr-code">
              Code am TV
            </label>
            <input
              id="tvr-code"
              className="tvr__input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              value={codeInput}
              onChange={(event) => setCodeInput(normalizePairCode(event.target.value))}
              aria-describedby={pairError ? "tvr-pairerror" : undefined}
            />
            <button type="submit" className="tvr__pairbtn" disabled={pairBusy}>
              {pairBusy ? "Koppelt …" : "Koppeln"}
            </button>
          </form>
          {pairError ? (
            <p className="tvr__warn" id="tvr-pairerror" role="alert">
              {pairError}
            </p>
          ) : null}
          {connection === "lost" ? (
            <p className="tvr__warn" role="alert">
              Keine Verbindung. Neuer Versuch läuft automatisch.
            </p>
          ) : null}
        </section>
      ) : (
        <>
          <section className="tvr__preview" aria-label="Was der TV zeigt">
            <p className="tvr__kicker">Am TV</p>
            {preview ? (
              <>
                <p className="tvr__ptitle">{screenOn ? preview.title || "Ohne Titel" : "TV ist aus"}</p>
                <p className="tvr__phint">
                  {screenOn
                    ? preview.hint
                    : "Tippe unten auf „TV an“, um den Bildschirm zu wecken."}
                </p>
              </>
            ) : (
              <p className="tvr__phint">Der TV hat sich noch nicht gemeldet.</p>
            )}
            {!online ? (
              <p className="tvr__warn" role="alert">
                Keine Verbindung zum TV. Neuer Versuch läuft automatisch.
              </p>
            ) : null}
            {controllerName ? (
              <p className="tvr__pcontroller">Gerade steuert: {controllerName}</p>
            ) : null}
          </section>

          <TvMirror
            send={(command) => void send(command)}
            clock={clock}
            enabled={poll.allowed && poll.paired}
          />

          <section className="tvr__trackbed" aria-label="Touch-Fläche">
            <div className="tvr__trackhead">
              <h2 className="tvr__kicker">Fläche</h2>
              <p className="tvr__where" aria-live="polite">
                Am TV: {where}
              </p>
            </div>
            <div
              className={flash ? `tvr__track is-${flash}` : "tvr__track"}
              role="application"
              tabIndex={0}
              aria-label="Touch-Fläche: wischen für Pfeile, tippen für OK, zwei Finger nach unten für Zurück"
              onPointerDown={onTrackDown}
              onPointerMove={onTrackMove}
              onPointerUp={onTrackUp}
              onPointerCancel={onTrackCancel}
              onLostPointerCapture={onTrackCancel}
              onContextMenu={(event) => event.preventDefault()}
              onKeyDown={onTrackKey}
            >
              <span className="tvr__trackring" aria-hidden />
              <Arrow dir="up" />
              <span className="tvr__trackmid" aria-hidden />
              <span className={flash ? `tvr__flash is-${flash}` : "tvr__flash"} aria-hidden>
                {flash === "ok" ? (
                  "OK"
                ) : flash === "back" ? (
                  "Zurück"
                ) : flash ? (
                  <Arrow dir={flash} />
                ) : null}
              </span>
            </div>
          </section>

          <section className="tvr__pad" aria-label="Steuerkreuz">
            <div className="tvr__padgrid">
              <button
                type="button"
                className="tvr__key tvr__key--up"
                aria-label="Nach oben"
                onClick={() => void send({ kind: "dpad", dir: "up" })}
              >
                <Arrow dir="up" />
              </button>
              <button
                type="button"
                className="tvr__key tvr__key--left"
                aria-label="Nach links"
                onClick={() => void send({ kind: "dpad", dir: "left" })}
              >
                <Arrow dir="left" />
              </button>
              <button
                type="button"
                className="tvr__key tvr__key--ok"
                aria-label="OK"
                onClick={() => void send({ kind: "ok" })}
              >
                OK
              </button>
              <button
                type="button"
                className="tvr__key tvr__key--right"
                aria-label="Nach rechts"
                onClick={() => void send({ kind: "dpad", dir: "right" })}
              >
                <Arrow dir="right" />
              </button>
              <button
                type="button"
                className="tvr__key tvr__key--down"
                aria-label="Nach unten"
                onClick={() => void send({ kind: "dpad", dir: "down" })}
              >
                <Arrow dir="down" />
              </button>
            </div>
            <div className="tvr__navrow">
              <button
                type="button"
                className="tvr__wide"
                onClick={() => void send({ kind: "back" })}
              >
                Zurück
              </button>
              <button
                type="button"
                className="tvr__wide"
                onClick={() => void send({ kind: "home" })}
              >
                Home
              </button>
            </div>
          </section>

          <section className="tvr__areas" aria-label="Bereiche am TV öffnen">
            <h2 className="tvr__kicker">Bereiche</h2>
            <div className="tvr__grid">
              {TV_REMOTE_AREAS.map((area) => {
                const active = activeArea === area.id;
                return (
                  <button
                    key={area.id}
                    type="button"
                    className={active ? "tvr__area is-active" : "tvr__area"}
                    aria-pressed={active}
                    data-active={active ? "true" : undefined}
                    onClick={() => void send({ kind: "area", area: area.id })}
                  >
                    {area.label}
                  </button>
                );
              })}
            </div>
            <h2 className="tvr__kicker tvr__kicker--sub">TV-Ansichten</h2>
            <div className="tvr__grid tvr__grid--pages">
              {TV_REMOTE_PAGES.map((page) => {
                const active = preview?.stage === page.stage;
                return (
                  <button
                    key={page.id}
                    type="button"
                    className={active ? "tvr__area is-active" : "tvr__area"}
                    aria-pressed={active}
                    onClick={() => void send({ kind: "page", page: page.id })}
                  >
                    {page.label}
                  </button>
                );
              })}
            </div>
          </section>

          {focus === "zug" || preview?.stage === "zug" ? (
            <section className="tvr__zug" aria-label="Wochenzug">
              <h2 className="tvr__kicker">Wochenzug</h2>
              {zug ? (
                <>
                  <p className="tvr__zugtext">
                    {zug.drawId
                      ? `KW ${zug.weekNumber} · Lauf ${zug.run} · ${zug.people
                          .map((person) => `${person.name} ${person.points}`)
                          .join(" · ")} Punkte`
                      : `KW ${zug.weekNumber} · noch nicht gezogen`}
                  </p>
                  {initial.isAdmin ? (
                    zugConfirm ? (
                      <div className="tvr__zugconfirm" role="alertdialog" aria-label="Zug bestätigen">
                        <p className="tvr__zugtext tvr__zugtext--strong">
                          {zugConfirm === "restart"
                            ? "Neu ziehen? Das alte Ergebnis bleibt gespeichert, gilt aber nicht mehr. Neu ziehen geht nur einmal pro Woche."
                            : "Jetzt ziehen? Die Wochenaufgaben werden fair verteilt, gespeichert und am TV gezogen."}
                        </p>
                        <button
                          type="button"
                          className="tvr__wide tvr__wide--main"
                          disabled={zugBusy}
                          onClick={() => void startZug()}
                        >
                          {zugBusy ? "Zieht …" : zugConfirm === "restart" ? "Ja, neu ziehen" : "Ja, jetzt ziehen"}
                        </button>
                        <button
                          type="button"
                          className="tvr__wide"
                          disabled={zugBusy}
                          onClick={() => setZugConfirm(null)}
                        >
                          Abbrechen
                        </button>
                      </div>
                    ) : !zug.drawId ? (
                      <button
                        type="button"
                        className="tvr__wide tvr__wide--main"
                        onClick={() => setZugConfirm("start")}
                      >
                        Wochenzug starten
                      </button>
                    ) : zug.canRestart ? (
                      <button
                        type="button"
                        className="tvr__wide"
                        onClick={() => setZugConfirm("restart")}
                      >
                        Einmal neu ziehen
                      </button>
                    ) : (
                      <p className="tvr__zugtext">
                        Neu ziehen ist diese Woche schon verbraucht.
                      </p>
                    )
                  ) : (
                    <p className="tvr__zugtext">Nur Bewohner können den Zug starten.</p>
                  )}
                  {zugError ? (
                    <p className="tvr__warn" role="alert">
                      {zugError}
                    </p>
                  ) : null}
                </>
              ) : (
                <p className="tvr__zugtext">Lädt …</p>
              )}
            </section>
          ) : null}

          {poll.tasks.length > 0 ? (
            <section className="tvr__tasks" aria-label="Aufgabe groß am TV öffnen">
              <h2 className="tvr__kicker">Aufgabe groß öffnen</h2>
              <ul className="tvr__tasklist">
                {poll.tasks.map((task) => (
                  <li key={task.id}>
                    <button
                      type="button"
                      className="tvr__task"
                      onClick={() =>
                        void send({
                          kind: "task",
                          taskId: task.id,
                          title: task.title,
                          meta: task.meta,
                        })
                      }
                    >
                      <span className="tvr__tasktitle">{task.title}</span>
                      <span className="tvr__taskmeta">{task.meta}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="tvr__transport" aria-label="Wiedergabe, Ton und Bildschirm">
            <button
              type="button"
              className="tvr__wide tvr__wide--main"
              aria-pressed={paused}
              onClick={() => void send({ kind: "pause" })}
            >
              {paused ? "Weiter" : "Pause"}
            </button>
            <div className="tvr__volrow">
              <button
                type="button"
                className="tvr__wide"
                aria-label="Leiser"
                onClick={() => void send({ kind: "volume", delta: -1 })}
              >
                Leiser
              </button>
              <p className="tvr__vol" aria-live="polite" aria-label={`Lautstärke ${volume} von 10`}>
                {volume}
              </p>
              <button
                type="button"
                className="tvr__wide"
                aria-label="Lauter"
                onClick={() => void send({ kind: "volume", delta: 1 })}
              >
                Lauter
              </button>
            </div>
            <button
              type="button"
              className="tvr__wide"
              aria-pressed={!screenOn}
              onClick={() => void send({ kind: "power" })}
            >
              {screenOn ? "Bildschirm aus" : "TV an"}
            </button>
          </section>

          {commandError ? (
            <p className="tvr__warn tvr__warn--foot" role="alert">
              {commandError}
            </p>
          ) : null}

          <section className="tvr__prefs" aria-label="Fernbedienung">
            <button
              type="button"
              role="switch"
              aria-checked={autoOpen}
              className={autoOpen ? "tvr__switch is-on" : "tvr__switch"}
              onClick={toggleAutoOpen}
            >
              <span className="tvr__switchlabel">Öffnen, wenn der TV läuft</span>
              <span className="tvr__switchstate">{autoOpen ? "An" : "Aus"}</span>
            </button>
          </section>

          {initial.isAdmin ? (
            <section className="tvr__admin" aria-label="Gaststeuerung">
              <button
                type="button"
                role="switch"
                aria-checked={poll.guestControl}
                className={poll.guestControl ? "tvr__switch is-on" : "tvr__switch"}
                disabled={guestBusy}
                onClick={() => void toggleGuest()}
              >
                <span className="tvr__switchlabel">Gäste dürfen steuern</span>
                <span className="tvr__switchstate">{poll.guestControl ? "An" : "Aus"}</span>
              </button>
              <p className="tvr__texthint">
                Als Bewohner entscheidest du, ob Familie, Freunde und Gäste den TV steuern dürfen.
              </p>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
