"use client";

/**
 * TV-Startbildschirm (/tv): ruhiges Hauptmenü mit vollflächiger Keyart.
 * Eigene Hülle: Wortzeichen HAUSBOARD oben links, Uhr oben rechts, links
 * Datum, großer Titel, Messingstrich, Status und offene Aufgaben; unten
 * genau eine Kartenreihe mit den fünf Bereichen und darunter im Layout
 * „Lobby öffnen“. Pfeiltasten links/rechts wechseln die Karte mit Umlauf,
 * runter/hoch wechseln zwischen Karte und Lobby-Knopf, OK/Enter öffnet.
 * Kein Scrollen, kein Leuchtschein, kein blauer Fokusrahmen.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { BuehneKarte } from "./Buehne";
import { isStartCard, type StartCardId } from "@/lib/tv/startCards";
import { startArt } from "@/lib/tv/startArt";
import "./tv-start.css";

const REPORT_MS = 1000;
const SYNC_MS = 250;

interface RemoteStartState {
  seq?: number;
  focus?: string;
  mode?: string;
}

function uhrzeitJetzt(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function datumLangJetzt(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export default function TvStart({
  karten,
  lobbyHref = "/tv/lobby",
}: {
  karten: BuehneKarte[];
  lobbyHref?: string;
}) {
  const [aktiv, setAktiv] = useState(0);
  const [uhr, setUhr] = useState("--:--");
  const [datum, setDatum] = useState("");
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const lobbyRef = useRef<HTMLAnchorElement | null>(null);
  const aktivRef = useRef(0);
  // Nach einer eigenen Pfeiltaste kurz nicht vom Handy-Stand überschreiben.
  const lokalBisRef = useRef(0);
  const karte = karten[Math.min(aktiv, Math.max(karten.length - 1, 0))];
  const art = startArt(karte?.slug ?? "");

  useEffect(() => {
    const tick = () => {
      setUhr(uhrzeitJetzt());
      setDatum(datumLangJetzt());
    };
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, []);

  const keyOf = (index: number) => karten[index]?.slug ?? "";
  const indexOfCard = useCallback(
    (card: StartCardId) => karten.findIndex((entry) => entry.slug === card),
    [karten],
  );

  const sendKey = useCallback((command: Record<string, unknown>, keep = false) => {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function" && keep) {
      // Klick auf eine Karte: der Übergang soll den Befehl nicht abschneiden.
      const blob = new Blob([JSON.stringify({ command, keepController: keep })], {
        type: "application/json",
      });
      if (navigator.sendBeacon("/api/tv/key", blob)) return;
    }
    void fetch("/api/tv/key", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ command, keepController: keep }),
      cache: "no-store",
      keepalive: keep,
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  // Beim Laden liegt der Fokus auf der aktiven Karte.
  useEffect(() => {
    refs.current[Math.min(aktivRef.current, Math.max(karten.length - 1, 0))]?.focus({
      preventScroll: true,
    });
  }, [karten.length]);

  const setzeAktiv = useCallback(
    (index: number, focusDom: boolean) => {
      if (karten.length === 0) return;
      const n = ((index % karten.length) + karten.length) % karten.length;
      aktivRef.current = n;
      setAktiv(n);
      if (focusDom) refs.current[n]?.focus({ preventScroll: true });
    },
    [karten.length],
  );

  const geheZu = useCallback(
    (index: number) => {
      const n = ((index % karten.length) + karten.length) % karten.length;
      lokalBisRef.current = Date.now() + 800;
      setzeAktiv(n, true);
      const card = keyOf(n);
      if (isStartCard(card)) sendKey({ kind: "card", card });
    },
    [karten.length, keyOf, sendKey, setzeAktiv],
  );

  // Der TV meldet dem Handy, dass der Kartenstart zu sehen ist.
  useEffect(() => {
    const send = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        await fetch("/api/tv/remote/report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            report: { stage: "start", title: "Start", hint: "", volume: 6, paused: false, screenOn: true },
          }),
          cache: "no-store",
        });
      } catch {
        // Kein Netz: nächster Herzschlag.
      }
    };
    void send();
    const id = window.setInterval(() => void send(), REPORT_MS);
    return () => window.clearInterval(id);
  }, []);

  // Fokus vom Handy spiegeln: Wischen ändert die aktive Karte auch am TV.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { remote?: RemoteStartState };
        if (!alive) return;
        const remote = data.remote;
        if (!remote || remote.mode !== "start" || !isStartCard(remote.focus)) return;
        if (Date.now() < lokalBisRef.current) return;
        const index = indexOfCard(remote.focus);
        if (index < 0 || index === aktivRef.current) return;
        setzeAktiv(index, true);
      } catch {
        // Netz weg: nächster Versuch.
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), SYNC_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [indexOfCard, setzeAktiv]);

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    const beimLobby = document.activeElement === lobbyRef.current;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      geheZu(aktivRef.current + (event.key === "ArrowRight" ? 1 : -1));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      lobbyRef.current?.focus({ preventScroll: true });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      refs.current[aktivRef.current]?.focus({ preventScroll: true });
    } else if (beimLobby && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      lobbyRef.current?.click();
    }
  }

  return (
    <main
      className="tvs"
      data-tvs-root
      data-tvka-root
      data-tvka-page="start"
      data-tvka-klassisch="true"
      data-tvka-active={karte?.slug ?? ""}
      aria-label="HausBoard Start"
      onKeyDown={beiTaste}
    >
      <div className="tvs__backdrop" aria-hidden="true">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <div
              key={k.slug}
              className={istAktiv ? "tvs__bg is-active" : "tvs__bg"}
              data-tvs-bg={istAktiv ? "true" : undefined}
              data-tvka-bg={istAktiv ? "true" : undefined}
              data-tvka-bg-card={k.slug}
            >
              <img
                className="tvs__bgimg"
                src={startArt(k.slug).art}
                alt=""
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
              />
            </div>
          );
        })}
        <div className="tvs__scrim" />
      </div>

      <header className="tvs__head">
        <Link
          href="/tv/koppeln"
          className="tvs__brand"
          data-tvka-home
          aria-label="HausBoard, Handy koppeln"
        >
          <span className="tvs__mark" aria-hidden="true" />
          <span className="tvs__word tvka__word">HAUSBOARD</span>
        </Link>
        <time className="tvs__clock tvka__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvs__hero" aria-live="polite">
        <p className="tvs__date tvka__date" data-tvka-date>
          {datum}
        </p>
        <h1 className="tvs__title tvka__title" data-tvka-title>
          {karte?.titel ?? ""}
        </h1>
        <span className="tvs__rule tvka__rule" aria-hidden="true" />
        <p className="tvs__status tvka__status" data-tvka-status>
          {art.status}
        </p>
        <p className="tvs__meta tvka__pill" data-tvka-field>
          {art.feld}
        </p>
      </section>

      <section className="tvs__stage tvka__stage" aria-label="Bereiche">
        <ul className="tvs__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvs__item is-active" : "tvs__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvs__card is-active" : "tvs__card"}
                  data-tvs-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) {
                      lokalBisRef.current = Date.now() + 800;
                      setzeAktiv(index, false);
                    }
                  }}
                  onClick={() => {
                    if (isStartCard(k.slug)) sendKey({ kind: "open", card: k.slug }, true);
                  }}
                >
                  <span className="tvs__frame">
                    <img
                      className="tvs__img"
                      src={startArt(k.slug).art}
                      width={1392}
                      height={752}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="tvs__label">{k.titel}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <footer className="tvs__foot">
        <Link
          ref={lobbyRef}
          className="tv-lobby-open"
          href={lobbyHref}
          data-tv-lobby-open
          onClick={(event) => event.stopPropagation()}
        >
          Lobby öffnen
        </Link>
      </footer>
    </main>
  );
}
