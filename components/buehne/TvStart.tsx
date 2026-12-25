"use client";

/**
 * TV-Startbildschirm (/tv): ein ruhiges Hauptmenü mit einer Reihe.
 * Die gewählte Karte ist groß und hell, alle anderen bleiben klein und dunkel.
 * Fokus liegt auf der aktiven Karte; Pfeiltasten (links/rechts/oben/unten)
 * wechseln mit Umlauf, OK/Enter öffnet. Jeder Wechsel geht leise an den
 * Server, damit das Handy denselben Fokus spiegelt. Kein Scrollen.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { BuehneKarte } from "./Buehne";
import { isStartCard, type StartCardId } from "@/lib/tv/startCards";
import "./tv-start.css";

const REPORT_MS = 1000;
const SYNC_MS = 250;

interface RemoteStartState {
  seq?: number;
  focus?: string;
  mode?: string;
}

export default function TvStart({ karten }: { karten: BuehneKarte[] }) {
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);
  const karte = karten[Math.min(aktiv, Math.max(karten.length - 1, 0))];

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

  // Beim Laden liegt der Fokus auf der Karte, die der Server zuletzt hatte.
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
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      geheZu(aktivRef.current + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      geheZu(aktivRef.current - 1);
    }
  }

  return (
    <main className="tvs" data-tvs-root data-tvs-active={karte?.slug ?? ""} onKeyDown={beiTaste}>
      <div className="tvs__backdrop" aria-hidden="true">
        <div className="tvs__bg" key={karte?.bg ?? ""} data-tvs-bg>
          <img className="tvs__bgimg" src={karte?.bg ?? ""} alt="" decoding="async" />
        </div>
        <div className="tvs__scrim" />
      </div>

      <header className="tvs__head">
        <p className="tvs__brand">
          <span className="tvs__mark" aria-hidden="true" />
          HausBoard
        </p>
        <Link href="/tv/koppeln" className="tvs__pair" data-tvs-pair>
          Handy koppeln
        </Link>
      </header>

      <div className="tvs__stage">
        <ul className="tvs__row" role="list" aria-label="Bereiche">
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
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                  onClick={() => {
                    if (isStartCard(k.slug)) sendKey({ kind: "open", card: k.slug }, true);
                  }}
                >
                  <span className="tvs__frame">
                    <img
                      className="tvs__img"
                      src={k.art}
                      width={768}
                      height={1024}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="tvs__label">
                    <span className="tvs__title">{k.titel}</span>
                    <span className="tvs__hint">{k.hinweis}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <footer className="tvs__foot" data-tvs-foot>
        <p className="tvs__cue">Pfeiltasten wählen · OK öffnet</p>
      </footer>
    </main>
  );
}
