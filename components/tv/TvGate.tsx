"use client";

import { useEffect, useRef, useState } from "react";
import TvClock from "@/components/tv/TvClock";
import "./tvpair.css";

type GateState = "loading" | "code" | "offline" | "no-code" | "forbidden";

const REFRESH_BEFORE_EXPIRY_MS = 15_000;

/**
 * Koppeln am Fernseher: groß ein QR-Code, daneben der kurze Code. Nichts
 * anderes steht auf dem Bildschirm. Der Code gilt fünf Minuten; danach holt
 * der Fernseher von selbst einen neuen. Sobald ein Handy bestätigt, ist der
 * TV angemeldet und die Startseite erscheint.
 */
export default function TvGate({ allowPaired = false }: { allowPaired?: boolean }) {
  const [gate, setGate] = useState<GateState>("loading");
  const [code, setCode] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [attempt, setAttempt] = useState(0);
  const loadingRef = useRef(false);
  const baselineRef = useRef<number | null>(allowPaired ? null : 0);
  const codeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let alive = true;

    const loadCode = async () => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      try {
        const res = await fetch("/api/tv/gate", { method: "POST", cache: "no-store" });
        if (!alive) return;
        if (res.status === 403) {
          setGate("forbidden");
          return;
        }
        if (!res.ok) {
          setGate("no-code");
          return;
        }
        const data = (await res.json()) as {
          code?: string;
          expiresAt?: number;
          paired?: boolean;
          pairedCount?: number;
        };
        if (!alive) return;
        const count = typeof data.pairedCount === "number" ? data.pairedCount : 0;
        if (!allowPaired && (data.paired === true || count > 0)) {
          window.location.replace("/tv");
          return;
        }
        if (baselineRef.current === null) baselineRef.current = count;
        if (data.code) {
          setCode(data.code);
          setGate("code");
          if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
          const wait = Math.max(
            5_000,
            (data.expiresAt ?? Date.now() + 300_000) - Date.now() - REFRESH_BEFORE_EXPIRY_MS,
          );
          codeTimerRef.current = window.setTimeout(() => void loadCode(), wait);
        } else {
          setGate("no-code");
        }
      } catch {
        if (alive) setGate("offline");
      } finally {
        loadingRef.current = false;
      }
    };

    const pollStatus = async () => {
      if (loadingRef.current) return;
      try {
        const res = await fetch("/api/tv/remote/pair?status=1", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const data = (await res.json()) as {
          paired?: boolean;
          pairedCount?: number;
          pairCodeActive?: boolean;
        };
        if (!alive) return;
        const count = typeof data.pairedCount === "number" ? data.pairedCount : null;
        if (!allowPaired && data.paired) {
          window.location.replace("/tv");
          return;
        }
        if (allowPaired && count !== null && baselineRef.current !== null && count !== baselineRef.current) {
          window.location.replace("/tv");
          return;
        }
        // Code verbraucht oder abgelaufen: still einen frischen holen.
        if (data.pairCodeActive === false) void loadCode();
      } catch {
        // Kein Netz: nächster Versuch in 2 s.
      }
    };

    void loadCode();
    const id = window.setInterval(() => void pollStatus(), 2000);
    return () => {
      alive = false;
      window.clearInterval(id);
      if (codeTimerRef.current) window.clearTimeout(codeTimerRef.current);
    };
  }, [allowPaired, attempt]);

  const qrText = code && origin ? `${origin}/koppeln?code=${code}` : "";

  return (
    <main className="tvpair" data-pair-state={gate} aria-label="Mit dem Handy koppeln">
      <div className="tvpair__bg" aria-hidden="true">
        <img
          className="tvpair__bgimg"
          src="/art/keyart/start/koppeln-detail.jpg"
          alt=""
          decoding="async"
        />
        <div className="tvpair__bgscrim" />
      </div>

      <header className="tvpair__head">
        <p className="tvpair__brand" data-tv-pair-brand>
          <span className="tvpair__mark" aria-hidden="true" />
          HAUSBOARD
        </p>
        <TvClock className="tvpair__clock" />
      </header>

      <section className="tvpair__stage">
        <div className="tvpair__hero">
          <p className="tvpair__kicker">Fernbedienung</p>
          <h1 className="tvpair__title">Koppeln</h1>
          <span className="tvpair__rule" aria-hidden="true" />
          <p className="tvpair__hint" data-tv-pair-hint>
            Code am Handy eingeben
          </p>
        </div>

        <div className="tvpair__panel">
          {gate === "code" && code ? (
            <>
              {qrText ? (
                <img
                  className="tvpair__qr"
                  src={`/api/qr?text=${encodeURIComponent(qrText)}`}
                  width={440}
                  height={440}
                  alt="QR-Code zum Koppeln"
                  data-tv-pair-qr
                />
              ) : null}
              <p className="tvpair__code" data-tv-pair-code aria-label={`Kopplungscode ${code}`}>
                {code}
              </p>
            </>
          ) : null}

          {gate === "offline" ? (
            <div className="tvpair__state" role="alert">
              <p>Keine Verbindung.</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                Erneut versuchen
              </button>
            </div>
          ) : null}

          {gate === "no-code" || gate === "forbidden" ? (
            <div className="tvpair__state" role="alert">
              <p>Kein Code verfügbar.</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                Erneut versuchen
              </button>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
