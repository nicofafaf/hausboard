"use client";

import { useEffect, useRef, useState } from "react";
import TvClock from "@/components/tv/TvClock";
import { useGuestControl } from "@/components/tv/useGuestControl";
import "./tvpair.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

type GateState = "loading" | "code" | "offline" | "no-code" | "forbidden";

/**
 * Koppeln am Fernseher: groß ein QR-Code, daneben der kurze Runden-Code.
 * Der TV holt sich den Code über den gemeinsamen Verbinden-Mechanismus
 * (/verbinden?code=…). Sobald ein Handy bestätigt, ist der TV angemeldet
 * und die Startseite erscheint.
 */
export default function TvGate({
  allowPaired = false,
  stay = false,
  passiv = false,
  guestQr = false,
  testCode = false,
}: {
  allowPaired?: boolean;
  /** Immer auf der Verbindungsseite bleiben, auch mit gekoppeltem Handy. */
  stay?: boolean;
  /** Nur Code und QR zeigen, ohne Gast-Schalter. */
  passiv?: boolean;
  /** QR-Code öffnet Gäste sofort als Steuerung, ohne Freigabe. */
  guestQr?: boolean;
  /** W11 P1: Prüfmarke für den Code-Zustand im Sprachscan. */
  testCode?: boolean;
}) {
  const s = sFuer(useSprache());
  const [gate, setGate] = useState<GateState>("loading");
  const [code, setCode] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [attempt, setAttempt] = useState(0);
  const loadingRef = useRef(false);
  const baselineRef = useRef<number | null>(allowPaired ? null : 0);
  const sessionIdRef = useRef<string | null>(null);
  // Gastschalter am TV: der Zustand wird alle 2,5 s nachgefragt, damit eine
  // Freigabe oder Sperre am Handy hier sichtbar wird.
  const guest = useGuestControl({ pollMs: 2500 });

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let alive = true;
    let retryTimer: number | null = null;

    const loadCode = async () => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      try {
        const res = await fetch("/api/connect/issue", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ context: "remote" }),
          cache: "no-store",
        });
        if (!alive) return;
        if (res.status === 401 || res.status === 403) {
          setGate("forbidden");
          return;
        }
        if (!res.ok) {
          setGate("no-code");
          return;
        }
        const data = (await res.json()) as {
          active?: boolean;
          ended?: boolean;
          code?: string;
          slab?: string;
          sessionId?: string;
          boundCount?: number;
        };
        if (!alive) return;
        const count = typeof data.boundCount === "number" ? data.boundCount : 0;
        if (!stay && !allowPaired && count > 0) {
          window.location.replace("/tv");
          return;
        }
        if (baselineRef.current === null) baselineRef.current = count;
        if (!stay && allowPaired && count !== (baselineRef.current ?? 0)) {
          window.location.replace("/tv");
          return;
        }
        if (data.active && data.code && data.sessionId) {
          sessionIdRef.current = data.sessionId;
          setCode(data.code);
          setGate("code");
        } else {
          setGate("no-code");
        }
      } catch {
        if (alive) {
          setGate("offline");
          // Kein Netz: von selbst alle 3 s neu versuchen, bis der Code da ist.
          if (retryTimer === null) {
            retryTimer = window.setTimeout(() => {
              retryTimer = null;
              if (alive) void loadCode();
            }, 3000);
          }
        }
      } finally {
        loadingRef.current = false;
      }
    };

    const pollStatus = async () => {
      if (loadingRef.current) return;
      const sessionId = sessionIdRef.current;
      if (!sessionId) return;
      try {
        const res = await fetch(`/api/connect/status?sessionId=${encodeURIComponent(sessionId)}`, {
          cache: "no-store",
        });
        if (!res.ok || !alive) return;
        const data = (await res.json()) as {
          active?: boolean;
          boundCount?: number;
        };
        if (!alive) return;
        const count = typeof data.boundCount === "number" ? data.boundCount : 0;
        if (!stay && !allowPaired && count > 0) {
          window.location.replace("/tv");
          return;
        }
        if (!stay && allowPaired && count !== (baselineRef.current ?? 0)) {
          window.location.replace("/tv");
          return;
        }
        // Code verfallen oder Runde vorbei: still einen frischen holen.
        if (data.active === false) void loadCode();
      } catch {
        // Kein Netz: nächster Versuch in 2 s.
      }
    };

    const onOnline = () => void loadCode();
    window.addEventListener("online", onOnline);
    void loadCode();
    const id = window.setInterval(() => void pollStatus(), 2000);
    return () => {
      alive = false;
      window.clearInterval(id);
      window.removeEventListener("online", onOnline);
      if (retryTimer !== null) window.clearTimeout(retryTimer);
    };
  }, [allowPaired, stay, attempt]);

  const qrText = code && origin ? `${origin}/verbinden?code=${code}${guestQr ? "&gast=1" : ""}` : "";

  return (
    <main
      className="tvpair"
      data-pair-state={gate}
      data-passiv={passiv ? "true" : "false"}
      data-test-code={testCode ? "1" : undefined}
      aria-label={s("Mit dem Handy verbinden")}
    >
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
          {passiv ? (
            <>
              <p className="tvpair__kicker">HausBoard</p>
              <h1 className="tvpair__title">{s("Mit dem Handy verbinden")}</h1>
              <span className="tvpair__rule" aria-hidden="true" />
              <p className="tvpair__hint">{s("Scanne den QR-Code. Oder gib den Code am Handy ein.")}</p>
            </>
          ) : null}
          {!passiv && gate === "code" ? (
            <div
              className="tvpair__guest"
              data-tv-guest
              data-guest-allowed={guest.erlaubt === null ? "unknown" : guest.erlaubt ? "true" : "false"}
            >
              <p className="tvpair__gueststate" data-tv-guest-state role="status">
                {guest.erlaubt === null
                  ? s("Wird geladen")
                  : guest.erlaubt
                    ? s("Gäste dürfen steuern")
                    : s("Gäste sind gesperrt")}
              </p>
              <button
                type="button"
                className="tvpair__guestbtn"
                data-tv-guest-toggle
                disabled={guest.busy || guest.erlaubt === null}
                onClick={() => void guest.umschalten(!guest.erlaubt)}
              >
                {guest.busy ? s("Speichert") : guest.erlaubt ? s("Gäste sperren") : s("Gast freigeben")}
              </button>
            </div>
          ) : null}
          {!passiv && gate === "code" && guest.fehler ? (
            <p className="tvpair__guestfehler" role="alert" data-tv-guest-error>
              {s(guest.fehler ?? "")}
            </p>
          ) : null}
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
                  alt={s("QR-Code zum Verbinden")}
                  data-tv-pair-qr
                />
              ) : null}
              <p
                className="tvpair__code"
                data-tv-pair-code
                data-tv-connect-code={code}
                aria-label={s("Verbindungscode {code}", { code })}
              >
                {code}
              </p>
            </>
          ) : null}

          {gate === "offline" ? (
            <div className="tvpair__state" role="alert">
              <p>{s("Keine Verbindung.")}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                {s("Erneut versuchen")}
              </button>
            </div>
          ) : null}

          {gate === "no-code" || gate === "forbidden" ? (
            <div className="tvpair__state" role="alert">
              <p>{s("Kein Code verfügbar.")}</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                {s("Erneut versuchen")}
              </button>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
