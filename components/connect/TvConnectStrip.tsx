"use client";

import { useEffect, useState } from "react";
import type { ConnectContext } from "@/lib/connect/code";
import "./connect.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/**
 * Spiel-Kontexte (Activity, Spielrunde, „auto“) können jede Sekunde eine neue
 * Runde bekommen – dort bleibt der Code-Takt kurz (2,5 s), damit der neue Code
 * am TV sofort erscheint. Die übrigen Kontexte (Fernbedienung, Bühne, …) haben
 * einen festen TV-Code, der nur am Leben gehalten wird (Gültigkeit 2 min):
 * Nachfragen alle 20 s genügt, der Code bleibt derselbe, und es geht nichts
 * später los – erster Abruf und Abruf bei jedem Seitenwechsel bleiben sofort.
 */
const POLL_MS = 2500;
const POLL_RUHIG_MS = 20_000;
const RUHIGE_KONTEXTE: ReadonlySet<ConnectContext> = new Set(["live", "buehne", "erinnerung", "zug", "remote"]);

interface ConnectCodeState {
  code: string;
  title: string;
  sessionId: string;
}

/**
 * Runden-Code am TV: groß der vierstellige Code, daneben der QR-Code. Der TV
 * holt ihn für das, was gerade läuft; eine neue Runde bekommt einen frischen
 * Code. Ohne laufende Runde bleibt die Fläche leer.
 */
export default function TvConnectStrip({
  context,
  roomCode,
  game,
  inMain = false,
}: {
  context: ConnectContext;
  roomCode?: string | null;
  game?: string | null;
  /** Im TV-Rahmen unter dem Inhalt positionieren (über der Farbtasten-Zeile). */
  inMain?: boolean;
}) {
  const sprache = useSprache();
  const s = sFuer(sprache);
  const [state, setState] = useState<ConnectCodeState | null>(null);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let alive = true;
    let inflight = false;
    const load = async () => {
      if (inflight) return;
      inflight = true;
      try {
        const res = await fetch("/api/connect/issue", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ context, roomCode: roomCode ?? null, game: game ?? null }),
          cache: "no-store",
        });
        if (!alive) return;
        if (!res.ok) {
          setState(null);
          return;
        }
        const data = (await res.json()) as {
          active?: boolean;
          ended?: boolean;
          code?: string;
          title?: string;
          sessionId?: string;
        };
        if (!alive) return;
        if (data.active && data.code && data.sessionId) {
          setState((current) =>
            current &&
            current.code === data.code &&
            current.sessionId === data.sessionId &&
            current.title === (data.title ?? current.title)
              ? current
              : {
                  code: data.code as string,
                  title: data.title ?? "",
                  sessionId: data.sessionId as string,
                },
          );
        } else {
          setState(null);
        }
      } catch {
        // Kein Netz: der nächste Takt versucht es erneut.
      } finally {
        inflight = false;
      }
    };
    void load();
    const takt = RUHIGE_KONTEXTE.has(context) ? POLL_RUHIG_MS : POLL_MS;
    const id = window.setInterval(() => void load(), takt);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [context, roomCode, game]);

  if (!state) return null;
  const qrText = origin ? `${origin}/verbinden?code=${state.code}` : "";

  return (
    <aside
      className={inMain ? "tvconn tvconn--inmain" : "tvconn"}
      data-tv-connect
      data-tv-connect-kind={context}
      aria-label={s("Mit dem Handy verbinden")}
    >
      {qrText ? (
        <img
          className="tvconn__qr"
          src={`/api/qr?text=${encodeURIComponent(qrText)}`}
          width={112}
          height={112}
          alt={s("QR-Code zum Verbinden")}
          data-tv-connect-qr
        />
      ) : null}
      <div className="tvconn__text">
        <span className="tvconn__label">{s("Verbinden")}</span>
        <span
          className="tvconn__code"
          style={{ display: "block", height: "auto", lineHeight: 1.05 }}
          data-tv-connect-code={state.code}
          aria-label={s("Code {x}", { x: state.code })}
        >
          {state.code}
        </span>
      </div>
    </aside>
  );
}
