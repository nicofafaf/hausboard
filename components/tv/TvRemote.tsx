"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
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
import {
  PAIR_ERROR_TEXT,
  PAIR_STEPS,
  pairErrorForResponse,
  type PairErrorKey,
} from "@/lib/tv/pairing";
import { armAudio, playTone } from "@/lib/sound/tones";
import type { ZugView } from "@/lib/zug/view";
import TvMirror from "@/components/tv/TvMirror";
import { BrandLockup } from "@/components/brand";
import { Icon } from "@/components/ui/hb";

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

/** Bildschirm-Symbol für die linke Spalte der TV-Fassung. */
function ScreenIcon() {
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="7" y="12" width="50" height="33" rx="5" />
      <path d="M22 54h20M32 45v9" />
    </svg>
  );
}

/** Nächstes fokussierbares Ziel in Pfeilrichtung (TV-Fernbedienung). */
function spatialNext(items: HTMLElement[], current: HTMLElement, key: string): HTMLElement | null {
  const from = current.getBoundingClientRect();
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;
  const dir =
    key === "ArrowUp" ? { x: 0, y: -1 } : key === "ArrowDown" ? { x: 0, y: 1 } : key === "ArrowLeft" ? { x: -1, y: 0 } : { x: 1, y: 0 };
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const item of items) {
    if (item === current) continue;
    const r = item.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const ix = r.left + r.width / 2;
    const iy = r.top + r.height / 2;
    const dx = ix - cx;
    const dy = iy - cy;
    const primary = dx * dir.x + dy * dir.y;
    if (primary <= 8) continue;
    const cross = Math.abs(dx * dir.y - dy * dir.x);
    const score = primary + cross * 1.8;
    if (score < bestScore) {
      bestScore = score;
      best = item;
    }
  }
  return best;
}

/**
 * Die Fernbedienung am Handy: Vorschau dessen, was der TV meldet, großes
 * Steuerkreuz mit OK, Zurück und Home, Bereichstasten, Aufgaben, Pause,
 * Lautstärke und Bildschirm. Jeder Tipp antwortet sofort; der Server prüft
 * Rechte und Kopplung bei jedem Befehl neu.
 */
export default function TvRemote({ initial }: { initial: TvRemoteInitial }) {
  const router = useRouter();
  const [isTv, setIsTv] = useState(false);
  const [poll, setPoll] = useState<RemotePoll>(initial.poll);
  const [state, setState] = useState<RemoteStateView | null>(initial.poll.state);
  const [connection, setConnection] = useState<"ok" | "lost">("ok");
  const [commandError, setCommandError] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());
  const [codeInput, setCodeInput] = useState("      ");
  const [activeDigit, setActiveDigit] = useState(0);
  const digitRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [pairBusy, setPairBusy] = useState(false);
  const [pairError, setPairError] = useState<string | null>(null);
  const [pairPhase, setPairPhase] = useState<"code" | "confirm" | "done">("code");
  const [pairOpened, setPairOpened] = useState(false);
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

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1200px)");
    const apply = () => setIsTv(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // TV-Fernbedienung: Pfeiltasten wandern räumlich durch alle Ziele,
  // Escape/Backspace führt eine Ebene hoch (zurück zum Start).
  useEffect(() => {
    if (!isTv) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (event.key === "Escape" || (event.key === "Backspace" && !(target instanceof HTMLInputElement))) {
        event.preventDefault();
        router.push("/");
        return;
      }
      if (target?.closest('[role="application"]')) return;
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (target instanceof HTMLInputElement && (event.key === "ArrowLeft" || event.key === "ArrowRight")) return;
      const root = document.querySelector("main.tvr");
      if (!root) return;
      const items = Array.from(
        root.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])'),
      ).filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
      if (items.length === 0) return;
      event.preventDefault();
      const current = target && items.includes(target) ? target : null;
      if (!current) {
        items[0].focus();
        return;
      }
      spatialNext(items, current, event.key)?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isTv, router]);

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

  const codeChars = (raw: string) =>
    Array.from({ length: 6 }, (_, i) => (raw[i] && raw[i] !== " " ? raw[i] : " "));
  const writeCode = (chars: string[]) => setCodeInput(chars.join(""));
  const onDigitChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, "");
    const chars = codeChars(codeInput);
    if (!digits) {
      chars[index] = " ";
      writeCode(chars);
      return;
    }
    for (let k = 0; k < digits.length && index + k < 6; k += 1) chars[index + k] = digits[k];
    writeCode(chars);
    const next = Math.min(5, index + digits.length);
    setActiveDigit(next);
    if (index < 5 || digits.length > 1) digitRefs.current[next]?.focus();
  };
  const onDigitKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace") {
      event.preventDefault();
      const chars = codeChars(codeInput);
      if (chars[index].trim()) {
        chars[index] = " ";
        writeCode(chars);
      } else if (index > 0) {
        chars[index - 1] = " ";
        writeCode(chars);
        setActiveDigit(index - 1);
        digitRefs.current[index - 1]?.focus();
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      event.stopPropagation();
      const next = Math.max(0, index - 1);
      setActiveDigit(next);
      digitRefs.current[next]?.focus();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      const next = Math.min(5, index + 1);
      setActiveDigit(next);
      digitRefs.current[next]?.focus();
    }
  };
  const onCodePaste = (event: React.ClipboardEvent<HTMLFormElement>) => {
    const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!digits) return;
    event.preventDefault();
    const chars = codeChars("");
    digits.split("").forEach((digit, i) => {
      chars[i] = digit;
    });
    writeCode(chars);
    const next = Math.min(5, digits.length - 1);
    setActiveDigit(next);
    digitRefs.current[next]?.focus();
  };

  const pair = async (event: React.FormEvent) => {
    event.preventDefault();
    const code = normalizePairCode(codeInput);
    if (code.length !== 6) {
      setPairError(PAIR_ERROR_TEXT.empty);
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
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        reason?: string;
      } | null;
      if (!res.ok) {
        const key: PairErrorKey = pairErrorForResponse(res.status, data?.reason);
        setPairError(PAIR_ERROR_TEXT[key]);
        setCodeInput("      ");
        setActiveDigit(0);
        return;
      }
      setCodeInput("      ");
      setActiveDigit(0);
      // Erst der dritte Schritt „Fertig“; die Fernbedienung öffnet sich danach.
      setPairPhase("done");
    } catch {
      setPairError(PAIR_ERROR_TEXT.offline);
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

  // Schritt 3 „Fertig“ bleibt stehen, bis der Mensch „Fernbedienung öffnen“
  // tippt – auch wenn die Kopplung im Hintergrund schon erkannt ist.
  const showRemote = poll.paired && !(pairPhase === "done" && !pairOpened);
  const viewState = !poll.allowed ? "locked" : !showRemote ? "pair" : "paired";
  const codeValues = codeChars(codeInput);

  return (
    <main className={`tvr tvr--${viewState}${isTv ? " is-tv" : ""}`}>
      <header className="tvr__head">
        <Link href="/" className="tvr__back hb-btn hb-btn--secondary">
          Start
        </Link>
        <div className="tvr__headmid">
          <span className="tvr__brand"><BrandLockup markSize={22} /></span>
          <span className="tvr__title">TV steuern</span>
        </div>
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
        <div className="tvr__pairstage">
          <section className="tvr__intro" aria-labelledby="tvr-introtitle">
            <span className="tvr__screenicon" aria-hidden>
              <ScreenIcon />
            </span>
            <p className="tvr__eyebrow">TV-Fernbedienung</p>
            <h1 className="tvr__headline" id="tvr-introtitle">
              TV steuern
            </h1>
            <p className="tvr__lead">
              Steuere den Fernseher mit diesem Gerät, sobald ein Bewohner die Steuerung freigibt.
            </p>
          </section>
          <section className="tvr__paircard hb-card" aria-labelledby="tvr-locked">
            <div className="tvr__pairstatus">
              <span className="tvr__statuslabel">Status</span>
              <span className="tvr__statechip hb-chip hb-chip--active">Gäste gesperrt</span>
            </div>
            <h2 className="tvr__cardtitle" id="tvr-locked">
              Gäste gesperrt
            </h2>
            <p className="tvr__text">
              Gäste dürfen den TV gerade nicht steuern. Ein Bewohner kann die Steuerung für Gäste in
              dieser Fernbedienung erlauben.
            </p>
            {connection === "lost" ? (
              <p className="tvr__warn" role="alert">
                Keine Verbindung. Neuer Versuch läuft automatisch.
              </p>
            ) : null}
          </section>
        </div>
      ) : !showRemote ? (
        <div className="tvr__pairstage" data-pair-phase={pairPhase}>
          <section className="tvr__intro" aria-labelledby="tvr-introtitle">
            <span className="tvr__screenicon" aria-hidden>
              <ScreenIcon />
            </span>
            <p className="tvr__eyebrow">TV-Fernbedienung</p>
            <h1 className="tvr__headline" id="tvr-introtitle">
              Handy mit TV verbinden
            </h1>
          </section>

          <ol className="tvr__stepper" aria-label="Kopplung in drei Schritten">
            {PAIR_STEPS.map((entry) => {
              const current =
                (pairPhase === "code" && entry.number === 1) ||
                (pairPhase === "confirm" && entry.number === 2) ||
                (pairPhase === "done" && entry.number === 3);
              const done =
                (pairPhase === "confirm" && entry.number === 1) ||
                (pairPhase === "done" && entry.number < 3);
              return (
                <li
                  key={entry.id}
                  className={
                    current ? "tvr__step is-active" : done ? "tvr__step is-done" : "tvr__step"
                  }
                  aria-current={current ? "step" : undefined}
                >
                  <span className="tvr__stepnum" aria-hidden="true">{entry.number}</span>
                  <span>{entry.label}</span>
                </li>
              );
            })}
          </ol>

          {pairPhase === "code" ? (
            <section className="tvr__paircard hb-card" aria-labelledby="tvr-steptitle">
              <p className="tvr__steplabel">Schritt 1 von 3</p>
              <h2 className="tvr__cardtitle" id="tvr-steptitle">
                Code am Fernseher zeigen
              </h2>
              <div className="tvr__tvdemo" aria-hidden="true">
                <ScreenIcon />
                <span className="tvr__tvcode">— — — — — —</span>
              </div>
              <p className="tvr__text">
                Schalte den Fernseher ein. Dort steht unter „TV · Koppeln“ ein sechsstelliger Code.
                Er gilt fünf Minuten und nur einmal.
              </p>
              <button
                type="button"
                className="hb-btn hb-btn--primary tvr__pairbtn"
                onClick={() => {
                  setPairError(null);
                  setPairPhase("confirm");
                }}
              >
                Ich sehe den Code
              </button>
              <p className="tvr__pairhint">Der Code steht am Fernseher.</p>
            </section>
          ) : pairPhase === "confirm" ? (
            <section className="tvr__paircard hb-card" aria-labelledby="tvr-pairtitle">
              <p className="tvr__steplabel">Schritt 2 von 3</p>
              <h2 className="tvr__cardtitle" id="tvr-pairtitle">
                Am Handy bestätigen
              </h2>
              <form className="tvr__pairform" onSubmit={(event) => void pair(event)} onPaste={onCodePaste}>
                <fieldset className="tvr__codefield">
                  <legend className="tvr__label">Code am Fernseher</legend>
                  <div className="tvr__digits" role="group" aria-label="Sechsstelliger Code">
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <input
                        key={index}
                        ref={(el) => {
                          digitRefs.current[index] = el;
                        }}
                        id={index === 0 ? "tvr-code" : undefined}
                        className={index === activeDigit ? "tvr__digit is-active" : "tvr__digit"}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete={index === 0 ? "one-time-code" : "off"}
                        maxLength={1}
                        aria-label={`Ziffer ${index + 1}`}
                        aria-describedby={pairError ? "tvr-pairerror" : undefined}
                        value={codeValues[index].trim()}
                        onChange={(event) => {
                          setPairError(null);
                          onDigitChange(index, event.target.value);
                        }}
                        onFocus={(event) => {
                          setActiveDigit(index);
                          event.currentTarget.select();
                        }}
                        onKeyDown={(event) => onDigitKeyDown(index, event)}
                      />
                    ))}
                  </div>
                </fieldset>
                <button type="submit" className="hb-btn hb-btn--primary tvr__pairbtn" disabled={pairBusy}>
                  {pairBusy ? "Einen Moment …" : "Koppeln"}
                </button>
              </form>
              <div className="tvr__steprow">
                <button
                  type="button"
                  className="hb-btn hb-btn--secondary tvr__stepback"
                  onClick={() => {
                    setPairError(null);
                    setCodeInput("      ");
                    setActiveDigit(0);
                    setPairPhase("code");
                  }}
                >
                  Zurück
                </button>
              </div>
              <p className="tvr__pairhint">Der Code steht am Fernseher.</p>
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
            <section className="tvr__paircard hb-card tvr__pairdone" aria-labelledby="tvr-donetitle">
              <p className="tvr__steplabel">Schritt 3 von 3</p>
              <div className="tvr__donecheck" aria-hidden="true">
                <Icon name="check" size={44} variant="filled" />
              </div>
              <h2 className="tvr__cardtitle" id="tvr-donetitle">
                Fertig
              </h2>
              <p className="tvr__text">
                Das Handy ist mit dem Fernseher verbunden. Du kannst ihn jetzt steuern.
              </p>
              <button
                type="button"
                className="hb-btn hb-btn--primary tvr__pairbtn"
                onClick={() => {
                  setPairOpened(true);
                  void refresh();
                }}
              >
                Fernbedienung öffnen
              </button>
            </section>
          )}
        </div>
      ) : (
        <>
          <div className="tvr__tvtop">
            <TvMirror
              send={(command) => void send(command)}
              clock={clock}
              enabled={poll.allowed && poll.paired}
              focusable={!isTv}
              showHint={!isTv}
            />
          </div>

          {controllerName ? (
            <p className="tvr__pcontroller">Gerade steuert: {controllerName}</p>
          ) : null}

          <div className="tvr__dock hb-card">
            <div className="tvr__dockmain">
              <div className="tvr__sides tvr__sides--left">
                <button
                  type="button"
                  className="hb-btn hb-btn--secondary tvr__side"
                  onClick={() => void send({ kind: "back" })}
                >
                  Zurück
                </button>
                <button
                  type="button"
                  className="hb-btn hb-btn--secondary tvr__side"
                  onClick={() => void send({ kind: "home" })}
                >
                  Home
                </button>
              </div>

              <section className="tvr__pad" aria-label="Steuerkreuz">
                <div className="tvr__padgrid">
                  <button
                    type="button"
                    className="hb-btn hb-btn--secondary tvr__key tvr__key--up"
                    aria-label="Nach oben"
                    onClick={() => void send({ kind: "dpad", dir: "up" })}
                  >
                    <Arrow dir="up" />
                  </button>
                  <button
                    type="button"
                    className="hb-btn hb-btn--secondary tvr__key tvr__key--left"
                    aria-label="Nach links"
                    onClick={() => void send({ kind: "dpad", dir: "left" })}
                  >
                    <Arrow dir="left" />
                  </button>
                  <button
                    type="button"
                    className="hb-btn tvr__key tvr__key--ok"
                    aria-label="OK"
                    onClick={() => void send({ kind: "ok" })}
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    className="hb-btn hb-btn--secondary tvr__key tvr__key--right"
                    aria-label="Nach rechts"
                    onClick={() => void send({ kind: "dpad", dir: "right" })}
                  >
                    <Arrow dir="right" />
                  </button>
                  <button
                    type="button"
                    className="hb-btn hb-btn--secondary tvr__key tvr__key--down"
                    aria-label="Nach unten"
                    onClick={() => void send({ kind: "dpad", dir: "down" })}
                  >
                    <Arrow dir="down" />
                  </button>
                </div>
              </section>

              <div className="tvr__sides tvr__sides--right">
                <button
                  type="button"
                  className="hb-btn hb-btn--secondary tvr__side"
                  aria-pressed={paused}
                  onClick={() => void send({ kind: "pause" })}
                >
                  {paused ? "Weiter" : "Pause"}
                </button>
                <button
                  type="button"
                  className="hb-btn hb-btn--secondary tvr__side"
                  aria-pressed={!screenOn}
                  onClick={() => void send({ kind: "power" })}
                >
                  <span className="tvr__long">{screenOn ? "Bildschirm aus" : "TV an"}</span>
                  <span className="tvr__short">{screenOn ? "Bild aus" : "TV an"}</span>
                </button>
              </div>
            </div>

            <section className="tvr__areas" aria-label="Bereiche am TV öffnen">
              <div className="tvr__arearow">
                {TV_REMOTE_AREAS.map((area) => {
                  const active = activeArea === area.id;
                  return (
                    <button
                      key={area.id}
                      type="button"
                      className={active ? "hb-chip hb-chip--active tvr__area is-active" : "hb-chip tvr__area"}
                      aria-pressed={active}
                      data-active={active ? "true" : undefined}
                      onClick={() => void send({ kind: "area", area: area.id })}
                    >
                      {area.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <details className="tvr__more">
              <summary className="tvr__moresum">Mehr</summary>
              <div className="tvr__morebody">
                <section className="tvr__pages" aria-label="Weitere TV-Ansichten">
                  <h2 className="tvr__kicker">Weitere Ansichten</h2>
                  <div className="tvr__grid tvr__grid--pages">
                    {TV_REMOTE_PAGES.map((page) => {
                      const active = preview?.stage === page.stage;
                      return (
                        <button
                          key={page.id}
                          type="button"
                          className={active ? "hb-chip hb-chip--active tvr__area is-active" : "hb-chip tvr__area"}
                          aria-pressed={active}
                          onClick={() => void send({ kind: "page", page: page.id })}
                        >
                          {page.label}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="tvr__transport" aria-label="Ton">
                  <h2 className="tvr__kicker">Ton</h2>
                  <div className="tvr__volrow">
                    <button
                      type="button"
                      className="hb-btn hb-btn--secondary tvr__wide"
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
                      className="hb-btn hb-btn--secondary tvr__wide"
                      aria-label="Lauter"
                      onClick={() => void send({ kind: "volume", delta: 1 })}
                    >
                      Lauter
                    </button>
                  </div>
                </section>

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
                                className="hb-btn tvr__wide tvr__wide--main"
                                disabled={zugBusy}
                                onClick={() => void startZug()}
                              >
                                {zugBusy ? "Zieht …" : zugConfirm === "restart" ? "Ja, neu ziehen" : "Ja, jetzt ziehen"}
                              </button>
                              <button
                                type="button"
                                className="hb-btn hb-btn--secondary tvr__wide"
                                disabled={zugBusy}
                                onClick={() => setZugConfirm(null)}
                              >
                                Abbrechen
                              </button>
                            </div>
                          ) : !zug.drawId ? (
                            <button
                              type="button"
                              className="hb-btn tvr__wide tvr__wide--main"
                              onClick={() => setZugConfirm("start")}
                            >
                              Wochenzug starten
                            </button>
                          ) : zug.canRestart ? (
                            <button
                              type="button"
                              className="hb-btn hb-btn--secondary tvr__wide"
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

                <section className="tvr__prefs" aria-label="Fernbedienung">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoOpen}
                    className={autoOpen ? "tvr__switch is-on" : "tvr__switch"}
                    onClick={toggleAutoOpen}
                  >
                    <span className="tvr__switchlabel"><span className="tvr__switchlong">Öffnen, wenn der TV läuft</span><span className="tvr__switchshort">Auto-öffnen</span></span>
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
                      <span className="tvr__switchlabel"><span className="tvr__switchlong">Gäste dürfen steuern</span><span className="tvr__switchshort">Gäste erlauben</span></span>
                      <span className="tvr__switchstate">{poll.guestControl ? "An" : "Aus"}</span>
                    </button>
                    <p className="tvr__texthint">
                      Als Bewohner entscheidest du, ob Familie, Freunde und Gäste den TV steuern dürfen.
                    </p>
                  </section>
                ) : null}
              </div>
            </details>
          </div>

          {commandError ? (
            <p className="tvr__warn tvr__warn--foot" role="alert">
              {commandError}
            </p>
          ) : null}
        </>
      )}
    </main>
  );
}
