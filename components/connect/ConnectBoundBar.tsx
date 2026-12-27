"use client";

import { useEffect, useRef, useState } from "react";
import "./connect.css";

const POLL_MS = 1500;

interface BindingResponse {
  bound?: boolean;
  ended?: boolean;
  title?: string;
  href?: string;
}

/**
 * Leiste für ein verbundenes Handy: zeigt die Bindung und einen Knopf zum
 * Trennen. Endet die Partie, löst sich die Verbindung von selbst – das Handy
 * landet wieder im Verbinden-Bereich. Ohne Bindung (alte direkte Links) bleibt
 * alles unverändert.
 */
export default function ConnectBoundBar() {
  const [binding, setBinding] = useState<{ title: string; href: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);

  useEffect(() => {
    let alive = true;
    let inflight = false;
    const load = async () => {
      if (inflight || leaving.current) return;
      inflight = true;
      try {
        const res = await fetch("/api/connect/binding", { cache: "no-store" });
        if (!alive) return;
        if (!res.ok) return;
        const data = (await res.json()) as BindingResponse;
        if (!alive || leaving.current) return;
        if (data.ended) {
          leaving.current = true;
          window.location.assign("/verbinden?getrennt=1");
          return;
        }
        if (data.bound && data.title && data.href) {
          setBinding({ title: data.title, href: data.href });
        } else {
          setBinding(null);
        }
      } catch {
        // Kein Netz: der nächste Takt versucht es erneut.
      } finally {
        inflight = false;
      }
    };
    void load();
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  if (!binding) return null;

  const unbind = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await fetch("/api/connect/unbind", { method: "POST", cache: "no-store" });
    } catch {
      // Auch ohne Netz den Bereich öffnen; die Bindung verfällt mit der Runde.
    }
    leaving.current = true;
    window.location.assign("/verbinden?getrennt=1");
  };

  return (
    <div className="connectbar" data-connect-bound role="status">
      <p className="connectbar__text">
        Verbunden · <strong>{binding.title}</strong>
      </p>
      <button type="button" className="connectbar__btn" disabled={busy} onClick={() => void unbind()}>
        Trennen
      </button>
    </div>
  );
}
