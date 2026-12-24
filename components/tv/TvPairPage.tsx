"use client";

import { useEffect, useRef, useState } from "react";
import TvClock from "@/components/tv/TvClock";
import { BrandLockup } from "@/components/brand";
import TvFace from "@/components/tv/TvFace";
import { Fehler, Icon, Laden, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { PAIR_STEPS, pairTvState } from "@/lib/tv/pairing";

type LoadState = "loading" | "ready" | "error" | "offline" | "forbidden";

function readableCode(code: string): string {
  return code.length === 5 ? `${code.slice(0, 2)} ${code.slice(2)}` : code;
}

function pairedText(count: number): string {
  if (count === 1) return "Ein Handy ist gekoppelt.";
  if (count > 1) return `${count} Handys sind gekoppelt.`;
  return "Noch kein Handy gekoppelt.";
}

/**
 * Kopplungsseite am TV: großer Code im Messing-Akzent, ein Satz Anleitung,
 * ruhige Schritte und ein Status. Der Code kommt von /api/tv/remote/pair und
 * wird nach Ablauf oder Kopplung leise erneuert. Sobald ein Handy gekoppelt
 * ist, bleibt nur der Status. Kein Wasserzeichen, keine feste Leiste: alles
 * steht im Grid des TV-Rahmens.
 */
export default function TvPairPage({ tvMode }: { tvMode: boolean }) {
  const [state, setState] = useState<LoadState>(tvMode ? "loading" : "forbidden");
  const [code, setCode] = useState<string | null>(null);
  const [pairedCount, setPairedCount] = useState(0);
  const loading = useRef(false);
  const retryRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!tvMode) return;
    let alive = true;
    let codeTimer: number | null = null;

    const loadCode = async () => {
      if (loading.current) return;
      loading.current = true;
      try {
        const res = await fetch("/api/tv/remote/pair", { cache: "no-store" });
        if (!alive) return;
        if (res.status === 403) {
          setState("forbidden");
          return;
        }
        if (!res.ok) {
          setState("error");
          return;
        }
        const data = (await res.json()) as {
          code?: string;
          expiresAt?: number;
          pairedCount?: number;
        };
        if (!alive) return;
        if (data.code) {
          setCode(data.code);
          setState("ready");
          if (typeof data.pairedCount === "number") setPairedCount(data.pairedCount);
          if (codeTimer) window.clearTimeout(codeTimer);
          const wait = Math.max(
            5_000,
            (data.expiresAt ?? Date.now() + 300_000) - Date.now() - 15_000,
          );
          codeTimer = window.setTimeout(() => void loadCode(), wait);
        } else {
          setState("error");
        }
      } catch {
        if (alive) setState(navigator.onLine === false ? "offline" : "error");
      } finally {
        loading.current = false;
      }
    };

    const pollStatus = async () => {
      try {
        const res = await fetch("/api/tv/remote/pair?status=1", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const data = (await res.json()) as {
          paired?: boolean;
          pairedCount?: number;
          pairCodeActive?: boolean;
        };
        if (!alive) return;
        if (typeof data.pairedCount === "number") setPairedCount(data.pairedCount);
        // Code benutzt oder abgelaufen: sofort einen frischen holen.
        if (data.pairCodeActive === false) void loadCode();
      } catch {
        // Kein Netz: nächster Versuch in 2 s.
      }
    };

    void loadCode();
    retryRef.current = () => {
      setState("loading");
      void loadCode();
    };
    const id = window.setInterval(() => void pollStatus(), 2000);
    return () => {
      alive = false;
      window.clearInterval(id);
      if (codeTimer) window.clearTimeout(codeTimer);
    };
  }, [tvMode]);

  const statusLine = pairedText(pairedCount);
  const tvState = pairTvState({
    loading: state === "loading",
    error: state === "error",
    offline: state === "offline",
    paired: pairedCount > 0,
    hasCode: Boolean(code),
    forbidden: state === "forbidden",
  });

  const quiet =
    state === "loading"
      ? "Code wird geladen"
      : state === "forbidden"
        ? "Nur im TV-Modus"
        : state === "offline"
          ? "Keine Verbindung"
          : state === "error"
            ? "Fehler: kein Code"
            : pairedCount > 0
              ? statusLine
              : "Wartet auf dein Handy";

  return (
    <main
      className="tvk tvframe tv-koppeln"
      aria-label="Handy als Fernbedienung"
      data-pair-state={tvState}
    >
      <TvFace topic="koppeln" />
      <header className="tvk__top tvframe__head">
        <SekundaerKnopf href="/tv/buehne" className="tvk__back">
          <Icon name="chevron-left" size={28} /> Zurück
        </SekundaerKnopf>
        <div className="tvk__brand">
          <BrandLockup markSize={36} wordHeight={25} wordVariant="light" />
          <span className="tvk__brandsub">· TV · Koppeln</span>
        </div>
        <TvClock />
      </header>

      <section className="tvk__stage">
        <div className="tvk__intro">
          <h1 className="tvk__title">Handy als Fernbedienung</h1>
          <p className="tvk__lead">
            Öffne am Handy die Fernbedienung und tippe diese fünf Ziffern ein.
          </p>
        </div>

        {state === "ready" && pairedCount === 0 && code ? (
          <div className="tvk__plate tvk__pairstate">
            <p className="tvk__plateLabel">Dein Code</p>
            <p className="tvk__code" aria-label={`Kopplungscode ${code}`}>
              {readableCode(code)}
            </p>
            <p className="tvk__hint">
              Noch kein Handy gekoppelt. Der Code gilt fünf Minuten.
            </p>
          </div>
        ) : null}

        {state === "ready" && pairedCount > 0 ? (
          <div className="tvk__donebox">
            <p className="tvk__done" role="status" aria-live="polite">
              <Icon name="check" size={48} variant="filled" /> Fertig
            </p>
            <p className="tvk__hint">Das Handy kann den Fernseher jetzt steuern.</p>
          </div>
        ) : null}

        {state === "loading" ? (
          <div className="tvk__pairstate">
            <Laden label="Code wird geladen" />
          </div>
        ) : state === "offline" ? (
          <div className="tvk__pairstate">
            <Fehler
              title="Keine Verbindung."
              text="Der Fernseher erreicht den Server nicht. Prüfe das Netz des Fernsehers und versuche es erneut."
              action={
                <PrimaerKnopf type="button" onClick={() => retryRef.current()}>
                  Erneut versuchen
                </PrimaerKnopf>
              }
            />
          </div>
        ) : state === "error" ? (
          <div className="tvk__pairstate">
            <Fehler
              title="Kein Code verfügbar."
              text="Der Fernseher konnte keinen Code erzeugen. Versuche es erneut."
              action={
                <PrimaerKnopf type="button" onClick={() => retryRef.current()}>
                  Erneut versuchen
                </PrimaerKnopf>
              }
            />
          </div>
        ) : state === "forbidden" ? (
          <div className="tvk__pairstate">
            <Leer
              title="Nur im TV-Modus."
              text="Öffne diese Seite am Fernseher mit dem TV-Konto."
              symbol="tv"
            />
          </div>
        ) : null}

        <ol className="tvk__steps" aria-label="Kopplung in drei Schritten">
          {PAIR_STEPS.map((entry) => {
            const active =
              (tvState === "code" && entry.number === 1) ||
              (tvState === "done" && entry.number === 3);
            const done = tvState === "done" && entry.number < 3;
            return (
              <li
                key={entry.id}
                className={
                  active ? "tvk__step is-active" : done ? "tvk__step is-done" : "tvk__step"
                }
                aria-current={active ? "step" : undefined}
              >
                <span className="tvk__stepnum" aria-hidden="true">
                  {entry.number}
                </span>
                <span className="tvk__steplabel">{entry.label}</span>
              </li>
            );
          })}
        </ol>

        <p
          className={pairedCount > 0 ? "tvk__status is-on" : "tvk__status"}
          role="status"
          aria-live="polite"
        >
          <span className="tvk__dot" aria-hidden="true" />
          {quiet}
        </p>
      </section>
    </main>
  );
}
