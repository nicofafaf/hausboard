"use client";

import { useEffect, useRef, useState } from "react";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Fehler, Icon, Laden, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";

type LoadState = "loading" | "ready" | "error" | "offline" | "forbidden";

function readableCode(code: string): string {
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

function pairedText(count: number): string {
  if (count === 1) return "Ein Handy ist gekoppelt.";
  if (count > 1) return `${count} Handys sind gekoppelt.`;
  return "Noch kein Handy gekoppelt.";
}

/**
 * Kopplungsseite am TV: großer Code, ein Satz Anleitung, dezenter Status.
 * Der Code kommt von /api/tv/remote/pair und wird nach Ablauf oder Kopplung
 * leise erneuert. Sobald ein Handy gekoppelt ist, bleibt nur der Status.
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

  return (
    <main className="tvk tvframe" aria-label="Handy als Fernbedienung">
      <TvFace topic="koppeln" />
      <header className="tvk__top tvframe__head">
        <SekundaerKnopf href="/tv/buehne" className="tvk__back">
          <Icon name="chevron-left" size={28} /> Zurück
        </SekundaerKnopf>
        <p className="tvk__eyebrow"><Icon name="link" size={26} /> TV · Koppeln</p>
        <TvClock />
      </header>

      <section className="tvk__stage">
        <p className="tvk__kicker">Fernbedienung</p>
        <h1 className="tvk__title"><Icon name="link" size={44} variant="filled" /> Handy als Fernbedienung</h1>
        <p className="tvk__lead">Am Handy unter TV steuern eintippen.</p>

        {state === "ready" ? (
          <div className="tvk__plate">
            {code ? (
              <p className="tvk__code" aria-label={`Kopplungscode ${code}`}>
                {readableCode(code)}
              </p>
            ) : (
              <p className="tvk__code tvk__code--wait">— — — — — —</p>
            )}
            <p className="tvk__hint">Der Code gilt fünf Minuten.</p>
          </div>
        ) : null}

        {state === "loading" ? (
          <div className="tvk__pairstate">
            <Laden label="Code wird geladen …" />
          </div>
        ) : state === "offline" ? (
          <div className="tvk__pairstate">
            <Fehler
              title="Keine Verbindung."
              text="Der Fernseher erreicht den Server gerade nicht. Prüfe das Netz des Fernsehers und versuche es noch einmal."
              action={
                <PrimaerKnopf type="button" onClick={() => retryRef.current()}>
                  Nochmal
                </PrimaerKnopf>
              }
            />
          </div>
        ) : state === "error" ? (
          <div className="tvk__pairstate">
            <Fehler
              title="Kein Code verfügbar."
              text="Der Fernseher konnte gerade keinen Code erzeugen. Versuche es noch einmal."
              action={
                <PrimaerKnopf type="button" onClick={() => retryRef.current()}>
                  Nochmal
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
        ) : pairedCount === 0 ? (
          <div className="tvk__pairstate">
            <Leer
              title="Noch kein Handy gekoppelt."
              text="Öffne am Handy „TV steuern“ und tippe diesen Code ein."
              symbol="link"
            />
          </div>
        ) : (
          <p className="tvk__status is-on" role="status" aria-live="polite">
            <span className="tvk__dot" aria-hidden />
            {statusLine}
          </p>
        )}
      </section>
    </main>
  );
}
