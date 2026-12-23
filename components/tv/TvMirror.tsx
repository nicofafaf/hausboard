"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  TV_REMOTE_AREAS,
  areaLabel,
  areaStep,
  isRemoteArea,
  type DpadDirection,
  type TvRemoteCommand,
} from "@/lib/tv/remote";
import {
  classifySwipe,
  classifyTwoFinger,
  gestureCommand,
  type RemoteGesture,
} from "@/lib/tv/remoteGesture";
import { buildMirrorTargets, hitMirrorTarget, mirrorCommand } from "@/lib/tv/mirror";
import type { TvPresence } from "@/lib/tv/presence";

/**
 * So oft fragt das Bild den TV-Stand ab. Die Abfrage ist leicht und pausiert
 * im Hintergrund; 100 ms statt 500 ms kürzen den Weg Handy → TV-Bild.
 */
const POLL_MS = 100;
/** So lange bleibt die Tipp-Markierung stehen. */
const MARKER_MS = 600;
/** Einmal gesehen: das Gesten-Overlay kommt nur auf Wunsch über „?“ zurück. */
const GESTURE_HINT_KEY = "hausboard_tv_gesture_hint_seen";

interface MirrorView {
  active: boolean;
  stage: string;
  title: string;
  hint: string;
  paused: boolean;
  screenOn: boolean;
  area: string | null;
}

const OFFLINE: MirrorView = {
  active: false,
  stage: "offline",
  title: "",
  hint: "",
  paused: false,
  screenOn: true,
  area: null,
};

function sameView(a: MirrorView, b: MirrorView): boolean {
  return (
    a.active === b.active &&
    a.stage === b.stage &&
    a.title === b.title &&
    a.hint === b.hint &&
    a.paused === b.paused &&
    a.screenOn === b.screenOn &&
    a.area === b.area
  );
}

function areaTitle(stage: string): string {
  if (stage === "pause") return "Pause";
  if (stage === "aufgabe") return "Aufgabe";
  if (stage === "aus") return "TV aus";
  if (stage === "tvmuell") return "Müllkarte";
  if (stage === "tvsonntag") return "Sonntag";
  if (isRemoteArea(stage)) return areaLabel(stage);
  return "TV";
}

function MirrorArrow({ dir }: { dir: DpadDirection }) {
  const rotate = dir === "right" ? 90 : dir === "down" ? 180 : dir === "left" ? 270 : 0;
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ transform: `rotate(${rotate}deg)` }}
    >
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  );
}

/** Schlichte Strichsymbole für das Gesten-Overlay: Zeiger, Klick, Zurück. */
function PointerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 3l14 8-6 1.5L10.5 19z" />
    </svg>
  );
}

function TapIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 4v2M12 18v2M4 12h2M18 12h2" />
    </svg>
  );
}

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M19 12H6M11 7l-5 5 5 5" />
    </svg>
  );
}

type MirrorFlash = DpadDirection | "ok" | "back" | null;

/**
 * „TV-Bild“: ein 16:9-Abbild der aktuellen TV-Bühne, live aus der
 * Präsenzmeldung. Tippen trifft das nächste bedienbare Ziel (Docktaste oder
 * Inhalt), Wischen wirkt wie die Gestenfläche. Kein Video, keine Aufnahme:
 * dieselben Elemente, Zustände und Texte, maßstabsgetreu nachgebaut.
 */
export default function TvMirror({
  send,
  clock,
  enabled,
  focusable = true,
  showHint = true,
}: {
  send: (command: TvRemoteCommand) => void;
  clock: string;
  enabled: boolean;
  focusable?: boolean;
  showHint?: boolean;
}) {
  const [view, setView] = useState<MirrorView>(OFFLINE);
  const [marker, setMarker] = useState<{ x: number; y: number; label: string } | null>(null);
  const [flash, setFlash] = useState<MirrorFlash>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const markerTimer = useRef<number | null>(null);
  const flashTimer = useRef<number | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const track = useRef<{
    pointers: Map<number, { x: number; y: number }>;
    start: { x: number; y: number } | null;
    primaryId: number | null;
    end: { x: number; y: number } | null;
    rect: DOMRect | null;
    startedAt: number;
    maxPointers: number;
  }>({
    pointers: new Map(),
    start: null,
    primaryId: null,
    end: null,
    rect: null,
    startedAt: 0,
    maxPointers: 0,
  });

  useEffect(() => {
    let alive = true;
    let inflight = false;
    const load = async () => {
      if (document.visibilityState !== "visible" || inflight) return;
      inflight = true;
      try {
        const res = await fetch("/api/tv/presence", { cache: "no-store" });
        if (!res.ok) throw new Error("status");
        const data = (await res.json()) as { presence?: TvPresence };
        if (!alive) return;
        const p = data.presence;
        if (!p?.active) {
          setView((prev) => (prev.active ? OFFLINE : prev));
          return;
        }
        const next: MirrorView = {
          active: true,
          stage: p.stage,
          title: p.title,
          hint: p.hint,
          paused: p.paused,
          screenOn: p.screenOn,
          area: p.area,
        };
        setView((prev) => (sameView(prev, next) ? prev : next));
      } catch {
        if (alive) setView((prev) => (prev.active ? OFFLINE : prev));
      } finally {
        inflight = false;
      }
    };
    void load();
    const id = window.setInterval(() => void load(), POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      if (markerTimer.current) window.clearTimeout(markerTimer.current);
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!showHint) {
      setHintOpen(false);
      return;
    }
    let seen = false;
    try {
      seen = window.localStorage.getItem(GESTURE_HINT_KEY) === "1";
    } catch {
      seen = false;
    }
    setHintOpen(!seen);
  }, [showHint]);

  const dismissHint = useCallback(() => {
    setHintOpen(false);
    try {
      window.localStorage.setItem(GESTURE_HINT_KEY, "1");
    } catch {
      // Kein Speicher: gilt für diese Sitzung.
    }
  }, []);

  const showFlash = useCallback((next: MirrorFlash) => {
    setFlash(next);
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 180);
  }, []);

  const showMarker = useCallback((x: number, y: number, label: string) => {
    setMarker({ x, y, label });
    if (markerTimer.current) window.clearTimeout(markerTimer.current);
    markerTimer.current = window.setTimeout(() => setMarker(null), MARKER_MS);
  }, []);

  const fireGesture = useCallback(
    (gesture: RemoteGesture) => {
      if (!enabled) return;
      dismissHint();
      showFlash(gesture.kind === "dpad" ? gesture.dir : gesture.kind);
      send(gestureCommand(gesture));
    },
    [enabled, send, showFlash, dismissHint],
  );

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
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
      state.rect = el.getBoundingClientRect();
      state.startedAt = performance.now();
      state.maxPointers = 1;
    } else {
      state.maxPointers = Math.max(state.maxPointers, state.pointers.size + 1);
    }
    state.pointers.set(event.pointerId, point);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = track.current;
    if (!state.pointers.has(event.pointerId)) return;
    const point = { x: event.clientX, y: event.clientY };
    state.pointers.set(event.pointerId, point);
    if (event.pointerId === state.primaryId) state.end = point;
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = track.current;
    if (!state.pointers.has(event.pointerId)) return;
    const point = { x: event.clientX, y: event.clientY };
    if (event.pointerId === state.primaryId) state.end = point;
    state.pointers.delete(event.pointerId);
    if (state.pointers.size > 0) return;

    const start = state.start;
    const end = state.end ?? point;
    const rect = state.rect;
    const duration = performance.now() - state.startedAt;
    const maxPointers = state.maxPointers;
    state.start = null;
    state.primaryId = null;
    state.end = null;
    state.rect = null;
    state.maxPointers = 0;
    if (!start) return;

    const dx = end.x - start.x;
    const dy = end.y - start.y;

    if (maxPointers >= 2) {
      const two = classifyTwoFinger(dx, dy);
      if (two) fireGesture(two);
      return;
    }

    const gesture = classifySwipe(dx, dy, duration);
    if (!gesture) return;
    if (
      gesture.kind === "dpad" &&
      (gesture.dir === "left" || gesture.dir === "right")
    ) {
      // Wischen wechselt am TV den Bereich – wie ein Tipp auf die Docktaste.
      if (!enabled) return;
      dismissHint();
      showFlash(gesture.dir);
      const currentArea = view.area && isRemoteArea(view.area) ? view.area : "heute";
      send({ kind: "area", area: areaStep(currentArea, gesture.dir) });
      return;
    }
    if (gesture.kind === "ok") {
      // Tippen: nächstes bedienbares Ziel im 16:9-Bild.
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const nx = (start.x - rect.left) / rect.width;
      const ny = (start.y - rect.top) / rect.height;
      // Bei schmalem TV-Bild ist das Bereichs-Dock ausgeblendet; dann zählt
      // nur der sichtbare Inhalt als Trefferfläche.
      const targets = buildMirrorTargets().filter(
        (entry) => rect.width >= 720 || entry.id === "content",
      );
      const target = hitMirrorTarget(targets, nx, ny);
      if (!target) return;
      dismissHint();
      showMarker(nx, ny, target.label);
      if (!enabled) return;
      showFlash("ok");
      send(mirrorCommand(target.action));
      return;
    }
    fireGesture(gesture);
  };

  const onPointerCancel = () => {
    track.current.pointers.clear();
    track.current.start = null;
    track.current.primaryId = null;
    track.current.end = null;
    track.current.rect = null;
    track.current.maxPointers = 0;
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key === "ArrowUp" ||
      event.key === "ArrowDown" ||
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight"
    ) {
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

  const online = view.active;
  const title = areaTitle(view.stage);
  const activeArea = view.area;

  return (
    <section className="tvm" aria-label="TV-Bild">
      <div className="tvm__head">
        <h2 className="tvr__kicker">Am Fernseher</h2>
        <p className="tvm__meta">
          {online ? title : "Kein Bild"} · {clock}
        </p>
      </div>
      <div
        ref={frameRef}
        className={flash ? `tvm__frame is-${flash}` : "tvm__frame"}
        data-tvm
        data-online={online ? "true" : "false"}
        data-stage={online ? view.stage : "offline"}
        data-active={activeArea ?? ""}
        role={focusable ? "application" : undefined}
        tabIndex={focusable ? 0 : -1}
        aria-label="TV-Bild: tippen öffnet das angetippte Ziel am TV, wischen sendet Pfeile"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={focusable ? onKeyDown : undefined}
      >
        {!online ? (
          <div className="tvm__offline" role="status">
            <span className="tvm__offlineDot" aria-hidden />
            <p className="tvm__offlineText">Prüfe dein Netz oder schalte den Fernseher ein.</p>
          </div>
        ) : (
          <div className="tvm__screen" aria-hidden>
            <div className="tvm__top">
              <span className="tvm__label">{title}</span>
              {view.paused ? <span className="tvm__badge">Pause</span> : null}
            </div>
            <div className="tvm__main">
              <p className={view.screenOn ? "tvm__title" : "tvm__title is-off"}>
                {view.screenOn ? view.title || title : "TV ist aus"}
              </p>
              {view.screenOn && view.hint ? <p className="tvm__hint">{view.hint}</p> : null}
            </div>
            <div className="tvm__dock">
              {TV_REMOTE_AREAS.map((area) => (
                <span
                  key={area.id}
                  className={area.id === activeArea ? "tvm__dockitem is-focus" : "tvm__dockitem"}
                >
                  {area.label}
                </span>
              ))}
            </div>
          </div>
        )}
        {showHint ? (
          <button
            type="button"
            className="tvm__help"
            aria-label="Gesten erklären"
            aria-expanded={hintOpen}
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              setHintOpen((open) => !open);
            }}
          >
            ?
          </button>
        ) : null}
        {showHint && hintOpen ? (
          <div className="tvm__gesture" role="note" aria-label="Gesten">
            <p className="tvm__gestureline">Wischen: Zeiger. Tippen: Klick.</p>
            <ul className="tvm__gestureicons">
              <li>
                <PointerIcon />
                <span>Zeiger</span>
              </li>
              <li>
                <TapIcon />
                <span>Klick</span>
              </li>
              <li>
                <BackIcon />
                <span>Zurück</span>
              </li>
            </ul>
          </div>
        ) : null}
        {marker ? (
          <span
            className="tvm__marker"
            style={{ left: `${Math.min(100, Math.max(0, marker.x * 100))}%`, top: `${Math.min(100, Math.max(0, marker.y * 100))}%` }}
            aria-hidden
          >
            {marker.label}
          </span>
        ) : null}
        {flash && flash !== "ok" && flash !== "back" ? (
          <span className="tvm__arrow" aria-hidden>
            <MirrorArrow dir={flash} />
          </span>
        ) : null}
      </div>
    </section>
  );
}
