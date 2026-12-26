"use client";

/**
 * TV-Startbildschirm (/tv): ruhiges Hauptmenü mit vollflächiger Keyart.
 * Hülle (Wortzeichen, Uhr, Datum, Titelblock, Rückweg) kommt aus TvKeyart in
 * klassischen Maßen; die Seite liefert Keyart-Ebenen der fünf Karten, Texte
 * und die Kartenreihe. Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet.
 * Kein Scrollen, keine Tastaturhinweise, kein Leuchtschein.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { BuehneKarte } from "./Buehne";
import { isStartCard, type StartCardId } from "@/lib/tv/startCards";
import { startArt } from "@/lib/tv/startArt";
import TvKeyart from "@/components/tv/TvKeyart";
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
  // Nach einer eigenen Pfeiltaste kurz nicht vom Handy-Stand überschreiben.
  const lokalBisRef = useRef(0);
  const karte = karten[Math.min(aktiv, Math.max(karten.length - 1, 0))];
  const art = startArt(karte?.slug ?? "");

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
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      geheZu(aktivRef.current + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      geheZu(aktivRef.current - 1);
    }
  }

  return (
    <TvKeyart
      page="start"
      klassisch
      bg={art.art}
      bgs={karten.map((k, index) => ({
        src: startArt(k.slug).art,
        slug: k.slug,
        aktiv: index === aktiv,
      }))}
      homeHref="/tv/koppeln"
      homeLabel="HausBoard, Handy koppeln"
      titel={karte?.titel ?? ""}
      status={art.status}
      feld={art.feld}
      aktiv={karte?.slug ?? ""}
      ariaLabel="HausBoard Start"
      stageLabel="Bereiche"
      onKeyDown={beiTaste}
    >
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
                  if (aktivRef.current !== index) setzeAktiv(index, false);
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
    </TvKeyart>
  );
}
