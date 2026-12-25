"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TV_STAGE_LABEL, tvStagePath, type TvStage } from "@/lib/tv/buehne";
import { TV_REMOTE_AREAS, tvOnline } from "@/lib/tv/remote";
import { armAudio, playTone } from "@/lib/sound/tones";
import { isTvMirrorFrame } from "@/lib/tv/mirrorFrame";
import TvFace, { type TvTopic } from "@/components/tv/TvFace";
import { Icon, iconForTvTopic } from "@/components/ui/hb";
import { BrandCorner } from "@/components/brand";

/** So oft liest der TV den Stand aus der Datenbank (Bühne und Fernbedienung). */
const POLL_MS = 40;

/** So oft holt der TV neue Inhalte (Gericht, Aufgaben, Partie). */
const REFRESH_MS = 5 * 60 * 1000;

/**
 * Ohne Eingabe läuft die Bühne alle 45 Sekunden weiter; Berührung pausiert.
 */
const ROTATE_IDLE_MS = 45 * 1000;
const ROTATE_MS = 45 * 1000;
const ROTATION: TvStage[] = ["heute", "essen", "haushalt", "spiele"];

/** So lange bleiben „Nico steuert“ und die Lautstärkeanzeige stehen. */
const NOTICE_MS = 4000;
const VOLUME_HUD_MS = 1500;
/** So oft meldet der TV, was er zeigt (auch ohne Wechsel). */
const REPORT_HEARTBEAT_MS = 1000;

export interface TvLabel {
  title: string;
  hint: string;
}

/** Was der TV über die Fernbedienung vom Server liest. */
interface RemoteView {
  seq: number;
  focus: string;
  volume: number;
  paused: boolean;
  screenOn: boolean;
  taskId: string | null;
  taskTitle: string | null;
  taskMeta: string | null;
  controllerName: string | null;
  controllerAt: number | null;
}

const REMOTE_DEFAULT: RemoteView = {
  seq: 0,
  focus: "heute",
  volume: 6,
  paused: false,
  screenOn: true,
  taskId: null,
  taskTitle: null,
  taskMeta: null,
  controllerName: null,
  controllerAt: null,
};

function sameRemote(a: RemoteView, b: RemoteView): boolean {
  return (
    a.seq === b.seq &&
    a.focus === b.focus &&
    a.volume === b.volume &&
    a.paused === b.paused &&
    a.screenOn === b.screenOn &&
    a.taskId === b.taskId &&
    a.taskTitle === b.taskTitle &&
    a.taskMeta === b.taskMeta &&
    a.controllerName === b.controllerName &&
    a.controllerAt === b.controllerAt
  );
}

/**
 * Die TV-Bühne: immer nur eine Sache im Licht. Das Handy setzt den Zustand,
 * der TV liest ihn alle 100 ms und blendet jeden Wechsel weich ein.
 *
 * Neu: Die Fernbedienung steuert Auswahl, Pause, Lautstärke, Bildschirm und
 * Aufgaben; der TV meldet, was er tatsächlich zeigt, an das Handy zurück.
 */
export default function TvBuehne({
  initial,
  initialAt = 0,
  views,
  labels,
  sound = false,
  tvPairing = false,
}: {
  initial: TvStage;
  initialAt?: number;
  views: Record<TvStage, ReactNode>;
  labels: Record<TvStage, TvLabel>;
  /** Ton am TV: Vorgabe aus, je Person umstellbar. */
  sound?: boolean;
  /** Gekoppeltes TV-Gerät: zeigt den Kopplungscode für Handys. */
  tvPairing?: boolean;
}) {
  const [stage, setStage] = useState<TvStage>(initial);
  const current = useRef<TvStage>(initial);
  const [remote, setRemote] = useState<RemoteView>(REMOTE_DEFAULT);
  const remoteRef = useRef<RemoteView>(REMOTE_DEFAULT);
  const lastSeq = useRef(0);
  const lastControllerAt = useRef<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<number | null>(null);
  const [volumeHud, setVolumeHud] = useState<number | null>(null);
  const volumeTimer = useRef<number | null>(null);
  const [pairCode, setPairCode] = useState<string | null>(null);
  const [paired, setPaired] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const pairedRef = useRef(false);
  const pairLoading = useRef(false);
  const loadPairCodeRef = useRef<() => void>(() => undefined);
  const lastInput = useRef<number>(Date.now());
  const lastStamp = useRef<number>(initialAt);
  const reportRef = useRef<{
    stage: string;
    title: string;
    hint: string;
    volume: number;
    paused: boolean;
    screenOn: boolean;
  } | null>(null);
  const router = useRouter();
  const mirror = isTvMirrorFrame();

  useEffect(() => {
    if (mirror) return;
    armAudio();
  }, [mirror]);

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
      if (volumeTimer.current) window.clearTimeout(volumeTimer.current);
    },
    [],
  );

  // Übersicht, Wochenzug, Kisten, Chronik, Budget, Müllkarte und Sonntag
  // sind eigene Seiten: die Bühne gibt den Bildschirm ab.
  useEffect(() => {
    if (mirror) return;
    const target = tvStagePath(stage);
    if (target !== "/tv/buehne") router.push(target);
  }, [stage, router, mirror]);

  useEffect(() => {
    if (mirror) return;
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          stage?: TvStage;
          updatedAt?: number;
          remote?: Partial<RemoteView>;
          pairCodeActive?: boolean;
          paired?: boolean;
        };
        if (!alive) return;
        // Sobald ein Handy gekoppelt ist, verschwindet der Code-Hinweis.
        if (typeof data.paired === "boolean" && data.paired !== pairedRef.current) {
          pairedRef.current = data.paired;
          setPaired(data.paired);
          if (data.paired) setPairCode(null);
          else loadPairCodeRef.current();
        }
        // Der Code wurde benutzt oder ist abgelaufen: sofort einen neuen holen.
        if (data.pairCodeActive === false && !pairedRef.current) loadPairCodeRef.current();
        // Jede Eingabe vom Handy bringt einen neuen Zeitstempel: übernehmen
        // und die Ruhezeit neu starten.
        if (typeof data.updatedAt === "number" && data.updatedAt !== lastStamp.current) {
          lastStamp.current = data.updatedAt;
          lastInput.current = Date.now();
          if (data.stage && data.stage !== current.current) {
            current.current = data.stage;
            setStage(data.stage);
            playTone("tvSwitch", sound, remoteRef.current.volume / 10);
          }
        }

        const incoming = data.remote;
        if (incoming && typeof incoming.seq === "number") {
          const next: RemoteView = {
            seq: incoming.seq,
            focus: incoming.focus ?? "heute",
            volume: typeof incoming.volume === "number" ? incoming.volume : 6,
            paused: incoming.paused === true,
            screenOn: incoming.screenOn !== false,
            taskId: incoming.taskId ?? null,
            taskTitle: incoming.taskTitle ?? null,
            taskMeta: incoming.taskMeta ?? null,
            controllerName: incoming.controllerName ?? null,
            controllerAt: incoming.controllerAt ?? null,
          };
          const previous = remoteRef.current;
          if (!sameRemote(previous, next)) {
            remoteRef.current = next;
            setRemote(next);
            if (next.seq !== lastSeq.current) {
              lastSeq.current = next.seq;
              lastInput.current = Date.now();
              if (next.volume !== previous.volume) {
                setVolumeHud(next.volume);
                if (volumeTimer.current) window.clearTimeout(volumeTimer.current);
                volumeTimer.current = window.setTimeout(() => setVolumeHud(null), VOLUME_HUD_MS);
              }
            }
            if (
              next.controllerName &&
              next.controllerAt &&
              next.controllerAt !== lastControllerAt.current
            ) {
              lastControllerAt.current = next.controllerAt;
              if (tvOnline(next.controllerAt)) {
                setNotice(next.controllerName);
                if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
                noticeTimer.current = window.setTimeout(() => setNotice(null), NOTICE_MS);
              }
            }
          }
        }
      } catch {
        // Netz weg: nächster Versuch in 100 ms.
      }
    };
    const id = setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [sound]);

  // Physische Pfeiltasten am TV: bewegen die Auswahl im Dock, OK öffnet den
  // Bereich, Zurück führt zu Heute. Die Antwort kommt über den normalen Poll.
  useEffect(() => {
    if (mirror) return;
    const sendKey = (command: Record<string, unknown>) => {
      void fetch("/api/tv/key", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ command }),
        cache: "no-store",
      }).catch(() => undefined);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      // Die 3D-Hausbühne hat ihr eigenes Steuerkreuz (Etage, Raum, OK,
      // Zurück). Ihre Tasten dürfen nicht zusätzlich die Dock-Auswahl
      // auslösen und die Bühne wechseln.
      if (document.querySelector(".h3tv")) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      let command: Record<string, unknown> | null = null;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        command = { kind: "dpad", dir: "right" };
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        command = { kind: "dpad", dir: "left" };
      } else if (event.key === "Enter" || event.key === " ") {
        command = { kind: "ok" };
      } else if (event.key === "Escape" || event.key === "Backspace") {
        command = { kind: "back" };
      }
      if (!command) return;
      event.preventDefault();
      sendKey(command);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mirror]);

  useEffect(() => {
    if (mirror) return;
    const id = setInterval(() => router.refresh(), REFRESH_MS);
    return () => clearInterval(id);
  }, [router, mirror]);

  // Ruhezeit: läuft die Bühne von selbst weiter, zeigt sie die wichtigen Bilder.
  useEffect(() => {
    if (mirror) return;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let zuletzt = Date.now();
    const id = window.setInterval(() => {
      const gerade = remoteRef.current;
      if (!gerade.screenOn || gerade.paused || gerade.taskId || touchPaused) return;
      const jetzt = Date.now();
      if (jetzt - lastInput.current < ROTATE_IDLE_MS) return;
      if (jetzt - zuletzt < ROTATE_MS) return;
      zuletzt = jetzt;
      const index = ROTATION.indexOf(current.current);
      const weiter = ROTATION[(index + 1) % ROTATION.length] ?? "heute";
      if (weiter === current.current) return;
      current.current = weiter;
      setStage(weiter);
      if (!reduced) playTone("tvSwitch", sound, gerade.volume / 10);
    }, 1000);
    return () => window.clearInterval(id);
  }, [sound, touchPaused]);

  // Kopplungscode für Handys: nur zeigen, solange kein Handy gekoppelt ist;
  // nach jedem Koppeln oder kurz vor Ablauf erneuern.
  useEffect(() => {
    if (mirror || !tvPairing) return;
    let alive = true;
    let timer: number | null = null;
    const load = async () => {
      if (pairLoading.current) return;
      pairLoading.current = true;
      let ok = false;
      try {
        const statusRes = await fetch("/api/tv/remote/pair?status=1", { cache: "no-store" });
        if (statusRes.ok) {
          const status = (await statusRes.json()) as { paired?: boolean };
          if (!alive) return;
          const isPaired = status.paired === true;
          pairedRef.current = isPaired;
          setPaired(isPaired);
          if (isPaired) {
            setPairCode(null);
            ok = true;
          }
        }
        if (!alive || pairedRef.current) {
          // Gekoppelt: nichts anzeigen, nur leise nach dem Stand fragen.
          return;
        }
        const res = await fetch("/api/tv/remote/pair", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            code?: string;
            expiresAt?: number;
            paired?: boolean;
          };
          if (alive && data.code) {
            ok = true;
            if (data.paired === true) {
              pairedRef.current = true;
              setPaired(true);
              setPairCode(null);
            } else {
              setPairCode(data.code);
            }
            if (timer) window.clearTimeout(timer);
            const wait = Math.max(
              5_000,
              (data.expiresAt ?? Date.now() + 300_000) - Date.now() - 15_000,
            );
            timer = window.setTimeout(() => void load(), wait);
          }
        }
      } catch {
        // Kein Netz: gleich noch einmal.
      } finally {
        pairLoading.current = false;
      }
      if (!ok && alive) {
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => void load(), 10_000);
      }
    };
    loadPairCodeRef.current = () => void load();
    void load();
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
      loadPairCodeRef.current = () => undefined;
    };
  }, [tvPairing]);

  // Was der TV gerade zeigt: Bereich, Titel, Hinweis, Ton, Pause, Bildschirm.
  const off = !remote.screenOn;
  const taskOpen = !off && remote.taskId !== null;
  const paused = !off && !taskOpen && remote.paused;

  let shown: { stage: string; title: string; hint: string };
  if (off) {
    shown = { stage: "aus", title: "Bildschirm aus", hint: "TV an weckt den Bildschirm" };
  } else if (taskOpen) {
    shown = {
      stage: "aufgabe",
      title: remote.taskTitle ?? "Aufgabe",
      hint: remote.taskMeta ?? "",
    };
  } else if (paused) {
    shown = { stage: "pause", title: "Pause", hint: "Weiter mit Pause/Weiter" };
  } else {
    shown = { stage, title: labels[stage].title, hint: labels[stage].hint };
  }

  reportRef.current = {
    stage: shown.stage,
    title: shown.title,
    hint: shown.hint,
    volume: remote.volume,
    paused,
    screenOn: remote.screenOn,
  };

  const reportKey = `${shown.stage}|${shown.title}|${shown.hint}|${remote.volume}|${paused}|${remote.screenOn}`;
  useEffect(() => {
    if (mirror) return;
    const send = async () => {
      const report = reportRef.current;
      if (!report) return;
      try {
        await fetch("/api/tv/remote/report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ report }),
          cache: "no-store",
        });
      } catch {
        // Kein Netz: der nächste Herzschlag versucht es wieder.
      }
    };
    void send();
  }, [reportKey]);

  useEffect(() => {
    if (mirror) return;
    const send = async () => {
      const report = reportRef.current;
      if (!report || document.visibilityState !== "visible") return;
      try {
        await fetch("/api/tv/remote/report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ report }),
          cache: "no-store",
        });
      } catch {
        // Kein Netz: nächster Herzschlag.
      }
    };
    const id = window.setInterval(() => void send(), REPORT_HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, []);

  const stageKey = taskOpen ? `task:${remote.taskId}` : paused ? "pause" : stage;
  const faceTopic: TvTopic = paused
    ? "pause"
    : taskOpen
      ? "buehne"
      : stage === "heute"
        ? "buehne"
        : stage === "haushalt" || stage === "haus3d" || stage === "spiele" || stage === "essen"
          ? stage
          : stage === "muell"
            ? "muell"
            : stage === "zug"
              ? "zug"
              : stage === "kisten"
                ? "kisten"
                : stage === "chronik"
                  ? "chronik"
                  : stage === "budget"
                    ? "budget"
                    : stage === "haus"
                      ? "haus"
                      : stage === "tvmuell"
                        ? "muell"
                        : stage === "tvsonntag"
                          ? "sonntag"
                          : "uebersicht";

  return (
    <main
      className={off ? "tvb tvb--off tv-buehne" : "tvb tvframe tvframe--dock tv-buehne"}
      data-stage={off ? "aus" : paused ? "pause" : taskOpen ? "aufgabe" : stage}
      data-screen={off ? "off" : "on"}
      data-touch-paused={touchPaused ? "true" : "false"}
      data-autocycle-ms="45000"
      onPointerDown={() => {
        lastInput.current = Date.now();
        setTouchPaused(true);
      }}
      onPointerUp={() => setTouchPaused(false)}
      onPointerCancel={() => setTouchPaused(false)}
      onPointerLeave={() => setTouchPaused(false)}
      aria-label={off ? "TV aus" : `${TV_STAGE_LABEL[stage]} am TV`}
    >
      {!off ? (
        <span className="tvb__brandcorner" style={{ position: "absolute", top: 88, right: 30, zIndex: 7, width: "auto", height: "auto", opacity: 0.78 }}>
          <BrandCorner />
        </span>
      ) : null}
      {!off ? <TvFace topic={faceTopic} /> : null}
      {!off ? (
        <div className="tvb__scene" key={stageKey}>
          {taskOpen ? (
            <section className="tvb__view tv-card">
              <p className="tvb__kicker"><Icon name="check" size={26} variant="filled" /> Aufgabe</p>
              <div className="tvb__main">
                <h1 className="tvb__title">{remote.taskTitle}</h1>
              </div>
              <p className="tvb__hint">{remote.taskMeta ?? "\u00a0"}</p>
            </section>
          ) : paused ? (
            views.pause
          ) : (
            views[stage]
          )}
        </div>
      ) : null}

      {!off ? (
        <nav className="tvb__dock tv-card" aria-label="Bereiche">
          {TV_REMOTE_AREAS.map((area) => {
            const focused = area.id === remote.focus;
            return (
              <span
                key={area.id}
                className={focused ? "tvb__dockitem is-focus" : "tvb__dockitem"}
                aria-current={focused ? "true" : undefined}
              >
                <Icon name={iconForTvTopic(area.id)} size={24} variant={focused ? "filled" : "line"} />
                {area.label}
              </span>
            );
          })}
          {tvPairing ? (
            <Link
              href="/tv/koppeln"
              className="tvb__dockitem tvb__docklink tvb__pair"
              aria-label={
                !paired && pairCode ? `Koppeln, Kopplungscode ${pairCode}` : "Handy koppeln"
              }
            >
              Koppeln
              {!paired && pairCode ? <span className="tvb__paircode">{pairCode}</span> : null}
            </Link>
          ) : null}
        </nav>
      ) : null}

      {notice ? (
        <p className="tvb__who" role="status">
          {notice} steuert
        </p>
      ) : null}

      {volumeHud !== null && !off ? (
        <p className="tvb__vol" role="status">
          Lautstärke {volumeHud}
        </p>
      ) : null}
    </main>
  );
}
