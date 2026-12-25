"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLockup } from "@/components/brand";
import {
  TV_MIRROR_COOKIE,
  applyRemoteCommand,
  type RemotePoll,
  type RemoteStateView,
  type TvRemoteCommand,
} from "@/lib/tv/remote";
import { classifyTwoFinger } from "@/lib/tv/remoteGesture";
import {
  START_CARDS,
  isStartCard,
  isTvMirrorPath,
  startCard,
  startCardStep,
  type StartCardId,
} from "@/lib/tv/startCards";
import "./tv-remote-start.css";

const POLL_MS = 400;
const SWIPE_MIN_PX = 30;
const EDGE_PX = 28;
const EDGE_SWIPE_PX = 64;
/** Virtuelle TV-Fläche im Spiegel; wird maßstabsgetreu auf die Handybreite verkleinert. */
const TV_VIEW_W = 960;
const TV_VIEW_H = 900;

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

/** Welche Karte gehört zu einer TV-Seite? Für das gespiegelte Seitenbild. */
function cardForStage(stage: string | undefined, focus: StartCardId): StartCardId {
  if (stage === "heute") return "heute";
  if (stage === "essen") return "essen";
  if (stage === "haus") return "haus";
  if (stage === "haushalt" || stage === "haus3d" || stage === "muell" || stage === "tvmuell") return "haus";
  if (stage === "spiele") return "spiele";
  if (stage === "uebersicht" || stage === "budget" || stage === "chronik") return "tv";
  return focus;
}

/** Welche TV-Seite zeigt der Spiegel? Seite aus dem letzten Befehl, sonst die Kartenwurzel. */
function mirrorHrefFor(nav: string | null | undefined, stage: string | undefined, focus: StartCardId): string {
  if (nav && nav.startsWith("goto:")) {
    const href = nav.slice(5);
    if (isTvMirrorPath(href)) return href;
  }
  if (nav && nav.startsWith("open:")) {
    const card = nav.slice(5);
    if (isStartCard(card)) return startCard(card).href;
  }
  return startCard(cardForStage(stage, focus)).href;
}

/**
 * Fernbedienung am Handy: zeigt dasselbe Bild wie der TV (Karten und Fokus).
 * Wischen wechselt die Karte, Tippen öffnet sie am TV, Zurück und Start stehen
 * oben. Das zuletzt gekoppelte Handy steuert; ein älteres sieht ruhig zu.
 */
export default function TvRemote({ initial }: { initial: TvRemoteInitial }) {
  const [poll, setPoll] = useState<RemotePoll>(initial.poll);
  const [state, setState] = useState<RemoteStateView | null>(initial.poll.state);
  const [connection, setConnection] = useState<"ok" | "lost">("ok");
  const [reconnectBusy, setReconnectBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const pending = useRef(0);
  const mirrorRef = useRef<HTMLElement | null>(null);
  const [mirrorW, setMirrorW] = useState(390);
  const [mirrorReady, setMirrorReady] = useState(false);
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
    return () => {
      window.clearInterval(id);
      if (suppressTimer.current) window.clearTimeout(suppressTimer.current);
    };
  }, [refresh]);

  // Erst das Spiegel-Kennzeichen setzen, dann den TV-Inhalt laden.
  useEffect(() => {
    document.cookie = `${TV_MIRROR_COOKIE}=1; path=/; max-age=28800; SameSite=Lax`;
    setMirrorReady(true);
  }, []);

  // Der Spiegel füllt oben die volle Breite; die TV-Fläche wird darauf skaliert.
  useEffect(() => {
    const el = mirrorRef.current;
    if (!el) return;
    const update = () => setMirrorW(Math.max(1, el.clientWidth));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const canControl = poll.allowed && poll.paired && poll.canControl !== false;

  const send = useCallback(
    async (command: TvRemoteCommand) => {
      if (!canControl) return;
      try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          navigator.vibrate(8);
        }
      } catch {
        // Kein Vibrationsmotor: egal.
      }
      setNotice(null);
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
          setNotice(data?.error ?? "Das hat nicht geklappt. Versuche es erneut.");
          void refresh();
          return;
        }
        setState((prev) =>
          prev && prev.seq > (data.state as RemoteStateView).seq ? prev : (data.state as RemoteStateView),
        );
      } catch {
        setConnection("lost");
        setNotice("Keine Verbindung.");
      } finally {
        pending.current = Math.max(0, pending.current - 1);
      }
    },
    [canControl, refresh],
  );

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
  const activeCard = startCard(focus);
  const lockedBy = poll.controllerName;

  const swipeCard = useCallback(
    (dir: "left" | "right") => {
      if (!canControl) return;
      const next = startCardStep(focus, dir);
      void send({ kind: "card", card: next });
    },
    [canControl, focus, send],
  );

  const goBack = useCallback(() => {
    if (!canControl) return;
    void send({ kind: "back" });
  }, [canControl, send]);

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

  if (!poll.allowed) {
    return (
      <main className="tvrc tvrc--plain">
        <p className="tvrc__brand">
          <BrandLockup markSize={22} />
        </p>
        <h1 className="tvrc__title">TV steuern</h1>
        <p className="tvrc__text">Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.</p>
      </main>
    );
  }

  if (!poll.paired) {
    return (
      <main className="tvrc tvrc--plain">
        <p className="tvrc__brand">
          <BrandLockup markSize={22} />
        </p>
        <h1 className="tvrc__title">Mit dem TV verbinden</h1>
        <p className="tvrc__text">Dieses Handy ist noch nicht gekoppelt.</p>
        <Link className="tvrc__open" href="/koppeln">
          Code eingeben
        </Link>
      </main>
    );
  }

  const pageCard = startCard(cardForStage(preview?.stage, focus));
  const mirrorHref = mirrorHrefFor(state?.nav, preview?.stage, focus);
  const mirrorH = Math.max(180, Math.round((mirrorW * TV_VIEW_H) / TV_VIEW_W));
  const mirrorScale = mirrorW / TV_VIEW_W;
  const detailCard = onStart ? activeCard : pageCard;
  const detailTitle = onStart ? activeCard.titel : preview?.title || pageCard.titel;
  const openActive = () => {
    if (canControl) void send({ kind: "open", card: activeCard.slug });
  };
  const runAction = (href: string) => {
    if (canControl) void send({ kind: "goto", href, card: pageCard.slug });
  };

  return (
    <main className="tvrc" data-tvrc data-locked={canControl ? "false" : "true"}>
      {!canControl ? (
        <p className="tvrc__lock" role="status" data-tvrc-lock>
          {lockedBy ? `${lockedBy} steuert gerade` : "Ein anderes Handy steuert gerade"}
        </p>
      ) : null}

      {showLost ? (
        <section className="tvrc__lost" role="alert" data-tvrc-lost>
          <p>{lost ? "Verbindung weg." : "TV nicht verbunden."}</p>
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
        ref={mirrorRef}
        className="tvrc__mirror"
        data-tvrc-mirror
        data-view={onStart ? "start" : "page"}
        data-lost={showLost ? "true" : "false"}
        style={{ height: `${mirrorH}px` }}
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
        {onStart ? (
          <div className="tvrc__screen" data-tvrc-screen="start">
            <div className="tvrc__bg" aria-hidden="true">
              <img src={activeCard.bg} alt="" draggable={false} />
            </div>
            <div className="tvrc__cards" role="list" aria-label="Karten">
              {START_CARDS.map((card) => {
                const active = card.slug === focus;
                return (
                  <button
                    key={card.slug}
                    type="button"
                    role="listitem"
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
                      <img src={card.art} alt="" draggable={false} />
                    </span>
                    <span className="tvrc__cardtitle">{card.titel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="tvrc__screen tvrc__screen--page" data-tvrc-screen="page">
            {mirrorReady ? (
              <div
                className="tvrc__tvviewport"
                aria-hidden="true"
                style={{
                  width: `${TV_VIEW_W}px`,
                  height: `${TV_VIEW_H}px`,
                  transform: `scale(${mirrorScale})`,
                }}
              >
                <iframe
                  key={mirrorHref}
                  className="tvrc__tvframe"
                  src={`${mirrorHref}?spiegel=1`}
                  title={`TV-Bild: ${pageCard.titel}`}
                  sandbox="allow-same-origin allow-scripts"
                  tabIndex={-1}
                  data-tvrc-iframe
                />
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="tvrc__detail" data-tvrc-detail aria-label={`Karte ${detailCard.titel}`}>
        <div className="tvrc__detailimg" aria-hidden="true">
          <img src={detailCard.bg} alt="" draggable={false} />
        </div>
        <div className="tvrc__detailhead">
          <h1 className="tvrc__detailtitle" data-tvrc-pagetitle>
            {detailTitle}
          </h1>
          <p className="tvrc__detailsatz">{detailCard.satz}</p>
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
          </div>
        ) : null}
      </section>

      {notice && !showLost ? (
        <p className="tvrc__notice" role="status">
          {notice}
        </p>
      ) : null}

      <footer className="tvrc__bar">
        <button
          type="button"
          className="tvrc__top"
          data-tvrc-back
          aria-disabled={!canControl}
          onClick={goBack}
        >
          Zurück
        </button>
        <button
          type="button"
          className="tvrc__top"
          data-tvrc-start
          aria-disabled={!canControl}
          onClick={() => {
            if (canControl) void send({ kind: "start" });
          }}
        >
          Start
        </button>
      </footer>
    </main>
  );
}
