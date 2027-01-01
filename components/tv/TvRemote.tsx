"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { BrandLockup } from "@/components/brand";
import TvClock from "@/components/tv/TvClock";
import {
  applyRemoteCommand,
  type RemotePoll,
  type RemoteStateView,
  type TvRemoteCommand,
} from "@/lib/tv/remote";
import { useGuestControl } from "@/components/tv/useGuestControl";
import { classifyTwoFinger } from "@/lib/tv/remoteGesture";
import { pollDelay } from "@/lib/tv/remotePoll";
import type { RemoteTaskItem, RemoteTaskPage } from "@/lib/tv/remoteTasks";
import { startArt } from "@/lib/tv/startArt";
import {
  START_CARDS,
  isStartCard,
  startCard,
  startCardStep,
  type StartCard,
  type StartCardId,
} from "@/lib/tv/startCards";
import type { RemoteMenuId } from "@/lib/tv/remoteMenu";
import "./tv-remote-start.css";
import { heroBild } from "@/lib/bild/hero";

/** W6 P1: vier neue Alltags-Ziele auf der Fernbedienung (Timer, Koch-Rad, Einkauf, Wochenziele). */
const NEU_ZIELE: Array<{ id: RemoteMenuId; label: string; href: string; card: StartCardId }> = [
  { id: "timer", label: "Timer", href: "/tv/timer", card: "heute" },
  { id: "kochrad", label: "Koch-Rad", href: "/tv/essen/rad", card: "kueche" },
  { id: "einkauf", label: "Einkauf", href: "/tv/einkauf", card: "heute" },
  { id: "ziele", label: "Wochenziele", href: "/tv/ziele", card: "heute" },
];

const SWIPE_MIN_PX = 30;
const EDGE_PX = 28;
const EDGE_SWIPE_PX = 64;
const LETZTE_WAHL_KEY = "hausboard_steuerung_letzte_wahl";

/** Die direkten Ziele am Handy: ein Tipp, und der Fernseher folgt. */
const SCHNELLWAHL: Array<{ id: string; label: string; href: string; card: StartCardId }> = [
  { id: "spiele", label: "Spiele", href: "/tv/spiele", card: "spiele" },
  { id: "activity", label: "Activity", href: "/tv/activity", card: "spiele" },
  { id: "haus", label: "Haus", href: "/tv/haus", card: "haus" },
  { id: "essen", label: "Essen", href: "/tv/essen", card: "kueche" },
  { id: "einstellungen", label: "Einstellungen", href: "/tv/einstellungen", card: "haus" },
];

function tagesdatum(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

/** Das Keyart der Karte, dasselbe Bild wie am neuen TV-Start. */
function artOf(card: StartCard): string {
  return startArt(card.slug).art;
}

/** Kurzes, ruhiges Wort zur Aktion – erscheint nach dem Senden als Rückmeldung. */
function commandLabel(command: TvRemoteCommand): string {
  switch (command.kind) {
    case "dpad":
      return command.dir === "up"
        ? "Hoch"
        : command.dir === "down"
          ? "Runter"
          : command.dir === "left"
            ? "Links"
            : "Rechts";
    case "ok":
      return "OK";
    case "back":
      return "Zurück";
    case "home":
    case "start":
      return "Start";
    case "pause":
      return "Pause";
    case "volume":
      return command.delta === 1 ? "Lauter" : "Leiser";
    case "power":
      return "Aus";
    case "open":
      return "Öffnen";
    case "goto":
      return "Öffnen";
    default:
      return "Gesendet";
  }
}

export interface TvRemoteInitial {
  name: string;
  isAdmin: boolean;
  poll: RemotePoll;
}

interface GestureTrack {
  pointers: Map<number, { x: number; y: number }>;
  start: { x: number; y: number } | null;
  end: { x: number; y: number } | null;
  primaryId: number | null;
  startedAt: number;
  maxPointers: number;
  captured: boolean;
}

/** Welche Karte gehört zu einer TV-Seite? Damit bleibt der Spiegel auf der Karte. */
function cardForStage(stage: string | undefined, focus: StartCardId): StartCardId {
  if (stage === "heute") return "heute";
  if (stage === "essen" || stage === "budget" || stage === "kisten") return "kueche";
  if (stage === "haus" || stage === "haus3d" || stage === "uebersicht" || stage === "chronik") return "haus";
  if (stage === "haushalt" || stage === "muell" || stage === "tvmuell") return "alltag";
  if (stage === "spiele") return "spiele";
  return focus;
}

/**
 * Fernbedienung am Handy: Der Spiegel sieht aus wie der neue TV-Start
 * (Wortzeichen und Uhr, Serientitel, Messingstrich, fünf Keyart-Karten mit
 * Namen im Bild). Er bleibt immer auf der Startreihe; die geöffnete Karte ist
 * dort aktiv. Die Kartenfläche darunter zeigt Bild, Titel, Satz und Aktionen.
 * Zurück und Start stehen unten in Daumenreichweite.
 */
export default function TvRemote({ initial }: { initial: TvRemoteInitial }) {
  const rootRef = useRef<HTMLElement>(null);
  const [poll, setPoll] = useState<RemotePoll>(initial.poll);
  // Gastschalter: nur Bewohner (ADMIN) sehen ihn. Der Zustand kommt vom Server
  // mit und wird im Takt nachgefragt, damit eine Änderung am TV ankommt.
  const guest = useGuestControl({ initial: initial.poll.guestControl, pollMs: 2500 });
  const [state, setState] = useState<RemoteStateView | null>(initial.poll.state);
  const [connection, setConnection] = useState<"ok" | "lost">("ok");
  const [reconnectBusy, setReconnectBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; state: "ok" | "error" }>({
    text: "Bereit",
    state: "ok",
  });
  const [datum, setDatum] = useState("");
  const [letzteWahl, setLetzteWahl] = useState<string | null>(null);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [taskQuery, setTaskQuery] = useState("");
  const [taskPerson, setTaskPerson] = useState("");
  const [taskArea, setTaskArea] = useState("");
  const [taskScope, setTaskScope] = useState<"open" | "all">("open");
  const [taskItems, setTaskItems] = useState<RemoteTaskItem[]>([]);
  const [taskFilters, setTaskFilters] = useState<RemoteTaskPage["filters"]>({ people: [], areas: [] });
  const [taskTotal, setTaskTotal] = useState(0);
  const [taskHasMore, setTaskHasMore] = useState(false);
  const [taskBusy, setTaskBusy] = useState(false);
  const [taskMoreBusy, setTaskMoreBusy] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);
  const taskAbort = useRef<AbortController | null>(null);
  const taskRequestId = useRef(0);
  const pending = useRef(0);
  const alive = useRef(true);
  const hidden = useRef(false);
  const inFlight = useRef(false);
  const pollGen = useRef(0);
  const letzteGen = useRef(0);
  const failures = useRef(0);
  const pollTimer = useRef<number | null>(null);
  const scheduleRef = useRef<(delay: number) => void>(() => {});
  const refreshRef = useRef<() => Promise<void>>(async () => {});
  const suppressClick = useRef(false);
  const suppressTimer = useRef<number | null>(null);
  const track = useRef<GestureTrack>({
    pointers: new Map(),
    start: null,
    end: null,
    primaryId: null,
    startedAt: 0,
    maxPointers: 0,
    captured: false,
  });

  // Eine Abfrage nach der anderen: läuft schon eine, wird die nächste
  // übersprungen. Bei verborgenem Fenster ruht der Takt; bei Fehlern wächst
  // der Abstand ruhig an und geht nach einem Erfolg zurück auf 400 ms.
  const refresh = useCallback(async () => {
    if (inFlight.current || hidden.current || !alive.current) return;
    inFlight.current = true;
    const gen = ++pollGen.current;
    try {
      const res = await fetch("/api/tv/remote", { cache: "no-store" });
      if (!res.ok) throw new Error("status");
      const data = (await res.json()) as RemotePoll;
      if (!alive.current || gen < letzteGen.current) return;
      letzteGen.current = gen;
      failures.current = 0;
      setPoll(data);
      setConnection("ok");
      if (pending.current === 0) setState(data.state);
    } catch {
      failures.current += 1;
      if (alive.current) setConnection("lost");
    } finally {
      inFlight.current = false;
      if (alive.current && !hidden.current) {
        scheduleRef.current(pollDelay(failures.current));
      }
    }
  }, []);

  // Sofortige Abfrage auf ein SSE-Signal (Gast-Sperre, Freigabe, Bühne):
  // läuft auch dann, wenn gerade eine langsame Takt-Abfrage unterwegs ist.
  // Eine ältere Antwort, die später eintrifft, überschreibt sie nicht.
  const sofort = useCallback(async () => {
    if (!alive.current) return;
    const gen = ++pollGen.current;
    try {
      const res = await fetch("/api/tv/remote?sofort=1", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as RemotePoll;
      if (!alive.current || gen < letzteGen.current) return;
      letzteGen.current = gen;
      failures.current = 0;
      setPoll(data);
      setConnection("ok");
      if (pending.current === 0) setState(data.state);
    } catch {
      // Kein Netz: der normale Takt versucht es weiter.
    }
  }, []);

  // Gast-Sperre ohne Verzögerung: Gäste (und Familien/Freunde) hören auf den
  // SSE-Strom. Sobald ein Bewohner sperrt oder freigibt, fragen sie sofort
  // nach, statt auf den 400-ms-Takt zu warten. Der Takt bleibt als Rückfall.
  const hoertAufSignal = poll.access !== "resident";
  useEffect(() => {
    if (!hoertAufSignal || typeof EventSource === "undefined") return;
    let strom: EventSource | null = null;
    try {
      strom = new EventSource("/api/events");
    } catch {
      return;
    }
    strom.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { type?: string; guestControl?: boolean };
        if (payload.type !== "buehne") return;
        if (payload.guestControl === false) {
          // Sperre sofort anzeigen: Der Server hat sie gerade verfügt und
          // schickt den neuen Stand mit dem Signal. So wartet das Handy nicht
          // auf eine weitere Runde zur Abfrage. Jeder Befehl wird ohnehin am
          // Server geprüft. Laufende Abfragen von vorher werden verworfen.
          letzteGen.current = ++pollGen.current;
          pending.current = 0;
          setPoll((prev) =>
            prev
              ? {
                  ...prev,
                  allowed: false,
                  access: "guest-locked",
                  guestControl: false,
                  paired: false,
                  state: null,
                  preview: null,
                  controllerName: null,
                }
              : prev,
          );
          setState(null);
          return;
        }
        void sofort();
      } catch {
        // Heartbeat oder kaputte Nachricht ignorieren.
      }
    };
    return () => strom?.close();
  }, [hoertAufSignal, sofort]);

  useEffect(() => {
    alive.current = true;
    refreshRef.current = refresh;
    const clearTimer = () => {
      if (pollTimer.current !== null) {
        window.clearTimeout(pollTimer.current);
        pollTimer.current = null;
      }
    };
    scheduleRef.current = (delay) => {
      clearTimer();
      if (!alive.current || hidden.current) return;
      pollTimer.current = window.setTimeout(() => {
        pollTimer.current = null;
        void refreshRef.current();
      }, delay);
    };
    const wake = () => {
      if (!alive.current || hidden.current) return;
      clearTimer();
      void refreshRef.current();
    };
    const onVisibility = () => {
      const isHidden = document.visibilityState === "hidden";
      hidden.current = isHidden;
      if (isHidden) clearTimer();
      else wake();
    };
    const onPageHide = () => {
      hidden.current = true;
      clearTimer();
    };
    const onPageShow = () => {
      if (document.visibilityState === "hidden") return;
      hidden.current = false;
      wake();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pageshow", onPageShow);
    hidden.current = document.visibilityState === "hidden";
    if (!hidden.current) wake();
    return () => {
      alive.current = false;
      clearTimer();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("pageshow", onPageShow);
      if (suppressTimer.current) window.clearTimeout(suppressTimer.current);
    };
  }, [refresh]);

  useEffect(() => {
    setDatum(tagesdatum());
    try {
      const gemerkt = window.localStorage.getItem(LETZTE_WAHL_KEY);
      if (gemerkt && SCHNELLWAHL.some((ziel) => ziel.href === gemerkt)) setLetzteWahl(gemerkt);
    } catch {
      // Ohne Speicher bleibt die Auswahl nur für diese Sitzung.
    }
  }, []);

  const canControl = poll.allowed && poll.paired && poll.canControl !== false;

  const send = useCallback(
    async (command: TvRemoteCommand) => {
      const label = commandLabel(command);
      if (!canControl) {
        setFeedback({ text: "Gesperrt", state: "error" });
        return;
      }
      setNotice(null);
      setFeedback({ text: `${label} gesendet`, state: "ok" });
      setState((prev) => (prev ? applyRemoteCommand(prev, command).state : prev));
      pending.current += 1;
      try {
        const res = await fetch("/api/tv/remote", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ command }),
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as
          | { state?: RemoteStateView; error?: string; controllerName?: string | null }
          | null;
        setConnection("ok");
        if (!res.ok || !data?.state) {
          setFeedback({ text: `${label} nicht angekommen`, state: "error" });
          setNotice(data?.error ?? "Das hat nicht geklappt. Versuche es erneut.");
          void refresh();
          return;
        }
        setState((prev) =>
          prev && prev.seq > (data.state as RemoteStateView).seq ? prev : (data.state as RemoteStateView),
        );
      } catch {
        setConnection("lost");
        setFeedback({ text: `${label} nicht angekommen`, state: "error" });
        setNotice("Keine Verbindung.");
      } finally {
        pending.current = Math.max(0, pending.current - 1);
      }
    },
    [canControl, refresh],
  );

  // Aufgabenliste: eigene, kleine Abfrage mit Suche, Filtern und Seiten.
  const loadTasks = useCallback(
    async (offset = 0, append = false) => {
      if (append && taskMoreBusy) return;
      if (append) setTaskMoreBusy(true);
      else setTaskBusy(true);
      setTaskError(null);
      taskAbort.current?.abort();
      const controller = new AbortController();
      taskAbort.current = controller;
      const requestId = ++taskRequestId.current;
      const params = new URLSearchParams({ view: "tasks", scope: taskScope, offset: String(offset) });
      if (taskQuery.trim()) params.set("q", taskQuery.trim());
      if (taskPerson) params.set("person", taskPerson);
      if (taskArea) params.set("area", taskArea);
      try {
        const res = await fetch(`/api/tv/remote?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as (RemoteTaskPage & { error?: string }) | null;
        if (!res.ok || !data || !Array.isArray(data.items)) {
          throw new Error(data?.error ?? "status");
        }
        if (requestId !== taskRequestId.current) return;
        setTaskFilters(data.filters ?? { people: [], areas: [] });
        setTaskTotal(data.total ?? 0);
        setTaskHasMore(Boolean(data.hasMore));
        setTaskItems((prev) => (append ? [...prev, ...data.items] : data.items));
      } catch (error) {
        if (controller.signal.aborted || requestId !== taskRequestId.current) return;
        setTaskError(
          append
            ? "Weitere Aufgaben konnten nicht geladen werden."
            : "Aufgaben konnten nicht geladen werden.",
        );
        if (!append) {
          // Beim ersten Laden gilt der Fehlerzustand, nicht die alte Liste.
          setTaskItems([]);
          setTaskHasMore(false);
          setTaskTotal(0);
        }
      } finally {
        if (taskAbort.current === controller) {
          setTaskBusy(false);
          setTaskMoreBusy(false);
        }
      }
    },
    [taskArea, taskMoreBusy, taskPerson, taskQuery, taskScope],
  );
  const loadTasksRef = useRef(loadTasks);
  loadTasksRef.current = loadTasks;

  // Beim Öffnen, bei jeder Suche und jedem Filter: kurz warten, dann neu laden.
  useEffect(() => {
    if (!tasksOpen || !poll.paired) return;
    // Sofort als „lädt“ kennzeichnen: der kurze Takt vor der Abfrage darf
    // nicht als leerer Zustand erscheinen (weder am Handy noch in Prüfungen).
    setTaskBusy(true);
    const id = window.setTimeout(() => {
      void loadTasksRef.current(0, false);
    }, 220);
    return () => window.clearTimeout(id);
  }, [tasksOpen, poll.paired, taskArea, taskPerson, taskQuery, taskScope]);

  // Offene Liste: Seite hinter der Aufgabenfläche nicht mitscrollen, Escape schließt.
  useEffect(() => {
    if (!tasksOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTasksOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      taskAbort.current?.abort();
    };
  }, [tasksOpen]);

  const markSwiped = () => {
    suppressClick.current = true;
    if (suppressTimer.current) window.clearTimeout(suppressTimer.current);
    // Nur den Klick verwerfen, der auf denselben Wisch folgt – nicht den
    // nächsten echten Tipp.
    suppressTimer.current = window.setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  };

  const preview = poll.preview;
  const lost = connection === "lost";
  const online = connection === "ok" && Boolean(preview?.online);
  const tvGone = !lost && poll.paired && poll.allowed && !online;
  const showLost = lost || tvGone;
  // Auch ohne Verbindung bleibt das letzte Bild stehen; der Hinweis oben sagt,
  // dass die Verbindung weg ist.
  const onStart = preview?.stage === "start";
  const focus: StartCardId = state && isStartCard(state.focus) ? state.focus : "heute";
  const focusCard = startCard(focus);
  const lockedBy = poll.controllerName;

  const swipeCard = useCallback(
    (dir: "left" | "right") => {
      if (!canControl) return;
      const next = startCardStep(focus, dir);
      void send({ kind: "card", card: next });
    },
    [canControl, focus, send],
  );

  // Kein toter Knopf: Steht der TV am Start (nav null/start/back), führt
  // „Zurück“ zur ersten Karte („Heute“), wenn eine andere Karte fokussiert
  // ist. Steht er dort schon auf „Heute“, sind „Zurück“ und „Start“ sichtbar
  // abgeschaltet (aria-disabled) statt wirkungslos.
  const navAmStart = state?.nav === null || state?.nav === "start" || state?.nav === "back";
  const backAktiv = canControl && !(navAmStart && focus === "heute");
  const startAktiv = canControl && !(navAmStart && focus === "heute");
  const goBack = useCallback(() => {
    if (!backAktiv) return;
    void send(navAmStart ? { kind: "card", card: "heute" } : { kind: "back" });
  }, [backAktiv, navAmStart, send]);

  // Jede Berührung auf einem Knopf zeigt sofort einen gedrückt-Zustand
  // (data-tvrc-gedrueckt, gelb umrandet, 180 ms) und vibriert, wo das Gerät
  // es kann – auch bei Knöpfen, die keinen TV-Befehl schicken.
  const tippFeedback = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const ziel = (event.target as Element | null)?.closest?.("button, a");
    if (!ziel) return;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(8);
    } catch {
      // Kein Vibrationsmotor: egal.
    }
    const alt = ziel.getAttribute("data-tvrc-gedrueckt-timer");
    if (alt) window.clearTimeout(Number(alt));
    ziel.setAttribute("data-tvrc-gedrueckt", "");
    const timer = window.setTimeout(() => {
      ziel.removeAttribute("data-tvrc-gedrueckt");
      ziel.removeAttribute("data-tvrc-gedrueckt-timer");
    }, 180);
    ziel.setAttribute("data-tvrc-gedrueckt-timer", String(timer));
  }, []);

  const openTasks = useCallback(() => {
    setTaskBusy(true);
    setTaskError(null);
    setTasksOpen(true);
  }, []);

  const resetTrack = () => {
    const s = track.current;
    s.pointers.clear();
    s.start = null;
    s.end = null;
    s.primaryId = null;
    s.maxPointers = 0;
    s.captured = false;
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const s = track.current;
    const point = { x: event.clientX, y: event.clientY };
    if (s.pointers.size === 0) {
      s.start = point;
      s.end = point;
      s.primaryId = event.pointerId;
      s.startedAt = performance.now();
      s.maxPointers = 1;
      s.captured = false;
    } else {
      s.maxPointers = Math.max(s.maxPointers, s.pointers.size + 1);
    }
    s.pointers.set(event.pointerId, point);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const s = track.current;
    if (!s.pointers.has(event.pointerId)) return;
    const point = { x: event.clientX, y: event.clientY };
    s.pointers.set(event.pointerId, point);
    if (event.pointerId === s.primaryId && s.start) {
      s.end = point;
    }
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const s = track.current;
    if (!s.pointers.has(event.pointerId)) return;
    const point = { x: event.clientX, y: event.clientY };
    if (event.pointerId === s.primaryId) s.end = point;
    s.pointers.delete(event.pointerId);
    if (s.pointers.size > 0) return;

    const start = s.start;
    const end = s.end ?? point;
    const maxPointers = s.maxPointers;
    resetTrack();
    if (!start) return;
    const dx = end.x - start.x;
    const dy = end.y - start.y;

    if (maxPointers >= 2) {
      const two = classifyTwoFinger(dx, dy);
      if (two) {
        markSwiped();
        goBack();
      }
      return;
    }

    // Zurück-Geste: vom linken Rand nach rechts wischen.
    if (start.x <= EDGE_PX && dx >= EDGE_SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      markSwiped();
      goBack();
      return;
    }

    // Wischen wechselt die Karte.
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.15) {
      markSwiped();
      swipeCard(dx < 0 ? "left" : "right");
    }
  };

  const onMirrorKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      swipeCard("right");
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      swipeCard("left");
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (canControl) void send({ kind: "open", card: focus });
    } else if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      goBack();
    }
  };

  const reconnect = async () => {
    if (reconnectBusy) return;
    setReconnectBusy(true);
    await refresh();
    setReconnectBusy(false);
  };

  // W8 P4: sichtbarer Startfokus auf der Fernbedienung (erstes Ziel, sonst der Spiegel).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const timer = window.setTimeout(() => {
      const aktiv = document.activeElement;
      if (aktiv && aktiv !== document.body && aktiv !== document.documentElement) return;
      const ziel =
        root.querySelector<HTMLElement>(
          "button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])",
        ) ?? root.querySelector<HTMLElement>("[data-tvrc-mirror]");
      ziel?.focus({ preventScroll: true });
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);

  if (!poll.allowed) {
    return (
      <main ref={rootRef} className="tvrc tvrc--plain">
        <p className="tvrc__brand">
          <BrandLockup markSize={22} />
        </p>
        <h1 className="tvrc__title">TV steuern</h1>
        <p className="tvrc__text">Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.</p>
        <Link className="tvrc__open" href="/">
          Zur Startseite
        </Link>
      </main>
    );
  }

  if (!poll.paired) {
    return (
      <main ref={rootRef} className="tvrc tvrc--plain">
        <p className="tvrc__brand">
          <BrandLockup markSize={22} />
        </p>
        <h1 className="tvrc__title">Mit dem TV verbinden</h1>
        <p className="tvrc__text">Dieses Handy ist noch nicht gekoppelt.</p>
        <Link className="tvrc__open" href="/fernbedienung">
          Code eingeben
        </Link>
      </main>
    );
  }

  const pageCard = startCard(cardForStage(preview?.stage, focus));
  // Der Spiegel bleibt auf der Startreihe; die geöffnete Karte ist dort aktiv.
  const activeCard = onStart ? focusCard : pageCard;
  const activeArt = startArt(activeCard.slug);
  const detailCard = activeCard;
  const detailTitle = onStart ? activeCard.titel : preview?.title || pageCard.titel;
  const detailSatz = detailTitle === "Einstellungen" ? "Nur Anzeige am Fernseher." : detailCard.satz;
  const openActive = () => {
    if (canControl) void send({ kind: "open", card: activeCard.slug });
  };
  const merken = (href: string) => {
    setLetzteWahl(href);
    try {
      window.localStorage.setItem(LETZTE_WAHL_KEY, href);
    } catch {
      // Ohne Speicher bleibt die Auswahl nur für diese Sitzung.
    }
  };
  const runAction = (href: string) => {
    if (!canControl) return;
    if (SCHNELLWAHL.some((ziel) => ziel.href === href)) merken(href);
    void send({ kind: "goto", href, card: pageCard.slug });
  };
  const runQuick = (ziel: (typeof SCHNELLWAHL)[number]) => {
    if (!canControl) return;
    merken(ziel.href);
    void send({ kind: "goto", href: ziel.href, card: ziel.card });
  };
  const runNeu = (ziel: (typeof NEU_ZIELE)[number]) => {
    if (!canControl) return;
    void send({ kind: "goto", href: ziel.href, card: ziel.card });
  };

  return (
    <main
      ref={rootRef}
      className="tvrc"
      data-tvrc
      data-locked={canControl ? "false" : "true"}
      data-tvrc-connection={connection}
      data-tvrc-last-choice={letzteWahl ?? ""}
      onPointerDownCapture={tippFeedback}
    >
      {!canControl ? (
        <p className="tvrc__lock" role="status" data-tvrc-lock>
          {lockedBy ? `${lockedBy} steuert gerade` : "Ein anderes Handy steuert gerade"}
        </p>
      ) : null}

      {showLost ? (
        <section className="tvrc__lost" role="alert" data-tvrc-lost>
          <p>
            {lost
              ? "Verbindung weg. Neuer Versuch läuft automatisch."
              : "TV nicht verbunden."}
          </p>
          <button
            type="button"
            className="tvrc__reconnect"
            data-tvrc-reconnect
            disabled={reconnectBusy}
            onClick={() => void reconnect()}
          >
            {reconnectBusy ? "Verbinde …" : "Neu verbinden"}
          </button>
        </section>
      ) : null}

      <section
        className="tvrc__mirror"
        data-tvrc-mirror
        data-view={onStart ? "start" : "page"}
        data-lost={showLost ? "true" : "false"}
        role="application"
        tabIndex={0}
        aria-label="TV-Bild. Wischen wechselt die Karte, Tippen öffnet sie am TV."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={resetTrack}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={onMirrorKey}
      >
        <div className="tvrc__screen" data-tvrc-screen="start">
          <div className="tvrc__bg" aria-hidden="true">
            <img src={heroBild(artOf(activeCard)).src} srcSet={heroBild(artOf(activeCard)).srcSet} sizes="100vw" width={heroBild(artOf(activeCard)).width} height={heroBild(artOf(activeCard)).height} alt="" draggable={false} fetchPriority="high" />
          </div>
          <div className="tvrc__scrim" aria-hidden="true" />

          <header className="tvrc__head">
            <span className="tvrc__wordmark">
              <span className="tvrc__mark" aria-hidden="true" />
              HAUSBOARD
            </span>
            <TvClock className="tvrc__clock" />
          </header>

          <div className="tvrc__hero">
            <p className="tvrc__date">{datum || "\u00a0"}</p>
            <h2 className="tvrc__mirrortitle" data-tvrc-mirror-title>
              {activeCard.titel}
            </h2>
            <span className="tvrc__rule" aria-hidden="true" />
            <p className="tvrc__status">{activeArt.status}</p>
          </div>

          <nav className="tvrc__cards" aria-label="Karten">
            {START_CARDS.map((card) => {
              const active = card.slug === activeCard.slug;
              return (
                <button
                  key={card.slug}
                  type="button"
                  className={active ? "tvrc__card is-active" : "tvrc__card"}
                  data-tvrc-card={card.slug}
                  data-active={active ? "true" : "false"}
                  aria-pressed={active}
                  aria-label={`${card.titel} öffnen`}
                  onClick={() => {
                    if (suppressClick.current || !canControl) return;
                    void send({ kind: "open", card: card.slug });
                  }}
                >
                  <span className="tvrc__frame">
                    <img src={heroBild(artOf(card)).src} srcSet={heroBild(artOf(card)).srcSet} sizes="30vw" width={heroBild(artOf(card)).width} height={heroBild(artOf(card)).height} alt="" draggable={false} loading="lazy" />
                    <span className="tvrc__cardtitle">{card.titel}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {canControl && !showLost ? (
        <section className="tvrc__quick" data-tvrc-quick aria-label="Schnellwahl">
          <h2 className="tvrc__quicktitle">Schnellwahl</h2>
          <div className="tvrc__quickgrid">
            {SCHNELLWAHL.map((ziel) => {
              const aktiv = letzteWahl === ziel.href;
              return (
                <button
                  key={ziel.id}
                  type="button"
                  className="tvrc__quickbtn"
                  data-tvrc-quick-btn={ziel.id}
                  data-tvrc-quick-href={ziel.href}
                  data-active={aktiv ? "true" : "false"}
                  aria-pressed={aktiv}
                  onClick={() => runQuick(ziel)}
                >
                  {ziel.label}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {canControl && !showLost ? (
        <section className="tvrc__quick tvrc__quick--neu" data-tvrc-neu aria-label="Alltag">
          <h2 className="tvrc__quicktitle">Alltag</h2>
          <div className="tvrc__quickgrid tvrc__neugrid">
            {NEU_ZIELE.map((ziel) => (
              <button
                key={ziel.id}
                type="button"
                className="tvrc__quickbtn"
                data-tvrc-neu-btn={ziel.id}
                data-tvrc-neu-href={ziel.href}
                onClick={() => runNeu(ziel)}
              >
                {ziel.label}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="tvrc__detail" data-tvrc-detail aria-label={`Karte ${detailCard.titel}`}>
        <div className="tvrc__detailhead">
          <h1 className="tvrc__detailtitle" data-tvrc-pagetitle>
            {detailTitle}
          </h1>
          <p className="tvrc__detailsatz">{detailSatz}</p>
        </div>
        {canControl && !showLost ? (
          <div className="tvrc__actions">
            {onStart ? (
              <button
                type="button"
                className="tvrc__primary"
                data-tvrc-open
                aria-disabled={!canControl}
                onClick={openActive}
              >
                Am TV öffnen
              </button>
            ) : null}
            {detailCard.aktionen.length > 0 ? (
              <div className="tvrc__actionrow" role="group" aria-label={`Aktionen ${detailCard.titel}`}>
                {detailCard.aktionen.map((action) => (
                  <button
                    key={action.href}
                    type="button"
                    className="tvrc__action"
                    data-tvrc-action={action.href}
                    aria-disabled={!canControl}
                    onClick={() => runAction(action.href)}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            ) : null}
            {initial.isAdmin ? (
              <button
                type="button"
                className="tvrc__offen"
                data-tvrc-open-offen
                aria-disabled={!canControl}
                onClick={() => runAction("/tv/offen")}
              >
                Offene Aufgaben am TV
              </button>
            ) : null}
          </div>
        ) : null}
        {initial.isAdmin ? (
          <section
            className="tvrc__guest"
            data-tvrc-guest
            data-guest-allowed={guest.erlaubt === null ? "unknown" : guest.erlaubt ? "true" : "false"}
            aria-label="Gäste-Steuerung"
          >
            <p className="tvrc__gueststate" data-tvrc-guest-state role="status">
              {guest.erlaubt === null
                ? "Wird geladen"
                : guest.erlaubt
                  ? "Gäste dürfen den TV steuern."
                  : "Gäste sind gesperrt."}
            </p>
            <button
              type="button"
              className="tvrc__guestbtn"
              data-tvrc-guest-toggle
              disabled={guest.busy || guest.erlaubt === null}
              onClick={() => void guest.umschalten(!guest.erlaubt)}
            >
              {guest.busy ? "Speichert" : guest.erlaubt ? "Gäste sperren" : "Gast freigeben"}
            </button>
          </section>
        ) : null}
        {initial.isAdmin && guest.fehler ? (
          <p className="tvrc__notice" role="alert" data-tvrc-guest-error>
            {guest.fehler}
          </p>
        ) : null}
      </section>

      {canControl && !showLost ? (
        <section className="tvrc__pad" data-tvrc-pad aria-label="Steuerung TV">
          <div className="tvrc__padhead">
            <h2 className="tvrc__padtitle">Steuerung</h2>
            <p
              className="tvrc__padfeedback"
              data-tvrc-feedback
              data-state={feedback.state}
              role="status"
              aria-live="polite"
            >
              {feedback.text}
            </p>
          </div>
          <div className="tvrc__padgrid">
            <button
              type="button"
              className="tvrc__padbtn tvrc__padbtn--up"
              data-tvrc-pad-btn="up"
              onClick={() => void send({ kind: "dpad", dir: "up" })}
            >
              Hoch
            </button>
            <button
              type="button"
              className="tvrc__padbtn tvrc__padbtn--left"
              data-tvrc-pad-btn="left"
              onClick={() => void send({ kind: "dpad", dir: "left" })}
            >
              Links
            </button>
            <button
              type="button"
              className="tvrc__padbtn tvrc__padbtn--ok"
              data-tvrc-pad-btn="ok"
              onClick={() => void send({ kind: "ok" })}
            >
              OK
            </button>
            <button
              type="button"
              className="tvrc__padbtn tvrc__padbtn--right"
              data-tvrc-pad-btn="right"
              onClick={() => void send({ kind: "dpad", dir: "right" })}
            >
              Rechts
            </button>
            <button
              type="button"
              className="tvrc__padbtn tvrc__padbtn--down"
              data-tvrc-pad-btn="down"
              onClick={() => void send({ kind: "dpad", dir: "down" })}
            >
              Runter
            </button>
          </div>
          <div className="tvrc__padrow" role="group" aria-label="Ton und Pause">
            <button
              type="button"
              className="tvrc__padbtn"
              data-tvrc-pad-btn="leiser"
              onClick={() => void send({ kind: "volume", delta: -1 })}
            >
              Leiser
            </button>
            <button
              type="button"
              className="tvrc__padbtn"
              data-tvrc-pad-btn="pause"
              onClick={() => void send({ kind: "pause" })}
            >
              Pause
            </button>
            <button
              type="button"
              className="tvrc__padbtn"
              data-tvrc-pad-btn="lauter"
              onClick={() => void send({ kind: "volume", delta: 1 })}
            >
              Lauter
            </button>
          </div>
        </section>
      ) : null}

      {notice && !showLost ? (
        <p className="tvrc__notice" role="status">
          {notice}
        </p>
      ) : null}

      {tasksOpen ? (
        <section
          className="tvrc__tasks"
          data-tvrc-tasks
          data-busy={taskBusy ? "true" : "false"}
          aria-busy={taskBusy}
          role="dialog"
          aria-modal="true"
          aria-label="Aufgaben"
        >
          <header className="tvrc__taskshead">
            <h2 className="tvrc__taskstitle">Aufgaben</h2>
            <button
              type="button"
              className="tvrc__tasksclose"
              data-tvrc-tasks-close
              onClick={() => setTasksOpen(false)}
            >
              Schließen
            </button>
          </header>

          <div className="tvrc__taskcontrols">
            <div className="tvrc__searchrow">
              <input
                type="text"
                inputMode="search"
                className="tvrc__search"
                data-tvrc-task-search
                placeholder="Aufgabe suchen"
                aria-label="Aufgabe suchen"
                value={taskQuery}
                onChange={(event) => setTaskQuery(event.target.value)}
              />
              <button
                type="button"
                className="tvrc__taskclear"
                data-tvrc-task-clear
                aria-label="Suche löschen"
                disabled={taskQuery.length === 0}
                onClick={() => setTaskQuery("")}
              >
                Löschen
              </button>
            </div>

            <div className="tvrc__scope" role="group" aria-label="Umfang">
              <button
                type="button"
                className="tvrc__scope-btn"
                data-tvrc-scope="open"
                aria-pressed={taskScope === "open"}
                onClick={() => setTaskScope("open")}
              >
                Offen
              </button>
              <button
                type="button"
                className="tvrc__scope-btn"
                data-tvrc-scope="all"
                aria-pressed={taskScope === "all"}
                onClick={() => setTaskScope("all")}
              >
                Alle
              </button>
            </div>

            <div className="tvrc__selects">
              <label className="tvrc__select">
                <span>Person</span>
                <select
                  data-tvrc-filter-person
                  value={taskPerson}
                  onChange={(event) => setTaskPerson(event.target.value)}
                >
                  <option value="">Alle Personen</option>
                  {taskFilters.people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                  <option value="none">Ohne Zuständigkeit</option>
                </select>
              </label>
              <label className="tvrc__select">
                <span>Raum</span>
                <select
                  data-tvrc-filter-area
                  value={taskArea}
                  onChange={(event) => setTaskArea(event.target.value)}
                >
                  <option value="">Alle Räume</option>
                  {taskFilters.areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="tvrc__taskcount" data-tvrc-task-count>
              {taskBusy && taskItems.length === 0
                ? "Lade Aufgaben …"
                : `${taskTotal} ${taskTotal === 1 ? "Aufgabe" : "Aufgaben"}`}
            </p>
          </div>

          <div className="tvrc__tasklist" data-tvrc-tasklist>
            {taskError && taskItems.length === 0 ? (
              <div className="tvrc__taskerror" data-tvrc-task-error role="alert">
                <p>{taskError}</p>
                <button
                  type="button"
                  className="tvrc__taskretry"
                  data-tvrc-task-retry
                  onClick={() => void loadTasks(0, false)}
                >
                  Nochmal versuchen
                </button>
              </div>
            ) : taskBusy && taskItems.length === 0 ? (
              <p className="tvrc__tasknote">Lade Aufgaben …</p>
            ) : taskItems.length === 0 && !taskBusy ? (
              <div className="tvrc__taskempty" data-tvrc-task-empty>
                <p>
                  {taskQuery.trim() || taskPerson || taskArea
                    ? "Nichts gefunden."
                    : taskScope === "open"
                      ? "Keine offenen Aufgaben."
                      : "Keine Aufgaben vorhanden."}
                </p>
                {!(taskQuery.trim() || taskPerson || taskArea) && taskScope === "open" ? (
                  <p className="tvrc__tasknote">
                    Alle Aufgaben sind erledigt oder nicht fällig. Unter „Alle“ stehen sie trotzdem.
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                {taskItems.map((item) => {
                  const assignee =
                    item.assigneeName ??
                    (item.ownerNames.length > 0 ? item.ownerNames.join(", ") : "Ohne Zuständigkeit");
                  return (
                    <article key={item.id} className="tvrc__task" data-tvrc-task={item.id}>
                      <div className="tvrc__tasktext">
                        <h3 className="tvrc__tasktitle">{item.title}</h3>
                        <p className="tvrc__taskmeta">{item.meta}</p>
                        <p className="tvrc__taskstate">
                          <span>{item.stateLabel}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{assignee}</span>
                        </p>
                      </div>
                      {item.canShowOnTv && canControl ? (
                        <button
                          type="button"
                          className="tvrc__taskshow"
                          data-tvrc-task-show={item.id}
                          onClick={() => {
                            void send({ kind: "task", taskId: item.id, title: item.title, meta: item.meta });
                            setTasksOpen(false);
                          }}
                        >
                          Am TV zeigen
                        </button>
                      ) : null}
                    </article>
                  );
                })}
                {taskError ? (
                  <div className="tvrc__taskerror" role="alert">
                    <p>{taskError}</p>
                    <button
                      type="button"
                      className="tvrc__taskretry"
                      data-tvrc-task-retry-more
                      onClick={() => void loadTasks(taskItems.length, true)}
                    >
                      Nochmal versuchen
                    </button>
                  </div>
                ) : null}
                {taskHasMore ? (
                  <button
                    type="button"
                    className="tvrc__taskmore"
                    data-tvrc-task-more
                    disabled={taskMoreBusy}
                    onClick={() => void loadTasks(taskItems.length, true)}
                  >
                    {taskMoreBusy ? "Lädt …" : "Mehr laden"}
                  </button>
                ) : taskItems.length > 0 ? (
                  <p className="tvrc__taskend" data-tvrc-task-end>
                    Alle {taskTotal} Aufgaben geladen.
                  </p>
                ) : null}
              </>
            )}
          </div>
        </section>
      ) : null}

      <footer className={initial.isAdmin ? "tvrc__bar" : "tvrc__bar tvrc__bar--zwei"}>
        <button
          type="button"
          className="tvrc__top"
          data-tvrc-back
          aria-disabled={!backAktiv}
          onClick={goBack}
        >
          Zurück
        </button>
        {initial.isAdmin ? (
          <button
            type="button"
            className="tvrc__top"
            data-tvrc-tasks-open
            aria-haspopup="dialog"
            aria-expanded={tasksOpen}
            onClick={openTasks}
          >
            Aufgaben
          </button>
        ) : null}
        <button
          type="button"
          className="tvrc__top"
          data-tvrc-start
          aria-disabled={!startAktiv}
          onClick={() => {
            if (startAktiv) void send({ kind: "start" });
          }}
        >
          Start
        </button>
      </footer>
    </main>
  );
}
